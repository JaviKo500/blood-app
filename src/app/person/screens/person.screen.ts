import { Component, computed, inject, input, signal, OnInit } from '@angular/core';
import { Pressable, ScrollView, Text, View } from "@ng-native/components";
import { NgIcon } from "@ng-native/icons";
import { Accessibility, DeepLinks, Dialogs } from "@ng-native/device";
import { Clipboard } from "@ng-native/expo/clipboard";
import { Haptics } from "@ng-native/expo/haptics";
import { nativePlatform } from "@ng-native/fabric";
import { NativeNavigation, TabSafeAreaView } from "@ng-native/router";
import { AppBar, AppBarRight } from "../../shared/appbar.shared";
import { ConfirmDialog } from "../../shared/confirm-dialog.shared";
import { bloodTypeGlyph, spokenBloodType } from "../components/person-list";
import { PersonStore } from '../data/person.store';
import { LockStore } from '../../lock/data/lock.store';
import { privateScreen } from '../../shared/private-screen.shared';

@Component({
   selector: 'person-screen',
   imports: [
      View, ScrollView, Text, Pressable, NgIcon, AppBar, AppBarRight, TabSafeAreaView,
      ConfirmDialog,
   ],
   template:`
      <scroll-view
         contentInsetAdjustmentBehavior="automatic"
         class="flex-1 bg-neutral-100 dark:bg-neutral-950"
         contentContainerClass="grow gap-8 px-6 pt-4 min-pb-safe-8 w-full max-w-2xl self-center"
      >
         @if (person(); as person) {

            <view class="gap-5 rounded-xl bg-white p-4 shadow-lg shadow-slate-900/5
               dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
               <view
                  accessible
                  [accessibilityLabel]="'Tipo de sangre ' + spokenBlood()"
                  class="items-center justify-center rounded-xl py-6 bg-red-100 dark:bg-red-900/40"
               >
                  <!-- One line, shrinking to fit: a type of the user's own can be six letters long. -->
                  <text [numberOfLines]="1" [adjustsFontSizeToFit]="!android" [class]="bloodSize()"
                     class="self-stretch px-4 text-center font-semibold text-red-700 dark:text-red-300">{{ bloodType() }}</text>
               </view>

               <text accessibilityRole="header" class="text-xl font-semibold text-black dark:text-neutral-50">
                  {{ person.name }} {{ person.lastName }}
               </text>

               <pressable
                  accessibilityRole="button"
                  [accessibilityLabel]="'Cédula ' + spokenDni()"
                  accessibilityHint="Copia la cédula"
                  (press)="copyDni()"
                  [class]="stacked() ? 'gap-1' : 'flex-row items-end gap-3'"
                  class="-mx-2 -mb-2 rounded-xl px-2 pb-2 transition-colors
                        hover:bg-neutral-100 dark:hover:bg-neutral-800"
               >
                  <view [class]="stacked() ? 'gap-1' : 'flex-1 gap-1'">
                     <text class="text-sm text-ink-muted dark:text-neutral-300">Cédula</text>
                     <!-- Never cut and never split mid-group: it shrinks before it wraps. -->
                     <text [numberOfLines]="1" [adjustsFontSizeToFit]="!android"
                        class="text-3xl font-medium tabular-nums text-black dark:text-neutral-50">{{ groupedDni() }}</text>
                  </view>
                  <view class="min-h-11 flex-row items-center gap-1">
                     @if (copied()) {
                        <ng-icon name="lucideCheck" [size]="18" class="text-ink-muted dark:text-neutral-300" />
                        <text class="text-sm font-medium text-ink-muted dark:text-neutral-300">Copiada</text>
                     } @else {
                        <ng-icon name="lucideCopy" [size]="18" class="text-ink-muted dark:text-neutral-300" />
                        <text class="text-sm font-medium text-ink-muted dark:text-neutral-300">Copiar</text>
                     }
                  </view>
               </pressable>
            </view>

            @if (person.phone || person.email) {
               <view class="gap-2">
                  <text accessibilityRole="header"
                     class="px-4 text-xs font-medium uppercase tracking-wide text-ink-muted dark:text-neutral-300">
                     Contacto
                  </text>
                  <view class="overflow-hidden rounded-xl bg-white shadow-lg shadow-slate-900/5
                              dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
                     @if (person.phone; as phone) {
                        <pressable accessibilityRole="button"
                           [accessibilityLabel]="'Teléfono ' + phone"
                           accessibilityHint="Llama a este número"
                           (press)="open('tel:' + phone)"
                           class="min-h-14 flex-row items-center gap-3 px-4 py-2 transition-colors
                                 hover:bg-neutral-100 dark:hover:bg-neutral-800">
                           <view class="size-8 items-center justify-center rounded-md bg-control dark:bg-neutral-800">
                              <ng-icon name="lucidePhone" [size]="18" class="text-ink-muted dark:text-neutral-300" />
                           </view>
                           <text class="flex-1 text-base tabular-nums text-black dark:text-neutral-50">{{ phone }}</text>
                        </pressable>
                     }
                     @if (person.phone && person.email) {
                        <!-- Inset to the text, past the icon tile, as iOS insets a grouped list's divider. -->
                        <view class="ml-15 h-hairline bg-neutral-200 dark:bg-neutral-800"></view>
                     }
                     @if (person.email; as email) {
                        <pressable accessibilityRole="button"
                           [accessibilityLabel]="'Correo ' + email"
                           accessibilityHint="Escribe un correo"
                           (press)="open('mailto:' + email)"
                           class="min-h-14 flex-row items-center gap-3 px-4 py-2 transition-colors
                                 hover:bg-neutral-100 dark:hover:bg-neutral-800">
                           <view class="size-8 items-center justify-center rounded-md bg-control dark:bg-neutral-800">
                              <ng-icon name="lucideMail" [size]="18" class="text-ink-muted dark:text-neutral-300" />
                           </view>
                           <text class="flex-1 text-base text-black dark:text-neutral-50">{{ email }}</text>
                        </pressable>
                     }
                  </view>
               </view>
            }

            <view class="overflow-hidden rounded-xl bg-white shadow-lg shadow-slate-900/5
                        dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
               <pressable accessibilityRole="button"
                  accessibilityHint="Pide confirmación. No se puede deshacer"
                  (press)="confirmDelete()"
                  class="min-h-14 flex-row items-center gap-3 px-4 py-2 transition-colors
                        hover:bg-neutral-100 dark:hover:bg-neutral-800">
                  <view class="size-8 items-center justify-center rounded-md bg-brand/10 dark:bg-brand-light/15">
                     <ng-icon name="lucideTrash2" [size]="18" class="text-brand dark:text-brand-light" />
                  </view>
                  <text class="flex-1 text-base text-brand dark:text-brand-light">Borrar persona</text>
               </pressable>
            </view>

            @if (android) {
               <tab-safe-area-view [edges]="['bottom']" />
            }
            <confirm-dialog
               [open]="confirmingDelete()"
               [title]="deleteTitle()"
               [message]="deleteMessage"
               confirm="Borrar"
               (confirmed)="delete()"
               (dismissed)="confirmingDelete.set(false)"
            />
         } @else if (store.loading()) {
            <text class="py-12 text-center text-ink-muted dark:text-neutral-300">Cargando...</text>
         } @else {
            <view class="gap-6 py-12">
               <text class="text-center text-base text-ink-muted dark:text-neutral-300">No se encontró la persona. Puede que se haya borrado.</text>
               <pressable
                  accessibilityRole="button"
                  (press)="back()"
                  class="min-h-13 items-center justify-center rounded-full bg-control px-6 transition-colors
                         hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700"
               >
                  <text class="text-base font-medium text-black dark:text-neutral-50">Volver a Personas</text>
               </pressable>
            </view>
         }
      </scroll-view>
      <app-bar title="Ficha" [largeTitle]="false" [tabBarHidden]="true">
         <view appBarRight class="flex-row items-center">
            <pressable
               accessibilityRole="button"
               accessibilityLabel="Compartir persona"
               accessibilityHint="Muestra un código QR para copiarla a otro teléfono"
               class="size-11 android:size-12 items-center justify-center rounded-full transition-colors hover:bg-black/5 dark:hover:bg-white/10"
               (press)="share()"
            >
               <ng-icon name="lucideQrCode" class="text-black dark:text-neutral-50" size="22"/>
            </pressable>
            <pressable
               accessibilityRole="button"
               accessibilityLabel="Editar persona"
               class="size-11 android:size-12 items-center justify-center rounded-full transition-colors hover:bg-black/5 dark:hover:bg-white/10"
               (press)="edit()"
            >
               <ng-icon name="lucidePencil" class="text-black dark:text-neutral-50" size="22"/>
            </pressable>
         </view>
      </app-bar>
   `,
   host: { style: 'flex: 1' },
})

export class PersonScreen implements OnInit{

   private readonly navigation = inject(NativeNavigation);
   private readonly dialogs = inject(Dialogs);
   private readonly links = inject(DeepLinks);
   private readonly clipboard = inject(Clipboard);
   private readonly haptics = inject(Haptics);
   private readonly accessibility = inject(Accessibility);
   
   private readonly store = inject(PersonStore);
   private readonly lock = inject(LockStore);

   protected readonly android = nativePlatform() === 'android';

   /** From the accessibility text sizes the cédula takes the whole width, with "Copiar" under it. */
   protected readonly stacked = computed(() => this.accessibility.fontScale() >= STACK_FONT_SCALE);

   readonly id = input<string>();

   constructor() {
      privateScreen();
   }

   protected readonly person = computed(() =>
      this.store.persons().find(p => p.id === this.id()) ?? null
   );

   ngOnInit(): void {
      if (!this.person()) void this.store.load();
   }

   /**
    * "AB−" at the block's full size; a type of the user's own, up to six letters, a step or two
    * down. iOS also shrinks to fit; Android breaks the word in two when asked to, so there the
    * size alone keeps it on its line.
    */
   protected readonly bloodSize = computed(() => {
      const length = this.bloodType().length;
      return length <= 3 ? 'text-6xl' : length <= 4 ? 'text-5xl' : 'text-4xl';
   });

   protected readonly bloodType = computed(() => bloodTypeGlyph(this.person()?.bloodTypeCode ?? ''));
   protected readonly spokenBlood = computed(() => spokenBloodType(this.person()?.bloodTypeCode ?? ''));
   protected readonly groupedDni = computed(() => groupDni(this.person()?.dni ?? ''));
   protected readonly spokenDni = computed(() => [...(this.person()?.dni ?? '')?.trim()].join(' '));

   /** Whether the cédula was just copied: the row says so for a moment, then offers to copy again. */
   protected readonly copied = signal(false);
   private copiedTimer?: ReturnType<typeof setTimeout>;

   protected async copyDni(): Promise<void> {
      await this.clipboard.write((this.person()?.dni ?? '').trim());
      this.haptics.notify('success');
      this.accessibility.announce('Cédula copiada');
      this.copied.set(true);
      clearTimeout(this.copiedTimer);
      this.copiedTimer = setTimeout(() => this.copied.set(false), COPIED_MS);
   }

   protected open(url: string): void {
      this.links.open(url);
   }

   protected async share(): Promise<void> {
      if (!await this.lock.confirm('Confirma que eres tú para compartir')) return;
      void this.navigation.push(['/home/person', this.person()?.id.toString(), 'share']);
   }

   protected edit(): void {
      void this.navigation.push(['/home/person', this.person()?.id.toString(), 'edit']);
   }

   /** Whether Android's Material 3 confirmation is open. */
   protected readonly confirmingDelete = signal(false);
   protected readonly deleteTitle = computed(() => `¿Borrar a ${this.person()?.name}?`);
   protected readonly deleteMessage = 'Se borrarán su tipo de sangre, su cédula y su contacto de este teléfono. No se puede deshacer.';

   protected async confirmDelete(): Promise<void> {
      if (this.android) {
         // The system's AlertDialog on Android is AppCompat's, which predates Material 3.
         this.confirmingDelete.set(true);
         return;
      }
      const sure = await this.dialogs.confirm(this.deleteTitle(), {
         message: this.deleteMessage,
         confirm: 'Borrar',
         cancel: 'Cancelar',
         destructive: true,
      });
      if (sure) this.delete();
   }

   protected async delete(): Promise<void> {
      this.confirmingDelete.set(false);
      if (!await this.lock.confirm('Confirma que eres tú para borrar')) return;
      try {
         await this.store.remove(this.id()!)
      } catch (error) {
         console.error('PersonScreen.delete', error);
         this.haptics.notify('error');
         void this.dialogs.tell('No se pudo borrar', 'La persona sigue en este teléfono. Inténtalo de nuevo.');
         return;
      }
      this.accessibility.announce('Persona borrada');
      // Android's own small confirmation; on iOS the list it goes back to no longer has the row.
      this.dialogs.notify('Persona borrada');
      this.navigation.back();
   }

   protected back(): void {
      this.navigation.back();
   }
}

const COPIED_MS = 2000;
const STACK_FONT_SCALE = 1.6;


/** 3-3-4, the way a 10-digit cédula is read aloud at a desk; anything else is shown as typed. */
export const groupDni = (dni: string) => {
   const digits = dni.trim();
   return /^\d{10}$/.test(digits) ? `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}` : digits;
};
