import { Brightness } from '@ng-native/expo/brightness';
import { Haptics } from '@ng-native/expo/haptics';
import { KeepAwake } from '@ng-native/expo/keep-awake';
import { ScreenCapture } from '@ng-native/expo/screen-capture';
import { NativeNavigation } from '@ng-native/router';
import { render, screen, userEvent, type FakeFabricNode } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { appConfig } from '../../app.config.ts';
import { javiko, maria, pablo, seedPersons, useMemoryDatabase } from '../../testing/database.ts';
import { fakePhone } from '../../testing/lock.ts';
import { decodePage } from '../data/transfer.codec.ts';
import { TransferSession } from '../data/transfer.session.ts';
import { ShareQrScreen } from './share-qr.screen.ts';
import { ShareSelectScreen } from './share-select.screen.ts';

useMemoryDatabase();

function setup() {
  const navigation = { push: vi.fn(async () => true), replace: vi.fn(async () => true), back: vi.fn() };
  const session = new TransferSession();
  const providers = [
    ...appConfig.providers,
    { provide: TransferSession, useValue: session },
    { provide: NativeNavigation, useValue: navigation },
    { provide: Haptics.SOURCE, useValue: null },
  ];
  return { navigation, session, providers };
}

/** Whether anything under these nodes is an SVG path: the code itself. */
const drawsPath = (nodes: readonly FakeFabricNode[]): boolean =>
  nodes.some((node) => node.viewName === 'RNSVGPath' || drawsPath(node.children));

test('shows one code for the person of a ficha, named', async () => {
  const [saved] = await seedPersons([pablo]);
  const { providers } = setup();
  const { fabric } = await render(ShareQrScreen, { providers, inputs: { id: saved.id } });

  expect(await screen.findByLabelText('Código QR con los datos de Pablo Mesias Gutierrez Urgiles')).toBeTruthy();
  expect(screen.getByText('Pablo Mesias Gutierrez Urgiles')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Código siguiente' })).toBeNull();
  expect(screen.getByText(/verá nombre, cédula, tipo de sangre y contacto/)).toBeTruthy();
  expect(drawsPath(fabric.committed)).toBe(true);
});

test('pages through the codes of the people chosen in Ajustes', async () => {
  const many = Array.from({ length: 12 }, (_, index) => ({ ...pablo, name: `Persona ${String(index + 1).padStart(2, '0')}`, dni: String(1000000000 + index) }));
  const saved = await seedPersons(many);
  const { providers, session } = setup();
  session.sharing.set(saved.map((person) => person.id));
  await render(ShareQrScreen, { providers });
  const user = userEvent.setup();

  expect(await screen.findByText(/^Código 1 de \d$/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Código anterior' }).props['accessibilityState']).toMatchObject({ disabled: true });

  await user.press(screen.getByRole('button', { name: 'Código siguiente' }));

  expect(screen.getByText(/^Código 2 de \d$/)).toBeTruthy();
  expect(screen.getByLabelText(/^Código QR 2 de \d, con los datos de Persona/)).toBeTruthy();
});

test('says there is no one to share when the person is gone', async () => {
  const { providers } = setup();
  await render(ShareQrScreen, { providers, inputs: { id: 'missing' } });

  expect(await screen.findByText('No hay personas para compartir')).toBeTruthy();
});

test('starts with everyone marked', async () => {
  await seedPersons([pablo, javiko, maria]);
  const { providers } = setup();
  await render(ShareSelectScreen, { providers });

  const boxes = await screen.findAllByRole('checkbox');
  expect(boxes).toHaveLength(3);
  expect(boxes.every((box) => (box.props['accessibilityState'] as { checked: boolean }).checked)).toBe(true);
  expect(screen.getByText('Todas marcadas (3)')).toBeTruthy();
});

test('shows the codes of the ones left marked', async () => {
  const saved = await seedPersons([pablo, javiko, maria]);
  const { navigation, providers, session } = setup();
  await render(ShareSelectScreen, { providers });
  const user = userEvent.setup();

  await user.press(await screen.findByRole('checkbox', { name: /^Javiko Gutierrez/ }));
  expect(screen.getByText('2 de 3 marcadas')).toBeTruthy();
  await user.press(screen.getByRole('button', { name: 'Mostrar código QR' }));

  const javikoId = saved.find((person) => person.name === 'Javiko')!.id;
  expect(session.sharing()).toHaveLength(2);
  expect(session.sharing()).not.toContain(javikoId);
  expect(navigation.push).toHaveBeenCalledWith(['/settings/share/qr']);
});

test('asks for at least one person instead of showing an empty code', async () => {
  await seedPersons([pablo, javiko]);
  const { navigation, providers } = setup();
  await render(ShareSelectScreen, { providers });
  const user = userEvent.setup();

  await user.press(await screen.findByRole('button', { name: 'Desmarcar todas' }));
  await user.press(screen.getByRole('button', { name: 'Mostrar código QR' }));

  expect(screen.getByRole('alert')).toBeTruthy();
  expect(screen.getByText('Elige al menos una persona')).toBeTruthy();
  expect(navigation.push).not.toHaveBeenCalled();

  await user.press(screen.getByRole('button', { name: 'Marcar todas' }));
  expect(screen.queryByRole('alert')).toBeNull();
});

test('what a code carries is what the other phone reads', async () => {
  // The text the QR is drawn from, by way of the same encoder the screen uses.
  const { encodePages } = await import('../data/transfer.codec.ts');
  const [page] = encodePages([maria], 'ab12');

  expect(decodePage(page.text).persons[0]).toMatchObject(maria);
});

test('keeps the screen on and bright while a code is shown, and lets go when it closes', async () => {
  const [saved] = await seedPersons([pablo]);
  const { providers } = setup();
  const awake = { activate: vi.fn(async () => {}), deactivate: vi.fn(async () => {}) };
  const light = { get: vi.fn(async () => 0.4), set: vi.fn(async () => {}), restore: vi.fn(async () => {}) };
  const { unmount } = await render(ShareQrScreen, {
    inputs: { id: saved.id },
    providers: [...providers, { provide: KeepAwake.SOURCE, useValue: awake }, { provide: Brightness.SOURCE, useValue: light }],
  });
  await screen.findByLabelText(/^Código QR con los datos de Pablo/);

  expect(awake.activate).toHaveBeenCalledWith('share-qr');
  await vi.waitFor(() => expect(light.set).toHaveBeenCalledWith(1));

  unmount();

  await vi.waitFor(() => expect(awake.deactivate).toHaveBeenCalledWith('share-qr'));
  await vi.waitFor(() => expect(light.restore).toHaveBeenCalled());
});

test('shows the codes only to who confirms it is them, once the protection is on', async () => {
  await seedPersons([pablo, javiko]);
  const phone = fakePhone({ 'lock.actions': true }, { success: false, error: 'user_cancel' });
  const { navigation, session, providers } = setup();
  await render(ShareSelectScreen, { providers: [...providers, ...phone.providers] });
  await vi.waitFor(() => expect(phone.storage.ready()).toBe(true));
  const user = userEvent.setup();

  await user.press(await screen.findByRole('button', { name: 'Mostrar código QR' }));
  await vi.waitFor(() => expect(phone.authenticate).toHaveBeenCalledWith(expect.objectContaining({ promptMessage: 'Confirma que eres tú para compartir' })));

  expect(navigation.push).not.toHaveBeenCalled();
  expect(session.sharing()).toHaveLength(0);

  phone.answer = { success: true };
  await user.press(screen.getByRole('button', { name: 'Mostrar código QR' }));

  await vi.waitFor(() => expect(navigation.push).toHaveBeenCalledWith(['/settings/share/qr']));
});

test('keeps the codes out of screenshots', async () => {
  const [saved] = await seedPersons([pablo]);
  const capture = {
    preventScreenCaptureAsync: vi.fn(async () => {}),
    allowScreenCaptureAsync: vi.fn(async () => {}),
    addScreenshotListener: () => ({ remove() {} }),
  };
  const { providers } = setup();
  await render(ShareQrScreen, { providers: [...providers, { provide: ScreenCapture.SOURCE, useValue: capture }], inputs: { id: saved.id } });

  expect(capture.preventScreenCaptureAsync).toHaveBeenCalledWith('private-screen');
});
