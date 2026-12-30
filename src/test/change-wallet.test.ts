import {
  archiveWallet,
  renameWallet,
  restoreWallet,
} from '@/features/wallets-and-ledger/application/change-wallet';
import { chooseCurrency } from '@/features/wallets-and-ledger/application/choose-currency';
import { getWallet } from '@/features/wallets-and-ledger/application/get-wallet';
import {
  listArchivedWallets,
  listWallets,
} from '@/features/wallets-and-ledger/application/list-wallets';
import { openWallet } from '@/features/wallets-and-ledger/application/open-wallet';
import { postToLedger } from '@/features/wallets-and-ledger/application/post-to-ledger';
import { transferMoney } from '@/features/wallets-and-ledger/application/transfer-money';
import type { CreateWallet } from '@/features/wallets-and-ledger/domain/wallet.schema';
import {
  createRepositories,
  createUnitOfWork,
} from '@/features/wallets-and-ledger/infrastructure/unit-of-work';
import type { WalletId } from '@/shared/domain/ids';
import { MoneySchema } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

import { createTestDatabase } from './database';

const NOW = new Date(2026, 2, 15, 12, 0);

const money = (units: number) => MoneySchema.parse(units);
const date = (text: string) => TransactionDateSchema.parse(text);

async function setUp() {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  const repositories = createRepositories(database);

  const open = (
    name: string,
    units = 0,
    walletType: CreateWallet['walletType'] = 'EWallet',
  ): WalletId => {
    const result = openWallet(
      unitOfWork,
      { name, walletType, openingBalance: money(units), openingDate: date('2026-01-31') },
      NOW,
    );
    if (!result.ok) throw new Error('The Wallet could not be opened');
    return result.value;
  };

  const nameOf = (walletId: WalletId) => getWallet(repositories, walletId)?.name;

  const activeNames = () =>
    listWallets(repositories).flatMap((group) => group.wallets.map(({ name }) => name));

  const archivedNames = () =>
    listArchivedWallets(repositories).flatMap((group) => group.wallets.map(({ name }) => name));

  return { database, unitOfWork, repositories, open, nameOf, activeNames, archivedNames };
}

test('a Wallet takes its new name, without the spaces around it', async () => {
  const { unitOfWork, open, nameOf } = await setUp();
  const gcash = open('GCsh');

  expect(renameWallet(unitOfWork, gcash, { name: '  GCash ' }).ok).toBe(true);

  expect(nameOf(gcash)).toBe('GCash');
});

test('a Wallet may change only the letter case of its own name', async () => {
  const { unitOfWork, open, nameOf } = await setUp();
  const gcash = open('gcash');

  expect(renameWallet(unitOfWork, gcash, { name: 'GCash' }).ok).toBe(true);

  expect(nameOf(gcash)).toBe('GCash');
});

test.each([
  ['a blank name', '   ', 'InvalidName'],
  ['a name over 50 characters', 'x'.repeat(51), 'InvalidName'],
  ['the name of another active Wallet, ignoring case', 'bpi', 'NameTaken'],
])('renaming to %s is rejected', async (_, name, error) => {
  const { unitOfWork, open, nameOf } = await setUp();
  const gcash = open('GCash');
  open('BPI');

  expect(renameWallet(unitOfWork, gcash, { name })).toEqual({ ok: false, error });

  expect(nameOf(gcash)).toBe('GCash');
});

test('after a rename the old name is free and the new one is taken', async () => {
  const { unitOfWork, open } = await setUp();
  const gcash = open('GCash');
  renameWallet(unitOfWork, gcash, { name: 'Maya' });

  const bpi = open('GCash');

  expect(renameWallet(unitOfWork, bpi, { name: 'MAYA' })).toEqual({
    ok: false,
    error: 'NameTaken',
  });
});

test.each(['Cash', 'BankAccount', 'EWallet', 'Other', 'CreditCard'] as const)(
  'a %s Wallet with a zero balance can be archived',
  async (walletType) => {
    const { unitOfWork, repositories, open, activeNames } = await setUp();
    const walletId = open('Spare', 0, walletType);

    expect(archiveWallet(unitOfWork, walletId).ok).toBe(true);

    expect(activeNames()).toEqual([]);
    expect(getWallet(repositories, walletId)).toMatchObject({ name: 'Spare', isActive: false });
  },
);

test.each([
  ['holding money', 'EWallet', 1],
  ['with money owed on it', 'CreditCard', 1],
  ['that is overpaid', 'CreditCard', -1],
] as const)('a Wallet %s cannot be archived', async (_, walletType, units) => {
  const { unitOfWork, open, activeNames } = await setUp();
  const walletId = open('Spare', units, walletType);

  expect(archiveWallet(unitOfWork, walletId)).toEqual({ ok: false, error: 'HasBalance' });

  expect(activeNames()).toEqual(['Spare']);
});

test('an Archived Wallet cannot be archived again or renamed', async () => {
  const { unitOfWork, open, nameOf } = await setUp();
  const gcash = open('GCash');
  open('BPI');
  archiveWallet(unitOfWork, gcash);

  const refused = { ok: false, error: 'AlreadyArchived' };
  expect(archiveWallet(unitOfWork, gcash)).toEqual(refused);
  expect(renameWallet(unitOfWork, gcash, { name: 'Maya' })).toEqual(refused);
  expect(renameWallet(unitOfWork, gcash, { name: 'BPI' })).toEqual(refused);

  expect(nameOf(gcash)).toBe('GCash');
});

test('the shared posting use case rejects an Archived Wallet', async () => {
  const { unitOfWork, open } = await setUp();
  const gcash = open('GCash');
  archiveWallet(unitOfWork, gcash);

  const posted = unitOfWork.run((repositories) =>
    postToLedger(repositories, {
      transactionDate: date('2026-03-15'),
      createdDate: NOW.toISOString(),
      sourceType: 'Inbound',
      sourceId: 1,
      entries: [
        { direction: 'Debit', amount: money(100), accountKind: 'Wallet', walletId: gcash },
        {
          direction: 'Credit',
          amount: money(100),
          accountKind: 'Income',
          accountName: 'Employment',
        },
      ],
    }),
  );

  expect(posted).toEqual({
    ok: false,
    error: { type: 'ArchivedWallet', walletId: gcash, walletName: 'GCash' },
  });
});

test('the name of an Archived Wallet can be used by a new or renamed one', async () => {
  const { unitOfWork, open, activeNames } = await setUp();
  archiveWallet(unitOfWork, open('GCash'));
  archiveWallet(unitOfWork, open('BPI'));

  const maya = open('gcash');

  expect(renameWallet(unitOfWork, maya, { name: 'BPI' }).ok).toBe(true);
  expect(activeNames()).toEqual(['BPI']);
});

test('the currency stays locked when every Wallet is archived', async () => {
  const { unitOfWork, open, activeNames } = await setUp();
  chooseCurrency(unitOfWork, 'PHP');
  archiveWallet(unitOfWork, open('GCash'));

  expect(activeNames()).toEqual([]);
  expect(chooseCurrency(unitOfWork, 'JPY')).toEqual({ ok: false, error: 'CurrencyLocked' });
});

test('Archived Wallets are listed apart from the active ones, by type and then name', async () => {
  const { unitOfWork, repositories, open, activeNames } = await setUp();
  archiveWallet(unitOfWork, open('maya'));
  archiveWallet(unitOfWork, open('Pocket', 0, 'Cash'));
  archiveWallet(unitOfWork, open('GCash'));
  open('BPI', 0, 'BankAccount');

  expect(listArchivedWallets(repositories)).toMatchObject([
    { walletType: 'Cash', wallets: [{ name: 'Pocket', balance: 0 }] },
    { walletType: 'EWallet', wallets: [{ name: 'GCash' }, { name: 'maya' }] },
  ]);
  expect(activeNames()).toEqual(['BPI']);
});

test('an Archived Wallet keeps its entries', async () => {
  const { unitOfWork, repositories, open } = await setUp();
  const gcash = open('GCash', 500);
  const bpi = open('BPI', 0, 'BankAccount');
  transferMoney(
    unitOfWork,
    {
      fromWalletId: gcash,
      toWalletId: bpi,
      amount: money(500),
      transactionDate: date('2026-03-01'),
    },
    NOW,
  );

  archiveWallet(unitOfWork, gcash);

  expect(getWallet(repositories, gcash)?.entries.map((entry) => entry.change)).toEqual([-500, 500]);
});

test('an Archived Wallet can be restored under its own name', async () => {
  const { unitOfWork, open, activeNames, archivedNames } = await setUp();
  const gcash = open('GCash');
  archiveWallet(unitOfWork, gcash);

  expect(restoreWallet(unitOfWork, gcash).ok).toBe(true);

  expect(activeNames()).toEqual(['GCash']);
  expect(archivedNames()).toEqual([]);
});

test('a Wallet whose name is now taken is restored only under a new one', async () => {
  const { unitOfWork, open, activeNames, archivedNames } = await setUp();
  const old = open('GCash');
  archiveWallet(unitOfWork, old);
  open('gcash');

  const taken = { ok: false, error: 'NameTaken' };
  expect(restoreWallet(unitOfWork, old)).toEqual(taken);
  expect(restoreWallet(unitOfWork, old, { name: 'GCASH' })).toEqual(taken);
  expect(restoreWallet(unitOfWork, old, { name: ' ' })).toEqual({
    ok: false,
    error: 'InvalidName',
  });
  expect(archivedNames()).toEqual(['GCash']);

  expect(restoreWallet(unitOfWork, old, { name: ' Old GCash ' }).ok).toBe(true);

  expect(activeNames()).toEqual(['gcash', 'Old GCash']);
  expect(archivedNames()).toEqual([]);
});

test('an active Wallet cannot be restored', async () => {
  const { unitOfWork, open, nameOf } = await setUp();
  const gcash = open('GCash');

  expect(restoreWallet(unitOfWork, gcash, { name: 'Maya' })).toEqual({
    ok: false,
    error: 'NotArchived',
  });

  expect(nameOf(gcash)).toBe('GCash');
});
