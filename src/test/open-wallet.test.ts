import { sql } from 'drizzle-orm';

import { chooseCurrency } from '@/features/wallets-and-ledger/application/choose-currency';
import { listWallets } from '@/features/wallets-and-ledger/application/list-wallets';
import { openWallet } from '@/features/wallets-and-ledger/application/open-wallet';
import type { CreateWallet } from '@/features/wallets-and-ledger/domain/wallet.schema';
import { ledgerEntry, ledgerPosting } from '@/features/wallets-and-ledger/infrastructure/ledger.table';
import {
  createRepositories,
  createUnitOfWork,
} from '@/features/wallets-and-ledger/infrastructure/unit-of-work';
import { MoneySchema } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

import { createTestDatabase } from './database';

/** 15 March 2026, late in the evening on the phone's clock. */
const NOW = new Date(2026, 2, 15, 23, 30);

const money = (units: number) => MoneySchema.parse(units);
const date = (text: string) => TransactionDateSchema.parse(text);

async function setUp() {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  const repositories = createRepositories(database);

  const open = (input: Partial<CreateWallet> = {}) =>
    openWallet(
      unitOfWork,
      { name: 'Cash on Hand', walletType: 'Cash', openingDate: date('2026-03-15'), ...input },
      NOW,
    );
  const balances = () =>
    listWallets(repositories).flatMap((group) =>
      group.wallets.map(({ name, balance }) => [name, balance]),
    );
  const postings = () => database.select().from(ledgerPosting).all();
  const entries = () => database.select().from(ledgerEntry).all();

  return { database, unitOfWork, repositories, open, balances, postings, entries };
}

test('an Opening Balance posts debit Wallet, credit Opening Balance Equity', async () => {
  const { open, balances, postings, entries } = await setUp();

  const result = open({ openingBalance: money(50000), openingDate: date('2026-01-31') });

  expect(result).toEqual({ ok: true, value: expect.any(Number) });
  const walletId = result.ok ? result.value : null;
  expect(balances()).toEqual([['Cash on Hand', 50000]]);
  expect(postings()).toEqual([
    {
      id: expect.any(Number),
      transactionDate: '2026-01-31',
      sourceType: 'WalletOpening',
      sourceId: walletId,
      remarks: null,
      createdDate: NOW.toISOString(),
    },
  ]);
  const postingId = postings()[0].id;
  expect(entries()).toEqual([
    {
      id: expect.any(Number),
      postingId,
      direction: 'Debit',
      amount: 50000,
      accountKind: 'Wallet',
      walletId,
      accountName: null,
    },
    {
      id: expect.any(Number),
      postingId,
      direction: 'Credit',
      amount: 50000,
      accountKind: 'Equity',
      walletId: null,
      accountName: 'OpeningBalanceEquity',
    },
  ]);
});

test('a credit card opened with an amount owed debits Opening Balance Equity, credit Wallet', async () => {
  const { open, balances, entries } = await setUp();

  const result = open({ name: 'Visa', walletType: 'CreditCard', openingBalance: money(500000) });

  const walletId = result.ok ? result.value : null;
  expect(balances()).toEqual([['Visa', 500000]]);
  expect(entries()).toMatchObject([
    { direction: 'Credit', amount: 500000, accountKind: 'Wallet', walletId, accountName: null },
    {
      direction: 'Debit',
      amount: 500000,
      accountKind: 'Equity',
      walletId: null,
      accountName: 'OpeningBalanceEquity',
    },
  ]);
});

test('an overpaid credit card debits the Wallet, credit Opening Balance Equity', async () => {
  const { open, balances, entries } = await setUp();

  const result = open({ name: 'Visa', walletType: 'CreditCard', openingBalance: money(-20000) });

  const walletId = result.ok ? result.value : null;
  // What the bank owes counts below zero.
  expect(balances()).toEqual([['Visa', -20000]]);
  expect(entries()).toMatchObject([
    { direction: 'Debit', amount: 20000, accountKind: 'Wallet', walletId, accountName: null },
    {
      direction: 'Credit',
      amount: 20000,
      accountKind: 'Equity',
      walletId: null,
      accountName: 'OpeningBalanceEquity',
    },
  ]);
});

test.each([
  ['nothing entered', undefined],
  ['zero', money(0)],
])('a credit card with %s owed creates no Posting', async (_, openingBalance) => {
  const { open, balances, postings } = await setUp();

  expect(open({ name: 'Visa', walletType: 'CreditCard', openingBalance }).ok).toBe(true);

  expect(balances()).toEqual([['Visa', 0]]);
  expect(postings()).toEqual([]);
});

test.each(['BankAccount', 'EWallet', 'Other'] as const)(
  'a %s Wallet cannot open below zero',
  async (walletType) => {
    const { open, balances } = await setUp();

    expect(open({ walletType, openingBalance: money(-1) })).toEqual({
      ok: false,
      error: 'NegativeBalance',
    });

    expect(balances()).toEqual([]);
  },
);

test.each([
  ['an empty', undefined],
  ['a zero', money(0)],
])('%s Opening Balance creates the Wallet with no Posting', async (_, openingBalance) => {
  const { open, balances, postings } = await setUp();

  expect(open({ openingBalance }).ok).toBe(true);

  expect(balances()).toEqual([['Cash on Hand', 0]]);
  expect(postings()).toEqual([]);
});

test.each([
  ['a negative Opening Balance', { openingBalance: money(-1) }, 'NegativeBalance'],
  ['an Opening Balance above 1 trillion', { openingBalance: money(1e12 + 1) }, 'AmountTooLarge'],
  [
    'a card overpaid by more than 1 trillion',
    { walletType: 'CreditCard' as const, openingBalance: money(-1e12 - 1) },
    'AmountTooLarge',
  ],
  ['an opening date after today', { openingDate: date('2026-03-16') }, 'FutureDate'],
  ['a blank name', { name: '   ' }, 'InvalidName'],
  ['a name over 50 characters', { name: 'x'.repeat(51) }, 'InvalidName'],
])('%s is rejected and nothing is saved', async (_, input, error) => {
  const { open, balances, postings } = await setUp();

  expect(open(input)).toEqual({ ok: false, error });

  expect(balances()).toEqual([]);
  expect(postings()).toEqual([]);
});

test.each(['2026-03-15', '2020-02-29'])('the opening date %s is accepted', async (openingDate) => {
  const { open, postings } = await setUp();

  expect(open({ openingBalance: money(1), openingDate: date(openingDate) }).ok).toBe(true);

  expect(postings()).toMatchObject([{ transactionDate: openingDate }]);
});

test.each([
  ['GCash', 'gcash'],
  ['GCash', '  GCASH  '],
  ['Piñata', 'PIÑATA'],
])('a second Wallet cannot take the name %s as "%s"', async (first, second) => {
  const { open, balances } = await setUp();
  open({ name: first });

  expect(open({ name: second, walletType: 'EWallet' })).toEqual({ ok: false, error: 'NameTaken' });

  expect(balances()).toEqual([[first, 0]]);
});

test('the database refuses two active Wallets with one name', async () => {
  const { unitOfWork, open } = await setUp();
  open({ name: 'Piñata' });

  expect(() =>
    unitOfWork.run(({ wallets }) => {
      wallets.insert({ name: 'PIÑATA', walletType: 'Other' });
      return { ok: true, value: undefined };
    }),
  ).toThrow(/UNIQUE/);
});

test('the name of an archived Wallet can be used again', async () => {
  const { database, open, balances } = await setUp();
  open({ name: 'GCash' });
  database.run(sql`UPDATE wallet SET is_active = 0`);

  expect(open({ name: 'gcash' }).ok).toBe(true);

  expect(balances()).toEqual([['gcash', 0]]);
});

test('Wallets are listed by type, then by name', async () => {
  const { open, repositories } = await setUp();
  open({ name: 'maya', walletType: 'EWallet' });
  open({ name: 'Jar', walletType: 'Other' });
  open({ name: 'BPI', walletType: 'BankAccount', openingBalance: money(100) });
  open({ name: 'GCash', walletType: 'EWallet' });
  open({ name: 'Pocket', walletType: 'Cash' });

  expect(
    listWallets(repositories).map((group) => [
      group.walletType,
      group.wallets.map((wallet) => wallet.name),
    ]),
  ).toEqual([
    ['Cash', ['Pocket']],
    ['BankAccount', ['BPI']],
    ['EWallet', ['GCash', 'maya']],
    ['Other', ['Jar']],
  ]);
});

test('a Wallet is not saved when its Posting cannot be saved', async () => {
  const { database, open, balances, postings } = await setUp();
  database.run(sql`
    CREATE TRIGGER break_entries BEFORE INSERT ON ledger_entry
    BEGIN SELECT RAISE(ABORT, 'entry could not be saved'); END
  `);

  expect(() => open({ openingBalance: money(100) })).toThrow('entry could not be saved');

  expect(balances()).toEqual([]);
  expect(postings()).toEqual([]);
});

test('the currency is locked once a Wallet exists, even an archived one', async () => {
  const { database, unitOfWork, open } = await setUp();
  chooseCurrency(unitOfWork, 'PHP');
  open();
  database.run(sql`UPDATE wallet SET is_active = 0`);

  expect(chooseCurrency(unitOfWork, 'JPY')).toEqual({ ok: false, error: 'CurrencyLocked' });
});
