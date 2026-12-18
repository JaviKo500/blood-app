import { Component, computed, DestroyRef, inject, input, OnInit, signal } from "@angular/core";
import { Pressable, ScrollView, Text, View } from "@ng-native/components";
import { Accessibility, Screen } from "@ng-native/device";
import { Brightness } from "@ng-native/expo/brightness";
import { Haptics } from "@ng-native/expo/haptics";
import { KeepAwake } from "@ng-native/expo/keep-awake";
import { nativePlatform } from "@ng-native/fabric";
import { NgIcon } from "@ng-native/icons";
import { TabSafeAreaView } from "@ng-native/router";
import { AppBar } from "../../shared/appbar.shared";
import { privateScreen } from "../../shared/private-screen.shared";
import { PersonStore } from "../../person/data/person.store";
import { PersonModel } from "../../person/model/person.model";
import { encodePages, newSetId } from "../data/transfer.codec";
import { qrDrawing } from "../data/qr";
import { TransferSession } from "../data/transfer.session";

/**
 * The codes that carry one person (opened from their Ficha, with `id`) or the ones chosen in
 * "Compartir personas". Nothing leaves the phone but what the other phone's camera reads here.
 */
@Component({
   selector: 'share-qr-screen',
   imports: [View, ScrollView, Text, Pressable, NgIcon, AppBar, TabSafeAreaView],
   template: `
      <scroll-view
         contentInsetAdjustmentBehavior="automatic"
         class="flex-1 bg-neutral-100 dark:bg-neutral-950"
         contentContainerClass="grow gap-6 px-6 pt-4 min-pb-safe-8 w-full max-w-2xl self-center"
      >
         @if (page(); as page) {
            <!-- Paper in both themes: a scanner needs dark modules on a white ground. -->
            <view class="items-center gap-4 rounded-xl bg-white p-4 shadow-lg shadow-slate-900/5 dark:shadow-none">
               <view accessible accessibilityRole="image" [accessibilityLabel]="page.spoken">
                  <ng-icon [svg]="page.svg" [size]="qrSize()" color="#000000" />
               </view>
               <view class="gap-1 self-stretch px-2 pb-1">
                  @if (pages().length > 1) {
                     <text accessibilityRole="header" class="text-center text-lg font-semibold tabular-nums text-black">
                        Código {{ index() + 1 }} de {{ pages().length }}
                     </text>
                     <text class="text-center text-sm text-ink-muted">{{ page.names }}</text>
                  } @else {
                     <text accessibilityRole="header" class="text-center text-lg font-semibold text-black">{{ page.names }}</text>
                  }
               </view>
            </view>

            @if (pages().length > 1) {
               <view class="flex-row gap-3">
                  <pressable
                     accessibilityRole="button"
                     accessibilityLabel="Código anterior"
                     [disabled]="index() === 0"
                     [accessibilityState]="{ disabled: index() === 0 }"
                     (press)="go(-1)"
                     [class]="index() === 0 ? 'opacity-40' : ''"
                     class="min-h-13 flex-1 flex-row items-center justify-center gap-1 rounded-full bg-control pl-3 pr-5 transition-colors
                            hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700"
                  >
                     <ng-icon name="lucideChevronLeft" [size]="20" class="text-black dark:text-neutral-50" />
                     <text class="text-base font-medium text-black dark:text-neutral-50">Anterior</text>
                  </pressable>
                  <pressable
                     accessibilityRole="button"
                     accessibilityLabel="Código siguiente"
                     [disabled]="last()"
                     [accessibilityState]="{ disabled: last() }"
                     (press)="go(1)"
                     [class]="last() ? 'opacity-40' : ''"
                     class="min-h-13 flex-1 flex-row items-center justify-center gap-1 rounded-full bg-control pl-5 pr-3 transition-colors
                            hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700"
                  >
                     <text class="text-base font-medium text-black dark:text-neutral-50">Siguiente</text>
                     <ng-icon name="lucideChevronRight" [size]="20" class="text-black dark:text-neutral-50" />
                  </pressable>
               </view>
            }

            <view class="overflow-hidden rounded-xl bg-white shadow-lg shadow-slate-900/5
                         dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
               <view class="min-h-14 flex-row items-center gap-3 px-4 py-3">
                  <view class="size-8 items-center justify-center rounded-md bg-control dark:bg-neutral-800">
                     <ng-icon name="lucideScanLine" [size]="18" class="text-ink-muted dark:text-neutral-300" />
                  </view>
                  <text class="flex-1 text-base text-black dark:text-neutral-50">{{ howTo() }}</text>
               </view>
               <view class="ml-15 h-hairline bg-neutral-200 dark:bg-neutral-800"></view>
               <view class="min-h-14 flex-row items-center gap-3 px-4 py-3">
                  <view class="size-8 items-center justify-center rounded-md bg-control dark:bg-neutral-800">
                     <ng-icon name="lucideEye" [size]="18" class="text-ink-muted dark:text-neutral-300" />
                  </view>
                  <text class="flex-1 text-base text-black dark:text-neutral-50">
                     Quien lo lea verá nombre, cédula, tipo de sangre y contacto.
                  </text>
               </view>
            </view>
         } @else if (store.loading()) {
            <text class="py-12 text-center text-ink-muted dark:text-neutral-300">Cargando...</text>
         } @else {
            <text class="py-12 text-center text-ink-muted dark:text-neutral-300">No hay personas para compartir</text>
         }
         @if (android) {
            <tab-safe-area-view [edges]="['bottom']" />
         }
      </scroll-view>
      <app-bar [title]="pages().length > 1 ? 'Códigos QR' : 'Compartir'" [largeTitle]="false" [tabBarHidden]="true" />
   `,
   host: { style: 'flex: 1' },
})
export class ShareQrScreen implements OnInit {
   protected readonly store = inject(PersonStore);
   private readonly session = inject(TransferSession);
   private readonly screen = inject(Screen);
   private readonly haptics = inject(Haptics);
   private readonly accessibility = inject(Accessibility);
   protected readonly android = nativePlatform() === 'android';

   /** The person of the Ficha this was opened from; without it, the ones chosen in Ajustes. */
   readonly id = input<string>();

   /** One for as long as the screen is open, so the other phone knows the codes belong together. */
   private readonly set = newSetId();

   private readonly persons = computed<PersonModel[]>(() => {
      const ids = this.id() ? [this.id()!] : this.session.sharing();
      const wanted = new Set(ids);
      return this.store.persons().filter(person => wanted.has(person.id));
   });

   protected readonly pages = computed(() => {
      const persons = this.persons();
      if (!persons.length) return [];
      return encodePages(persons, this.set).map((page, index, all) => {
         const names = listNames(page.persons);
         return {
            svg: qrDrawing(page.text).svg,
            names,
            spoken: all.length > 1
               ? `Código QR ${index + 1} de ${all.length}, con los datos de ${names}`
               : `Código QR con los datos de ${names}`,
         };
      });
   });

   protected readonly index = signal(0);
   protected readonly page = computed(() => this.pages()[Math.min(this.index(), this.pages().length - 1)] ?? null);
   protected readonly last = computed(() => this.index() >= this.pages().length - 1);

   /** The card's inner width, up to a size that still fits beside a hand on a tablet. */
   protected readonly qrSize = computed(() => Math.min(this.screen.window().width - 2 * (GUTTER + CARD_PADDING), QR_MAX));

   protected readonly howTo = computed(() => this.pages().length > 1
      ? 'En el otro teléfono: Personas, Escanear. Cuando lea este código, pasa al siguiente.'
      : 'En el otro teléfono: Personas, Escanear, y apunta a este código.');

   private readonly keepAwake = inject(KeepAwake);
   private readonly brightness = inject(Brightness);
   private readonly destroyRef = inject(DestroyRef);

   constructor() {
      // A photo of the code is the data itself, in plain text.
      privateScreen();
   }

   ngOnInit(): void {
      if (!this.store.persons().length) void this.store.load();
      this.holdScreen();
   }

   /**
    * A code is held up for as long as the other phone takes, several codes for minutes: the screen
    * stays on and at full brightness while this one is open, and goes back to what it was after.
    * A build made before the two modules were installed has neither, and shows the code as before.
    */
   private holdScreen(): void {
      try {
         this.destroyRef.onDestroy(this.keepAwake.hold('share-qr'));
         this.destroyRef.onDestroy(this.brightness.set(1));
      } catch (error) {
         console.error('ShareQrScreen.holdScreen', error);
      }
   }

   protected go(step: number): void {
      const next = Math.max(0, Math.min(this.pages().length - 1, this.index() + step));
      if (next === this.index()) return;
      this.index.set(next);
      this.haptics.select();
      this.accessibility.announce(`Código ${next + 1} de ${this.pages().length}`);
   }
}

const GUTTER = 24;
const CARD_PADDING = 16;
const QR_MAX = 360;

/** "Ana Pérez", "Ana Pérez y Beto Gómez", "Ana Pérez, Beto Gómez y Carla Ruiz". */
export const listNames = (persons: readonly { name: string; lastName: string }[]) => {
   const names = persons.map(person => `${person.name} ${person.lastName}`.trim());
   return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
};
