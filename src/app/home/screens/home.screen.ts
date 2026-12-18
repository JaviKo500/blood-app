import { Component, computed, inject, OnInit, signal } from "@angular/core";
import { Pressable, ScrollView, View, Text } from "@ng-native/components";
import { AppBar, AppBarRight } from "../../shared/appbar.shared";
import { NgIcon } from "@ng-native/icons";
import { PersonList } from "../../person/components/person-list";
import { matchesPerson, PersonModel } from "../../person/model/person.model";
import { NativeNavigation, TabSafeAreaView } from "@ng-native/router";
import { nativePlatform } from "@ng-native/fabric";
import { PersonStore } from "../../person/data/person.store";

@Component({
   selector: 'home-screen',
   imports: [AppBar, AppBarRight, ScrollView, Pressable, NgIcon, PersonList, TabSafeAreaView, View, Text],
   template:`
      <scroll-view
         contentInsetAdjustmentBehavior="automatic"
         keyboardShouldPersistTaps="handled"
         keyboardDismissMode="on-drag"
         class="flex-1 bg-neutral-100 dark:bg-neutral-950"
         [contentContainerClass]="android && found().length ? listWithFab : list"
      >
         @if (store.persons().length) {
            @if (found().length) {
               <person-list [persons]="found()" (personSelected)="openPerson($event)" />
            } @else {
               <view class="gap-1 py-12">
                  <text accessibilityRole="alert" class="text-center text-base font-medium text-black dark:text-neutral-50">
                     Nadie coincide con «{{ query().trim() }}»
                  </text>
                  <text class="text-center text-sm text-ink-muted dark:text-neutral-300">
                     Busca por nombre, apellido o cédula.
                  </text>
               </view>
            }
         } @else if (store.loading()) {
            <text class="py-12 text-center text-ink-muted dark:text-neutral-300">Cargando...</text>
         } @else if (store.error(); as message) {
            <view class="flex-1 justify-center gap-6 py-12">
               <view class="items-center gap-4">
                  <view class="size-16 items-center justify-center rounded-full bg-control dark:bg-neutral-800">
                     <ng-icon name="lucideCircleAlert" [size]="28" class="text-ink-muted dark:text-neutral-300" />
                  </view>
                  <view class="gap-2">
                     <text accessibilityRole="alert" class="text-center text-xl font-semibold text-black dark:text-neutral-50">{{ message }}</text>
                     <text class="text-center text-base text-ink-muted dark:text-neutral-300">
                        Tus datos siguen en el teléfono. Vuelve a intentarlo.
                     </text>
                  </view>
               </view>
               <pressable
                  accessibilityRole="button"
                  (press)="retry()"
                  class="min-h-13 items-center justify-center rounded-full bg-control px-6 transition-colors
                         hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700"
               >
                  <text class="text-base font-medium text-black dark:text-neutral-50">Reintentar</text>
               </pressable>
            </view>
         } @else {
            <!-- The first thing a new user sees: what the app is for, and the two ways to fill it. -->
            <view class="flex-1 justify-center gap-6 py-12">
               <view class="items-center gap-4">
                  <view class="size-16 items-center justify-center rounded-full bg-control dark:bg-neutral-800">
                     <ng-icon name="lucideUsers" [size]="28" class="text-ink-muted dark:text-neutral-300" />
                  </view>
                  <view class="gap-2">
                     <text accessibilityRole="header" class="text-center text-xl font-semibold text-black dark:text-neutral-50">
                        Todavía no hay nadie
                     </text>
                     <text class="text-center text-base text-ink-muted dark:text-neutral-300">
                        Agrega a tu familia para tener a mano su tipo de sangre y su cédula.
                     </text>
                  </view>
               </view>
               <view class="gap-3">
                  <pressable
                     accessibilityRole="button"
                     (press)="add()"
                     class="min-h-13 items-center justify-center rounded-full bg-brand px-6 transition-colors hover:bg-brand-pressed"
                  >
                     <text class="text-base font-medium text-white">Agregar persona</text>
                  </pressable>
                  <pressable
                     accessibilityRole="button"
                     accessibilityHint="Abre la cámara para leer el código QR que muestra otro teléfono con Tipo+"
                     (press)="scan()"
                     class="min-h-13 items-center justify-center rounded-full bg-control px-6 transition-colors
                            hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700"
                  >
                     <text class="text-center text-base font-medium text-black dark:text-neutral-50">Escanear código de otro teléfono</text>
                  </pressable>
               </view>
            </view>
         }
         @if (android) {
            <!-- Android has no automatic inset: this spacer lifts the last row clear of the tab bar. -->
            <tab-safe-area-view [edges]="['bottom']" />
         }
      </scroll-view>

      @if (android && store.persons().length) {
         <!-- Material's floating action button: the screen's one main action, under the thumb. -->
         <view pointerEvents="box-none" class="absolute inset-x-0 bottom-0 items-end px-6">
            <pressable
               accessibilityRole="button"
               accessibilityLabel="Agregar persona"
               (press)="add()"
               [style]="fabElevation"
               class="mb-4 size-14 items-center justify-center rounded-2xl bg-brand transition-colors hover:bg-brand-pressed"
            >
               <ng-icon name="lucidePlus" class="text-white" size="24"/>
            </pressable>
            <tab-safe-area-view [edges]="['bottom']" />
         </view>
      }

      <app-bar title="Personas" [searchPlaceholder]="store.persons().length ? 'Nombre, apellido o cédula' : undefined" [(query)]="query">
         <view appBarRight class="flex-row items-center">
            <pressable
               accessibilityRole="button"
               accessibilityLabel="Escanear código"
               accessibilityHint="Recibe personas desde el código QR de otro teléfono"
               class="size-11 android:size-12 items-center justify-center rounded-full transition-colors hover:bg-black/5 dark:hover:bg-white/10"
               (press)="scan()"
            >
               <ng-icon name="lucideScanLine" class="text-black dark:text-neutral-50" size="22"/>
            </pressable>
            @if (!android) {
               <pressable
                  accessibilityRole="button"
                  accessibilityLabel="Agregar persona"
                  class="size-11 items-center justify-center rounded-full transition-colors hover:bg-black/5 dark:hover:bg-white/10"
                  (press)="add()"
               >
                  <ng-icon name="lucidePlus" class="text-black dark:text-neutral-50" size="24"/>
               </pressable>
            }
         </view>
      </app-bar>
   `,
   host: { style: 'flex: 1' },
})

export class HomeScreen implements OnInit{
   private readonly navigation = inject(NativeNavigation);
   protected readonly android = nativePlatform() === 'android';

   protected readonly store =inject(PersonStore);

   protected readonly list = 'grow px-6 pt-3 pb-8 w-full max-w-2xl self-center';
   /** Room under the last row for the floating button, so it never covers a blood type. */
   protected readonly listWithFab = 'grow px-6 pt-3 pb-24 w-full max-w-2xl self-center';

   /**
    * Material's own shadow for a resting FAB. A CSS box-shadow is drawn by Android as a grey box
    * under the button's bounds rather than a soft halo around its rounded corners.
    */
   protected readonly fabElevation = { elevation: 6 };

   /** What is typed in the bar's search field. */
   protected readonly query = signal('');
   protected readonly found = computed(() => this.store.persons().filter(person => matchesPerson(person, this.query())));

   ngOnInit(): void {
      this.store.load();
   }

   protected retry(): void {
      void this.store.load();
   }

   protected add() {
      void this.navigation.push(['/home/person/new']);
   }

   protected scan() {
      void this.navigation.push(['/home/scan']);
   }

   protected openPerson(person: PersonModel) {
      void this.navigation.push(['/home/person', person.id.toString()]);
   }
}
