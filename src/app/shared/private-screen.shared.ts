import { DestroyRef, inject, Injectable } from "@angular/core";
import { ScreenCapture } from "@ng-native/expo/screen-capture";
import { nativePlatform } from "@ng-native/fabric";

/**
 * Keeps the screens that show a cédula in full, the Ficha and the QR codes, out of screenshots,
 * screen recordings and the recent apps' thumbnail. Counted, because a code is opened over a
 * Ficha: closing the code must not uncover the Ficha under it.
 */
@Injectable({ providedIn: 'root' })
export class PrivateScreens {
   private readonly capture = inject(ScreenCapture);
   private readonly ios = nativePlatform() === 'ios';
   private open = 0;

   /** Returns what to call when the screen closes. */
   hold(): () => void {
      if (++this.open === 1) {
         void this.capture.prevent(KEY).catch(report);
         // Android hides a protected window in recents by itself; iOS has to be asked to veil it.
         if (this.ios) void this.capture.protectAppSwitcher().catch(report);
      }
      let held = true;
      return () => {
         if (!held) return;
         held = false;
         if (--this.open > 0) return;
         void this.capture.allow(KEY).catch(report);
         if (this.ios) void this.capture.unprotectAppSwitcher().catch(report);
      };
   }
}

/**
 * Called from a screen's constructor: private for as long as the screen is open. A build made
 * before the module was installed has none of it, and the screen works as before.
 */
export function privateScreen(): void {
   inject(DestroyRef).onDestroy(inject(PrivateScreens).hold());
}

const KEY = 'private-screen';
const report = (error: unknown) => console.error('PrivateScreens', error);
