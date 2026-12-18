import { BloodType } from "../model/blood-type.model";

export abstract class BloodTypeRepository {
   /** The standard types in their own order, then the custom ones, oldest first. */
   abstract list(): Promise<BloodType[]>;
   /** Adds a custom type. The code arrives normalized. */
   abstract create(code: string): Promise<BloodType>;
   /** Removes a custom type; rejects with BloodTypeInUseError while a person has it. */
   abstract remove(code: string): Promise<void>;
}
