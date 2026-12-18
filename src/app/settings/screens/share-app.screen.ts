import { Component, computed, DestroyRef, inject, OnInit } from "@angular/core";
import { Pressable, ScrollView, Text, View } from "@ng-native/components";
import { Screen, Sharing } from "@ng-native/device";
import { Brightness } from "@ng-native/expo/brightness";
import { KeepAwake } from "@ng-native/expo/keep-awake";
import { nativePlatform } from "@ng-native/fabric";
import { NgIcon } from "@ng-native/icons";
import { TabSafeAreaView } from "@ng-native/router";
import { AppBar } from "../../shared/appbar.shared";
import { DOWNLOAD_URL } from "../../shared/download.shared";
import { qrDrawing } from "../../transfer/data/qr";

/**
 * How the app itself reaches another phone: a code with the download link for whoever is in the
 * room, and the system's share sheet for whoever is not. Only the link leaves, never the data.
 */
@Component({
   selector: 'share-app-screen',
   imports: [View, ScrollView, Text, Pressable, NgIcon, AppBar, TabSafeAreaView],
   template: `
      <scroll-view
         contentInsetAdjustmentBehavior="automatic"
         class="flex-1 bg-neutral-100 dark:bg-neutral-950"
         contentContainerClass="grow gap-6 px-6 pt-4 min-pb-safe-8 w-full max-w-2xl self-center"
      >
         <!-- Paper in both themes: a scanner needs dark modules on a white ground. -->
         <view class="items-center gap-4 rounded-xl bg-white p-4 shadow-lg shadow-slate-900/5 dark:shadow-none">
            <view accessible accessibilityRole="image" accessibilityLabel="Código QR con el enlace para descargar Tipo+">
               <ng-icon [svg]="qr" [size]="qrSize()" color="#000000" />
            </view>
            <text accessibilityRole="header" class="px-2 pb-1 text-center text-lg font-semibold text-black">
               Descargar Tipo+
            </text>
         </view>

         <pressable
            accessibilityRole="button"
            accessibilityHint="Abre las opciones del teléfono para enviar el enlace de descarga"
            (press)="sendLink()"
            class="min-h-13 flex-row items-center justify-center gap-2 rounded-full bg-control px-5 transition-colors
                   hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700"
         >
            <ng-icon name="lucideShare2" [size]="20" class="text-black dark:text-neutral-50" />
            <text class="text-base font-medium text-black dark:text-neutral-50">Enviar enlace</text>
         </pressable>

         <view class="overflow-hidden rounded-xl bg-white shadow-lg shadow-slate-900/5
                      dark:border-hairline dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
            <view class="min-h-14 flex-row items-center gap-3 px-4 py-3">
               <view class="size-8 items-center justify-center rounded-md bg-control dark:bg-neutral-800">
                  <ng-icon name="lucideCamera" [size]="18" class="text-ink-muted dark:text-neutral-300" />
               </view>
               <text class="flex-1 text-base text-black dark:text-neutral-50">
                  En el otro teléfono Android: abre la cámara y apunta a este código.
               </text>
            </view>
            <view class="ml-15 h-hairline bg-neutral-200 dark:bg-neutral-800"></view>
            <view class="min-h-14 flex-row items-center gap-3 px-4 py-3">
               <view class="size-8 items-center justify-center rounded-md bg-control dark:bg-neutral-800">
                  <ng-icon name="lucideEye" [size]="18" class="text-ink-muted dark:text-neutral-300" />
               </view>
               <text class="flex-1 text-base text-black dark:text-neutral-50">
                  Solo lleva el enlace de descarga. Tus datos no se envían.
               </text>
            </view>
         </view>
         @if (android) {
            <tab-safe-area-view [edges]="['bottom']" />
         }
      </scroll-view>
      <app-bar title="Compartir la app" [largeTitle]="false" [tabBarHidden]="true" />
   `,
   host: { style: 'flex: 1' },
})
export class ShareAppScreen implements OnInit {
   private readonly screen = inject(Screen);
   private readonly sharing = inject(Sharing);
   private readonly keepAwake = inject(KeepAwake);
   private readonly brightness = inject(Brightness);
   private readonly destroyRef = inject(DestroyRef);
   protected readonly android = nativePlatform() === 'android';

   protected readonly qr = qrDrawing(DOWNLOAD_URL).svg;

   /** The card's inner width. Smaller than a data code: a link has few modules and reads from afar. */
   protected readonly qrSize = computed(() => Math.min(this.screen.window().width - 2 * (GUTTER + CARD_PADDING), QR_MAX));

   ngOnInit(): void {
      // Held up to another phone's camera, like the codes of people: on, and at full brightness.
      // A build made before the two modules were installed has neither, and shows the code as is.
      try {
         this.destroyRef.onDestroy(this.keepAwake.hold('share-app'));
         this.destroyRef.onDestroy(this.brightness.set(1));
      } catch (error) {
         console.error('ShareAppScreen.ngOnInit', error);
      }
   }

   protected sendLink(): void {
      // In the message, not in url: Android's share sheet sends only the message.
      void this.sharing.share({ title: 'Tipo+', message: `Tipo+ para Android: ${DOWNLOAD_URL}` });
   }
}

const GUTTER = 24;
const CARD_PADDING = 16;
const QR_MAX = 280;
