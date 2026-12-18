import type { Provider } from '@angular/core';
import { AppState, type AppStatus } from '@ng-native/device';
import { Storage } from '@ng-native/expo/async-storage';
import { Biometrics, type AuthenticationResult } from '@ng-native/expo/biometrics';
import { Store } from '@ng-native/expo/store';
import { vi } from 'vitest';

/**
 * The phone as the lock sees it: what is saved on it, its fingerprint prompt and whether the app
 * is in front. `answer` is what the prompt says each time it is asked, and can be changed.
 */
export function fakePhone(stored: Record<string, unknown> = {}, answer: AuthenticationResult = { success: true }) {
  const disk = new Map(Object.entries(stored).map(([key, value]) => [key, JSON.stringify(value)]));
  const storage = new Store({
    get: async (key) => disk.get(key) ?? null,
    set: async (key, value) => void disk.set(key, value),
    remove: async (key) => void disk.delete(key),
  });
  const phone = {
    disk,
    storage,
    answer,
    authenticate: vi.fn(async (_options?: { promptMessage?: string }) => phone.answer),
    /** Sends the app to the background, or brings it back. */
    move(status: AppStatus): void {
      current = status;
      listeners.forEach((listener) => listener(status));
    },
    providers: [] as Provider[],
  };
  let current: AppStatus = 'active';
  const listeners = new Set<(status: AppStatus) => void>();
  phone.providers = [
    { provide: Storage, useValue: storage },
    {
      provide: Biometrics.SOURCE,
      useValue: {
        hasHardwareAsync: async () => true,
        isEnrolledAsync: async () => true,
        supportedAuthenticationTypesAsync: async () => [1],
        authenticateAsync: phone.authenticate,
      },
    },
    {
      provide: AppState.SOURCE,
      useValue: {
        current: () => current,
        subscribe: (listener: (status: AppStatus) => void) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      },
    },
  ];
  return phone;
}
