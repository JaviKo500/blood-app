import { Component, computed, inject, input, output } from "@angular/core";
import { ColorScheme } from "@ng-native/device";
import { UiHost, UiSlot, UiText } from "@ng-native/expo/expo-ui-components";
import { UiAlertDialog, UiTextButton, type UiButtonColors } from "./alert-dialog.shared";

/**
 * Android's confirmation of something that cannot be undone: Material 3's dialog in the brand's
 * palette, with the confirming button in crimson. iOS asks with its own alert, from
 * Dialogs.confirm, so this draws nothing until `open` is set, which only Android does.
 */
@Component({
   selector: 'confirm-dialog',
   imports: [UiHost, UiSlot, UiText, UiAlertDialog, UiTextButton],
   template: `
      @if (open()) {
         <ui-host
            [matchContents]="true"
            [attr.colorScheme]="scheme.current()"
            [attr.seedColor]="brandSeed"
         >
            <ui-alert (dismiss)="dismissed.emit()">
               <ui-slot name="title"><ui-text [text]="title()" /></ui-slot>
               <ui-slot name="text"><ui-text [text]="message()" /></ui-slot>
               <ui-slot name="confirmButton">
                  <ui-text-button [colors]="destructiveButton()" (press)="confirmed.emit()">
                     <ui-text [text]="confirm()" />
                  </ui-text-button>
               </ui-slot>
               <ui-slot name="dismissButton">
                  <ui-text-button (press)="dismissed.emit()">
                     <ui-text [text]="cancel()" />
                  </ui-text-button>
               </ui-slot>
            </ui-alert>
         </ui-host>
      }
   `,
})
export class ConfirmDialog {
   protected readonly scheme = inject(ColorScheme);
   /** The brand crimson (--color-brand in styles.css): Compose derives the dialog's palette from it. */
   protected readonly brandSeed = '#d70032';

   readonly open = input(false);
   readonly title = input.required<string>();
   readonly message = input('');
   readonly confirm = input.required<string>();
   readonly cancel = input('Cancelar');

   readonly confirmed = output<void>();
   /** Cancel, Back, or a tap outside the dialog. */
   readonly dismissed = output<void>();

   /** The confirming button in the brand's crimson; brand-light where the dialog is dark. */
   protected readonly destructiveButton = computed<UiButtonColors>(() => ({
      contentColor: this.scheme.current() === 'dark' ? '#ff5c7a' : '#d70032',
   }));
}
