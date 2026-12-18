import { Component, computed, inject, OnInit, signal } from "@angular/core";
import { FieldTree, form, FormField, submit, validate } from "@angular/forms/signals";
import { KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, View } from "@ng-native/components";
import { NgIcon } from "@ng-native/icons";
import { Accessibility, ColorScheme, Dialogs } from "@ng-native/device";
import { Haptics } from "@ng-native/expo/haptics";
import { UiHost, UiSlot, UiText } from "@ng-native/expo/expo-ui-components";
import { nativePlatform } from "@ng-native/fabric";
import { TabSafeAreaView } from "@ng-native/router";
import { AppBar } from "../../shared/appbar.shared";
import { UiAlertDialog, UiTextButton, type UiButtonColors } from "../../shared/alert-dialog.shared";
import { BloodTypeStore } from "../../blood-type/data/blood-type.store";
import { BLOOD_TYPE_MAX_LENGTH, BloodTypeInUseError, normalizeBloodType } from "../../blood-type/model/blood-type.model";
import { bloodTypeGlyph, spokenBloodType } from "../../person/components/person-list";
import { PersonField } from "../../person/components/person-field";

@Component({
   selector: 'blood-types-screen',
   imports: [
      View, ScrollView, KeyboardAvoidingView, Text, TextInput, Pressable, NgIcon, FormField,
      AppBar, TabSafeAreaView, PersonField, UiHost, UiSlot, UiText, UiAlertDialog, UiTextButton,
   ],
   template:`
      <keyboard-avoiding-view class="flex-1 bg-neutral-100 dark:bg-neutral-950">
         <scroll-view
            contentInsetAdjustmentBehavior="automatic"
            keyboardShouldPersistTaps="handled"
            class="flex-1"
            contentContainerClass="grow gap-8 px-6 pt-4 min-pb-safe-8 w-full max-w-2xl self-center"
         >
            <view class="gap-2">
               <text accessibilityRole="header"
                  class="px-4 text-xs font-medium uppercase tracking-wide text-ink-muted dark:text-neutral-300">
                  Agregar un tipo
               </text>
               <view class="gap-3 rounded-xl bg-white p-4 shadow-lg shadow-slate-900/5
                            dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
                  <person-field icon="lucideDroplet" label="Nuevo tipo" [focused]="focused()" [error]="errorOf(newType.code)">
                     <text-input
                        [formField]="newType.code"
                        accessibilityLabel="Nuevo tipo de sangre"
                        placeholder="Ej. BOMBAY"
                        autoCapitalize="characters"
                        [autoCorrect]="false"
                        returnKeyType="done"
                        (submitEditing)="add()"
                        (focus)="focused.set(true)"
                        (blur)="focused.set(false)"
                        [placeholderTextColor]="placeholderColor()"
                        [selectionColor]="caretColor()"
                        [hitSlop]="fieldSlop"
                        class="px-0 py-1 text-base text-black dark:text-neutral-50"
                     />
                  </person-field>
                  <pressable
                     accessibilityRole="button"
                     [disabled]="newType().submitting()"
                     (press)="add()"
                     class="min-h-13 items-center justify-center rounded-full bg-brand px-6 transition-colors hover:bg-brand-pressed"
                  >
                     <text class="text-base font-medium text-white">Agregar</text>
                  </pressable>
               </view>
               <text class="px-4 text-sm text-ink-muted dark:text-neutral-300">
                  Hasta {{ maxLength }} caracteres. Aparecerá junto a los demás al registrar una persona.
               </text>
            </view>

            <view class="gap-2">
               <text accessibilityRole="header"
                  class="px-4 text-xs font-medium uppercase tracking-wide text-ink-muted dark:text-neutral-300">
                  Tus tipos
               </text>
               @if (store.custom().length) {
                  <view class="overflow-hidden rounded-xl bg-white shadow-lg shadow-slate-900/5
                               dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
                     @for (type of store.custom(); track type.code) {
                        <view class="min-h-14 flex-row items-center gap-3 py-1 pl-4 pr-2">
                           <text [accessibilityLabel]="spoken(type.code)"
                              class="flex-1 text-xl font-semibold text-red-700 dark:text-red-300">{{ glyph(type.code) }}</text>
                           <pressable
                              accessibilityRole="button"
                              [accessibilityLabel]="'Borrar tipo ' + type.code"
                              (press)="confirmRemove(type.code)"
                              class="size-11 android:size-12 items-center justify-center rounded-full transition-colors
                                     hover:bg-black/5 dark:hover:bg-white/10"
                           >
                              <ng-icon name="lucideTrash2" [size]="18" class="text-brand dark:text-brand-light" />
                           </pressable>
                        </view>
                     }
                  </view>
               } @else {
                  <text class="px-4 text-base text-ink-muted dark:text-neutral-300">Todavía no has agregado ninguno.</text>
               }
               @if (notice(); as message) {
                  <view class="flex-row items-center gap-1.5 px-4">
                     <ng-icon name="lucideCircleAlert" [size]="14" class="text-brand dark:text-brand-light" />
                     <text accessibilityRole="alert" class="flex-1 text-sm text-brand dark:text-brand-light">{{ message }}</text>
                  </view>
               }
            </view>

            <view class="gap-2">
               <text accessibilityRole="header"
                  class="px-4 text-xs font-medium uppercase tracking-wide text-ink-muted dark:text-neutral-300">
                  Estándar
               </text>
               <view class="flex-row flex-wrap gap-2 rounded-xl bg-white p-4 shadow-lg shadow-slate-900/5
                            dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
                  @for (type of store.standard(); track type.code) {
                     <view class="min-h-11 min-w-16 items-center justify-center rounded-xl bg-control px-3 dark:bg-neutral-800">
                        <text [accessibilityLabel]="spoken(type.code)"
                           class="text-lg font-semibold text-black dark:text-neutral-50">{{ glyph(type.code) }}</text>
                     </view>
                  }
               </view>
               <text class="px-4 text-sm text-ink-muted dark:text-neutral-300">Los tipos estándar no se pueden borrar.</text>
            </view>

            @if (android) {
               <tab-safe-area-view [edges]="['bottom']" />
            }
            @if (removing(); as code) {
               <!-- Android's confirmation: Material 3's dialog, in the brand's palette. iOS keeps
                    its own alert, from Dialogs.confirm. -->
               <ui-host
                  [matchContents]="true"
                  [attr.colorScheme]="scheme.current()"
                  [attr.seedColor]="brandSeed"
               >
                  <ui-alert (dismiss)="removing.set(null)">
                     <ui-slot name="title"><ui-text [text]="removeTitle(code)" /></ui-slot>
                     <ui-slot name="text"><ui-text [text]="removeMessage" /></ui-slot>
                     <ui-slot name="confirmButton">
                        <ui-text-button [colors]="destructiveButton()" (press)="remove(code)">
                           <ui-text text="Borrar" />
                        </ui-text-button>
                     </ui-slot>
                     <ui-slot name="dismissButton">
                        <ui-text-button (press)="removing.set(null)">
                           <ui-text text="Cancelar" />
                        </ui-text-button>
                     </ui-slot>
                  </ui-alert>
               </ui-host>
            }
         </scroll-view>
      </keyboard-avoiding-view>
      <app-bar title="Tipos de sangre" [largeTitle]="false" [tabBarHidden]="true" />
   `,
   host: { style: 'flex: 1' },
})

export class BloodTypesScreen implements OnInit {
   private readonly dialogs = inject(Dialogs);
   private readonly haptics = inject(Haptics);
   private readonly accessibility = inject(Accessibility);
   protected readonly scheme = inject(ColorScheme);
   protected readonly store = inject(BloodTypeStore);

   protected readonly android = nativePlatform() === 'android';
   /** The brand crimson (--color-brand in styles.css): Compose derives the dialog's palette from it. */
   protected readonly brandSeed = '#d70032';
   protected readonly maxLength = BLOOD_TYPE_MAX_LENGTH;

   protected readonly data = signal({ code: '' });
   protected readonly newType = form(this.data, path => {
      validate(path.code, ({ value }) => {
         const message = this.store.problemWith(value());
         return message ? { kind: 'bloodType', message } : null;
      });
   });

   protected readonly focused = signal(false);
   /** Room above and below the input, so a tap on the field's label lands on the input too. */
   protected readonly fieldSlop = { top: 24, bottom: 8 };
   /** Why the last delete did not happen: the type is still in use. */
   protected readonly notice = signal('');

   protected readonly placeholderColor = computed(() => this.scheme.current() === 'dark' ? '#a3a3a3' : '#6b6b6b');
   protected readonly caretColor = computed(() => this.scheme.current() === 'dark' ? '#ff5c7a' : '#d70032');
   /** The confirming button in the brand's crimson; brand-light where the dialog is dark. */
   protected readonly destructiveButton = computed<UiButtonColors>(() => ({
      contentColor: this.scheme.current() === 'dark' ? '#ff5c7a' : '#d70032',
   }));

   protected readonly glyph = bloodTypeGlyph;
   protected readonly spoken = (code: string) => `Tipo de sangre ${spokenBloodType(code)}`;

   ngOnInit(): void {
      void this.store.load();
   }

   /** The field's error, once the person has left it or tried to add. */
   protected errorOf(field: FieldTree<string>): string {
      const state = field();
      return state.touched() && state.invalid() ? state.errors()[0]?.message ?? '' : '';
   }

   protected async add(): Promise<void> {
      this.notice.set('');
      await submit(this.newType, {
         action: async () => {
            const code = normalizeBloodType(this.data().code);
            await this.store.create(code);
            this.data.set({ code: '' });
            this.newType().reset();
            this.haptics.notify('success');
            this.accessibility.announce(`Tipo ${code} agregado`);
         },
         onInvalid: () => this.haptics.notify('error'),
      });
   }

   /** The custom type Android's Material 3 confirmation is asking about, if it is open. */
   protected readonly removing = signal<string | null>(null);
   protected readonly removeTitle = (code: string) => `¿Borrar el tipo ${code}?`;
   protected readonly removeMessage = 'Dejará de aparecer al registrar una persona.';

   protected async confirmRemove(code: string): Promise<void> {
      this.notice.set('');
      if (this.android) {
         // The system's AlertDialog on Android is AppCompat's, which predates Material 3.
         this.removing.set(code);
         return;
      }
      const sure = await this.dialogs.confirm(this.removeTitle(code), {
         message: this.removeMessage,
         confirm: 'Borrar',
         cancel: 'Cancelar',
         destructive: true,
      });
      if (sure) await this.remove(code);
   }

   protected async remove(code: string): Promise<void> {
      this.removing.set(null);
      try {
         await this.store.remove(code);
         this.accessibility.announce(`Tipo ${code} borrado`);
      } catch (error) {
         if (error instanceof BloodTypeInUseError) {
            this.notice.set(`${code}: ${error.message}`);
         } else {
            console.error('BloodTypesScreen.remove', error);
            this.notice.set(`No se pudo borrar ${code}. Inténtalo de nuevo.`);
         }
         this.haptics.notify('error');
         this.accessibility.announce(this.notice());
      }
   }
}
