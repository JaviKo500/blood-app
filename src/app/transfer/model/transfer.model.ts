import { NewPersonModel, PersonModel } from "../../person/model/person.model";

/** A person as it travels in a code: no id and no dates, which belong to each phone. */
export type TransferPerson = NewPersonModel;

/** One QR code of a set: the codes of a set share `set`, and `page` counts from 1. */
export interface TransferPage {
   set: string;
   page: number;
   total: number;
   persons: TransferPerson[];
}

/** A field that differs between the person received and the one this phone has. */
export interface TransferChange {
   label: string;
   /** What this phone has now, in words for the person; 'vacío' when it has nothing. */
   mine: string;
   theirs: string;
}

/**
 * A received person against this phone's own: `new` when no one here has that cédula, `same` when
 * the one who does has the same data, and `different` when the data differs.
 */
export interface TransferItem {
   person: TransferPerson;
   status: 'new' | 'same' | 'different';
   existing?: PersonModel;
   changes: TransferChange[];
}

/** What an import writes, all of it or none. */
export interface ImportPlan {
   create: NewPersonModel[];
   update: { id: string; changes: NewPersonModel }[];
   /** Blood types the persons above have and this phone does not: added as custom types. */
   bloodTypes: string[];
}

/** Why a scanned code was not taken, in words for the person. */
export class TransferError extends Error {
   constructor(readonly kind: 'foreign' | 'newer' | 'damaged', message: string) {
      super(message);
      this.name = 'TransferError';
   }
}
