import { Dialogs } from '@ng-native/device';
import { Storage } from '@ng-native/expo/async-storage';
import { Haptics } from '@ng-native/expo/haptics';
import { Store } from '@ng-native/expo/store';
import { NativeNavigation } from '@ng-native/router';
import { injectService, render, screen, userEvent, type FakeFabricNode } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { SettingsScreen } from './settings.screen.ts';
import { appConfig } from '../../app.config.ts';
import { SqliteBloodTypeRepository } from '../../blood-type/data/sqlite-blood-type.repository.ts';
import { SqlitePersonRepository } from '../../person/data/sqlite-person.repository.ts';
import { javiko, pablo, seedPersons, useMemoryDatabase } from '../../testing/database.ts';
import { fakePhone } from '../../testing/lock.ts';

// The screen counts the custom blood types, so it reads the database: a fresh in-memory one.
useMemoryDatabase();

function setup(stored: Record<string, string> = {}, agrees = false) {
  const disk = new Map(Object.entries(stored));
  const storage = new Store({
    get: async (key) => disk.get(key) ?? null,
    set: async (key, value) => void disk.set(key, value),
    remove: async (key) => void disk.delete(key),
  });
  const confirm = vi.fn(async () => agrees);
  const notify = vi.fn();
  const tell = vi.fn(async () => {});
  const navigation = { push: vi.fn(async () => true), back: vi.fn() };
  const providers = [
    ...appConfig.providers,
    { provide: Storage, useValue: storage },
    { provide: Dialogs, useValue: { confirm, notify, tell } },
    { provide: Haptics.SOURCE, useValue: null },
    { provide: NativeNavigation, useValue: navigation },
  ];
  return { disk, storage, confirm, notify, tell, navigation, providers };
}

/** The native segmented picker: off a device it commits as a plain view carrying its props. */
function picker(nodes: readonly FakeFabricNode[]): FakeFabricNode | undefined {
  for (const node of nodes) {
    if (node.props['label'] === 'Tema') return node;
    const found = picker(node.children);
    if (found) return found;
  }
  return undefined;
}

test('shows the system theme until one is chosen', async () => {
  const { providers } = setup();
  const { fabric } = await render(SettingsScreen, { providers });

  expect(picker(fabric.committed)?.props['selection']).toBe('system');
});

test('marks the saved theme as chosen', async () => {
  const { providers } = setup({ theme: JSON.stringify('dark') });
  const result = await render(SettingsScreen, { providers });
  await result.fixture.detectChanges();

  expect(picker(result.fabric.committed)?.props['selection']).toBe('dark');
});

test('saves the theme the user picks', async () => {
  const { disk, storage, providers } = setup();
  const result = await render(SettingsScreen, { providers });

  result.fabric.emit(picker(result.fabric.committed)!, 'topSelectionChange', { selection: 'light' });
  await result.fixture.detectChanges();
  await storage.flush();

  expect(disk.get('theme')).toBe(JSON.stringify('light'));
  expect(picker(result.fabric.committed)?.props['selection']).toBe('light');
});

test('says where the data lives', async () => {
  const { providers } = setup();
  await render(SettingsScreen, { providers });

  expect(screen.getByText(/se guardan en este teléfono/)).toBeTruthy();
});

test('asks before deleting everything', async () => {
  const { confirm, providers } = setup();
  await render(SettingsScreen, { providers });

  await userEvent.setup().press(screen.getByRole('button', { name: 'Borrar todos los datos' }));

  expect(confirm).toHaveBeenCalledWith('¿Borrar todos los datos?', expect.objectContaining({ destructive: true }));
});

test('opens the blood types from its row', async () => {
  const { navigation, providers } = setup();
  await render(SettingsScreen, { providers });

  await userEvent.setup().press(screen.getByRole('button', { name: 'Tipos de sangre' }));

  expect(navigation.push).toHaveBeenCalledWith(['/settings/blood-types']);
});

test('counts the custom blood types on the row', async () => {
  await injectService(SqliteBloodTypeRepository, { providers: [SqliteBloodTypeRepository] }).create('BOMBAY');
  const { providers } = setup();
  await render(SettingsScreen, { providers });

  expect(await screen.findByRole('button', { name: 'Tipos de sangre, 1 propio' })).toBeTruthy();
});

test('keeps everything when the confirmation is refused', async () => {
  await seedPersons([pablo, javiko]);
  const { providers } = setup({}, false);
  await render(SettingsScreen, { providers });

  await userEvent.setup().press(screen.getByRole('button', { name: 'Borrar todos los datos' }));

  expect(await injectService(SqlitePersonRepository, { providers: [SqlitePersonRepository] }).list()).toHaveLength(2);
});

test('deletes every person and custom blood type once confirmed, and keeps the standard types', async () => {
  await seedPersons([pablo, javiko]);
  const types = injectService(SqliteBloodTypeRepository, { providers: [SqliteBloodTypeRepository] });
  await types.create('BOMBAY');
  const { notify, providers } = setup({}, true);
  await render(SettingsScreen, { providers });

  await userEvent.setup().press(await screen.findByRole('button', { name: 'Borrar todos los datos' }));
  await vi.waitFor(() => expect(notify).toHaveBeenCalledWith('Datos borrados'));

  expect(await injectService(SqlitePersonRepository, { providers: [SqlitePersonRepository] }).list()).toEqual([]);
  expect((await types.list()).map((type) => type.code)).toEqual(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);
  expect(await screen.findByRole('button', { name: 'Tipos de sangre' })).toBeTruthy();
});

test('opens sharing and receiving from their rows', async () => {
  const { navigation, providers } = setup();
  await render(SettingsScreen, { providers });
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: 'Compartir personas' }));
  await user.press(screen.getByRole('button', { name: 'Escanear códigos' }));

  expect(navigation.push).toHaveBeenCalledWith(['/settings/share']);
  expect(navigation.push).toHaveBeenCalledWith(['/settings/scan']);
});

test('says the data only leaves in a code the user shows', async () => {
  const { providers } = setup();
  await render(SettingsScreen, { providers });

  expect(screen.getByText(/solo salen cuando tú muestras un código QR/)).toBeTruthy();
});

test('says the data is gone where no toast would', async () => {
  await seedPersons([pablo]);
  const { tell, providers } = setup({}, true);
  await render(SettingsScreen, { providers });

  await userEvent.setup().press(await screen.findByRole('button', { name: 'Borrar todos los datos' }));

  await vi.waitFor(() => expect(tell).toHaveBeenCalledWith('Datos borrados', 'Ya no queda ninguna persona en este teléfono.'));
});

test('shows the version the app was built with', async () => {
  const { providers } = setup();
  await render(SettingsScreen, { providers });

  expect(screen.getByText(/^Versión \d+\.\d+\.\d+$/)).toBeTruthy();
});

test('opens the code that shares the app from its row', async () => {
  const { navigation, providers } = setup();
  await render(SettingsScreen, { providers });

  await userEvent.setup().press(screen.getByRole('button', { name: 'Compartir la app' }));

  expect(navigation.push).toHaveBeenCalledWith(['/settings/app']);
});

/** The screen on a phone with a fingerprint, once the saved privacy choices are read. */
async function withPhone(phone: ReturnType<typeof fakePhone>, agrees = false) {
  const base = setup({}, agrees);
  const result = await render(SettingsScreen, { providers: [...base.providers, ...phone.providers] });
  await vi.waitFor(() => expect(phone.storage.ready()).toBe(true));
  await result.fixture.detectChanges();
  return { ...base, ...result };
}

test('turns the lock on once the owner passes the prompt', async () => {
  const phone = fakePhone();
  const { fabric, fixture } = await withPhone(phone);

  fabric.emit(screen.getByRole('switch', { name: 'Bloquear al abrir' }), 'topChange', { value: true });
  await vi.waitFor(async () => {
    await fixture.detectChanges();
    expect(screen.getByRole('switch', { name: 'Bloquear al abrir' }).props['accessibilityState']).toMatchObject({ checked: true });
  });
  await phone.storage.flush();

  expect(phone.authenticate).toHaveBeenCalledWith(expect.objectContaining({ promptMessage: 'Activa el bloqueo de Tipo+' }));
  expect(phone.disk.get('lock.open')).toBe('true');
});

test('leaves the protection off and says why on a phone without a screen lock', async () => {
  const phone = fakePhone({}, { success: false, error: 'not_enrolled' });
  const { fabric, tell } = await withPhone(phone);

  fabric.emit(screen.getByRole('switch', { name: 'Proteger compartir y borrar' }), 'topChange', { value: true });

  await vi.waitFor(() => expect(tell).toHaveBeenCalledWith('El teléfono no tiene bloqueo', expect.stringContaining('Configura')));
  expect(phone.disk.has('lock.actions')).toBe(false);
});

test('deletes nothing when the owner does not confirm it is them', async () => {
  await seedPersons([pablo, javiko]);
  const phone = fakePhone({ 'lock.actions': true }, { success: false, error: 'user_cancel' });
  const { confirm } = await withPhone(phone, true);

  await userEvent.setup().press(screen.getByRole('button', { name: 'Borrar todos los datos' }));
  await vi.waitFor(() => expect(phone.authenticate).toHaveBeenCalledWith(expect.objectContaining({ promptMessage: 'Confirma que eres tú para borrar todos los datos' })));

  expect(confirm).toHaveBeenCalled();
  expect(await injectService(SqlitePersonRepository, { providers: [SqlitePersonRepository] }).list()).toHaveLength(2);
});
