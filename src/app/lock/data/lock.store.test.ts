import { injectService } from '@ng-native/testing';
import { afterEach, expect, test, vi } from 'vitest';
import { fakePhone } from '../../testing/lock.ts';
import { RELOCK_MS } from '../model/lock.model.ts';
import { LockStore } from './lock.store.ts';

afterEach(() => vi.useRealTimers());

type Phone = ReturnType<typeof fakePhone>;

/** The store once it has read its choices back from the phone. */
async function storeOn(phone: Phone): Promise<LockStore> {
  const store = injectService(LockStore, { providers: phone.providers });
  await vi.waitFor(() => expect(phone.storage.ready()).toBe(true));
  await settle();
  return store;
}

/** Lets the effects and the prompt's answer through. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test('opens without asking while the lock is off', async () => {
  const phone = fakePhone();
  const store = await storeOn(phone);

  expect(store.locked()).toBe(false);
  expect(phone.authenticate).not.toHaveBeenCalled();
});

test('covers the app until the saved choices are read', () => {
  const phone = fakePhone({ 'lock.open': true });
  const store = injectService(LockStore, { providers: phone.providers });

  expect(store.locked()).toBe(true);
  expect(store.needsUnlock()).toBe(false);
});

test('asks at once when the app opens locked, and opens for the owner', async () => {
  const phone = fakePhone({ 'lock.open': true });
  const store = await storeOn(phone);

  expect(phone.authenticate).toHaveBeenCalledWith(expect.objectContaining({ promptMessage: 'Desbloquea Tipo+' }));
  expect(store.locked()).toBe(false);
});

test('stays locked when the prompt is cancelled, and opens on a retry that passes', async () => {
  const phone = fakePhone({ 'lock.open': true }, { success: false, error: 'user_cancel' });
  const store = await storeOn(phone);

  expect(store.needsUnlock()).toBe(true);

  phone.answer = { success: true };
  await store.unlock();

  expect(store.locked()).toBe(false);
  expect(phone.authenticate).toHaveBeenCalledTimes(2);
});

test('does not shut the owner out of a phone left without a screen lock', async () => {
  const phone = fakePhone({ 'lock.open': true }, { success: false, error: 'passcode_not_set' });
  const store = await storeOn(phone);

  expect(store.locked()).toBe(false);
});

test('turns the lock on only for who passes the prompt, and saves it', async () => {
  const phone = fakePhone({}, { success: false, error: 'user_cancel' });
  const store = await storeOn(phone);

  expect(await store.setAtOpen(true)).toBe('cancelled');
  expect(store.atOpen()).toBe(false);

  phone.answer = { success: true };
  expect(await store.setAtOpen(true)).toBe('changed');
  await phone.storage.flush();

  expect(store.atOpen()).toBe(true);
  expect(phone.disk.get('lock.open')).toBe('true');
  // Whoever just proved it is not asked again on the spot.
  expect(store.locked()).toBe(false);
});

test('does not turn a lock on where the phone has nothing to ask for', async () => {
  const phone = fakePhone({}, { success: false, error: 'not_enrolled' });
  const store = await storeOn(phone);

  expect(await store.setAtOpen(true)).toBe('no-screen-lock');
  expect(await store.setForActions(true)).toBe('no-screen-lock');
  expect(store.atOpen()).toBe(false);
  expect(store.forActions()).toBe(false);
});

test('keeps the lock on when turning it off is not confirmed', async () => {
  const phone = fakePhone({ 'lock.open': true });
  const store = await storeOn(phone);
  phone.answer = { success: false, error: 'user_cancel' };

  expect(await store.setAtOpen(false)).toBe('cancelled');
  expect(store.atOpen()).toBe(true);
});

test('is covered in the background and comes back open within the minute', async () => {
  const phone = fakePhone({ 'lock.open': true });
  const store = await storeOn(phone);
  vi.useFakeTimers({ toFake: ['Date'] });

  phone.move('background');
  await settle();
  expect(store.locked()).toBe(true);
  expect(store.needsUnlock()).toBe(false);

  vi.setSystemTime(Date.now() + RELOCK_MS - 1);
  phone.move('active');
  await settle();

  expect(store.locked()).toBe(false);
  expect(phone.authenticate).toHaveBeenCalledTimes(1);
});

test('asks again after a minute away', async () => {
  const phone = fakePhone({ 'lock.open': true });
  const store = await storeOn(phone);
  vi.useFakeTimers({ toFake: ['Date'] });
  phone.answer = { success: false, error: 'user_cancel' };

  phone.move('background');
  await settle();
  vi.setSystemTime(Date.now() + RELOCK_MS);
  phone.move('active');
  await settle();

  expect(phone.authenticate).toHaveBeenCalledTimes(2);
  expect(store.needsUnlock()).toBe(true);
});

test('does not ask again when the app comes back from its own prompt', async () => {
  const phone = fakePhone({ 'lock.open': true }, { success: false, error: 'user_cancel' });
  const store = await storeOn(phone);
  let answer!: (result: { success: false; error: string }) => void;
  phone.authenticate.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));

  // Android's code screen is another activity: the app leaves and returns while it is asking.
  const asking = store.unlock();
  phone.move('background');
  await settle();
  answer({ success: false, error: 'user_cancel' });
  await asking;
  phone.move('active');
  await settle();

  expect(phone.authenticate).toHaveBeenCalledTimes(2);
  expect(store.needsUnlock()).toBe(true);
});

test('lets a sensitive action through without asking while the protection is off', async () => {
  const phone = fakePhone();
  const store = await storeOn(phone);

  expect(await store.confirm('Confirma que eres tú para compartir')).toBe(true);
  expect(phone.authenticate).not.toHaveBeenCalled();
});

test('asks before a sensitive action once the protection is on', async () => {
  const phone = fakePhone({ 'lock.actions': true });
  const store = await storeOn(phone);

  expect(await store.confirm('Confirma que eres tú para compartir')).toBe(true);
  expect(phone.authenticate).toHaveBeenCalledWith(expect.objectContaining({ promptMessage: 'Confirma que eres tú para compartir' }));

  phone.answer = { success: false, error: 'user_cancel' };
  expect(await store.confirm('Confirma que eres tú para compartir')).toBe(false);
});
