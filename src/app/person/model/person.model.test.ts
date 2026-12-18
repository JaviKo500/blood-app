import { expect, test } from 'vitest';
import { cedulaProblem, matchesPerson, type PersonModel } from './person.model.ts';

test('takes a cédula whose last digit checks the others', () => {
  expect(cedulaProblem('0105566038')).toBe('');
  expect(cedulaProblem(' 0105566046 ')).toBe('');
});

test('says a cédula with one wrong digit does not add up', () => {
  expect(cedulaProblem('0105566039')).toBe('Revisa la cédula: algún dígito no coincide');
  expect(cedulaProblem('0105566308')).toBe('Revisa la cédula: algún dígito no coincide');
});

test('refuses a province that does not exist', () => {
  expect(cedulaProblem('9905566038')).toBe('Revisa la cédula: algún dígito no coincide');
});

test('asks for ten digits before anything else', () => {
  expect(cedulaProblem('01055')).toBe('La cédula tiene 10 dígitos');
  expect(cedulaProblem('01055660a8')).toBe('La cédula tiene 10 dígitos');
});

const maria: PersonModel = { id: '1', name: 'María José', lastName: 'Ñauta Peña', dni: '0102030405', bloodTypeCode: 'O+' };

test('finds a person by name or last name, whatever the accents and the case', () => {
  expect(matchesPerson(maria, 'maria')).toBe(true);
  expect(matchesPerson(maria, 'PEÑA')).toBe(true);
  expect(matchesPerson(maria, 'jose nauta')).toBe(true);
  expect(matchesPerson(maria, 'pablo')).toBe(false);
});

test('finds a person by part of the cédula, typed with or without spaces', () => {
  expect(matchesPerson(maria, '0203')).toBe(true);
  expect(matchesPerson(maria, '010 203')).toBe(true);
  expect(matchesPerson(maria, '999')).toBe(false);
});

test('an empty search matches everyone', () => {
  expect(matchesPerson(maria, '  ')).toBe(true);
});

test('keeps a name without spaces around it or doubled inside', async () => {
  const { tidyName } = await import('./person.model.ts');
  expect(tidyName('  Pablo Mesías  ')).toBe('Pablo Mesías');
  expect(tidyName('Pablo   Mesías')).toBe('Pablo Mesías');
});
