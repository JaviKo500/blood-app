import { computed, inject, Injectable, signal } from "@angular/core";

import { BloodTypeRepository } from "./blood-type.repository";
import { BLOOD_TYPE_MAX_LENGTH, BloodType, normalizeBloodType } from "../model/blood-type.model";

@Injectable( { providedIn: 'root' } )
export class BloodTypeStore {
   private readonly repository = inject( BloodTypeRepository );

   private readonly _types = signal<BloodType[]>([]);
   private readonly _loading = signal<boolean>(false);
   private readonly _error = signal<string | null>(null);

   /** Every type, the standard ones first. */
   readonly types = this._types.asReadonly();
   readonly loading = this._loading.asReadonly();
   readonly error = this._error.asReadonly();
   readonly standard = computed( () => this._types().filter( t => !t.custom ) );
   readonly custom = computed( () => this._types().filter( t => t.custom ) );

   async load(): Promise<void> {
      this._loading.set(true);
      this._error.set(null);

      try {
         this._types.set( await this.repository.list() );
      } catch (error) {
         this._error.set('No se pudieron cargar los tipos de sangre');
         console.error('BloodTypeStore.load', error)
      } finally {
         this._loading.set(false);
      }
   }

   /** Why a code cannot be added, in words for the person; empty when it can. */
   problemWith( code: string ): string {
      const normalized = normalizeBloodType(code);
      if ( !normalized ) return 'Escribe el tipo de sangre';
      if ( normalized.length > BLOOD_TYPE_MAX_LENGTH ) return `Máximo ${BLOOD_TYPE_MAX_LENGTH} caracteres`;
      if ( this._types().some( t => t.code.toUpperCase() === normalized ) ) return 'Ese tipo ya existe';
      return '';
   }

   async create( code: string ): Promise<BloodType> {
      const problem = this.problemWith(code);
      if ( problem ) throw new Error(problem);
      const type = await this.repository.create( normalizeBloodType(code) );
      this._types.update( types => [ ...types, type ] );
      return type;
   }

   async remove( code: string ): Promise<void> {
      await this.repository.remove( code );
      this._types.update( types => types.filter( t => t.code !== code ) );
   }

   async removeAllCustom(): Promise<void> {
      await this.repository.removeAllCustom();
      this._types.set( await this.repository.list() );
   }
}
