import { Injectable, signal } from "@angular/core";
import { TransferPerson } from "../model/transfer.model";

/**
 * What one screen of a transfer leaves for the next: a list of people does not fit in a url.
 * Nothing here is saved; it lasts as long as the app is open.
 */
@Injectable({ providedIn: 'root' })
export class TransferSession {
   /** The ids chosen in "Compartir personas", for the screen that draws their codes. */
   readonly sharing = signal<readonly string[]>([]);
   /** The people a scan read, for the review that saves them. */
   readonly received = signal<readonly TransferPerson[]>([]);
}
