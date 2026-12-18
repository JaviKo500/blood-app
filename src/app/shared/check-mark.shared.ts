import { Component, input } from "@angular/core";
import { View } from "@ng-native/components";
import { NgIcon } from "@ng-native/icons";

/**
 * The mark of a row that can be chosen or left out, in "Compartir personas" and in the review of
 * what a scan read. Neither platform has a checkbox control here, so the two lists share this one.
 * It is ink, not crimson: a choice is not where you are, focus or danger. The row around it is the
 * control and carries the role and the state; this only draws them.
 */
@Component({
   selector: 'check-mark',
   imports: [View, NgIcon],
   template: `
      <view [class]="checked()
               ? 'border-black bg-black dark:border-neutral-50 dark:bg-neutral-50'
               : 'border-neutral-400 dark:border-neutral-500'"
         class="size-6 items-center justify-center rounded-md border-2">
         @if (checked()) {
            <ng-icon name="lucideCheck" [size]="16" [strokeWidth]="3" class="text-white dark:text-black" />
         }
      </view>
   `,
})
export class CheckMark {
   readonly checked = input(false);
}
