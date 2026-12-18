import { expect, test } from 'vitest';
import { TransferError, type TransferPerson } from '../model/transfer.model.ts';
import { decodePage, encodePages, newSetId, PAGE_BYTES, TransferCollector } from './transfer.codec.ts';
import { qrDrawing } from './qr.ts';

const pablo: TransferPerson = {
  name: 'Pablo Mesias', lastName: 'Gutierrez Urgiles', dni: '0105566038', bloodTypeCode: 'AB-',
  phone: '0991234567', email: 'pablo@example.com',
};
const maria: TransferPerson = { name: 'María José', lastName: 'Ñauta Peña', dni: '0102030405', bloodTypeCode: 'O+' };

const family = (count: number): TransferPerson[] =>
  Array.from({ length: count }, (_, index) => ({ ...pablo, name: `Persona ${index + 1}`, dni: String(1000000000 + index) }));

test('a person comes back from a code exactly as it went in', () => {
  const [page] = encodePages([pablo], 'ab12');

  expect(decodePage(page.text)).toEqual({ set: 'ab12', page: 1, total: 1, persons: [pablo] });
});

test('accents and ñ travel as ASCII, so no scanner has to guess an encoding', () => {
  const [page] = encodePages([maria], 'ab12');

  expect(page.text).toMatch(/^[\x20-\x7e]+$/);
  expect(decodePage(page.text).persons).toEqual([{ ...maria, phone: undefined, email: undefined }]);
});

test('leaves the empty contact out of the code', () => {
  const [page] = encodePages([maria], 'ab12');

  expect(page.text.endsWith('"0102030405","O+"]]')).toBe(true);
});

test('splits many persons into numbered codes, none over the budget', () => {
  const persons = family(20);
  const pages = encodePages(persons, 'ab12');

  expect(pages.length).toBeGreaterThan(1);
  pages.forEach((page, index) => {
    expect(page.text.startsWith(`TIPO+1:ab12:${index + 1}/${pages.length}:`)).toBe(true);
    expect(page.text.length).toBeLessThanOrEqual(PAGE_BYTES + 24);
  });
  expect(pages.flatMap((page) => page.persons)).toEqual(persons);
  expect(pages.flatMap((page) => decodePage(page.text).persons)).toEqual(persons);
});

test('every code of a full page stays a QR a phone reads from a screen', () => {
  for (const page of encodePages(family(20), 'ab12')) {
    // Version 15 is 77 modules a side.
    expect(qrDrawing(page.text).modules).toBeLessThanOrEqual(77);
  }
});

test('a person too long for a code gets a code of its own', () => {
  const long = { ...pablo, name: 'N'.repeat(110), lastName: 'A'.repeat(110), email: `${'e'.repeat(100)}@example.com` };
  const pages = encodePages([pablo, long, maria], 'ab12', 200);

  expect(pages.map((page) => page.persons.length)).toEqual([1, 1, 1]);
});

test('says a code is not from Tipo+', () => {
  expect(() => decodePage('https://example.com')).toThrow(TransferError);
  expect(() => decodePage('https://example.com')).toThrow('Ese código no es de Tipo+.');
});

test('says a code from a newer version needs an update', () => {
  expect(() => decodePage('TIPO+2:ab12:1/1:[]')).toThrow(/Actualiza Tipo\+/);
});

test.each([
  ['a cut text', 'TIPO+1:ab12:1/1:[["Ana","Pérez","01'],
  ['no persons', 'TIPO+1:ab12:1/1:[]'],
  ['a page past the total', 'TIPO+1:ab12:3/2:[["Ana","P","1","A+"]]'],
  ['a person without a cédula', 'TIPO+1:ab12:1/1:[["Ana","P","","A+"]]'],
  ['a person without a name', 'TIPO+1:ab12:1/1:[["","P","1","A+"]]'],
  ['a blood type too long to be one', 'TIPO+1:ab12:1/1:[["Ana","P","1","DEMASIADO"]]'],
  ['a field that is not text', 'TIPO+1:ab12:1/1:[["Ana","P",1,"A+"]]'],
  ['a row that is not a list', 'TIPO+1:ab12:1/1:[{"name":"Ana"}]'],
])('refuses %s', (_, text) => {
  expect(() => decodePage(text)).toThrow(/No se pudo leer ese código/);
});

test('normalizes the blood type it reads', () => {
  expect(decodePage('TIPO+1:ab12:1/1:[["Ana","P","1"," bombay "]]').persons[0].bloodTypeCode).toBe('BOMBAY');
});

test('a set id is four characters a header takes', () => {
  expect(newSetId()).toMatch(/^[a-z0-9]{4}$/);
  expect(newSetId(() => 0.999)).toBe('9999');
});

test('collects the codes of a set in any order and knows when none is missing', () => {
  const pages = encodePages(family(20), 'ab12').map((page) => decodePage(page.text));
  const collector = new TransferCollector();

  expect(collector.add(pages[2])).toBe('added');
  expect(collector.add(pages[2])).toBe('repeated');
  expect(collector.read).toEqual([3]);
  expect(collector.total).toBe(pages.length);

  const rest = pages.filter((_, index) => index !== 2).map((page) => collector.add(page));

  expect(rest.at(-1)).toBe('complete');
  expect(collector.complete).toBe(true);
  expect(collector.persons()).toEqual(family(20));
});

test('does not mix the codes of two sets', () => {
  const collector = new TransferCollector();
  const [first] = encodePages(family(20), 'ab12');
  const [other] = encodePages(family(20), 'zz99');

  collector.add(decodePage(first.text));

  expect(collector.add(decodePage(other.text))).toBe('other-set');
  expect(collector.read).toEqual([1]);
});

test('starts over after a reset', () => {
  const collector = new TransferCollector();
  collector.add(decodePage(encodePages(family(20), 'ab12')[0].text));

  collector.reset();

  expect(collector.total).toBe(0);
  expect(collector.add(decodePage(encodePages([pablo], 'zz99')[0].text))).toBe('complete');
});

test('draws a code as one path with a quiet border', () => {
  const { svg, modules } = qrDrawing('TIPO+1:ab12:1/1:[["Ana","P","1","A+"]]');

  expect(svg).toContain(`viewBox="0 0 ${modules + 8} ${modules + 8}"`);
  expect(svg.match(/<path/g)).toHaveLength(1);
  // The finder pattern's top edge: seven dark modules starting after the border.
  expect(svg).toContain('M4 4h7v1h-7z');
});
