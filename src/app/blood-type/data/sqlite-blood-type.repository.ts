import { Injectable } from '@angular/core';

import { bloodDatabase } from "../../core/data/app.database";
import { BloodType, BloodTypeInUseError } from "../model/blood-type.model";
import { BloodTypeRepository } from "./blood-type.repository";

interface BloodTypeRow {
   code: string;
   is_custom: number;
   created_at: string;
}

const toModel = (row: BloodTypeRow): BloodType => ({
   code: row.code,
   custom: row.is_custom === 1,
   createdAt: row.created_at,
});

@Injectable()
export class SqliteBloodTypeRepository extends BloodTypeRepository {

   async list(): Promise<BloodType[]> {
      const db = await bloodDatabase.ready();
      // rowid is the order of insertion: the seed's order for the standard ones, age for the rest.
      const rows = await db.getAllAsync<BloodTypeRow>(
         'SELECT * FROM blood_type ORDER BY is_custom, rowid'
      );
      return rows.map(toModel);
   }

   async create(code: string): Promise<BloodType> {
      const db = await bloodDatabase.ready();
      await db.runAsync( 'INSERT INTO blood_type (code, is_custom) VALUES (?, 1)', code );
      const row = await db.getFirstAsync<BloodTypeRow>( 'SELECT * FROM blood_type WHERE code = ?', code );
      if ( !row ) throw new Error('No se creó ese tipo de sangre');
      return toModel(row);
   }

   async remove(code: string): Promise<void> {
      const db = await bloodDatabase.ready();
      const used = await db.getFirstAsync<{ persons: number }>(
         'SELECT COUNT(*) AS persons FROM person WHERE blood_type_code = ?', code
      );
      if ( used && used.persons > 0 ) throw new BloodTypeInUseError(used.persons);
      // is_custom = 1: a standard type is never deleted, whoever asks.
      await db.runAsync( 'DELETE FROM blood_type WHERE code = ? AND is_custom = 1', code );
   }

   async removeAllCustom(): Promise<void> {
      const db = await bloodDatabase.ready();
      await db.runAsync(
         'DELETE FROM blood_type WHERE is_custom = 1 AND code NOT IN (SELECT blood_type_code FROM person)'
      );
   }
}
