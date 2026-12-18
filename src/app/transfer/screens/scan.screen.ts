import { Component, computed, inject, input, OnInit, signal } from "@angular/core";
import { Pressable, Text, View } from "@ng-native/components";
import { Accessibility, DeepLinks, Screen } from "@ng-native/device";
import { Haptics } from "@ng-native/expo/haptics";
import { NgIcon } from "@ng-native/icons";
import { NativeNavigation } from "@ng-native/router";
import { AppBar } from "../../shared/appbar.shared";
import { CAMERA_ACCESS, QrCamera } from "../components/qr-camera";
import { decodePage, TransferCollector } from "../data/transfer.codec";
import { TransferSession } from "../data/transfer.session";
import { TransferError } from "../model/transfer.model";

/**
 * Reads the codes another phone shows, in any order. Once none is missing it opens the review,
 * which is where anything is saved.
 */
@Component({
   selector: 'scan-screen',
   imports: [View, Text, Pressable, NgIcon, AppBar, QrCamera],
   template: `
      @if (access.granted()) {
         <view class="flex-1 bg-black">
            <expo-camera qrCamera testID="qr-camera" [reading]="!done()" (scanned)="read($event)" class="absolute inset-0" />
            <!-- The frame says where to aim; the camera reads a code anywhere in the picture. -->
            <view pointerEvents="none" class="flex-1 items-center justify-center p-10">
               <view [style]="frame()" class="rounded-3xl border-2 border-white/90"></view>
            </view>
            <view class="gap-3 rounded-t-3xl bg-white px-6 pt-5 min-pb-safe-6 dark:bg-neutral-900">
               <view class="gap-1">
                  <text accessibilityRole="header" class="text-lg font-semibold tabular-nums text-black dark:text-neutral-50">{{ title() }}</text>
                  @if (problem(); as message) {
                     <view class="flex-row items-center gap-1.5">
                        <ng-icon name="lucideCircleAlert" [size]="16" class="text-brand dark:text-brand-light" />
                        <text accessibilityRole="alert" class="flex-1 text-base text-brand dark:text-brand-light">{{ message }}</text>
                     </view>
                  } @else {
                     <text class="text-base text-ink-muted dark:text-neutral-300">{{ hint() }}</text>
                  }
               </view>
               @if (codes().length > 1) {
                  <view accessible [accessibilityLabel]="progressLabel()" class="flex-row flex-wrap gap-2">
                     @for (code of codes(); track code.number) {
                        <!-- Read or not is said by the check and the fill, not by a colour alone. -->
                        <view [class]="code.read
                                 ? 'border-black bg-black dark:border-neutral-50 dark:bg-neutral-50'
                                 : 'border-neutral-300 dark:border-neutral-600'"
                           class="h-8 min-w-11 flex-row items-center justify-center gap-1 rounded-full border-2 px-2.5">
                           @if (code.read) {
                              <ng-icon name="lucideCheck" [size]="14" [strokeWidth]="3" class="text-white dark:text-black" />
                           }
                           <text [class]="code.read ? 'text-white dark:text-black' : 'text-ink-muted dark:text-neutral-300'"
                              class="text-sm font-medium tabular-nums">{{ code.number }}</text>
                        </view>
                     }
                  </view>
                  <!-- The way out of a set that will not be finished: a wrong phone, a code lost. -->
                  <pressable
                     accessibilityRole="button"
                     accessibilityHint="Olvida los códigos leídos para leer otro envío"
                     (press)="restart()"
                     class="min-h-11 items-center justify-center self-start rounded-full bg-control px-5 transition-colors
                            hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700"
                  >
                     <text class="text-base font-medium text-black dark:text-neutral-50">Empezar de nuevo</text>
                  </pressable>
               }
            </view>
         </view>
      } @else if (access.status() !== 'unknown') {
         <view class="flex-1 justify-center gap-6 bg-neutral-100 px-6 dark:bg-neutral-950">
            <view class="items-center gap-4">
               <view class="size-16 items-center justify-center rounded-full bg-control dark:bg-neutral-800">
                  <ng-icon name="lucideCamera" [size]="28" class="text-ink-muted dark:text-neutral-300" />
               </view>
               <view class="gap-2">
                  <text accessibilityRole="header" class="text-center text-xl font-semibold text-black dark:text-neutral-50">
                     {{ access.blocked() ? 'La cámara está desactivada' : 'Tipo+ necesita la cámara' }}
                  </text>
                  <text class="text-center text-base text-ink-muted dark:text-neutral-300">
                     {{ access.blocked()
                        ? 'Actívala para Tipo+ en los ajustes del teléfono y vuelve aquí.'
                        : 'Solo para leer el código QR del otro teléfono. No se guarda ninguna foto.' }}
                  </text>
               </view>
            </view>
            <pressable
               accessibilityRole="button"
               (press)="access.blocked() ? openSettings() : allow()"
               class="min-h-13 items-center justify-center rounded-full bg-brand px-6 transition-colors hover:bg-brand-pressed"
            >
               <text class="text-base font-medium text-white">{{ access.blocked() ? 'Abrir ajustes' : 'Permitir cámara' }}</text>
            </pressable>
         </view>
      } @else {
         <view class="flex-1 bg-neutral-100 dark:bg-neutral-950"></view>
      }
      <app-bar title="Escanear" [largeTitle]="false" [tabBarHidden]="true" />
   `,
   host: { style: 'flex: 1' },
})
export class ScanScreen implements OnInit {
   protected readonly access = inject(CAMERA_ACCESS);
   private readonly session = inject(TransferSession);
   private readonly navigation = inject(NativeNavigation);
   private readonly links = inject(DeepLinks);
   private readonly haptics = inject(Haptics);
   private readonly accessibility = inject(Accessibility);
   private readonly screen = inject(Screen);

   /** The stack this was opened in, '/home' or '/settings': the review opens in the same one. */
   readonly base = input('/home');

   /** A square that leaves a margin on the narrowest phone and does not grow past a hand on a tablet. */
   protected readonly frame = computed(() => {
      const side = Math.min(this.screen.window().width - 2 * FRAME_MARGIN, FRAME_MAX);
      return { width: side, height: side };
   });

   private readonly collector = new TransferCollector();
   /** Bumped each time the collector changes: it is not a signal itself. */
   private readonly version = signal(0);
   protected readonly done = signal(false);
   protected readonly problem = signal('');

   /** The last text the camera gave. It gives the same code many times a second while it sees it. */
   private lastText = '';
   private problemTimer?: ReturnType<typeof setTimeout>;

   protected readonly codes = computed(() => {
      this.version();
      const read = new Set(this.collector.read);
      return Array.from({ length: this.collector.total }, (_, index) => ({ number: index + 1, read: read.has(index + 1) }));
   });

   protected readonly title = computed(() => {
      const codes = this.codes();
      if (codes.length < 2) return 'Apunta al código QR';
      return `${codes.filter(code => code.read).length} de ${codes.length} códigos leídos`;
   });

   protected readonly hint = computed(() => this.codes().length < 2
      ? 'El otro teléfono lo muestra desde Compartir, en la ficha de una persona o en Ajustes.'
      : 'Pide que pasen al siguiente código. El orden no importa.');

   protected readonly progressLabel = computed(() => {
      const missing = this.codes().filter(code => !code.read).map(code => code.number);
      return missing.length ? `Faltan los códigos ${missing.join(', ')}` : 'Todos los códigos leídos';
   });

   ngOnInit(): void {
      void this.access.check();
   }

   protected allow(): void {
      void this.access.request();
   }

   protected openSettings(): void {
      this.links.openSettings();
   }

   protected read(text: string): void {
      if (this.done() || text === this.lastText) return;
      this.lastText = text;

      let result;
      try {
         result = this.collector.add(decodePage(text));
      } catch (error) {
         this.warn(error instanceof TransferError ? error.message : 'No se pudo leer ese código.');
         return;
      }
      if (result === 'repeated') return;
      if (result === 'other-set') {
         this.warn('Ese código es de otro envío. Termina este o pulsa Empezar de nuevo.');
         return;
      }

      this.problem.set('');
      this.version.update(value => value + 1);
      this.haptics.notify('success');
      if (result === 'complete') {
         this.done.set(true);
         this.session.received.set(this.collector.persons());
         void this.navigation.replace([this.base(), 'scan', 'review']);
      } else {
         this.accessibility.announce(this.title());
      }
   }

   /** Drops the codes read so far, so another set can be read from its first code. */
   protected restart(): void {
      this.collector.reset();
      this.lastText = '';
      clearTimeout(this.problemTimer);
      this.problem.set('');
      this.version.update(value => value + 1);
      this.haptics.select();
      this.accessibility.announce('Códigos olvidados. Apunta al código QR');
   }

   /** Says why a code was not taken, for as long as it takes to read. */
   private warn(message: string): void {
      this.problem.set(message);
      this.haptics.notify('warning');
      this.accessibility.announce(message);
      clearTimeout(this.problemTimer);
      this.problemTimer = setTimeout(() => {
         this.problem.set('');
         // So the same wrong code warns again if the camera is still on it later.
         this.lastText = '';
      }, PROBLEM_MS);
   }
}

const PROBLEM_MS = 4000;
const FRAME_MARGIN = 48;
const FRAME_MAX = 300;
