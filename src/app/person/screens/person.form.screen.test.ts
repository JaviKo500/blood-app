import { Dialogs } from '@ng-native/device';
import { Crypto } from '@ng-native/expo/crypto';
import { openDatabasesWith } from '@ng-native/expo/database';
import { Haptics } from '@ng-native/expo/haptics';
import { NativeNavigation } from '@ng-native/router';
import { injectService, memoryDatabase, render, screen, userEvent } from '@ng-native/testing';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { PersonFormScreen } from './person.form.screen.ts';
import { appConfig } from '../../app.config.ts';
import { SqliteBloodTypeRepository } from '../../blood-type/data/sqlite-blood-type.repository.ts';
import { bloodDatabase } from '../../core/data/app.database.ts';
import { SqlitePersonRepository } from '../data/sqlite-person.repository.ts';

let restore: () => void;
let ids = 0;

// The form reads the blood types and saves the person: the real repositories, on a fresh
// in-memory SQLite for every test.
beforeEach(() => (restore = openDatabasesWith(() => memoryDatabase())));
afterEach(async () => {
  await bloodDatabase.close();
  restore();
});

const crypto = { provide: Crypto.SOURCE, useValue: { randomUUID: () => `person-${++ids}` } };
const persons = () => injectService(SqlitePersonRepository, { providers: [SqlitePersonRepository, crypto] });

function setup() {
  const navigation = { push: vi.fn(async () => true), back: vi.fn() };
  const providers = [
    ...appConfig.providers,
    { provide: NativeNavigation, useValue: navigation },
    { provide: Haptics.SOURCE, useValue: null },
    crypto,
  ];
  return { navigation, providers };
}

test('saves a new person once the required fields are filled', async () => {
  const { navigation, providers } = setup();
  await render(PersonFormScreen, { providers });
  const user = userEvent.setup();

  await user.type(screen.getByLabelText('Nombres'), 'Ana');
  await user.type(screen.getByLabelText('Apellidos'), 'Mesias');
  await user.type(screen.getByLabelText('Cédula'), '0105566038');
  await user.press(await screen.findByRole('radio', { name: 'Tipo de sangre O negativo' }));
  await user.press(screen.getByRole('button', { name: 'Guardar' }));

  expect(screen.getByRole('radio', { name: 'Tipo de sangre O negativo' }).props['accessibilityState']).toEqual({ checked: true });
  expect(navigation.back).toHaveBeenCalled();
  expect(await persons().list()).toMatchObject([{ name: 'Ana', bloodTypeCode: 'O-' }]);
});

test('offers a blood type added in Ajustes and saves it', async () => {
  await injectService(SqliteBloodTypeRepository, { providers: [SqliteBloodTypeRepository] }).create('BOMBAY');
  const { navigation, providers } = setup();
  await render(PersonFormScreen, { providers });
  const user = userEvent.setup();

  await user.type(screen.getByLabelText('Nombres'), 'Ana');
  await user.type(screen.getByLabelText('Apellidos'), 'Mesias');
  await user.type(screen.getByLabelText('Cédula'), '0105566038');
  await user.press(await screen.findByRole('radio', { name: 'Tipo de sangre BOMBAY' }));
  await user.press(screen.getByRole('button', { name: 'Guardar' }));

  expect(screen.getAllByRole('radio')).toHaveLength(9);
  expect(navigation.back).toHaveBeenCalled();
  expect(await persons().list()).toMatchObject([{ bloodTypeCode: 'BOMBAY' }]);
});

test('says what is missing instead of saving', async () => {
  const { navigation, providers } = setup();
  await render(PersonFormScreen, { providers });

  await userEvent.setup().press(screen.getByRole('button', { name: 'Guardar' }));

  expect(screen.getByText('Escribe los nombres')).toBeTruthy();
  expect(screen.getByText('Escribe la cédula')).toBeTruthy();
  expect(screen.getByText('Elige el tipo de sangre')).toBeTruthy();
  expect(navigation.back).not.toHaveBeenCalled();
});

test('asks for the ten digits of the cédula', async () => {
  const { providers } = setup();
  await render(PersonFormScreen, { providers });

  await userEvent.setup().type(screen.getByLabelText('Cédula'), '01055');

  expect(screen.getByText('La cédula tiene 10 dígitos')).toBeTruthy();
  expect(screen.getByLabelText('Cédula').props['maxLength']).toBe(10);
});

test('opens with the person filled in when editing', async () => {
  const { id } = await persons().create({ name: 'Pablo Mesias', lastName: 'Gutierrez', dni: '0105566038', bloodTypeCode: 'AB-' });
  const { providers } = setup();
  await render(PersonFormScreen, { providers, inputs: { id } });

  expect(await screen.findByDisplayValue('Pablo Mesias')).toBeTruthy();
  expect(screen.getByDisplayValue('0105566038')).toBeTruthy();
  expect((await screen.findByRole('radio', { name: 'Tipo de sangre A B negativo' })).props['accessibilityState']).toEqual({ checked: true });
  expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeTruthy();
});

test('keeps each field labelled once it is filled', async () => {
  const { providers } = setup();
  await render(PersonFormScreen, { providers });

  await userEvent.setup().type(screen.getByLabelText('Nombres'), 'Ana');

  // Drawn for the eye only: a screen reader hears the same from the input's own label.
  const drawn = { includeHiddenElements: true };
  expect(screen.getByText('Nombres', drawn)).toBeTruthy();
  expect(screen.getByText('Apellidos', drawn)).toBeTruthy();
  expect(screen.getByText('Cédula', drawn)).toBeTruthy();
});

test('says a cédula with a wrong digit does not add up', async () => {
  const { providers } = setup();
  await render(PersonFormScreen, { providers });

  await userEvent.setup().type(screen.getByLabelText('Cédula'), '0105566039');

  expect(screen.getByText('Revisa la cédula: algún dígito no coincide')).toBeTruthy();
});

test('says who already has a cédula instead of failing to save', async () => {
  await persons().create({ name: 'Pablo', lastName: 'Gutierrez', dni: '0105566038', bloodTypeCode: 'AB-' });
  const { navigation, providers } = setup();
  await render(PersonFormScreen, { providers });
  const user = userEvent.setup();

  await user.type(screen.getByLabelText('Nombres'), 'Ana');
  await user.type(screen.getByLabelText('Apellidos'), 'Mesias');
  await user.type(screen.getByLabelText('Cédula'), '0105566038');
  await user.press(await screen.findByRole('radio', { name: 'Tipo de sangre O negativo' }));
  await user.press(screen.getByRole('button', { name: 'Guardar' }));

  expect(await screen.findByText('Ya tienes a Pablo Gutierrez con esta cédula')).toBeTruthy();
  expect(navigation.back).not.toHaveBeenCalled();
  expect(await persons().list()).toHaveLength(1);
});

test('lets a person keep their own cédula when edited', async () => {
  const { id } = await persons().create({ name: 'Pablo', lastName: 'Gutierrez', dni: '0105566038', bloodTypeCode: 'AB-' });
  const { navigation, providers } = setup();
  await render(PersonFormScreen, { providers, inputs: { id } });
  await screen.findByDisplayValue('Pablo');

  await userEvent.setup().press(screen.getByRole('button', { name: 'Guardar cambios' }));

  await vi.waitFor(() => expect(navigation.back).toHaveBeenCalled());
});

test('says so and keeps what was typed when the save fails', async () => {
  const { navigation, providers } = setup();
  await render(PersonFormScreen, { providers });
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Nombres'), 'Ana');
  await user.type(screen.getByLabelText('Apellidos'), 'Mesias');
  await user.type(screen.getByLabelText('Cédula'), '0105566038');
  await user.press(await screen.findByRole('radio', { name: 'Tipo de sangre O negativo' }));

  // The database goes away under the form.
  await bloodDatabase.close();
  const broken = openDatabasesWith(() => { throw new Error('disk'); });
  await user.press(screen.getByRole('button', { name: 'Guardar' }));
  broken();

  expect(await screen.findByText(/No se pudo guardar/)).toBeTruthy();
  expect(screen.getByDisplayValue('Ana')).toBeTruthy();
  expect(navigation.back).not.toHaveBeenCalled();
});

test('opens the blood types over the form, in its own stack', async () => {
  const { navigation, providers } = setup();
  await render(PersonFormScreen, { providers });

  await userEvent.setup().press(screen.getByRole('button', { name: 'Agregar otro tipo de sangre' }));

  expect(navigation.push).toHaveBeenCalledWith(['/home/blood-types']);
});

test('refuses to be dismissed once something is typed, and asks before discarding it', async () => {
  const confirm = vi.fn(async () => true);
  const { navigation, providers } = setup();
  const { fixture } = await render(PersonFormScreen, { providers: [...providers, { provide: Dialogs, useValue: { confirm } }] });
  const form = fixture.componentInstance as unknown as { dirty(): boolean; confirmDiscard(): Promise<void> };

  expect(form.dirty()).toBe(false);
  await userEvent.setup().type(screen.getByLabelText('Nombres'), 'Ana');
  expect(form.dirty()).toBe(true);

  await form.confirmDiscard();

  expect(confirm).toHaveBeenCalledWith('¿Descartar los cambios?', expect.objectContaining({ destructive: true, cancel: 'Seguir editando' }));
  expect(navigation.back).toHaveBeenCalled();
});

test('stays on the form when discarding is refused', async () => {
  const confirm = vi.fn(async () => false);
  const { navigation, providers } = setup();
  const { fixture } = await render(PersonFormScreen, { providers: [...providers, { provide: Dialogs, useValue: { confirm } }] });
  await userEvent.setup().type(screen.getByLabelText('Nombres'), 'Ana');

  await (fixture.componentInstance as unknown as { confirmDiscard(): Promise<void> }).confirmDiscard();

  expect(navigation.back).not.toHaveBeenCalled();
  expect(screen.getByDisplayValue('Ana')).toBeTruthy();
});

test('saves the names without stray spaces', async () => {
  const { navigation, providers } = setup();
  await render(PersonFormScreen, { providers });
  const user = userEvent.setup();

  await user.type(screen.getByLabelText('Nombres'), 'Pablo Mesías ');
  await user.type(screen.getByLabelText('Apellidos'), ' Gutierrez  Urgiles');
  await user.type(screen.getByLabelText('Cédula'), '0105566038');
  await user.press(await screen.findByRole('radio', { name: 'Tipo de sangre O negativo' }));
  await user.press(screen.getByRole('button', { name: 'Guardar' }));

  await vi.waitFor(() => expect(navigation.back).toHaveBeenCalled());
  expect(await persons().list()).toMatchObject([{ name: 'Pablo Mesías', lastName: 'Gutierrez Urgiles' }]);
});

test('keeps a longer blood type on one line of its cell without asking Android to shrink it', async () => {
  await injectService(SqliteBloodTypeRepository, { providers: [SqliteBloodTypeRepository] }).create('BOMBAY');
  const { providers } = setup();
  await render(PersonFormScreen, { providers });
  await screen.findByRole('radio', { name: 'Tipo de sangre BOMBAY' });

  const long = screen.getByText('BOMBAY');
  expect(long.props['numberOfLines']).toBe(1);
  expect(long.props['adjustsFontSizeToFit']).toBeUndefined();
});
