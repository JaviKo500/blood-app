import { Dialogs } from '@ng-native/device';
import { Crypto } from '@ng-native/expo/crypto';
import { openDatabasesWith } from '@ng-native/expo/database';
import { Haptics } from '@ng-native/expo/haptics';
import { injectService, memoryDatabase, render, screen, userEvent } from '@ng-native/testing';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { BloodTypesScreen } from './blood-types.screen.ts';
import { BloodTypeStore } from '../../blood-type/data/blood-type.store.ts';
import { appConfig } from '../../app.config.ts';
import { bloodDatabase } from '../../core/data/app.database.ts';
import { SqlitePersonRepository } from '../../person/data/sqlite-person.repository.ts';

let restore: () => void;

// The real repository on a fresh in-memory SQLite: the eight standard types and nothing else.
beforeEach(() => (restore = openDatabasesWith(() => memoryDatabase())));
afterEach(async () => {
  await bloodDatabase.close();
  restore();
});

function setup(agrees = true) {
  const confirm = vi.fn(async () => agrees);
  const providers = [
    ...appConfig.providers,
    { provide: Dialogs, useValue: { confirm } },
    { provide: Haptics.SOURCE, useValue: null },
  ];
  return { confirm, providers };
}

async function add(code: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Nuevo tipo de sangre'), code);
  await user.press(screen.getByRole('button', { name: 'Agregar' }));
}

test('shows the standard types and no custom one at first', async () => {
  const { providers } = setup();
  await render(BloodTypesScreen, { providers });

  expect(await screen.findByLabelText('Tipo de sangre A B negativo')).toBeTruthy();
  expect(screen.getByText('Todavía no has agregado ninguno.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Borrar tipo/ })).toBeNull();
});

test('adds a type in upper case and empties the field', async () => {
  const { providers } = setup();
  await render(BloodTypesScreen, { providers });
  await screen.findByLabelText('Tipo de sangre A positivo');

  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Nuevo tipo de sangre'), ' bombay ');
  expect(screen.getByDisplayValue(' bombay ')).toBeTruthy();
  await user.press(screen.getByRole('button', { name: 'Agregar' }));

  expect(await screen.findByRole('button', { name: 'Borrar tipo BOMBAY' })).toBeTruthy();
  expect(screen.queryByDisplayValue(' bombay ')).toBeNull();
  expect(screen.queryByText('Escribe el tipo de sangre')).toBeNull();
});

test('asks for a type instead of adding an empty one', async () => {
  const { providers } = setup();
  await render(BloodTypesScreen, { providers });
  await screen.findByLabelText('Tipo de sangre A positivo');

  await userEvent.setup().press(screen.getByRole('button', { name: 'Agregar' }));

  expect(screen.getByText('Escribe el tipo de sangre')).toBeTruthy();
});

test('refuses a type that already exists, whatever its case', async () => {
  const { providers } = setup();
  await render(BloodTypesScreen, { providers });
  await screen.findByLabelText('Tipo de sangre A positivo');

  await add('ab-');

  expect(screen.getByText('Ese tipo ya existe')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Borrar tipo/ })).toBeNull();
});

test('refuses a type longer than six characters', async () => {
  const { providers } = setup();
  await render(BloodTypesScreen, { providers });
  await screen.findByLabelText('Tipo de sangre A positivo');

  await add('RH NULL');

  expect(screen.getByText('Máximo 6 caracteres')).toBeTruthy();
});

test('deletes a custom type once the person confirms', async () => {
  const { confirm, providers } = setup(true);
  await render(BloodTypesScreen, { providers });
  await screen.findByLabelText('Tipo de sangre A positivo');
  await add('BOMBAY');

  await userEvent.setup().press(await screen.findByRole('button', { name: 'Borrar tipo BOMBAY' }));

  expect(confirm).toHaveBeenCalledWith('¿Borrar el tipo BOMBAY?', expect.objectContaining({ destructive: true }));
  expect(await screen.findByText('Todavía no has agregado ninguno.')).toBeTruthy();
});

test('keeps the type when the person cancels', async () => {
  const { providers } = setup(false);
  await render(BloodTypesScreen, { providers });
  await screen.findByLabelText('Tipo de sangre A positivo');
  await add('BOMBAY');

  await userEvent.setup().press(await screen.findByRole('button', { name: 'Borrar tipo BOMBAY' }));

  expect(screen.getByRole('button', { name: 'Borrar tipo BOMBAY' })).toBeTruthy();
});

test('keeps a type somebody has and says why', async () => {
  const { providers } = setup(true);
  await render(BloodTypesScreen, { providers });
  await screen.findByLabelText('Tipo de sangre A positivo');
  await add('BOMBAY');
  await screen.findByRole('button', { name: 'Borrar tipo BOMBAY' });
  await injectService(SqlitePersonRepository, {
    providers: [SqlitePersonRepository, { provide: Crypto.SOURCE, useValue: { randomUUID: () => 'person-1' } }],
  }).create({ name: 'Ana', lastName: 'Pérez', dni: '0105566046', bloodTypeCode: 'BOMBAY' });

  await userEvent.setup().press(screen.getByRole('button', { name: 'Borrar tipo BOMBAY' }));

  expect(await screen.findByText('BOMBAY: Lo usa 1 persona. Cámbiale el tipo antes de borrarlo.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Borrar tipo BOMBAY' })).toBeTruthy();
});

test('keeps the field labelled and says when a type could not be deleted for another reason', async () => {
  const { providers } = setup();
  const { componentRef } = await render(BloodTypesScreen, { providers });
  await screen.findByLabelText('Tipo de sangre A B negativo');
  await add('bombay');
  expect(screen.getByText('Nuevo tipo', { includeHiddenElements: true })).toBeTruthy();

  const store = componentRef.injector.get(BloodTypeStore);
  vi.spyOn(store, 'remove').mockRejectedValue(new Error('disk'));
  await userEvent.setup().press(await screen.findByRole('button', { name: 'Borrar tipo BOMBAY' }));

  expect(await screen.findByText('No se pudo borrar BOMBAY. Inténtalo de nuevo.')).toBeTruthy();
});
