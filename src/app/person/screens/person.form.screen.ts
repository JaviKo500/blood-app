import { Component, computed, effect, inject, input, OnInit, signal, viewChild } from "@angular/core";
import { email, FieldTree, form, FormField, maxLength, pattern, required, submit, validate } from "@angular/forms/signals";
import { KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, View } from "@ng-native/components";
import { NgIcon } from "@ng-native/icons";
import { Accessibility, ColorScheme, Dialogs } from "@ng-native/device";
import { Haptics } from "@ng-native/expo/haptics";
import { nativePlatform } from "@ng-native/fabric";
import { NativeNavigation, TabSafeAreaView } from "@ng-native/router";
import { AppBar } from "../../shared/appbar.shared";
import { ConfirmDialog } from "../../shared/confirm-dialog.shared";
import { bloodTypeGlyph, spokenBloodType } from "../components/person-list";
import { PersonField } from "../components/person-field";
import { cedulaProblem, NewPersonModel, tidyName } from "../model/person.model";
import { PersonStore } from "../data/person.store";
import { BloodTypeStore } from "../../blood-type/data/blood-type.store";

@Component({
   selector: 'person-form-screen',
   imports: [
      View, ScrollView, KeyboardAvoidingView, Text, TextInput, Pressable, NgIcon, FormField,
      AppBar, TabSafeAreaView, PersonField, ConfirmDialog,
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
                  Identidad
               </text>
               <view class="gap-3 rounded-xl bg-white p-4 shadow-lg shadow-slate-900/5
                            dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
                  <person-field icon="lucideUser" label="Nombres" [focused]="focused() === 'name'" [error]="errorOf(person.name)">
                     <text-input #name
                        [formField]="person.name"
                        accessibilityLabel="Nombres"
                        placeholder="Como en la cédula"
                        autoCapitalize="words"
                        textContentType="givenName"
                        autoComplete="given-name"
                        returnKeyType="next"
                        submitBehavior="submit"
                        (submitEditing)="lastName.focus()"
                        (focus)="focused.set('name')"
                        (blur)="focused.set(null)"
                        [placeholderTextColor]="placeholderColor()"
                        [selectionColor]="caretColor()"
                        [hitSlop]="fieldSlop"
                        class="px-0 py-1 text-base text-black dark:text-neutral-50"
                     />
                  </person-field>
                  <person-field icon="lucideUser" label="Apellidos" [focused]="focused() === 'lastName'" [error]="errorOf(person.lastName)">
                     <text-input #lastName
                        [formField]="person.lastName"
                        accessibilityLabel="Apellidos"
                        placeholder="Los dos apellidos"
                        autoCapitalize="words"
                        textContentType="familyName"
                        autoComplete="family-name"
                        returnKeyType="next"
                        submitBehavior="submit"
                        (submitEditing)="dni.focus()"
                        (focus)="focused.set('lastName')"
                        (blur)="focused.set(null)"
                        [placeholderTextColor]="placeholderColor()"
                        [selectionColor]="caretColor()"
                        [hitSlop]="fieldSlop"
                        class="px-0 py-1 text-base text-black dark:text-neutral-50"
                     />
                  </person-field>
                  <person-field icon="lucideIdCard" label="Cédula" [focused]="focused() === 'dni'" [error]="errorOf(person.dni)">
                     <text-input #dni
                        [formField]="person.dni"
                        accessibilityLabel="Cédula"
                        placeholder="10 dígitos"
                        keyboardType="number-pad"
                        returnKeyType="next"
                        submitBehavior="submit"
                        (submitEditing)="phone.focus()"
                        (focus)="focusDni()"
                        (blur)="focused.set(null)"
                        [placeholderTextColor]="placeholderColor()"
                        [selectionColor]="caretColor()"
                        [hitSlop]="fieldSlop"
                        class="px-0 py-1 text-base tabular-nums text-black dark:text-neutral-50"
                     />
                  </person-field>
               </view>
            </view>

            <view class="gap-2">
               <text accessibilityRole="header"
                  class="px-4 text-xs font-medium uppercase tracking-wide text-ink-muted dark:text-neutral-300">
                  Tipo de sangre
               </text>
               <view class="gap-1.5 rounded-xl bg-white p-4 shadow-lg shadow-slate-900/5
                            dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
                  <view accessibilityRole="radiogroup" accessibilityLabel="Tipo de sangre" class="gap-2">
                     @for (row of bloodRows(); track $index) {
                        <view class="flex-row gap-2">
                           @for (type of row; track $index) {
                              @if (type === null) {
                                 <!-- Keeps the cells of a short last row as wide as the others. -->
                                 <view class="min-w-0 flex-1 basis-0 border-2 border-transparent" />
                              } @else {
                              <pressable
                                 accessibilityRole="radio"
                                 [accessibilityLabel]="spoken(type)"
                                 [accessibilityState]="{ checked: data().bloodTypeCode === type }"
                                 (press)="chooseBlood(type)"
                                 [class]="data().bloodTypeCode === type
                                    ? 'border-red-700 bg-red-100 dark:border-red-300 dark:bg-red-900/40'
                                    : 'border-transparent bg-control hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700'"
                                 class="min-h-14 min-w-0 flex-1 basis-0 items-center justify-center rounded-xl border-2 transition-colors"
                              >
                                 <!-- One line: a type of the user's own, longer than "AB−", is set smaller.
                                      Sized here and not by adjustsFontSizeToFit, which Android answers by
                                      breaking "BOMBAY" in two. -->
                                 <text
                                    [numberOfLines]="1"
                                    [class]="(data().bloodTypeCode === type ? 'text-red-700 dark:text-red-300' : 'text-black dark:text-neutral-50') + ' ' + cellSize(type)"
                                    class="self-stretch px-1 text-center font-semibold"
                                 >{{ glyph(type) }}</text>
                                 @if (data().bloodTypeCode === type) {
                                    <view class="absolute top-1 right-1">
                                       <ng-icon name="lucideCheck" [size]="14" class="text-red-700 dark:text-red-300" />
                                    </view>
                                 }
                              </pressable>
                              }
                           }
                        </view>
                     }
                  </view>
                  <pressable
                     accessibilityRole="button"
                     accessibilityLabel="Agregar otro tipo de sangre"
                     accessibilityHint="Abre tus tipos de sangre. Lo que has escrito aquí se conserva"
                     (press)="openBloodTypes()"
                     class="min-h-11 flex-row items-center gap-2 self-start rounded-xl px-1 transition-colors
                            hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                     <ng-icon name="lucidePlus" [size]="18" class="text-ink-muted dark:text-neutral-300" />
                     <text class="text-base text-black dark:text-neutral-50">¿No está en la lista? Agregar otro tipo</text>
                  </pressable>
                  @if (errorOf(person.bloodTypeCode); as message) {
                     <view class="flex-row items-center gap-1.5 px-1 pt-1">
                        <ng-icon name="lucideCircleAlert" [size]="14" class="text-brand dark:text-brand-light" />
                        <text accessibilityRole="alert" class="flex-1 text-sm text-brand dark:text-brand-light">{{ message }}</text>
                     </view>
                  }
               </view>
            </view>

            <view class="gap-2">
               <text accessibilityRole="header"
                  class="px-4 text-xs font-medium uppercase tracking-wide text-ink-muted dark:text-neutral-300">
                  Contacto (opcional)
               </text>
               <view class="gap-3 rounded-xl bg-white p-4 shadow-lg shadow-slate-900/5
                            dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
                  <person-field icon="lucidePhone" label="Teléfono" [focused]="focused() === 'phone'" [error]="errorOf(person.phone)">
                     <text-input #phone
                        [formField]="person.phone"
                        accessibilityLabel="Teléfono"
                        placeholder="Opcional"
                        keyboardType="phone-pad"
                        textContentType="telephoneNumber"
                        autoComplete="tel"
                        returnKeyType="next"
                        submitBehavior="submit"
                        (submitEditing)="mail.focus()"
                        (focus)="focused.set('phone')"
                        (blur)="focused.set(null)"
                        [placeholderTextColor]="placeholderColor()"
                        [selectionColor]="caretColor()"
                        [hitSlop]="fieldSlop"
                        class="px-0 py-1 text-base tabular-nums text-black dark:text-neutral-50"
                     />
                  </person-field>
                  <person-field icon="lucideMail" label="Correo" [focused]="focused() === 'email'" [error]="errorOf(person.email)">
                     <text-input #mail
                        [formField]="person.email"
                        accessibilityLabel="Correo"
                        placeholder="Opcional"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        [autoCorrect]="false"
                        textContentType="emailAddress"
                        autoComplete="email"
                        returnKeyType="done"
                        (focus)="focused.set('email')"
                        (blur)="focused.set(null)"
                        [placeholderTextColor]="placeholderColor()"
                        [selectionColor]="caretColor()"
                        [hitSlop]="fieldSlop"
                        class="px-0 py-1 text-base text-black dark:text-neutral-50"
                     />
                  </person-field>
               </view>
               <text class="px-4 text-sm text-ink-muted dark:text-neutral-300">Solo se guarda en este teléfono.</text>
            </view>

            <view class="gap-2">
               @if (failed()) {
                  <view class="flex-row items-center gap-1.5 px-1">
                     <ng-icon name="lucideCircleAlert" [size]="14" class="text-brand dark:text-brand-light" />
                     <text accessibilityRole="alert" class="flex-1 text-sm text-brand dark:text-brand-light">
                        No se pudo guardar. Lo que escribiste sigue aquí; inténtalo de nuevo.
                     </text>
                  </view>
               }
               <pressable
                  accessibilityRole="button"
                  [disabled]="person().submitting()"
                  [accessibilityState]="{ disabled: person().submitting(), busy: person().submitting() }"
                  (press)="save()"
                  [class]="person().submitting() ? 'opacity-60' : ''"
                  class="min-h-13 items-center justify-center rounded-full bg-brand px-6 transition-colors hover:bg-brand-pressed"
               >
                  <text class="text-base font-medium text-white">{{ editing() ? 'Guardar cambios' : 'Guardar' }}</text>
               </pressable>
            </view>

            @if (android) {
               <tab-safe-area-view [edges]="['bottom']" />
            }
            <confirm-dialog
               [open]="confirmingDiscard()"
               [title]="discardTitle"
               [message]="discardMessage"
               confirm="Descartar"
               cancel="Seguir editando"
               (confirmed)="discard()"
               (dismissed)="confirmingDiscard.set(false)"
            />
         </scroll-view>
      </keyboard-avoiding-view>
      <app-bar [title]="editing() ? 'Editar persona' : 'Nueva persona'" [largeTitle]="false" [tabBarHidden]="true" />
   `,
   // The page's host is its screen: with changes not saved it refuses the swipe, Back and the bar's
   // arrow, and is told of the attempt, which is when it asks.
   host: {
      style: 'flex: 1',
      '[preventNativeDismiss]': 'dirty()',
      '(nativeDismissCancelled)': 'confirmDiscard()',
   },
})

export class PersonFormScreen implements OnInit {
   private readonly navigation = inject(NativeNavigation);
   private readonly haptics = inject(Haptics);
   private readonly accessibility = inject(Accessibility);
   private readonly scheme = inject(ColorScheme);
   private readonly dialogs = inject(Dialogs);
   private readonly store = inject(PersonStore);
   private readonly bloodTypes = inject(BloodTypeStore);
  
   protected readonly android = nativePlatform() === 'android';

   readonly id = input<string>();

   protected readonly editing = computed(() => !!this.id());

   protected readonly data = signal<PersonFormModel>({ name: '', lastName: '', dni: '', bloodTypeCode: '', phone: '', email: '' });
   protected readonly person = form(this.data, path => {
      required(path.name, { message: 'Escribe los nombres' });
      required(path.lastName, { message: 'Escribe los apellidos' });
      required(path.dni, { message: 'Escribe la cédula' });
      maxLength(path.dni, 10);
      pattern(path.dni, /^\d{10}$/, { message: 'La cédula tiene 10 dígitos' });
      // A wrong cédula is worse than a missing one: the last digit has to check the other nine.
      validate(path.dni, ({ value }) => {
         const message = /^\d{10}$/.test(value()) ? cedulaProblem(value()) : '';
         return message ? { kind: 'cedula', message } : null;
      });
      // The cédula is unique in the database; said here, in words, before the insert fails.
      validate(path.dni, ({ value }) => {
         const other = this.store.persons().find(p => p.dni.trim() === value().trim() && p.id !== this.id());
         return other ? { kind: 'repeated', message: `Ya tienes a ${other.name} ${other.lastName} con esta cédula` } : null;
      });
      required(path.bloodTypeCode, { message: 'Elige el tipo de sangre' });
      pattern(path.phone, /^\+?[\d ]{7,15}$/, { message: 'Revisa el número: entre 7 y 15 dígitos' });
      email(path.email, { message: 'Revisa el correo' });
   });

   /** Which field has the keyboard, for its crimson ring. */
   protected readonly focused = signal<string | null>(null);
   /** Room above and below a field's input, so a tap on its label lands on the input too. */
   protected readonly fieldSlop = { top: 24, bottom: 8 };

   /** What the form held when it opened, or when the person being edited arrived. */
   private readonly opened = signal(JSON.stringify(this.data()));
   /** Whether leaving now would lose something typed. */
   protected readonly dirty = computed(() => JSON.stringify(this.data()) !== this.opened());
   /** Whether the last save failed for a reason no field explains. */
   protected readonly failed = signal(false);

   private readonly dniInput = viewChild<TextInput>('dni');

   constructor() {
      // iOS's number pad has no key to move on or to put it away: once the cédula is whole the
      // keyboard goes by itself, and the blood types it was covering are next.
      effect(() => {
         const dni = this.data().dni;
         if (this.focused() === 'dni' && dni !== this.dniAtFocus && this.person.dni().valid()) this.dniInput()?.blur();
      });
   }

   /** The cédula as it was when its field took the keyboard: one already whole is left to be edited. */
   private dniAtFocus = '';
   protected focusDni(): void {
      this.dniAtFocus = this.data().dni;
      this.focused.set('dni');
   }

   /**
    * The standard types and the ones added in Ajustes, four to a row; two from the accessibility
    * text sizes, where "AB−" no longer fits a quarter. A short last row is filled with nulls.
    */
   protected readonly bloodRows = computed(() => {
      const perRow = this.accessibility.fontScale() >= STACK_FONT_SCALE ? 2 : 4;
      const codes: (string | null)[] = this.bloodTypes.types().map(type => type.code);
      while (codes.length % perRow) codes.push(null);
      return Array.from({ length: codes.length / perRow }, (_, i) => codes.slice(i * perRow, (i + 1) * perRow));
   });

   protected readonly placeholderColor = computed(() => this.scheme.current() === 'dark' ? '#a3a3a3' : '#6b6b6b');
   protected readonly caretColor = computed(() => this.scheme.current() === 'dark' ? '#ff5c7a' : '#d70032');

   protected readonly glyph = bloodTypeGlyph;
   /** The size a code fits a cell of the grid at: "AB−" at full size, six letters two steps down. */
   protected readonly cellSize = (type: string) => type.length <= 3 ? 'text-xl' : type.length <= 5 ? 'text-base' : 'text-sm';
   protected readonly spoken = (type: string) => `Tipo de sangre ${spokenBloodType(type)}`;

   async ngOnInit(): Promise<void> {
      void this.bloodTypes.load();
      // The cédula is checked against everyone the phone has.
      if (!this.store.persons().length) void this.store.load();
      const id = this.id();
      if (!id) return;
      const person = await this.store.get(id);
      if (!person) {
         this.navigation.back();
         return;
      }
      const { name, lastName, dni, bloodTypeCode, phone = '', email = '' } = person;
      this.data.set({ name, lastName, dni, bloodTypeCode, phone, email });
      this.opened.set(JSON.stringify(this.data()));
   }

   /** A field's first error, once the person has left it or tried to save. */
   protected errorOf(field: FieldTree<string>): string {
      const state = field();
      return state.touched() && state.invalid() ? state.errors()[0]?.message ?? '' : '';
   }

   protected chooseBlood(type: string): void {
      this.data.update(value => ({ ...value, bloodTypeCode: type }));
      this.person.bloodTypeCode().markAsTouched();
      this.haptics.select();
   }

   /** Tus tipos de sangre, pushed over the form: it is still here, as it was, on the way back. */
   protected openBloodTypes(): void {
      void this.navigation.push(['/home/blood-types']);
   }

   protected async save(): Promise<void> {
      this.failed.set(false);
      await submit(this.person, {
         action: async () => {
            const { phone, email, name, lastName, ...rest } = this.data();
            const input = {
               ...rest,
               name: tidyName(name),
               lastName: tidyName(lastName),
               phone: phone.trim() || undefined,
               email: email.trim() || undefined,
            };
            try {
               if ( this.editing() ) {
                  await this.store.update( this.id()!, input )
               } else {
                  await this.store.create( input );
               }
            } catch (error) {
               console.error('PersonFormScreen.save', error);
               this.failed.set(true);
               this.haptics.notify('error');
               this.accessibility.announce('No se pudo guardar');
               return;
            }
            this.haptics.notify('success');
            this.navigation.back();
         },
         onInvalid: () => this.haptics.notify('error'),
      });
   }

   /** Whether Android's Material 3 confirmation is open. */
   protected readonly confirmingDiscard = signal(false);
   protected readonly discardTitle = '¿Descartar los cambios?';
   protected readonly discardMessage = 'Lo que has escrito no se guardará.';

   /** Asked when a swipe, Back or the bar's arrow was refused because something is not saved. */
   protected async confirmDiscard(): Promise<void> {
      if (this.android) {
         // The system's AlertDialog on Android is AppCompat's, which predates Material 3.
         this.confirmingDiscard.set(true);
         return;
      }
      const sure = await this.dialogs.confirm(this.discardTitle, {
         message: this.discardMessage,
         confirm: 'Descartar',
         cancel: 'Seguir editando',
         destructive: true,
      });
      if (sure) this.discard();
   }

   protected discard(): void {
      this.confirmingDiscard.set(false);
      // A back the app asks for is not refused, whatever the form holds.
      this.navigation.back();
   }
}

type PersonFormModel = Required<NewPersonModel>;

const STACK_FONT_SCALE = 1.6;
