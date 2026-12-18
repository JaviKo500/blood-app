import { Directive, InjectionToken, input, output, type Signal } from "@angular/core";
import { Permission, type PermissionResponse } from "@ng-native/expo";

/**
 * The camera of expo-camera as a QR reader. The element is `<expo-camera qrCamera>`, registered
 * in main.ts; this gives it the props expo-camera's own CameraView would, and its event as text.
 */
@Directive({
   selector: 'expo-camera[qrCamera]',
   host: {
      '[facing]': '"back"',
      '[barcodeScannerEnabled]': 'reading()',
      '[barcodeScannerSettings]': 'settings',
      '(barcodeScanned)': 'read($event)',
   },
})
export class QrCamera {
   /** False pauses the reader and leaves the picture on screen. */
   readonly reading = input(true);
   /** The text of each QR code the camera sees, as often as it sees it. */
   readonly scanned = output<string>();

   protected readonly settings = { barcodeTypes: ['qr'] };

   protected read(event: BarcodeEvent): void {
      const data = event?.nativeEvent?.data ?? event?.data;
      if (typeof data === 'string' && data) this.scanned.emit(data);
   }
}

interface BarcodeEvent {
   readonly data?: unknown;
   readonly nativeEvent?: { readonly data?: unknown };
}

/** The part of a Permission the scanner reads, so a test can stand in for the camera's. */
export interface CameraAccess {
   readonly status: Signal<PermissionResponse['status'] | 'unknown'>;
   readonly granted: Signal<boolean>;
   readonly blocked: Signal<boolean>;
   check(): Promise<boolean>;
   request(): Promise<boolean>;
}

const REFUSED: PermissionResponse = { status: 'denied', granted: false, canAskAgain: false };

/**
 * The camera permission. expo-camera is loaded when it is first asked about, and a build without
 * the module (or a test in Node) answers refused instead of failing to start.
 */
export const CAMERA_ACCESS = new InjectionToken<CameraAccess>('CAMERA_ACCESS', {
   providedIn: 'root',
   factory: () => Permission.of(
      async () => (await cameraModule())?.getCameraPermissionsAsync() ?? REFUSED,
      async () => (await cameraModule())?.requestCameraPermissionsAsync() ?? REFUSED,
   ),
});

async function cameraModule() {
   try {
      return (await import('expo-camera')).Camera;
   } catch {
      return null;
   }
}
