import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { App } from './app.ts';
import { appConfig } from './app.config.ts';
import { javiko, pablo, seedPersons, useMemoryDatabase } from './testing/database.ts';
import { fakePhone } from './testing/lock.ts';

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

test('stands locked over the people until the owner unlocks', async () => {
  await seedPersons([pablo, javiko]);
  const phone = fakePhone({ 'lock.open': true }, { success: false, error: 'user_cancel' });
  const { fixture } = await render(App, { providers: [...appConfig.providers, ...phone.providers] });

  await screen.findByRole('button', { name: 'Desbloquear' });
  expect(screen.getByText('Tipo+ está bloqueada')).toBeTruthy();

  // The prompt that opened with the app was cancelled: the button is offered again.
  await vi.waitFor(async () => {
    await fixture.detectChanges();
    expect(screen.getByRole('button', { name: 'Desbloquear' }).props['accessibilityState']).toMatchObject({ disabled: false });
  });
  phone.answer = { success: true };
  await userEvent.setup().press(screen.getByRole('button', { name: 'Desbloquear' }));

  await vi.waitFor(async () => {
    await fixture.detectChanges();
    expect(screen.queryByRole('button', { name: 'Desbloquear' })).toBeNull();
  });
  expect(await screen.findAllByRole('button', { name: /Gutierrez/ })).toHaveLength(2);
});
