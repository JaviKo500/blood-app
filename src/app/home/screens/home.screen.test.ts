import { NativeNavigation } from '@ng-native/router';
import { fireEvent, render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { appConfig } from '../../app.config.ts';
import { PersonRepository } from '../../person/data/person.repository.ts';
import { javiko, maria, pablo, seedPersons, useMemoryDatabase } from '../../testing/database.ts';
import { HomeScreen } from './home.screen.ts';

useMemoryDatabase();

function setup() {
  const navigation = { push: vi.fn(async () => true), back: vi.fn() };
  const providers = [...appConfig.providers, { provide: NativeNavigation, useValue: navigation }];
  return { navigation, providers };
}

test('says what the app is for and offers both ways to fill it when there is no one', async () => {
  const { navigation, providers } = setup();
  await render(HomeScreen, { providers });
  const user = userEvent.setup();

  expect(await screen.findByText('Todavía no hay nadie')).toBeTruthy();
  await user.press(screen.getByRole('button', { name: 'Escanear código de otro teléfono' }));
  expect(navigation.push).toHaveBeenCalledWith(['/home/scan']);

  await user.press(screen.getAllByRole('button', { name: 'Agregar persona' }).at(-1)!);
  expect(navigation.push).toHaveBeenCalledWith(['/home/person/new']);
});

test('has no search field until there is someone to find', async () => {
  const { providers } = setup();
  const { fabric } = await render(HomeScreen, { providers });
  await screen.findByText('Todavía no hay nadie');

  expect(fabric.find('RNSSearchBar')).toBeFalsy();
});

test('finds people by name, last name or cédula from the bar', async () => {
  await seedPersons([pablo, javiko, maria]);
  const { providers } = setup();
  const { fabric, fixture } = await render(HomeScreen, { providers });
  await screen.findAllByRole('button', { name: /Gutierrez/ });

  const search = fabric.find('RNSSearchBar')!;
  expect(search.props['placeholder']).toBe('Nombre, apellido o cédula');

  fireEvent.changeText(search, 'ñauta');
  await fixture.detectChanges();
  expect(screen.getByRole('button', { name: /^María José Ñauta Peña/ })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Gutierrez/ })).toBeNull();

  fireEvent.changeText(search, '0105566046');
  await fixture.detectChanges();
  expect(screen.getByRole('button', { name: /^Javiko Gutierrez/ })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Pablo/ })).toBeNull();
});

test('says when no one matches the search', async () => {
  await seedPersons([pablo]);
  const { providers } = setup();
  const { fabric, fixture } = await render(HomeScreen, { providers });
  await screen.findByRole('button', { name: /^Pablo/ });

  fireEvent.changeText(fabric.find('RNSSearchBar')!, 'zzz');
  await fixture.detectChanges();

  expect(screen.getByText('Nadie coincide con «zzz»')).toBeTruthy();
});

test('says the list could not be read and reads it again when asked', async () => {
  const { providers } = setup();
  const list = vi.fn<() => Promise<never[]>>().mockRejectedValueOnce(new Error('disk')).mockResolvedValue([]);
  await render(HomeScreen, { providers: [...providers, { provide: PersonRepository, useValue: { list } }] });

  expect(await screen.findByText('No se pudieron cargar las personas')).toBeTruthy();
  await userEvent.setup().press(screen.getByRole('button', { name: 'Reintentar' }));

  expect(await screen.findByText('Todavía no hay nadie')).toBeTruthy();
  expect(list).toHaveBeenCalledTimes(2);
});
