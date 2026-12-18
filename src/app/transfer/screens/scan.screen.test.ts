import { signal } from '@angular/core';
import { DeepLinks } from '@ng-native/device';
import { Haptics } from '@ng-native/expo/haptics';
import { NativeNavigation } from '@ng-native/router';
import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { appConfig } from '../../app.config.ts';
import { CAMERA_ACCESS, type CameraAccess } from '../components/qr-camera.ts';
import { encodePages } from '../data/transfer.codec.ts';
import { TransferSession } from '../data/transfer.session.ts';
import type { TransferPerson } from '../model/transfer.model.ts';
import { ScanScreen } from './scan.screen.ts';

const pablo: TransferPerson = { name: 'Pablo', lastName: 'Gutierrez', dni: '0105566038', bloodTypeCode: 'AB-', phone: '0991234567', email: 'pablo@example.com' };
const family: TransferPerson[] = Array.from({ length: 12 }, (_, index) => ({ ...pablo, name: `Persona ${index + 1}`, dni: String(1000000000 + index) }));

type Status = 'granted' | 'undetermined' | 'denied';

async function setup(status: Status = 'granted', inputs: Record<string, unknown> = {}) {
  const current = signal<Status | 'unknown'>(status);
  const access: CameraAccess = {
    status: current,
    granted: signal(status === 'granted'),
    blocked: signal(status === 'denied'),
    check: vi.fn(async () => status === 'granted'),
    request: vi.fn(async () => true),
  };
  const navigation = { push: vi.fn(async () => true), replace: vi.fn(async () => true), back: vi.fn() };
  const openSettings = vi.fn();
  const session = new TransferSession();
  const result = await render(ScanScreen, {
    inputs,
    providers: [
      ...appConfig.providers,
      { provide: CAMERA_ACCESS, useValue: access },
      { provide: TransferSession, useValue: session },
      { provide: NativeNavigation, useValue: navigation },
      { provide: DeepLinks.SOURCE, useValue: { launchUrl: async () => null, subscribe: () => () => {}, open: vi.fn(), openSettings } },
      { provide: Haptics.SOURCE, useValue: null },
    ],
  });
  /** What the camera does when it sees a code. */
  const see = async (text: string) => {
    result.fabric.emit(screen.getByTestId('qr-camera'), 'topBarcodeScanned', { data: text });
    await result.fixture.detectChanges();
  };
  return { ...result, access, navigation, openSettings, session, see };
}

test('reads only QR codes, with the back camera', async () => {
  await setup();

  const camera = screen.getByTestId('qr-camera');
  expect(camera.props['facing']).toBe('back');
  expect(camera.props['barcodeScannerEnabled']).toBe(true);
  expect(camera.props['barcodeScannerSettings']).toEqual({ barcodeTypes: ['qr'] });
});

test('waits for a code: nothing is received and no review opens by itself', async () => {
  const { navigation, session } = await setup('granted', { base: '/settings' });

  expect(session.received()).toEqual([]);
  expect(navigation.replace).not.toHaveBeenCalled();
});

test('a single code goes straight to the review, in the stack it was opened in', async () => {
  const { navigation, session, see } = await setup('granted', { base: '/settings' });

  await see(encodePages([pablo], 'ab12')[0].text);

  expect(session.received()).toEqual([pablo]);
  expect(navigation.replace).toHaveBeenCalledWith(['/settings', 'scan', 'review']);
});

test('counts the codes of a set as they are read and says which are missing', async () => {
  const { navigation, see } = await setup();
  const pages = encodePages(family, 'ab12');
  expect(pages.length).toBeGreaterThan(2);

  await see(pages[1].text);
  await see(pages[1].text);

  expect(screen.getByText(`1 de ${pages.length} códigos leídos`)).toBeTruthy();
  const missing = pages.map((_, index) => index + 1).filter((page) => page !== 2).join(', ');
  expect(screen.getByLabelText(`Faltan los códigos ${missing}`)).toBeTruthy();
  expect(navigation.replace).not.toHaveBeenCalled();
});

test('opens the review by itself when the last code is read, in any order', async () => {
  const { navigation, session, see } = await setup();
  const pages = encodePages(family, 'ab12');

  for (const page of [...pages].reverse()) await see(page.text);

  expect(session.received()).toEqual(family);
  expect(navigation.replace).toHaveBeenCalledTimes(1);
  expect(navigation.replace).toHaveBeenCalledWith(['/home', 'scan', 'review']);
  expect(screen.getByTestId('qr-camera').props['barcodeScannerEnabled']).toBe(false);
});

test('says when a code is not from Tipo+ and keeps reading', async () => {
  const { navigation, session, see } = await setup();

  await see('https://example.com');

  expect(screen.getByRole('alert')).toBeTruthy();
  expect(screen.getByText('Ese código no es de Tipo+.')).toBeTruthy();
  expect(session.received()).toEqual([]);

  await see(encodePages([pablo], 'ab12')[0].text);
  expect(navigation.replace).toHaveBeenCalled();
});

test('does not mix a code of another set into the one being read', async () => {
  const { see } = await setup();

  await see(encodePages(family, 'ab12')[0].text);
  await see(encodePages(family, 'zz99')[1].text);

  expect(screen.getByText(/Ese código es de otro envío/)).toBeTruthy();
  expect(screen.getByText(/^1 de \d+ códigos leídos$/)).toBeTruthy();
});

test('explains why it wants the camera before asking for it', async () => {
  const { access } = await setup('undetermined');

  expect(screen.queryByTestId('qr-camera')).toBeNull();
  expect(screen.getByText(/No se guarda ninguna foto/)).toBeTruthy();

  await userEvent.setup().press(screen.getByRole('button', { name: 'Permitir cámara' }));

  expect(access.request).toHaveBeenCalled();
});

test('sends to the system settings once the camera was refused', async () => {
  const { access, openSettings } = await setup('denied');

  await userEvent.setup().press(screen.getByRole('button', { name: 'Abrir ajustes' }));

  expect(openSettings).toHaveBeenCalled();
  expect(access.request).not.toHaveBeenCalled();
});

test('forgets a set that will not be finished and reads another from its first code', async () => {
  const { navigation, see } = await setup();
  await see(encodePages(family, 'ab12')[0].text);
  expect(screen.getByText(/^1 de \d+ códigos leídos$/)).toBeTruthy();

  await userEvent.setup().press(screen.getByRole('button', { name: 'Empezar de nuevo' }));

  expect(screen.getByText('Apunta al código QR')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Empezar de nuevo' })).toBeNull();

  await see(encodePages([pablo], 'zz99')[0].text);
  expect(navigation.replace).toHaveBeenCalled();
});
