import { Component, computed, inject, OnInit, signal } from "@angular/core";
import { Text, View, Pressable, ScrollView, Switch } from "@ng-native/components";
import { AppBar } from "../../shared/appbar.shared";
import { NativeNavigation, TabSafeAreaView } from "@ng-native/router";
import { Accessibility, ColorScheme, Dialogs } from "@ng-native/device";
import { Haptics } from "@ng-native/expo/haptics";
import { PersonStore } from "../../person/data/person.store";
import { nativePlatform } from "@ng-native/fabric";
import {
   UiHost,
   UiPicker,
   UiSegmentedButton,
   UiSingleChoiceSegmentedButtonRow,
   UiSlot,
   UiText,
   type UiModifier,
   type UiPickerOption,
} from "@ng-native/expo/expo-ui-components";
import { ThemePreference } from "../../shared/theme.shared";
import { UiAlertDialog, UiTextButton, type UiButtonColors } from "../../shared/alert-dialog.shared";
import { NgIcon } from "@ng-native/icons";
import { BloodTypeStore } from "../../blood-type/data/blood-type.store";
import { LockStore } from "../../lock/data/lock.store";
import { LockChange, NO_SCREEN_LOCK_MESSAGE, NO_SCREEN_LOCK_TITLE } from "../../lock/model/lock.model";
import app from "../../../../app.json";

@Component({
   selector: 'settings-screen',
   imports: [
      AppBar, View, ScrollView, Text, Pressable, Switch, NgIcon,
      UiHost, UiPicker, UiSingleChoiceSegmentedButtonRow, UiSegmentedButton, UiSlot, UiText,
      UiAlertDialog, UiTextButton, TabSafeAreaView,
   ],
   template:`
      <scroll-view
         contentInsetAdjustmentBehavior="automatic"
         class="flex-1 bg-neutral-100 dark:bg-neutral-950"
         contentContainerClass="grow gap-8 px-6 pt-4 min-pb-safe-8 w-full max-w-2xl self-center"
      >
         <view class="gap-2">
            <text accessibilityRole="header"
               class="px-4 text-xs font-medium uppercase tracking-wide text-ink-muted dark:text-neutral-300">
               Apariencia
            </text>
            <view class="rounded-xl bg-white p-3 shadow-lg shadow-slate-900/5
                         dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
               <!-- The platform's own segmented control: UISegmentedControl on iOS, Material's
                    segmented buttons on Android. It announces itself and its selection.
                    colorScheme: Compose follows the device, not a theme the app forced.
                    seedColor: without it Android takes its palette from the wallpaper (Material
                    You); seeded with the brand, the selected segment is a pale brand tone. -->
               <ui-host
                  [matchContents]="{ vertical: true }"
                  [attr.colorScheme]="scheme.current()"
                  [attr.seedColor]="android ? brandSeed : null"
               >
                  @if (android) {
                     <!-- Drawn here rather than by ui-picker, whose row takes no modifiers and
                          stops short of the card's width. -->
                     <ui-single-choice-segmented-button-row [modifiers]="fullWidth">
                        @for (option of themes; track option.value) {
                           <ui-segmented-button
                              [selected]="option.value === picked()"
                              [modifiers]="equalShare"
                              (press)="chooseTheme(option.value)"
                           >
                              <ui-slot name="label"><ui-text [text]="option.label" /></ui-slot>
                           </ui-segmented-button>
                        }
                     </ui-single-choice-segmented-button-row>
                  } @else {
                     <ui-picker
                        label="Tema"
                        pickerStyle="segmented"
                        [options]="themes"
                        [value]="picked()"
                        (valueChange)="chooseTheme($event)"
                     />
                  }
               </ui-host>
            </view>
         </view>
         <!-- No header: it would only repeat the one row's label. -->
         <view class="gap-2">
            <view class="overflow-hidden rounded-xl bg-white shadow-lg shadow-slate-900/5
                         dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
               <pressable accessibilityRole="button"
                  [accessibilityLabel]="bloodTypesLabel()"
                  accessibilityHint="Abre la lista para agregar o borrar tipos propios"
                  (press)="openBloodTypes()"
                  class="min-h-14 flex-row items-center gap-3 px-4 py-2 transition-colors
                         hover:bg-neutral-100 dark:hover:bg-neutral-800">
                  <view class="size-8 items-center justify-center rounded-md bg-control dark:bg-neutral-800">
                     <ng-icon name="lucideDroplet" [size]="18" class="text-black dark:text-neutral-50" />
                  </view>
                  <text class="flex-1 text-base text-black dark:text-neutral-50">Tipos de sangre</text>
                  @if (customCount(); as count) {
                     <text class="text-base tabular-nums text-ink-muted dark:text-neutral-300">{{ count }}</text>
                  }
                  <ng-icon name="lucideChevronRight" [size]="18" class="text-ink-muted dark:text-neutral-300" />
               </pressable>
            </view>
            <text class="px-4 text-sm text-ink-muted dark:text-neutral-300">
               Agrega tipos poco comunes además de los ocho estándar.
            </text>
         </view>
         <view class="gap-2">
            <text accessibilityRole="header"
               class="px-4 text-xs font-medium uppercase tracking-wide text-ink-muted dark:text-neutral-300">
               Copiar a otro teléfono
            </text>
            <view class="overflow-hidden rounded-xl bg-white shadow-lg shadow-slate-900/5
                         dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
               <pressable accessibilityRole="button"
                  accessibilityHint="Elige personas y muestra sus códigos QR"
                  (press)="openShare()"
                  class="min-h-14 flex-row items-center gap-3 px-4 py-2 transition-colors
                         hover:bg-neutral-100 dark:hover:bg-neutral-800">
                  <view class="size-8 items-center justify-center rounded-md bg-control dark:bg-neutral-800">
                     <ng-icon name="lucideQrCode" [size]="18" class="text-black dark:text-neutral-50" />
                  </view>
                  <text class="flex-1 text-base text-black dark:text-neutral-50">Compartir personas</text>
                  <ng-icon name="lucideChevronRight" [size]="18" class="text-ink-muted dark:text-neutral-300" />
               </pressable>
               <view class="ml-15 h-hairline bg-neutral-200 dark:bg-neutral-800"></view>
               <pressable accessibilityRole="button"
                  accessibilityHint="Abre la cámara para leer los códigos QR de otro teléfono"
                  (press)="openScan()"
                  class="min-h-14 flex-row items-center gap-3 px-4 py-2 transition-colors
                         hover:bg-neutral-100 dark:hover:bg-neutral-800">
                  <view class="size-8 items-center justify-center rounded-md bg-control dark:bg-neutral-800">
                     <ng-icon name="lucideScanLine" [size]="18" class="text-black dark:text-neutral-50" />
                  </view>
                  <text class="flex-1 text-base text-black dark:text-neutral-50">Escanear códigos</text>
                  <ng-icon name="lucideChevronRight" [size]="18" class="text-ink-muted dark:text-neutral-300" />
               </pressable>
            </view>
            <text class="px-4 text-sm text-ink-muted dark:text-neutral-300">
               Un teléfono muestra códigos QR y el otro los lee con la cámara. Sin internet.
            </text>
         </view>
         <view class="gap-2">
            <text accessibilityRole="header"
               class="px-4 text-xs font-medium uppercase tracking-wide text-ink-muted dark:text-neutral-300">
               Datos y privacidad
            </text>
            <view class="overflow-hidden rounded-xl bg-white shadow-lg shadow-slate-900/5
                         dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
               <view class="min-h-14 flex-row items-center gap-3 px-4 py-2">
                  <view class="size-8 items-center justify-center rounded-md bg-control dark:bg-neutral-800">
                     <ng-icon name="lucideLock" [size]="18" class="text-black dark:text-neutral-50" />
                  </view>
                  <text class="flex-1 text-base text-black dark:text-neutral-50">Bloquear al abrir</text>
                  <switch
                     accessibilityLabel="Bloquear al abrir"
                     accessibilityHint="Pide tu huella, tu rostro o el código del teléfono para abrir la app"
                     [checked]="lock.atOpen()"
                     (checkedChange)="setLockAtOpen($event)"
                  />
               </view>
               <view class="ml-15 h-hairline bg-neutral-200 dark:bg-neutral-800"></view>
               <view class="min-h-14 flex-row items-center gap-3 px-4 py-2">
                  <view class="size-8 items-center justify-center rounded-md bg-control dark:bg-neutral-800">
                     <ng-icon name="lucideShieldCheck" [size]="18" class="text-black dark:text-neutral-50" />
                  </view>
                  <text class="flex-1 text-base text-black dark:text-neutral-50">Proteger compartir y borrar</text>
                  <switch
                     accessibilityLabel="Proteger compartir y borrar"
                     accessibilityHint="Pide tu huella, tu rostro o el código del teléfono antes de mostrar un código QR o de borrar"
                     [checked]="lock.forActions()"
                     (checkedChange)="setLockForActions($event)"
                  />
               </view>
            </view>
            <text class="px-4 pb-4 text-sm text-ink-muted dark:text-neutral-300">
               Con tu huella, tu rostro o el código del teléfono. Al abrir, se pide de nuevo tras un minuto fuera de la app. La ficha y los códigos QR no salen en capturas de pantalla.
            </text>
            <view class="overflow-hidden rounded-xl bg-white shadow-lg shadow-slate-900/5
                         dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
               <!-- Fila destructiva -->
               <pressable accessibilityRole="button"
                  accessibilityHint="Pide confirmación y borra para siempre las personas y tus tipos de sangre propios"
                  (press)="confirmDeleteAll()"
                  class="min-h-14 flex-row items-center gap-3 px-4 py-2 transition-colors
                         hover:bg-neutral-100 dark:hover:bg-neutral-800">
                  <view class="size-8 items-center justify-center rounded-md bg-brand/10 dark:bg-brand-light/15">
                     <ng-icon name="lucideTrash2" [size]="18" class="text-brand dark:text-brand-light" />
                  </view>
                  <text class="flex-1 text-base text-brand dark:text-brand-light">Borrar todos los datos</text>
               </pressable>
            </view>
            <!-- The group's footer: the privacy promise. Not "only on this phone": Android's backup
                 is turned off in app.json, but an iPhone's backup may include the app's data. -->
            <text class="px-4 text-sm text-ink-muted dark:text-neutral-300">
               Tus datos se guardan en este teléfono. La app no tiene cuentas ni servidor: solo salen cuando tú muestras un código QR.
            </text>
         </view>
         <!-- No header: it would only repeat the one row's label. -->
         <view class="gap-2">
            <view class="overflow-hidden rounded-xl bg-white shadow-lg shadow-slate-900/5
                         dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
               <pressable accessibilityRole="button"
                  accessibilityHint="Muestra un código QR con el enlace de descarga"
                  (press)="openShareApp()"
                  class="min-h-14 flex-row items-center gap-3 px-4 py-2 transition-colors
                         hover:bg-neutral-100 dark:hover:bg-neutral-800">
                  <view class="size-8 items-center justify-center rounded-md bg-control dark:bg-neutral-800">
                     <ng-icon name="lucideShare2" [size]="18" class="text-black dark:text-neutral-50" />
                  </view>
                  <text class="flex-1 text-base text-black dark:text-neutral-50">Compartir la app</text>
                  <ng-icon name="lucideChevronRight" [size]="18" class="text-ink-muted dark:text-neutral-300" />
               </pressable>
            </view>
            <text class="px-4 text-sm text-ink-muted dark:text-neutral-300">
               Muestra o envía el enlace para descargar Tipo+ en un teléfono Android. Tus datos no se envían.
            </text>
         </view>
         <text class="text-center text-sm text-ink-muted dark:text-neutral-300">Versión {{ version }}</text>
         @if (android) {
            <!-- Android has no automatic inset: this spacer lifts the last row clear of the tab bar. -->
            <tab-safe-area-view [edges]="['bottom']" />
         }
         @if (confirmingDelete()) {
            <!-- Android's confirmation: Material 3's dialog, in the brand's palette. iOS keeps
                 its own alert, from Dialogs.confirm. -->
            <ui-host
               [matchContents]="true"
               [attr.colorScheme]="scheme.current()"
               [attr.seedColor]="brandSeed"
            >
               <ui-alert (dismiss)="confirmingDelete.set(false)">
                  <ui-slot name="title"><ui-text text="¿Borrar todos los datos?" /></ui-slot>
                  <ui-slot name="text">
                     <ui-text [text]="deleteMessage" />
                  </ui-slot>
                  <ui-slot name="confirmButton">
                     <ui-text-button [colors]="destructiveButton()" (press)="deleteAll()">
                        <ui-text text="Borrar todo" />
                     </ui-text-button>
                  </ui-slot>
                  <ui-slot name="dismissButton">
                     <ui-text-button (press)="confirmingDelete.set(false)">
                        <ui-text text="Cancelar" />
                     </ui-text-button>
                  </ui-slot>
               </ui-alert>
            </ui-host>
         }
      </scroll-view>
      <app-bar title="Ajustes"></app-bar>
   `,
   host: { style: 'flex: 1' },
})

export class SettingsScreen implements OnInit {
   private readonly dialogs = inject(Dialogs);
   private readonly navigation = inject(NativeNavigation);
   private readonly bloodTypes = inject(BloodTypeStore);
   private readonly persons = inject(PersonStore);
   private readonly haptics = inject(Haptics);
   private readonly accessibility = inject(Accessibility);
   protected readonly lock = inject(LockStore);
   protected readonly deleteMessage = 'Se borrarán todas las personas y tus tipos de sangre propios de este teléfono. No se puede deshacer.';
   protected readonly scheme = inject(ColorScheme);
   protected readonly android = nativePlatform() === 'android';
   /** The version people see in the store, from the one place it is written. */
   protected readonly version = app.expo.version;
   /** The brand crimson (--color-brand in styles.css): Compose derives the control's palette from it. */
   protected readonly brandSeed = '#d70032';
   protected readonly fullWidth: readonly UiModifier[] = [{ $type: 'fillMaxWidth', fraction: 1 }];
   protected readonly equalShare: readonly UiModifier[] = [{ $type: 'weight', weight: 1 }];
   protected readonly themes: readonly UiPickerOption[] = [
      { value: 'light', label: 'Claro' },
      { value: 'dark', label: 'Oscuro' },
      { value: 'system', label: 'Sistema' },
   ];
   // Saved on the device; ThemePreference applies it to the window, so CSS dark:, headers, tabs
   // and switches all follow.
   private readonly theme = inject(ThemePreference).choice;
   // A picker value is a string or a number, so following the system is 'system' here, null there.
   protected readonly picked = computed(() => this.theme() ?? 'system');

   /** How many types the user has added; the row shows it once there is one. */
   protected readonly customCount = computed(() => this.bloodTypes.custom().length);
   protected readonly bloodTypesLabel = computed(() => {
      const count = this.customCount();
      return count ? `Tipos de sangre, ${count} ${count === 1 ? 'propio' : 'propios'}` : 'Tipos de sangre';
   });

   ngOnInit(): void {
      void this.bloodTypes.load();
   }

   protected openShare(): void {
      void this.navigation.push(['/settings/share']);
   }

   protected openScan(): void {
      void this.navigation.push(['/settings/scan']);
   }

   protected openBloodTypes(): void {
      void this.navigation.push(['/settings/blood-types']);
   }

   protected openShareApp(): void {
      void this.navigation.push(['/settings/app']);
   }

   protected chooseTheme(value: string | number | null): void {
      this.theme.set(value === 'light' || value === 'dark' ? value : null);
   }

   protected async setLockAtOpen(on: boolean): Promise<void> {
      this.lockChanged(await this.lock.setAtOpen(on), on ? 'Bloqueo al abrir activado' : 'Bloqueo al abrir desactivado');
   }

   protected async setLockForActions(on: boolean): Promise<void> {
      this.lockChanged(await this.lock.setForActions(on), on ? 'Protección activada' : 'Protección desactivada');
   }

   /** A cancelled prompt needs no word: the switch going back to where it was says it. */
   private lockChanged(change: LockChange, done: string): void {
      if (change === 'changed') {
         this.haptics.notify('success');
         this.accessibility.announce(done);
      } else if (change === 'no-screen-lock') {
         this.haptics.notify('error');
         void this.dialogs.tell(NO_SCREEN_LOCK_TITLE, NO_SCREEN_LOCK_MESSAGE);
      }
   }

   /** Whether Android's Material 3 confirmation is open. */
   protected readonly confirmingDelete = signal(false);
   /** The confirming button in the brand's crimson; brand-light where the dialog is dark. */
   protected readonly destructiveButton = computed<UiButtonColors>(() => ({
      contentColor: this.scheme.current() === 'dark' ? '#ff5c7a' : '#d70032',
   }));

   protected async confirmDeleteAll(): Promise<void> {
      if (this.android) {
         // The system's AlertDialog on Android is AppCompat's, which predates Material 3.
         this.confirmingDelete.set(true);
         return;
      }
      const sure = await this.dialogs.confirm('¿Borrar todos los datos?', {
         message: this.deleteMessage,
         confirm: 'Borrar todo',
         cancel: 'Cancelar',
         destructive: true,
      });
      if (sure) this.deleteAll();
   }

   protected async deleteAll(): Promise<void> {
      this.confirmingDelete.set(false);
      if (!await this.lock.confirm('Confirma que eres tú para borrar todos los datos')) return;
      try {
         // People first: a custom type goes only once no one has it.
         await this.persons.removeAll();
         await this.bloodTypes.removeAllCustom();
      } catch (error) {
         console.error('SettingsScreen.deleteAll', error);
         this.haptics.notify('error');
         void this.dialogs.tell('No se pudieron borrar los datos', 'Inténtalo de nuevo.');
         return;
      }
      this.haptics.notify('success');
      this.accessibility.announce('Datos borrados');
      // Android's own small confirmation. iOS has none, and this screen looks the same with the
      // data gone, so there it is told.
      this.dialogs.notify('Datos borrados');
      if (!this.android) void this.dialogs.tell('Datos borrados', 'Ya no queda ninguna persona en este teléfono.');
   }
}