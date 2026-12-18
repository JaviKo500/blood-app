import { openDatabasesWith } from '@ng-native/expo/database';
import { Crypto } from '@ng-native/expo/crypto';
import { injectService, memoryDatabase } from '@ng-native/testing';
import { afterEach, beforeEach } from 'vitest';
import { bloodDatabase } from '../core/data/app.database.ts';
import type { NewPersonModel, PersonModel } from '../person/model/person.model.ts';
import { SqlitePersonRepository } from '../person/data/sqlite-person.repository.ts';

/**
 * Gives every test of the file a fresh in-memory SQLite: the real migrations and SQL run, with
 * no rows left over. Call it once, at the top of a test file whose screens read the database.
 */
export function useMemoryDatabase(): void {
  let restore: () => void;
  beforeEach(() => (restore = openDatabasesWith(() => memoryDatabase())));
  afterEach(async () => {
    // The database is a value of the module, so its connection outlives the test unless closed.
    await bloodDatabase.close();
    restore();
  });
}

let ids = 0;

/** Saves these persons as the app would, with ids `p1`, `p2`... in the order given. */
export async function seedPersons(persons: readonly NewPersonModel[]): Promise<PersonModel[]> {
  ids = 0;
  const repository = injectService(SqlitePersonRepository, {
    providers: [SqlitePersonRepository, { provide: Crypto.SOURCE, useValue: { randomUUID: () => `p${++ids}` } }],
  });
  const saved: PersonModel[] = [];
  for (const person of persons) saved.push(await repository.create(person));
  return saved;
}

export const pablo: NewPersonModel = {
  name: 'Pablo Mesias',
  lastName: 'Gutierrez Urgiles',
  dni: '0105566038',
  bloodTypeCode: 'AB-',
  phone: '0991234567',
  email: 'pablo@example.com',
};

export const javiko: NewPersonModel = {
  name: 'Javiko',
  lastName: 'Gutierrez',
  dni: '0105566046',
  bloodTypeCode: 'A+',
};

export const maria: NewPersonModel = {
  name: 'María José',
  lastName: 'Ñauta Peña',
  dni: '0102030405',
  bloodTypeCode: 'O+',
};
