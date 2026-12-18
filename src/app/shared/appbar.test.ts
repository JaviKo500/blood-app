import { NativeNavigation } from '@ng-native/router';
import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { HomeScreen } from '../home/screens/home.screen.ts';
import { appConfig } from '../app.config.ts';
import { javiko, pablo, seedPersons, useMemoryDatabase } from '../testing/database.ts';

useMemoryDatabase();

test('draws the actions the screen projects into the app bar', async () => {
  await render(HomeScreen, { providers: appConfig.providers });

  expect(screen.getByRole('button', { name: 'Agregar persona' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Escanear código' })).toBeTruthy();
});

test('hands its persons to the list', async () => {
  await seedPersons([pablo, javiko]);
  await render(HomeScreen, { providers: appConfig.providers });

  expect(await screen.findAllByRole('button', { name: /Gutierrez/ })).toHaveLength(2);
  expect(screen.getByRole('button', { name: /^Pablo Mesias Gutierrez Urgiles, tipo de sangre A B negativo/ })).toBeTruthy();
});

test('opens the scanner from the app bar', async () => {
  const navigation = { push: vi.fn(async () => true), back: vi.fn() };
  await render(HomeScreen, { providers: [...appConfig.providers, { provide: NativeNavigation, useValue: navigation }] });

  await userEvent.setup().press(screen.getByRole('button', { name: 'Escanear código' }));

  expect(navigation.push).toHaveBeenCalledWith(['/home/scan']);
});
