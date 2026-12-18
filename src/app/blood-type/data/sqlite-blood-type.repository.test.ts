import { openDatabasesWith } from '@ng-native/expo/database';
import { Crypto } from '@ng-native/expo/crypto';
import { injectService, memoryDatabase } from '@ng-native/testing';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { bloodDatabase } from '../../core/data/app.database.ts';
import { SqlitePersonRepository } from '../../person/data/sqlite-person.repository.ts';
import { BloodTypeInUseError } from '../model/blood-type.model.ts';
import { SqliteBloodTypeRepository } from './sqlite-blood-type.repository.ts';

const STANDARD = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

let restore: () => void;

// Every test gets a fresh in-memory SQLite: the real migrations and SQL run, with no rows left over.
beforeEach(() => (restore = openDatabasesWith(() => memoryDatabase())));
afterEach(async () => {
  await bloodDatabase.close();
  restore();
});

const repository = () => injectService(SqliteBloodTypeRepository, { providers: [SqliteBloodTypeRepository] });

const persons = () =>
  injectService(SqlitePersonRepository, {
    providers: [SqlitePersonRepository, { provide: Crypto.SOURCE, useValue: { randomUUID: () => `person-${Math.random()}` } }],
  });

const codes = async () => (await repository().list()).map((type) => type.code);

test('lists the eight standard types, none of them custom', async () => {
  const types = await repository().list();

  expect(types.map((type) => type.code)).toEqual(STANDARD);
  expect(types.every((type) => !type.custom)).toBe(true);
});

test('creates a custom type after the standard ones, oldest first', async () => {
  const types = repository();

  const created = await types.create('BOMBAY');
  await types.create('A3');

  expect(created).toMatchObject({ code: 'BOMBAY', custom: true });
  expect(created.createdAt).toBeTruthy();
  expect(await codes()).toEqual([...STANDARD, 'BOMBAY', 'A3']);
});

test('rejects a repeated type', async () => {
  const types = repository();
  await types.create('BOMBAY');

  await expect(types.create('BOMBAY')).rejects.toThrow(/UNIQUE/);
  await expect(types.create('A+')).rejects.toThrow(/UNIQUE/);
});

test('removes a custom type', async () => {
  const types = repository();
  await types.create('BOMBAY');

  await types.remove('BOMBAY');

  expect(await codes()).toEqual(STANDARD);
});

test('never removes a standard type', async () => {
  await repository().remove('A+');

  expect(await codes()).toEqual(STANDARD);
});

test('keeps a custom type that a person has, and says how many have it', async () => {
  const types = repository();
  await types.create('BOMBAY');
  await persons().create({ name: 'Ana', lastName: 'Pérez', dni: '0105566046', bloodTypeCode: 'BOMBAY' });

  const removing = types.remove('BOMBAY');

  await expect(removing).rejects.toBeInstanceOf(BloodTypeInUseError);
  await expect(removing).rejects.toMatchObject({ persons: 1, message: 'Lo usa 1 persona. Cámbiale el tipo antes de borrarlo.' });
  expect(await codes()).toEqual([...STANDARD, 'BOMBAY']);
});

test('lets a person have a custom type', async () => {
  await repository().create('BOMBAY');

  const person = await persons().create({ name: 'Ana', lastName: 'Pérez', dni: '0105566046', bloodTypeCode: 'BOMBAY' });

  expect(person.bloodTypeCode).toBe('BOMBAY');
});

test('removes every custom type no one has, and never a standard one', async () => {
  const types = repository();
  await types.create('BOMBAY');
  await types.create('RARO');
  await persons().create({ name: 'Ana', lastName: 'Pérez', dni: '0105566046', bloodTypeCode: 'RARO' });

  await types.removeAllCustom();

  expect(await codes()).toEqual([...STANDARD, 'RARO']);
});
