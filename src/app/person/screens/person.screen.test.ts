import type { EnvironmentProviders, Provider } from '@angular/core';
import { Dialogs } from '@ng-native/device';
import { Clipboard } from '@ng-native/expo/clipboard';
import { Haptics } from '@ng-native/expo/haptics';
import { ScreenCapture } from '@ng-native/expo/screen-capture';
import { NativeNavigation } from '@ng-native/router';
import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { groupDni, PersonScreen } from './person.screen.ts';
import { appConfig } from '../../app.config.ts';
import { pablo, seedPersons, useMemoryDatabase } from '../../testing/database.ts';
import { fakePhone } from '../../testing/lock.ts';
import { PersonStore } from '../data/person.store.ts';

useMemoryDatabase();

/** The screen with Pablo's ficha open, once it has read him from the database. */
async function open(providers: (Provider | EnvironmentProviders)[]) {
  const [person] = await seedPersons([pablo]);
  const result = await render(PersonScreen, { providers, inputs: { id: person.id } });
  await screen.findByRole('button', { name: 'Borrar persona' });
  return result;
}

function setup(agrees = false) {
  const confirm = vi.fn(async () => agrees);
  const tell = vi.fn(async () => {});
  const notify = vi.fn();
  const navigation = { push: vi.fn(async () => true), back: vi.fn() };
  const pasteboard = { setStringAsync: vi.fn(async () => true), getStringAsync: async () => '', addClipboardListener: () => ({ remove() {} }) };
  const providers = [
    ...appConfig.providers,
    { provide: Dialogs, useValue: { confirm, tell, notify } },
    { provide: NativeNavigation, useValue: navigation },
    { provide: Clipboard.SOURCE, useValue: pasteboard },
    { provide: Haptics.SOURCE, useValue: null },
  ];
  return { confirm, tell, notify, navigation, pasteboard, providers };
}

test('reads the blood type and the cédula first', async () => {
  const { providers } = setup();
  await open(providers);

  expect(screen.getByLabelText('Tipo de sangre A B negativo')).toBeTruthy();
  expect(screen.getByText('010 556 6038')).toBeTruthy();
});

test('copies the cédula as digits when it is pressed', async () => {
  const { pasteboard, providers } = setup();
  await open(providers);

  await userEvent.setup().press(screen.getByRole('button', { name: /^Cédula/ }));

  expect(pasteboard.setStringAsync).toHaveBeenCalledWith('0105566038');
  expect(await screen.findByText('Copiada')).toBeTruthy();
});

test('opens the edit form', async () => {
  const { navigation, providers } = setup();
  await open(providers);

  await userEvent.setup().press(screen.getByRole('button', { name: 'Editar persona' }));

  expect(navigation.push).toHaveBeenCalledWith(['/home/person', 'p1', 'edit']);
});

test('opens the code that shares the person', async () => {
  const { navigation, providers } = setup();
  await open(providers);

  await userEvent.setup().press(screen.getByRole('button', { name: 'Compartir persona' }));

  expect(navigation.push).toHaveBeenCalledWith(['/home/person', 'p1', 'share']);
});

test('asks before deleting the person', async () => {
  const { confirm, navigation, providers } = setup(false);
  await open(providers);

  await userEvent.setup().press(screen.getByRole('button', { name: 'Borrar persona' }));

  expect(confirm).toHaveBeenCalledWith('¿Borrar a Pablo Mesias?', expect.objectContaining({ destructive: true }));
  expect(navigation.back).not.toHaveBeenCalled();
});

test('groups a 10-digit cédula 3-3-4 and leaves anything else as typed', () => {
  expect(groupDni('0105566046')).toBe('010 556 6046');
  expect(groupDni('12345')).toBe('12345');
});

test('says so and stays on the ficha when the person could not be deleted', async () => {
  const { navigation, tell, providers } = setup(true);
  const { componentRef } = await open(providers);
  vi.spyOn(componentRef.injector.get(PersonStore), 'remove').mockRejectedValue(new Error('disk'));

  await userEvent.setup().press(screen.getByRole('button', { name: 'Borrar persona' }));

  await vi.waitFor(() => expect(tell).toHaveBeenCalledWith('No se pudo borrar', expect.stringContaining('sigue en este teléfono')));
  expect(navigation.back).not.toHaveBeenCalled();
});

test('offers the way back when the person is not there', async () => {
  const { navigation, providers } = setup();
  await render(PersonScreen, { providers, inputs: { id: 'gone' } });

  await userEvent.setup().press(await screen.findByRole('button', { name: 'Volver a Personas' }));

  expect(navigation.back).toHaveBeenCalled();
});

test('keeps the blood type and the cédula on one line each, shrinking before they are cut', async () => {
  const { providers } = setup();
  await open(providers);

  expect(screen.getByText('AB\u2212').props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true });
  expect(screen.getByText('010 556 6038').props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true });
});

test('shows no code and deletes nobody until the owner confirms it is them', async () => {
  const phone = fakePhone({ 'lock.actions': true }, { success: false, error: 'user_cancel' });
  const { navigation, providers } = setup(true);
  await open([...providers, ...phone.providers]);
  await vi.waitFor(() => expect(phone.storage.ready()).toBe(true));
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: 'Compartir persona' }));
  await vi.waitFor(() => expect(phone.authenticate).toHaveBeenCalledTimes(1));
  await user.press(screen.getByRole('button', { name: 'Borrar persona' }));
  await vi.waitFor(() => expect(phone.authenticate).toHaveBeenCalledTimes(2));

  expect(navigation.push).not.toHaveBeenCalled();
  expect(navigation.back).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Borrar persona' })).toBeTruthy();

  phone.answer = { success: true };
  await user.press(screen.getByRole('button', { name: 'Compartir persona' }));

  await vi.waitFor(() => expect(navigation.push).toHaveBeenCalledWith(['/home/person', 'p1', 'share']));
});

test('keeps the ficha out of screenshots while it is open', async () => {
  const capture = {
    preventScreenCaptureAsync: vi.fn(async () => {}),
    allowScreenCaptureAsync: vi.fn(async () => {}),
    addScreenshotListener: () => ({ remove() {} }),
  };
  const { providers } = setup();
  const { fixture } = await open([...providers, { provide: ScreenCapture.SOURCE, useValue: capture }]);

  expect(capture.preventScreenCaptureAsync).toHaveBeenCalledWith('private-screen');
  expect(capture.allowScreenCaptureAsync).not.toHaveBeenCalled();

  fixture.componentRef.destroy();

  await vi.waitFor(() => expect(capture.allowScreenCaptureAsync).toHaveBeenCalledWith('private-screen'));
});
