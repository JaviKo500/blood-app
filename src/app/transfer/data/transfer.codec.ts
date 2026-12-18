import { BLOOD_TYPE_MAX_LENGTH, normalizeBloodType } from "../../blood-type/model/blood-type.model";
import { TransferError, TransferPage, TransferPerson } from "../model/transfer.model";

/**
 * The text of a code: `TIPO+1:<set>:<page>/<total>:<rows>`, where rows is a JSON list of
 * `[name, lastName, dni, bloodType, phone, email]` with the empty tail left out. Everything
 * outside ASCII is written as a JSON escape, so no scanner has to guess an encoding.
 */
const NAME = 'TIPO+';
const VERSION = 1;
const HEADER = /^TIPO\+(\d+):([A-Za-z0-9]{1,12}):(\d{1,3})\/(\d{1,3}):/;

/**
 * The rows of one code, in bytes. With the header it stays inside a version 15 QR at level M
 * (412 bytes): 77 modules a side, which a phone reads from another phone's screen at arm's length.
 */
export const PAGE_BYTES = 380;

/** Longer than any real name, cédula, phone or email: a code that exceeds it was not made here. */
const FIELD_MAX = 120;

const ascii = (json: string) =>
   json.replace(/[\u007f-\uffff]/g, char => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'));

const toRow = (person: TransferPerson): string => {
   const row = [
      person.name.trim(), person.lastName.trim(), person.dni.trim(), person.bloodTypeCode,
      person.phone?.trim() ?? '', person.email?.trim() ?? '',
   ];
   while (row.length > 4 && !row[row.length - 1]) row.pop();
   return ascii(JSON.stringify(row));
};

/** One code to draw: its text, and the persons it carries. */
export interface EncodedPage<T extends TransferPerson = TransferPerson> {
   text: string;
   persons: T[];
}

/**
 * The codes that carry these persons, in order. A person is never split: one too long for a
 * code gets a code of its own, which is only denser.
 */
export function encodePages<T extends TransferPerson>(persons: readonly T[], set: string, pageBytes = PAGE_BYTES): EncodedPage<T>[] {
   const groups: { rows: string[]; persons: T[] }[] = [];
   let size = 0;
   for (const person of persons) {
      const row = toRow(person);
      const current = groups[groups.length - 1];
      if (!current || size + row.length + 1 > pageBytes) {
         groups.push({ rows: [row], persons: [person] });
         size = row.length;
      } else {
         current.rows.push(row);
         current.persons.push(person);
         size += row.length + 1;
      }
   }
   return groups.map((group, index) => ({
      text: `${NAME}${VERSION}:${set}:${index + 1}/${groups.length}:[${group.rows.join(',')}]`,
      persons: group.persons,
   }));
}

/** A short id for a set of codes, so a scanner can tell two sets apart. */
export const newSetId = (random: () => number = Math.random) =>
   Array.from({ length: 4 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(random() * 31)]).join('');

/** Reads the text of one code; throws a TransferError that says why it cannot. */
export function decodePage(text: string): TransferPage {
   const source = text.trim();
   if (!source.startsWith(NAME)) {
      throw new TransferError('foreign', 'Ese código no es de Tipo+.');
   }
   const header = HEADER.exec(source);
   if (!header) throw damaged();
   if (Number(header[1]) > VERSION) {
      throw new TransferError('newer', 'Ese código es de una versión más nueva. Actualiza Tipo+ para leerlo.');
   }
   const page = Number(header[3]);
   const total = Number(header[4]);
   if (page < 1 || total < 1 || page > total) throw damaged();

   let rows: unknown;
   try {
      rows = JSON.parse(source.slice(header[0].length));
   } catch {
      throw damaged();
   }
   if (!Array.isArray(rows) || rows.length === 0) throw damaged();
   return { set: header[2], page, total, persons: rows.map(toPerson) };
}

const damaged = () => new TransferError('damaged', 'No se pudo leer ese código. Acerca el teléfono e inténtalo de nuevo.');

function toPerson(row: unknown): TransferPerson {
   if (!Array.isArray(row) || row.length < 4 || row.length > 6) throw damaged();
   if (row.some(field => typeof field !== 'string' || field.length > FIELD_MAX)) throw damaged();
   const [name, lastName, dni, blood, phone = '', email = ''] = (row as string[]).map(field => field.trim());
   const bloodTypeCode = normalizeBloodType(blood);
   if (!name || !dni || !bloodTypeCode || bloodTypeCode.length > BLOOD_TYPE_MAX_LENGTH) throw damaged();
   return { name, lastName, dni, bloodTypeCode, phone: phone || undefined, email: email || undefined };
}

/** What adding a code to the ones already read did. */
export type CollectResult = 'added' | 'repeated' | 'other-set' | 'complete';

/** The codes of one set as they are read, in any order, until none is missing. */
export class TransferCollector {
   private set: string | null = null;
   private readonly pages = new Map<number, TransferPerson[]>();
   private count = 0;

   /** How many codes the set has; 0 until the first one is read. */
   get total(): number { return this.count; }
   /** The numbers of the codes read so far, in order. */
   get read(): number[] { return [...this.pages.keys()].sort((a, b) => a - b); }
   get complete(): boolean { return this.count > 0 && this.pages.size === this.count; }

   add(page: TransferPage): CollectResult {
      if (this.set !== null && (page.set !== this.set || page.total !== this.count)) return 'other-set';
      if (this.pages.has(page.page)) return 'repeated';
      this.set = page.set;
      this.count = page.total;
      this.pages.set(page.page, page.persons);
      return this.complete ? 'complete' : 'added';
   }

   /** Every person read, in the order of the codes. */
   persons(): TransferPerson[] {
      return this.read.flatMap(page => this.pages.get(page)!);
   }

   reset(): void {
      this.set = null;
      this.count = 0;
      this.pages.clear();
   }
}
