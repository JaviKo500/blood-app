import { NewPersonModel, PersonModel } from "../model/person.model";
import { ImportPlan } from "../../transfer/model/transfer.model";

export abstract class PersonRepository {
   abstract list(): Promise<PersonModel[]>;
   abstract get(id: string): Promise<PersonModel | null>;
   abstract create(input: NewPersonModel): Promise<PersonModel>;
   abstract update(id: string, changes: Partial<NewPersonModel>): Promise<PersonModel>;
   abstract remove(id: string): Promise<void>;
   /** Removes every person. */
   abstract removeAll(): Promise<void>;
   /** Writes a whole import, with the blood types it needs, or nothing of it if any part fails. */
   abstract importMany(plan: ImportPlan): Promise<void>;
}