import { chooseCurrency } from '@/features/wallets-and-ledger/application/choose-currency';
import { getCurrency } from '@/features/wallets-and-ledger/application/get-currency';
import {
  createRepositories,
  createUnitOfWork,
} from '@/features/wallets-and-ledger/infrastructure/unit-of-work';
import { migrateDatabase } from '@/shared/infrastructure/db/migrate';

import { createEmptyDatabase, createTestDatabase } from './database';

test('migrations run on an empty database, which has no currency chosen', async () => {
  const database = createEmptyDatabase();

  await migrateDatabase(database);

  expect(getCurrency(createRepositories(database).settings)).toBeNull();
});

test('a chosen currency is saved and can be changed', async () => {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  const { settings } = createRepositories(database);

  expect(chooseCurrency(unitOfWork, 'PHP')).toEqual({
    ok: true,
    value: { code: 'PHP', name: 'Philippine Peso', symbol: '₱', decimals: 2 },
  });
  expect(getCurrency(settings)?.code).toBe('PHP');

  chooseCurrency(unitOfWork, 'JPY');

  expect(getCurrency(settings)).toMatchObject({ code: 'JPY', decimals: 0 });
});

test('a code that is not in the list is refused and nothing changes', async () => {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  chooseCurrency(unitOfWork, 'PHP');

  expect(chooseCurrency(unitOfWork, 'XXX')).toEqual({ ok: false, error: 'UnknownCurrency' });

  expect(getCurrency(createRepositories(database).settings)?.code).toBe('PHP');
});

test('a unit of work that fails keeps none of its writes', async () => {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  chooseCurrency(unitOfWork, 'PHP');

  expect(() =>
    unitOfWork.run(({ settings }) => {
      settings.saveCurrencyCode('JPY');
      throw new Error('a later write failed');
    }),
  ).toThrow('a later write failed');

  expect(getCurrency(createRepositories(database).settings)?.code).toBe('PHP');
});
