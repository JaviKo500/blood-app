export interface BloodType {
   code: string;
   /** Added by the user from Ajustes; the eight standard types are not, and cannot be deleted. */
   custom: boolean;
   createdAt?: string;
}

/** The longest code that still fits a tile of the list and a cell of the person form. */
export const BLOOD_TYPE_MAX_LENGTH = 6;

/** A code as it is stored: no spaces around it, single spaces inside, upper case. */
export const normalizeBloodType = (code: string) => code.trim().replace(/\s+/g, ' ').toUpperCase();

/** A custom type that people still have: it stays until they are given another one. */
export class BloodTypeInUseError extends Error {
   constructor(readonly persons: number) {
      super(persons === 1
         ? 'Lo usa 1 persona. Cámbiale el tipo antes de borrarlo.'
         : `Lo usan ${persons} personas. Cámbiales el tipo antes de borrarlo.`);
      this.name = 'BloodTypeInUseError';
   }
}
