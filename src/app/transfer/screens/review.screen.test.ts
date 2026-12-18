import { Dialogs } from '@ng-native/device';
import { Crypto } from '@ng-native/expo/crypto';
import { Haptics } from '@ng-native/expo/haptics';
import { NativeNavigation } from '@ng-native/router';
import { injectService, render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { appConfig } from '../../app.config.ts';
import { SqlitePersonRepository } from '../../person/data/sqlite-person.repository.ts';
import { SqliteBloodTypeRepository } from '../../blood-type/data/sqlite-blood-type.repository.ts';
import { javiko, pablo, seedPersons, useMemoryDatabase } from '../../testing/database.ts';
import { TransferSession } from '../data/transfer.session.ts';
import type { TransferPerson } from '../model/transfer.model.ts';
import { ReviewScreen } from './review.screen.ts';

useMemoryDatabase();

let ids = 0;

const beto: TransferPerson = { name: 'Beto', lastName: 'Gómez', dni: '0911111111', bloodTypeCode: 'BOMBAY' };
const carla: TransferPerson = { name: 'Carla', lastName: 'Ruiz', dni: '0922222222', bloodTypeCode: 'O-' };

async function setup(received: TransferPerson[], inputs: Record<string, unknown> = {}) {
  const navigation = { push: vi.fn(async () => true), replace: vi.fn(async () => true), back: vi.fn() };
  const notify = vi.fn();
  const tell = vi.fn(async () => {});
  const session = new TransferSession();
  session.received.set(received);
  const result = await render(ReviewScreen, {
    inputs,
    providers: [
      ...appConfig.providers,
      { provide: TransferSession, useValue: session },
      { provide: NativeNavigation, useValue: navigation },
      { provide: Dialogs, useValue: { notify, tell } },
      { provide: Haptics.SOURCE, useValue: null },
      { provide: Crypto.SOURCE, useValue: { randomUUID: () => `new-${++ids}` } },
    ],
  });
  await screen.findByRole('button');
  return { ...result, navigation, notify, tell, session };
}

const saved = () => injectService(SqlitePersonRepository, { providers: [SqlitePersonRepository] }).list();

test('shows the new people and saves nothing until asked', async () => {
  await seedPersons([javiko]);
  await setup([beto, carla]);

  expect(screen.getByText('Nuevas (2)')).toBeTruthy();
  expect(screen.getByLabelText('Beto Gómez, tipo de sangre BOMBAY, cédula 0 9 1 1 1 1 1 1 1 1')).toBeTruthy();
  expect(screen.getByText('Se agregará BOMBAY a tus tipos de sangre.')).toBeTruthy();
  expect((await saved()).map((person) => person.name)).toEqual(['Javiko']);
});

test('adds the new people with the blood type they bring, and goes back', async () => {
  await seedPersons([javiko]);
  const { navigation, notify, session } = await setup([beto, carla]);

  await userEvent.setup().press(screen.getByRole('button', { name: 'Agregar 2 personas' }));
  await vi.waitFor(() => expect(navigation.back).toHaveBeenCalled());

  expect((await saved()).map((person) => person.name)).toEqual(['Beto', 'Carla', 'Javiko']);
  const types = await injectService(SqliteBloodTypeRepository, { providers: [SqliteBloodTypeRepository] }).list();
  expect(types.find((type) => type.code === 'BOMBAY')?.custom).toBe(true);
  expect(notify).toHaveBeenCalledWith('2 personas agregadas');
  expect(session.received()).toEqual([]);
});

test('leaves a person it already has as it is unless Actualizar is on', async () => {
  await seedPersons([pablo]);
  await setup([{ ...pablo, bloodTypeCode: 'O+' }, beto]);

  expect(screen.getByText('Ya la tienes')).toBeTruthy();
  expect(screen.getByLabelText('Tipo de sangre: tienes A B negativo, llega O positivo')).toBeTruthy();

  await userEvent.setup().press(screen.getByRole('button', { name: 'Agregar 1 persona' }));
  await vi.waitFor(async () => expect(await saved()).toHaveLength(2));

  expect((await saved()).find((person) => person.dni === pablo.dni)?.bloodTypeCode).toBe('AB-');
});

test('updates the person once Actualizar is turned on', async () => {
  await seedPersons([pablo]);
  const { fabric, fixture, navigation } = await setup([{ ...pablo, bloodTypeCode: 'O+' }]);

  expect(screen.getByRole('button', { name: 'Listo, no hay nada que agregar' })).toBeTruthy();

  const toggle = screen.getByRole('switch', { name: 'Actualizar a Pablo Mesias Gutierrez Urgiles con lo que llega' });
  fabric.emit(toggle, 'topChange', { value: true });
  await fixture.detectChanges();
  await userEvent.setup().press(screen.getByRole('button', { name: 'Actualizar 1 persona' }));
  await vi.waitFor(() => expect(navigation.back).toHaveBeenCalled());

  expect((await saved())[0]).toMatchObject({ dni: pablo.dni, bloodTypeCode: 'O+', name: pablo.name });
});

test('says so when the person it has is the same, and offers nothing to save', async () => {
  await seedPersons([pablo]);
  const { navigation } = await setup([pablo]);

  expect(screen.getByText('Mismos datos, no cambia nada')).toBeTruthy();
  expect(screen.queryByRole('switch')).toBeNull();

  await userEvent.setup().press(screen.getByRole('button', { name: 'Listo, no hay nada que agregar' }));

  expect(navigation.back).toHaveBeenCalled();
});

test('names both things the button does', async () => {
  await seedPersons([pablo]);
  const { fabric, fixture } = await setup([{ ...pablo, phone: '0980000000' }, beto, carla]);

  fabric.emit(screen.getByRole('switch'), 'topChange', { value: true });
  await fixture.detectChanges();

  expect(screen.getByRole('button', { name: 'Agregar 2 personas y actualizar 1' })).toBeTruthy();
});

test('leaves out a new person once unmarked', async () => {
  const { navigation } = await setup([beto, carla]);
  const user = userEvent.setup();

  const box = screen.getByRole('checkbox', { name: /^Carla Ruiz/ });
  expect(box.props['accessibilityState']).toEqual({ checked: true });
  await user.press(box);

  expect(screen.getByRole('checkbox', { name: /^Carla Ruiz/ }).props['accessibilityState']).toEqual({ checked: false });
  await user.press(screen.getByRole('button', { name: 'Agregar 1 persona' }));
  await vi.waitFor(() => expect(navigation.back).toHaveBeenCalled());

  expect((await saved()).map((person) => person.name)).toEqual(['Beto']);
});

test('does not add the blood type of a person left out', async () => {
  await setup([beto, carla]);

  await userEvent.setup().press(screen.getByRole('checkbox', { name: /^Beto Gómez/ }));

  expect(screen.queryByText('Se agregará BOMBAY a tus tipos de sangre.')).toBeNull();
});

test('offers nothing to save once every new person is unmarked', async () => {
  await setup([beto]);

  await userEvent.setup().press(screen.getByRole('checkbox', { name: /^Beto Gómez/ }));

  expect(screen.getByRole('button', { name: 'Listo, no hay nada que agregar' })).toBeTruthy();
});

test('says it worked when it goes back to Ajustes, where no list shows it', async () => {
  const { navigation, tell } = await setup([beto], { base: '/settings' });

  await userEvent.setup().press(screen.getByRole('button', { name: 'Agregar 1 persona' }));
  await vi.waitFor(() => expect(navigation.back).toHaveBeenCalled());

  expect(tell).toHaveBeenCalledWith('1 persona agregada', 'Están en la pestaña Personas.');
});

test('says nothing more when it goes back to the list of Personas', async () => {
  const { navigation, tell } = await setup([beto]);

  await userEvent.setup().press(screen.getByRole('button', { name: 'Agregar 1 persona' }));
  await vi.waitFor(() => expect(navigation.back).toHaveBeenCalled());

  expect(tell).not.toHaveBeenCalled();
});
