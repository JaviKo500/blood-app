import { injectService } from '@ng-native/testing';
import { expect, test, vi } from 'vitest';
import { BloodTypeInUseError, type BloodType } from '../model/blood-type.model.ts';
import { BloodTypeRepository } from './blood-type.repository.ts';
import { BloodTypeStore } from './blood-type.store.ts';

/** A repository that keeps its rows in memory, so the store is tested without SQLite. */
class FakeBloodTypeRepository extends BloodTypeRepository {
  readonly rows: BloodType[] = [
    { code: 'A+', custom: false },
    { code: 'O-', custom: false },
  ];
  inUse = 0;

  async list(): Promise<BloodType[]> {
    return [...this.rows];
  }

  async create(code: string): Promise<BloodType> {
    const type = { code, custom: true };
    this.rows.push(type);
    return type;
  }

  async remove(code: string): Promise<void> {
    if (this.inUse) throw new BloodTypeInUseError(this.inUse);
    this.rows.splice(this.rows.findIndex((type) => type.code === code), 1);
  }

  async removeAllCustom(): Promise<void> {
    this.rows.splice(0, this.rows.length, ...this.rows.filter((type) => !type.custom));
  }
}

function storeWith(repository: BloodTypeRepository): BloodTypeStore {
  return injectService(BloodTypeStore, {
    providers: [{ provide: BloodTypeRepository, useValue: repository }],
  });
}

const codes = (types: readonly BloodType[]) => types.map((type) => type.code);

test('loads the types and tells the standard from the custom', async () => {
  const repository = new FakeBloodTypeRepository();
  repository.rows.push({ code: 'BOMBAY', custom: true });
  const store = storeWith(repository);

  await store.load();

  expect(codes(store.types())).toEqual(['A+', 'O-', 'BOMBAY']);
  expect(codes(store.standard())).toEqual(['A+', 'O-']);
  expect(codes(store.custom())).toEqual(['BOMBAY']);
  expect(store.error()).toBeNull();
});

test('shows an error when the types cannot be loaded', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const repository = new FakeBloodTypeRepository();
  vi.spyOn(repository, 'list').mockRejectedValue(new Error('disk I/O error'));
  const store = storeWith(repository);

  await store.load();

  expect(store.error()).toBe('No se pudieron cargar los tipos de sangre');
  expect(store.types()).toEqual([]);
  expect(store.loading()).toBe(false);
});

test('stores a new type trimmed and in upper case, after the others', async () => {
  const repository = new FakeBloodTypeRepository();
  const store = storeWith(repository);
  await store.load();

  const created = await store.create('  bombay ');

  expect(created).toEqual({ code: 'BOMBAY', custom: true });
  expect(codes(store.types())).toEqual(['A+', 'O-', 'BOMBAY']);
});

test('says why a type cannot be added', async () => {
  const store = storeWith(new FakeBloodTypeRepository());
  await store.load();

  expect(store.problemWith('   ')).toBe('Escribe el tipo de sangre');
  expect(store.problemWith('a+')).toBe('Ese tipo ya existe');
  expect(store.problemWith('RH NULL')).toBe('Máximo 6 caracteres');
  expect(store.problemWith('a3')).toBe('');
});

test('does not ask the repository for a type it would refuse', async () => {
  const repository = new FakeBloodTypeRepository();
  const create = vi.spyOn(repository, 'create');
  const store = storeWith(repository);
  await store.load();

  await expect(store.create('o-')).rejects.toThrow('Ese tipo ya existe');
  expect(create).not.toHaveBeenCalled();
  expect(codes(store.types())).toEqual(['A+', 'O-']);
});

test('takes a removed type out of the list', async () => {
  const store = storeWith(new FakeBloodTypeRepository());
  await store.load();
  await store.create('BOMBAY');

  await store.remove('BOMBAY');

  expect(codes(store.types())).toEqual(['A+', 'O-']);
});

test('keeps a type the repository refuses to remove', async () => {
  const repository = new FakeBloodTypeRepository();
  const store = storeWith(repository);
  await store.load();
  await store.create('BOMBAY');
  repository.inUse = 2;

  await expect(store.remove('BOMBAY')).rejects.toThrow('Lo usan 2 personas. Cámbiales el tipo antes de borrarlo.');
  expect(codes(store.types())).toEqual(['A+', 'O-', 'BOMBAY']);
});

test('removes every custom type and keeps the standard ones', async () => {
  const repository = new FakeBloodTypeRepository();
  const store = storeWith(repository);
  await store.load();
  await store.create('BOMBAY');

  await store.removeAllCustom();

  expect(codes(store.types())).toEqual(['A+', 'O-']);
});
