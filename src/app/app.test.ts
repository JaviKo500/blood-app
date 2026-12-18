import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test } from 'vitest';
import { App } from './app.ts';
import { appConfig } from './app.config.ts';
import { javiko, pablo, seedPersons, useMemoryDatabase } from './testing/database.ts';

useMemoryDatabase();

test('boots on the home screen', async () => {
  await seedPersons([pablo, javiko]);
  await render(App, { providers: appConfig.providers });

  expect(await screen.findByRole('button', { name: 'Agregar persona' })).toBeTruthy();
  expect(await screen.findAllByRole('button', { name: /Gutierrez/ })).toHaveLength(2);
});

test('pushes the person screen when a person is pressed', async () => {
  await seedPersons([pablo, javiko]);
  await render(App, { providers: appConfig.providers });
  const user = userEvent.setup();

  await user.press(await screen.findByRole('button', { name: /^Pablo Mesias Gutierrez Urgiles, tipo de sangre A B negativo/ }));

  expect(await screen.findByRole('button', { name: 'Editar persona' })).toBeTruthy();
});
