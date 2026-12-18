import { PersonModel } from "../../person/model/person.model";
import { ImportPlan, TransferChange, TransferItem, TransferPerson } from "../model/transfer.model";

const FIELDS: readonly { key: keyof TransferPerson; label: string }[] = [
   { key: 'bloodTypeCode', label: 'Tipo de sangre' },
   { key: 'name', label: 'Nombre' },
   { key: 'lastName', label: 'Apellido' },
   { key: 'phone', label: 'Teléfono' },
   { key: 'email', label: 'Correo' },
];

const text = (value: string | undefined) => (value ?? '').trim();
/** An email is the same whatever its case, as the database compares it. */
const comparable = (key: keyof TransferPerson, value: string | undefined) =>
   key === 'email' ? text(value).toLowerCase() : text(value);

/**
 * Each received person against the ones this phone has, matched by cédula. A cédula that comes
 * twice in one set counts once, as it was read last.
 */
export function reviewItems(received: readonly TransferPerson[], mine: readonly PersonModel[]): TransferItem[] {
   const byDni = new Map(mine.map(person => [person.dni.trim(), person]));
   const unique = new Map<string, TransferPerson>();
   for (const person of received) unique.set(person.dni.trim(), person);

   return [...unique.values()].map(person => {
      const existing = byDni.get(person.dni.trim());
      if (!existing) return { person, status: 'new', changes: [] };
      const changes: TransferChange[] = FIELDS
         .filter(({ key }) => comparable(key, person[key]) !== comparable(key, existing[key]))
         .map(({ key, label }) => ({ label, mine: text(existing[key]) || 'vacío', theirs: text(person[key]) || 'vacío' }));
      return { person, existing, status: changes.length ? 'different' : 'same', changes };
   });
}

/**
 * What to write: every new person, and of the ones this phone already has, only those whose
 * cédula is in `updating`.
 */
export function importPlan(
   items: readonly TransferItem[],
   updating: ReadonlySet<string>,
   knownBloodTypes: readonly string[],
): ImportPlan {
   const create = items.filter(item => item.status === 'new').map(item => item.person);
   const update = items
      .filter(item => item.status === 'different' && item.existing && updating.has(item.person.dni))
      .map(item => ({ id: item.existing!.id, changes: item.person }));

   const known = new Set(knownBloodTypes.map(code => code.toUpperCase()));
   const bloodTypes = [...new Set([...create, ...update.map(u => u.changes)].map(person => person.bloodTypeCode))]
      .filter(code => !known.has(code.toUpperCase()));

   return { create, update, bloodTypes };
}
