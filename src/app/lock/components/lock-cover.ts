import { Component, DestroyRef, inject } from "@angular/core";
import { Pressable, Text, View } from "@ng-native/components";
import { HardwareBack } from "@ng-native/device";
import { NgIcon } from "@ng-native/icons";
import { LockStore } from "../data/lock.store";

/**
 * What stands over the whole app while it is locked. It covers rather than replaces: the screens
 * under it keep their place and a form its unsaved text, for when the owner comes back.
 */
@Component({
   selector: 'lock-cover',
   imports: [View, Text, Pressable, NgIcon],
   template: `
      <!-- Empty while the stored choices are read, or in the background: only a cover. -->
      <view accessibilityViewIsModal class="flex-1 items-center justify-center gap-6 bg-neutral-100 px-8 dark:bg-neutral-950">
      @if (lock.needsUnlock()) {
         <view class="size-16 items-center justify-center rounded-full bg-control dark:bg-neutral-800">
            <ng-icon name="lucideLock" [size]="28" class="text-black dark:text-neutral-50" />
         </view>
         <view class="gap-2">
            <text accessibilityRole="header" class="text-center text-xl font-semibold text-black dark:text-neutral-50">
               Tipo+ está bloqueada
            </text>
            <text class="text-center text-base text-ink-muted dark:text-neutral-300">
               Usa tu huella, tu rostro o el código del teléfono para ver tus datos.
            </text>
         </view>
         <pressable
            accessibilityRole="button"
            [disabled]="lock.asking()"
            [accessibilityState]="{ disabled: lock.asking() }"
            (press)="lock.unlock()"
            class="min-h-13 self-stretch items-center justify-center rounded-full bg-control px-6 transition-colors
                   hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700"
         >
            <text class="text-base font-medium text-black dark:text-neutral-50">Desbloquear</text>
         </pressable>
      }
      </view>
   `,
   host: { class: 'absolute inset-0 z-10' },
})
export class LockCover {
   protected readonly lock = inject(LockStore);

   constructor() {
      // Android's back button would otherwise go back in the screens underneath, unseen.
      inject(DestroyRef).onDestroy(inject(HardwareBack).handle(() => true));
   }
}
