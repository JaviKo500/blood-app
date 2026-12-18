import { expect, test } from 'vitest';
import type { PersonModel } from '../../person/model/person.model.ts';
import type { TransferPerson } from '../model/transfer.model.ts';
import { importPlan, reviewItems } from './transfer.plan.ts';

const ana: PersonModel = { id: 'p1', name: 'Ana', lastName: 'Pérez', dni: '0105566046', bloodTypeCode: 'O+', email: 'Ana@Example.com' };
const received = (changes: Partial<TransferPerson> = {}): TransferPerson =>
  ({ name: 'Ana', lastName: 'Pérez', dni: '0105566046', bloodTypeCode: 'O+', email: 'ana@example.com', ...changes });
const beto: TransferPerson = { name: 'Beto', lastName: 'Gómez', dni: '0105566038', bloodTypeCode: 'BOMBAY' };

test('a cédula no one here has is a new person', () => {
  expect(reviewItems([beto], [ana])).toEqual([{ person: beto, status: 'new', changes: [] }]);
});

test('the same data under the same cédula changes nothing, whatever the case of the email', () => {
  const [item] = reviewItems([received()], [ana]);

  expect(item.status).toBe('same');
  expect(item.changes).toEqual([]);
});

test('lists what differs, the blood type first', () => {
  const [item] = reviewItems([received({ bloodTypeCode: 'A+', phone: '0991234567' })], [ana]);

  expect(item.status).toBe('different');
  expect(item.existing).toBe(ana);
  expect(item.changes).toEqual([
    { label: 'Tipo de sangre', mine: 'O+', theirs: 'A+' },
    { label: 'Teléfono', mine: 'vacío', theirs: '0991234567' },
  ]);
});

test('a cédula read twice counts once, as it was read last', () => {
  const items = reviewItems([beto, { ...beto, name: 'Alberto' }], []);

  expect(items).toHaveLength(1);
  expect(items[0].person.name).toBe('Alberto');
});

test('adds the new ones and leaves the ones it has as they are', () => {
  const items = reviewItems([beto, received({ bloodTypeCode: 'A+' })], [ana]);

  expect(importPlan(items, new Set(), ['A+', 'O+'])).toEqual({ create: [beto], update: [], bloodTypes: ['BOMBAY'] });
});

test('updates only the ones asked for', () => {
  const changed = received({ bloodTypeCode: 'A+' });
  const items = reviewItems([changed], [ana]);

  expect(importPlan(items, new Set([ana.dni]), ['A+', 'O+'])).toEqual({
    create: [],
    update: [{ id: 'p1', changes: changed }],
    bloodTypes: [],
  });
});

test('does not ask for a blood type this phone has, whatever its case', () => {
  expect(importPlan(reviewItems([beto], []), new Set(), ['bombay']).bloodTypes).toEqual([]);
});

test('does not add the blood type of someone it is not going to update', () => {
  const items = reviewItems([received({ bloodTypeCode: 'RARO' })], [ana]);

  expect(importPlan(items, new Set(), ['O+']).bloodTypes).toEqual([]);
});
