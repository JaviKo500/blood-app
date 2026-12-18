import { computed, effect, inject, Injectable, signal, untracked, type WritableSignal } from "@angular/core";
import { AppState, type AppStatus } from "@ng-native/device";
import { Storage } from "@ng-native/expo/async-storage";
import { Biometrics } from "@ng-native/expo/biometrics";
import { LockChange, NO_SCREEN_LOCK, RELOCK_MS } from "../model/lock.model";

/**
 * Who may see the app: the two privacy choices from Ajustes, and whether the person holding the
 * phone has proved to be its owner, with the fingerprint, the face or the phone's own code.
 *
 * Both choices are off until the user turns them on: the blood type has to be readable in a
 * hurry, and a phone with no screen lock has nothing to ask for.
 */
@Injectable({ providedIn: 'root' })
export class LockStore {
   private readonly storage = inject(Storage);
   private readonly biometrics = inject(Biometrics);
   private readonly appState = inject(AppState);

   private readonly _atOpen = this.storage.signal('lock.open', false);
   private readonly _forActions = this.storage.signal('lock.actions', false);
   /** Whether the stored choices were read back. Until then nobody knows if the app is locked. */
   private readonly _restored = signal(false);
   private readonly _unlocked = signal(false);
   /** In the background with the lock on: covered already, so coming back never shows a frame of data. */
   private readonly _hidden = signal(false);
   private readonly _asking = signal(false);

   /** When the app went to the background, and whether a prompt of ours was open as it did. */
   private leftAt: number | null = null;
   private leftAsking = false;

   /** Ask who it is when the app opens, and when it comes back after a while. */
   readonly atOpen = this._atOpen.asReadonly();
   /** Ask who it is before showing a QR code or deleting. */
   readonly forActions = this._forActions.asReadonly();
   /** The system prompt is open. */
   readonly asking = this._asking.asReadonly();

   /** Waiting for the owner: the cover offers to unlock. */
   readonly needsUnlock = computed(() => this._restored() && this._atOpen() && !this._unlocked());
   /** The app's content must not be seen right now. */
   readonly locked = computed(() => !this._restored() || this.needsUnlock() || (this._atOpen() && this._hidden()));

   constructor() {
      effect(() => {
         if (!this.storage.ready()) return;
         untracked(() => this.restore());
      });
      effect(() => {
         const status = this.appState.current();
         untracked(() => this.moved(status));
      });
   }

   /** Shows the system prompt and opens the app if the owner passes it. */
   async unlock(): Promise<void> {
      if (this._asking() || !this.needsUnlock()) return;
      // A phone left without any screen lock cannot be asked. Opening is the lesser harm: taking
      // the lock off the phone needs its code, and the data here has no other copy.
      if (await this.ask('Desbloquea Tipo+') !== 'failed') this._unlocked.set(true);
   }

   /**
    * Before a QR code is shown or something is deleted: whether to go on. Always true while
    * "forActions" is off.
    */
   async confirm(message: string): Promise<boolean> {
      if (!this._forActions()) return true;
      return await this.ask(message) !== 'failed';
   }

   setAtOpen(on: boolean): Promise<LockChange> {
      return this.change(this._atOpen, on, on ? 'Activa el bloqueo de Tipo+' : 'Desactiva el bloqueo de Tipo+');
   }

   setForActions(on: boolean): Promise<LockChange> {
      return this.change(this._forActions, on, on ? 'Activa la protección de Tipo+' : 'Desactiva la protección de Tipo+');
   }

   /** Either way the owner proves it first: turning a lock off is what a thief would do. */
   private async change(setting: WritableSignal<boolean>, on: boolean, message: string): Promise<LockChange> {
      const answer = await this.ask(message);
      if (answer === 'failed') return 'cancelled';
      // Nothing to turn on, but a lock set before the phone lost its own can still be taken off.
      if (answer === 'no-screen-lock' && on) return 'no-screen-lock';
      this._unlocked.set(true);
      setting.set(on);
      return 'changed';
   }

   private async ask(message: string): Promise<'passed' | 'failed' | 'no-screen-lock'> {
      this._asking.set(true);
      try {
         const result = await this.biometrics.authenticate(message, { cancelLabel: 'Cancelar' });
         if (result.success) return 'passed';
         return NO_SCREEN_LOCK.has(result.error) ? 'no-screen-lock' : 'failed';
      } catch (error) {
         console.error('LockStore.ask', error);
         return 'failed';
      } finally {
         this._asking.set(false);
      }
   }

   /** The choices are back from the disk: ask at once if the app opens locked. */
   private restore(): void {
      if (this._restored()) return;
      this._restored.set(true);
      void this.unlock();
   }

   private moved(status: AppStatus): void {
      if (status === 'background') {
         if (this.leftAt === null) {
            this.leftAt = Date.now();
            this.leftAsking = this._asking();
         }
         this._hidden.set(true);
         return;
      }
      // "inactive" is the app switcher, a call or the system prompt itself: nothing to decide yet.
      if (status !== 'active' || this.leftAt === null) return;
      const away = Date.now() - this.leftAt;
      const wasAsking = this.leftAsking;
      this.leftAt = null;
      this.leftAsking = false;
      this._hidden.set(false);
      // On some Android phones the code screen is another activity: the app comes back from its
      // own prompt, and asking again here would never let the user cancel.
      if (wasAsking) return;
      if (away >= RELOCK_MS) this._unlocked.set(false);
      void this.unlock();
   }
}
