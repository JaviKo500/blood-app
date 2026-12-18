import { Component, computed, inject, OnInit, signal } from "@angular/core";
import { Pressable, ScrollView, Text, View } from "@ng-native/components";
import { Accessibility } from "@ng-native/device";
import { nativePlatform } from "@ng-native/fabric";
import { NgIcon } from "@ng-native/icons";
import { NativeNavigation } from "@ng-native/router";
import { AppBar, AppBarRight } from "../../shared/appbar.shared";
import { CheckMark } from "../../shared/check-mark.shared";
import { bloodTypeGlyph, spokenPerson } from "../../person/components/person-list";
import { LockStore } from "../../lock/data/lock.store";
import { PersonStore } from "../../person/data/person.store";
import { encodePages } from "../data/transfer.codec";
import { TransferSession } from "../data/transfer.session";

/** "Compartir personas": everyone marked, to unmark the ones that stay, then their codes. */
@Component({
   selector: 'share-select-screen',
   imports: [View, ScrollView, Text, Pressable, NgIcon, AppBar, AppBarRight, CheckMark],
   template: `
      <scroll-view
         contentInsetAdjustmentBehavior="automatic"
         class="flex-1 bg-neutral-100 dark:bg-neutral-950"
         contentContainerClass="grow gap-2 px-6 pt-4 pb-6 w-full max-w-2xl self-center"
      >
         @if (rows().length) {
            <text accessibilityRole="header"
               class="px-4 text-xs font-medium uppercase tracking-wide text-ink-muted dark:text-neutral-300">
               {{ summary() }}
            </text>
            <view class="overflow-hidden rounded-xl bg-white shadow-lg shadow-slate-900/5
                         dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
               @for (row of rows(); track row.id; let first = $first) {
                  @if (!first) {
                     <view class="ml-14 h-hairline bg-neutral-200 dark:bg-neutral-800"></view>
                  }
                  <pressable
                     accessibilityRole="checkbox"
                     [accessibilityLabel]="row.spoken"
                     [accessibilityState]="{ checked: row.checked }"
                     (press)="toggle(row.id)"
                     class="min-h-16 flex-row items-center gap-3 px-4 py-2 transition-colors
                            hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                     <check-mark [checked]="row.checked" />
                     <view class="flex-1 gap-0.5">
                        <text class="text-base font-medium text-black dark:text-neutral-50" [numberOfLines]="2">{{ row.name }} {{ row.lastName }}</text>
                        <text class="text-sm tabular-nums text-ink-muted dark:text-neutral-300">{{ row.dni }}</text>
                     </view>
                     <!-- The blood block of the list, smaller: the type is never loose red text. -->
                     <view class="min-h-10 min-w-12 items-center justify-center rounded-xl bg-red-100 px-2 dark:bg-red-900/40">
                        <text class="text-base font-semibold text-red-700 dark:text-red-300">{{ row.bloodType }}</text>
                     </view>
                  </pressable>
               }
            </view>
         } @else if (store.loading()) {
            <text class="py-12 text-center text-ink-muted dark:text-neutral-300">Cargando...</text>
         } @else {
            <text class="py-12 text-center text-ink-muted dark:text-neutral-300">No hay personas todavía</text>
         }
      </scroll-view>

      @if (rows().length) {
         <view class="border-t-hairline border-neutral-200 bg-neutral-100 px-6 pt-3 min-pb-safe-4
                      dark:border-neutral-800 dark:bg-neutral-950">
          <view class="w-full max-w-2xl gap-2 self-center">
            @if (needsOne()) {
               <view class="flex-row items-center gap-1.5 px-1">
                  <ng-icon name="lucideCircleAlert" [size]="14" class="text-brand dark:text-brand-light" />
                  <text accessibilityRole="alert" class="flex-1 text-sm text-brand dark:text-brand-light">Elige al menos una persona</text>
               </view>
            }
            <pressable
               accessibilityRole="button"
               (press)="show()"
               class="min-h-13 items-center justify-center rounded-full bg-brand px-6 transition-colors hover:bg-brand-pressed"
            >
               <text class="text-base font-medium text-white">{{ action() }}</text>
            </pressable>
          </view>
         </view>
      }

      <app-bar title="Compartir personas" [largeTitle]="false" [tabBarHidden]="true">
         <pressable
            appBarRight
            accessibilityRole="button"
            [accessibilityLabel]="allChecked() ? 'Desmarcar todas' : 'Marcar todas'"
            class="min-h-11 android:min-h-12 items-center justify-center rounded-full px-3 transition-colors hover:bg-black/5 dark:hover:bg-white/10"
            (press)="toggleAll()"
         >
            <text class="text-base font-medium text-black dark:text-neutral-50">{{ allChecked() ? 'Ninguna' : 'Todas' }}</text>
         </pressable>
      </app-bar>
   `,
   host: { style: 'flex: 1' },
})
export class ShareSelectScreen implements OnInit {
   protected readonly store = inject(PersonStore);
   private readonly session = inject(TransferSession);
   private readonly navigation = inject(NativeNavigation);
   private readonly accessibility = inject(Accessibility);
   private readonly lock = inject(LockStore);
   protected readonly android = nativePlatform() === 'android';

   /** The ids left out. Everyone starts marked, and so does a person the list gains later. */
   private readonly unchecked = signal<ReadonlySet<string>>(new Set());

   protected readonly rows = computed(() => this.store.persons().map(person => ({
      ...person,
      bloodType: bloodTypeGlyph(person.bloodTypeCode),
      spoken: spokenPerson(person),
      checked: !this.unchecked().has(person.id),
   })));

   private readonly chosen = computed(() => this.store.persons().filter(person => !this.unchecked().has(person.id)));
   /** How many codes the chosen people take; the set id does not change the count. */
   private readonly codes = computed(() => encodePages(this.chosen(), 'aaaa').length);
   protected readonly allChecked = computed(() => this.chosen().length === this.store.persons().length);

   protected readonly summary = computed(() => {
      const chosen = this.chosen().length;
      const total = this.store.persons().length;
      return chosen === total ? `Todas marcadas (${total})` : `${chosen} de ${total} marcadas`;
   });

   protected readonly action = computed(() => {
      const codes = this.codes();
      return codes > 1 ? `Mostrar ${codes} códigos QR` : 'Mostrar código QR';
   });

   /** Shown once the button was pressed with no one marked; marking someone clears it. */
   protected readonly pressedEmpty = signal(false);
   protected readonly needsOne = computed(() => this.pressedEmpty() && this.chosen().length === 0);

   ngOnInit(): void {
      if (!this.store.persons().length) void this.store.load();
   }

   protected toggle(id: string): void {
      this.unchecked.update(current => {
         const next = new Set(current);
         if (!next.delete(id)) next.add(id);
         return next;
      });
   }

   protected toggleAll(): void {
      this.unchecked.set(this.allChecked() ? new Set(this.store.persons().map(person => person.id)) : new Set());
   }

   protected async show(): Promise<void> {
      const chosen = this.chosen();
      if (!chosen.length) {
         this.pressedEmpty.set(true);
         this.accessibility.announce('Elige al menos una persona');
         return;
      }
      if (!await this.lock.confirm('Confirma que eres tú para compartir')) return;
      this.session.sharing.set(chosen.map(person => person.id));
      void this.navigation.push(['/settings/share/qr']);
   }
}
