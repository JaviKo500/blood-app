import { Component, computed, inject, input, OnInit, signal } from "@angular/core";
import { Pressable, ScrollView, Switch, Text, View } from "@ng-native/components";
import { Accessibility, Dialogs } from "@ng-native/device";
import { Haptics } from "@ng-native/expo/haptics";
import { nativePlatform } from "@ng-native/fabric";
import { NgIcon } from "@ng-native/icons";
import { NativeNavigation } from "@ng-native/router";
import { AppBar } from "../../shared/appbar.shared";
import { CheckMark } from "../../shared/check-mark.shared";
import { BloodTypeStore } from "../../blood-type/data/blood-type.store";
import { bloodTypeGlyph, spokenBloodType } from "../../person/components/person-list";
import { PersonStore } from "../../person/data/person.store";
import { importPlan, reviewItems } from "../data/transfer.plan";
import { TransferSession } from "../data/transfer.session";
import { TransferItem } from "../model/transfer.model";

/**
 * What a scan read, before any of it is saved: the new people, and the ones this phone already
 * has by cédula, which stay as they are unless "Actualizar" is turned on for them.
 */
@Component({
   selector: 'review-screen',
   imports: [View, ScrollView, Text, Pressable, Switch, NgIcon, AppBar, CheckMark],
   template: `
      <scroll-view
         contentInsetAdjustmentBehavior="automatic"
         class="flex-1 bg-neutral-100 dark:bg-neutral-950"
         contentContainerClass="grow gap-8 px-6 pt-4 pb-6 w-full max-w-2xl self-center"
      >
         @if (!ready()) {
            <text class="py-12 text-center text-ink-muted dark:text-neutral-300">Cargando...</text>
         } @else if (!items().length) {
            <view class="gap-6 py-12">
               <text class="text-center text-base text-ink-muted dark:text-neutral-300">No hay nada que revisar. Escanea un código primero.</text>
               <pressable
                  accessibilityRole="button"
                  (press)="close()"
                  class="min-h-13 items-center justify-center rounded-full bg-control px-6 transition-colors
                         hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700"
               >
                  <text class="text-base font-medium text-black dark:text-neutral-50">Volver</text>
               </pressable>
            </view>
         } @else {
            @if (fresh().length) {
               <view class="gap-2">
                  <text accessibilityRole="header"
                     class="px-4 text-xs font-medium uppercase tracking-wide text-ink-muted dark:text-neutral-300">
                     {{ fresh().length === 1 ? 'Nueva' : 'Nuevas (' + fresh().length + ')' }}
                  </text>
                  <view class="overflow-hidden rounded-xl bg-white shadow-lg shadow-slate-900/5
                               dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
                     @for (row of fresh(); track row.dni; let first = $first) {
                        @if (!first) {
                           <view class="ml-13 h-hairline bg-neutral-200 dark:bg-neutral-800"></view>
                        }
                        <!-- Marked to begin with: unmarking leaves that person out of what is saved. -->
                        <pressable
                           accessibilityRole="checkbox"
                           [accessibilityLabel]="row.spoken"
                           [accessibilityState]="{ checked: row.checked }"
                           accessibilityHint="Desmárcala para no agregarla"
                           (press)="toggle(row.dni)"
                           class="flex-row items-center gap-3 p-4 transition-colors hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                           <check-mark [checked]="row.checked" />
                           <view class="min-h-14 min-w-16 items-center justify-center rounded-xl bg-red-100 px-2 dark:bg-red-900/40">
                              <text class="text-xl font-semibold text-red-700 dark:text-red-300">{{ row.bloodType }}</text>
                           </view>
                           <view class="flex-1 gap-1">
                              <text class="text-base font-medium text-black dark:text-neutral-50">{{ row.fullName }}</text>
                              <text class="text-sm tabular-nums text-ink-muted dark:text-neutral-300">{{ row.dni }}</text>
                           </view>
                        </pressable>
                     }
                  </view>
                  @if (newTypes(); as types) {
                     <text class="px-4 text-sm text-ink-muted dark:text-neutral-300">{{ types }}</text>
                  }
               </view>
            }

            @if (known().length) {
               <view class="gap-2">
                  <text accessibilityRole="header"
                     class="px-4 text-xs font-medium uppercase tracking-wide text-ink-muted dark:text-neutral-300">
                     {{ known().length === 1 ? 'Ya la tienes' : 'Ya las tienes (' + known().length + ')' }}
                  </text>
                  <view class="overflow-hidden rounded-xl bg-white shadow-lg shadow-slate-900/5
                               dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
                     @for (row of known(); track row.dni; let first = $first) {
                        @if (!first) {
                           <view class="ml-4 h-hairline bg-neutral-200 dark:bg-neutral-800"></view>
                        }
                        <view class="gap-3 p-4">
                           <view accessible [accessibilityLabel]="row.spoken" class="gap-1">
                              <text class="text-base font-medium text-black dark:text-neutral-50">{{ row.fullName }}</text>
                              <text class="text-sm tabular-nums text-ink-muted dark:text-neutral-300">{{ row.dni }}</text>
                           </view>
                           @if (row.changes.length) {
                              <view class="gap-2 rounded-xl bg-control p-3 dark:bg-neutral-800">
                                 @for (change of row.changes; track change.label) {
                                    <view accessible [accessibilityLabel]="change.spoken" class="gap-0.5">
                                       <text class="text-sm text-ink-muted dark:text-neutral-300">{{ change.label }}</text>
                                       <text class="text-base text-black dark:text-neutral-50">
                                          Tienes <text class="font-semibold">{{ change.mine }}</text>, llega <text class="font-semibold">{{ change.theirs }}</text>
                                       </text>
                                    </view>
                                 }
                              </view>
                              <view class="min-h-11 flex-row items-center gap-3">
                                 <text class="flex-1 text-base text-black dark:text-neutral-50">Actualizar con lo que llega</text>
                                 <switch
                                    [accessibilityLabel]="'Actualizar a ' + row.fullName + ' con lo que llega'"
                                    [checked]="row.updating"
                                    (checkedChange)="setUpdating(row.dni, $event)"
                                 />
                              </view>
                           } @else {
                              <view class="flex-row items-center gap-1.5">
                                 <ng-icon name="lucideCheck" [size]="16" class="text-ink-muted dark:text-neutral-300" />
                                 <text class="text-sm text-ink-muted dark:text-neutral-300">Mismos datos, no cambia nada</text>
                              </view>
                           }
                        </view>
                     }
                  </view>
                  @if (hasDifferent()) {
                     <text class="px-4 text-sm text-ink-muted dark:text-neutral-300">
                        Sin activar Actualizar, tus datos se quedan como están.
                     </text>
                  }
               </view>
            }
         }
      </scroll-view>

      @if (ready() && items().length) {
         <view class="border-t-hairline border-neutral-200 bg-neutral-100 px-6 pt-3 min-pb-safe-4
                      dark:border-neutral-800 dark:bg-neutral-950">
          <view class="w-full max-w-2xl gap-2 self-center">
            @if (failed()) {
               <view class="flex-row items-center gap-1.5 px-1">
                  <ng-icon name="lucideCircleAlert" [size]="14" class="text-brand dark:text-brand-light" />
                  <text accessibilityRole="alert" class="flex-1 text-sm text-brand dark:text-brand-light">
                     No se pudo guardar. No se agregó a nadie; inténtalo de nuevo.
                  </text>
               </view>
            }
            @if (pending()) {
               <pressable
                  accessibilityRole="button"
                  [disabled]="saving()"
                  (press)="save()"
                  class="min-h-13 items-center justify-center rounded-full bg-brand px-6 transition-colors hover:bg-brand-pressed"
               >
                  <text class="text-center text-base font-medium text-white">{{ action() }}</text>
               </pressable>
            } @else {
               <pressable
                  accessibilityRole="button"
                  (press)="close()"
                  class="min-h-13 items-center justify-center rounded-full bg-control px-6 transition-colors
                         hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700"
               >
                  <text class="text-base font-medium text-black dark:text-neutral-50">Listo, no hay nada que agregar</text>
               </pressable>
            }
          </view>
         </view>
      }
      <app-bar title="Revisar" [largeTitle]="false" [tabBarHidden]="true" />
   `,
   host: { style: 'flex: 1' },
})
export class ReviewScreen implements OnInit {
   private readonly persons = inject(PersonStore);
   private readonly bloodTypes = inject(BloodTypeStore);
   private readonly session = inject(TransferSession);
   private readonly navigation = inject(NativeNavigation);
   private readonly dialogs = inject(Dialogs);
   private readonly haptics = inject(Haptics);
   private readonly accessibility = inject(Accessibility);

   /** Whether this phone's own people and types are read: the comparison means nothing before. */
   protected readonly ready = signal(false);
   protected readonly saving = signal(false);
   protected readonly failed = signal(false);

   /** The stack this was opened in, '/home' or '/settings', from the route's data. */
   readonly base = input('/home');
   private readonly ios = nativePlatform() === 'ios';

   /** The cédulas of the new people left out. None to begin with: everyone read is added. */
   private readonly skipped = signal<ReadonlySet<string>>(new Set());

   /** The cédulas with "Actualizar" on. None to begin with: what the phone has stays. */
   private readonly updating = signal<ReadonlySet<string>>(new Set());

   protected readonly items = computed(() => reviewItems(this.session.received(), this.persons.persons()));
   protected readonly fresh = computed(() => this.items()
      .filter(item => item.status === 'new')
      .map(item => ({ ...toRow(item), checked: !this.skipped().has(item.person.dni) })));
   protected readonly known = computed(() => this.items()
      .filter(item => item.status !== 'new')
      // The ones with something to decide first.
      .sort((a, b) => Number(b.status === 'different') - Number(a.status === 'different'))
      .map(item => ({ ...toRow(item), updating: this.updating().has(item.person.dni) })));
   protected readonly hasDifferent = computed(() => this.items().some(item => item.status === 'different'));

   private readonly plan = computed(() =>
      importPlan(
         this.items().filter(item => item.status !== 'new' || !this.skipped().has(item.person.dni)),
         this.updating(),
         this.bloodTypes.types().map(type => type.code),
      ));
   protected readonly pending = computed(() => this.plan().create.length + this.plan().update.length > 0);

   protected readonly newTypes = computed(() => {
      const types = this.plan().bloodTypes.map(bloodTypeGlyph);
      if (!types.length) return '';
      return types.length === 1
         ? `Se agregará ${types[0]} a tus tipos de sangre.`
         : `Se agregarán ${types.join(', ')} a tus tipos de sangre.`;
   });

   protected readonly action = computed(() => {
      const { create, update } = this.plan();
      const add = create.length ? `Agregar ${count(create.length)}` : '';
      if (!update.length) return add;
      return add ? `${add} y actualizar ${update.length}` : `Actualizar ${count(update.length)}`;
   });

   async ngOnInit(): Promise<void> {
      await Promise.all([this.persons.load(), this.bloodTypes.load()]);
      this.ready.set(true);
   }

   protected toggle(dni: string): void {
      this.skipped.update(current => {
         const next = new Set(current);
         if (!next.delete(dni)) next.add(dni);
         return next;
      });
      this.haptics.select();
   }

   protected setUpdating(dni: string, on: boolean): void {
      this.updating.update(current => {
         const next = new Set(current);
         if (on) next.add(dni); else next.delete(dni);
         return next;
      });
   }

   protected async save(): Promise<void> {
      if (this.saving()) return;
      const plan = this.plan();
      this.saving.set(true);
      this.failed.set(false);
      try {
         await this.persons.importMany(plan);
      } catch (error) {
         console.error('ReviewScreen.save', error);
         this.failed.set(true);
         this.haptics.notify('error');
         this.saving.set(false);
         return;
      }
      if (plan.bloodTypes.length) await this.bloodTypes.load();

      const done = [
         plan.create.length ? `${count(plan.create.length)} ${plan.create.length === 1 ? 'agregada' : 'agregadas'}` : '',
         plan.update.length ? `${count(plan.update.length)} ${plan.update.length === 1 ? 'actualizada' : 'actualizadas'}` : '',
      ].filter(Boolean).join(', ');
      this.haptics.notify('success');
      this.accessibility.announce(done);
      // Android's own small confirmation. iOS has none: from Personas the list it goes back to
      // shows them, but from Ajustes nothing would say it worked, so there it is told.
      this.dialogs.notify(done);
      if (this.ios && this.base() === '/settings') {
         await this.dialogs.tell(capitalized(done), 'Están en la pestaña Personas.');
      }
      this.close();
   }

   protected close(): void {
      this.session.received.set([]);
      this.navigation.back();
   }
}

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const count = (persons: number) => persons === 1 ? '1 persona' : `${persons} personas`;

const toRow = (item: TransferItem) => {
   const fullName = `${item.person.name} ${item.person.lastName}`.trim();
   const blood = spokenBloodType(item.person.bloodTypeCode);
   return {
      dni: item.person.dni,
      fullName,
      bloodType: bloodTypeGlyph(item.person.bloodTypeCode),
      spoken: `${fullName}, tipo de sangre ${blood}, cédula ${[...item.person.dni].join(' ')}`,
      changes: item.changes.map(change => {
         const isBlood = change.label === 'Tipo de sangre';
         const mine = isBlood ? bloodTypeGlyph(change.mine) : change.mine;
         const theirs = isBlood ? bloodTypeGlyph(change.theirs) : change.theirs;
         return {
            label: change.label,
            mine,
            theirs,
            spoken: isBlood
               ? `${change.label}: tienes ${spokenBloodType(change.mine)}, llega ${spokenBloodType(change.theirs)}`
               : `${change.label}: tienes ${mine}, llega ${theirs}`,
         };
      }),
   };
};
