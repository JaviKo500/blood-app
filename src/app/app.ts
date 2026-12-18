import { Component, inject } from '@angular/core';
import { SafeAreaProvider, View } from '@ng-native/components';
import { StatusBar } from '@ng-native/device';
import { nativePlatform } from '@ng-native/fabric';
import { NativeStackOutlet } from '@ng-native/router';
import { LockCover } from './lock/components/lock-cover';
import { LockStore } from './lock/data/lock.store';
import { ThemePreference } from './shared/theme.shared';

/**
 * Element names are lowercase, and that is load-bearing rather than style: an uppercase name is
 * read as an unknown Angular component and commits as a plain view with nothing in it.
 */
@Component({
  imports: [ SafeAreaProvider, NativeStackOutlet, View, LockCover],
  selector: 'app-root',
  template: `
    <safe-area-provider class="bg-neutral-100 dark:bg-neutral-950">
      <!-- Under the cover the screens stay mounted, and out of a screen reader's reach. -->
      <view class="flex-1" [aria-hidden]="lock.locked()">
        <native-stack-outlet />
      </view>
      @if (lock.locked()) {
        <lock-cover />
      }
    </safe-area-provider>
  `,
  host: { '[class]': 'platformClass', '[style]': 'fill' },
})
export class App {
  protected readonly platformClass = `platform-${nativePlatform()}`;
  protected readonly fill = { flex: 1 };
  protected readonly lock = inject(LockStore);

  constructor() {
    // Restores the saved theme at startup, before the settings tab is ever opened.
    inject(ThemePreference);
    // Light content on a dark theme, dark on a light one, including a theme the app forced.
    inject(StatusBar).set({ style: 'auto' });
  }
}
