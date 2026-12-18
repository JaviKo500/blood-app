export interface PersonModel {
   id: string;
   bloodTypeCode: string;
   name: string;
   lastName: string;
   dni: string;
   email?: string;
   phone?: string;
   createdAt?: string;
   updatedAt?: string;
}

export type NewPersonModel = Omit<PersonModel, 'id' | 'createdAt' | 'updatedAt'>;

/**
 * Why a 10-digit cédula cannot be a real one, in words for the person; empty when it can.
 * Ecuador's rule: a province from 01 to 24 (30 for those registered abroad), a third digit under
 * 6, and a last digit that checks the other nine (modulo 10). One wrong key breaks the check.
 */
export const cedulaProblem = (dni: string): string => {
   const digits = dni.trim();
   if (!/^\d{10}$/.test(digits)) return 'La cédula tiene 10 dígitos';
   const province = Number(digits.slice(0, 2));
   if (!((province >= 1 && province <= 24) || province === 30) || Number(digits[2]) > 5) return WRONG_CEDULA;
   const sum = [...digits.slice(0, 9)].reduce((total, digit, index) => {
      const value = Number(digit) * (index % 2 === 0 ? 2 : 1);
      return total + (value > 9 ? value - 9 : value);
   }, 0);
   return (10 - (sum % 10)) % 10 === Number(digits[9]) ? '' : WRONG_CEDULA;
};

const WRONG_CEDULA = 'Revisa la cédula: algún dígito no coincide';

/** A name as it is kept and shown: no spaces around it and single spaces inside. */
export const tidyName = (name: string) => name.trim().replace(/\s+/g, ' ');

/** Lower case and without accents, so "maria" finds "María". */
const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Whether a person answers a search: every word in the name or last name, or digits in the cédula. */
export const matchesPerson = (person: PersonModel, query: string): boolean => {
   const wanted = fold(query);
   if (!wanted) return true;
   const digits = wanted.replace(/\s+/g, '');
   if (/^\d+$/.test(digits)) return person.dni.includes(digits);
   const name = fold(`${person.name} ${person.lastName}`);
   return wanted.split(/\s+/).every(word => name.includes(word));
};
