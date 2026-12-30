import { sql } from 'drizzle-orm';

import { listWallets } from '@/features/wallets-and-ledger/application/list-wallets';
import { openWallet } from '@/features/wallets-and-ledger/application/open-wallet';
import { postToLedger } from '@/features/wallets-and-ledger/application/post-to-ledger';
import type { LedgerPosting } from '@/features/wallets-and-ledger/domain/ledger.schema';
import {
  createRepositories,
  createUnitOfWork,
} from '@/features/wallets-and-ledger/infrastructure/unit-of-work';
import type { WalletId } from '@/shared/domain/ids';
import { MoneySchema } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

import { createTestDatabase } from './database';

const money = (units: number) => MoneySchema.parse(units);
const today = TransactionDateSchema.parse('2026-03-15');

/** A Posting that spends `amount` from the Wallet on a variable expense. */
function spending(walletId: WalletId, amount: number): LedgerPosting {
  return {
    transactionDate: today,
    createdDate: '2026-03-15T10:00:00.000Z',
    sourceType: 'Outbound',
    sourceId: 1,
    entries: [
      { direction: 'Debit', amount: money(amount), accountKind: 'Expense', accountName: 'Variable' },
      { direction: 'Credit', amount: money(amount), accountKind: 'Wallet', walletId },
    ],
  };
}

/** A Posting that pays `amount` of income into the Wallet. */
function receiving(walletId: WalletId, amount: number): LedgerPosting {
  return {
    transactionDate: today,
    createdDate: '2026-03-15T10:00:00.000Z',
    sourceType: 'Inbound',
    sourceId: 1,
    entries: [
      { direction: 'Debit', amount: money(amount), accountKind: 'Wallet', walletId },
      { direction: 'Credit', amount: money(amount), accountKind: 'Income', accountName: 'Windfall' },
    ],
  };
}

async function setUp() {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  const repositories = createRepositories(database);
  const opened = openWallet(
    unitOfWork,
    { name: 'BPI', walletType: 'BankAccount', openingDate: today, openingBalance: money(500) },
    new Date(2026, 2, 15),
  );
  if (!opened.ok) throw new Error('the Wallet was not opened');
  const walletId = opened.value;

  const balance = () => listWallets(repositories)[0].wallets[0].balance;
  const post = (posting: LedgerPosting) =>
    unitOfWork.run((inside) => postToLedger(inside, posting));

  return { database, unitOfWork, repositories, walletId, balance, post };
}

test('a Posting changes the balance, down to exactly zero', async () => {
  const { walletId, balance, post } = await setUp();

  expect(post(spending(walletId, 200))).toMatchObject({ ok: true });
  expect(balance()).toBe(300);

  expect(post(spending(walletId, 300))).toMatchObject({ ok: true });
  expect(balance()).toBe(0);
});

test('a Posting that would take the Wallet below zero names it and the shortfall', async () => {
  const { walletId, balance, post } = await setUp();

  expect(post(spending(walletId, 620))).toEqual({
    ok: false,
    error: { type: 'InsufficientFunds', walletId, walletName: 'BPI', shortfall: 120 },
  });

  expect(balance()).toBe(500);
});

test('a credit card can be taken below zero', async () => {
  const { unitOfWork, repositories } = await setUp();

  const result = unitOfWork.run((inside) => {
    const card = inside.wallets.insert({ name: 'Visa', walletType: 'CreditCard' });
    return postToLedger(inside, spending(card, 900));
  });

  expect(result.ok).toBe(true);
  const card = listWallets(repositories)
    .flatMap((group) => group.wallets)
    .find((wallet) => wallet.name === 'Visa');
  // What is owed on a card counts up.
  expect(card?.balance).toBe(900);
});

test('a credit card can be paid more than it owes', async () => {
  const { unitOfWork, repositories } = await setUp();
  const opened = openWallet(
    unitOfWork,
    { name: 'Visa', walletType: 'CreditCard', openingDate: today, openingBalance: money(100) },
    new Date(2026, 2, 15),
  );
  if (!opened.ok) throw new Error('the card was not opened');

  const posted = unitOfWork.run((inside) => postToLedger(inside, receiving(opened.value, 250)));

  expect(posted.ok).toBe(true);

  const card = listWallets(repositories)
    .flatMap((group) => group.wallets)
    .find((wallet) => wallet.name === 'Visa');
  expect(card?.balance).toBe(-150);
});

test('an archived Wallet takes no Posting', async () => {
  const { database, walletId, post } = await setUp();
  database.run(sql`UPDATE wallet SET is_active = 0`);

  expect(post(spending(walletId, 1))).toEqual({
    ok: false,
    error: { type: 'ArchivedWallet', walletId, walletName: 'BPI' },
  });
});

test('a refused Posting rolls back what the same unit of work had saved', async () => {
  const { unitOfWork, repositories, walletId, balance } = await setUp();

  const result = unitOfWork.run((inside) => {
    inside.wallets.insert({ name: 'Jar', walletType: 'Other' });
    return postToLedger(inside, spending(walletId, 501));
  });

  expect(result.ok).toBe(false);
  expect(listWallets(repositories).map((group) => group.walletType)).toEqual(['BankAccount']);
  expect(balance()).toBe(500);
});

test('a Posting whose debits and credits differ is never saved', async () => {
  const { walletId, balance, post } = await setUp();
  const posting = spending(walletId, 100);
  posting.entries[0] = { ...posting.entries[0], amount: money(99) };

  expect(() => post(posting)).toThrow('Debits must equal credits');

  expect(balance()).toBe(500);
});

test.each([
  ['updating a Posting', "UPDATE ledger_posting SET remarks = 'changed'"],
  ['deleting a Posting', 'DELETE FROM ledger_posting'],
  ['updating a Ledger Entry', 'UPDATE ledger_entry SET amount = 1'],
  ['deleting a Ledger Entry', 'DELETE FROM ledger_entry'],
])('the database rejects %s', async (_, statement) => {
  const { database, balance } = await setUp();

  expect(() => database.$client.exec(statement)).toThrow(/append-only/);

  expect(balance()).toBe(500);
});

test.each(['ledger_posting', 'ledger_entry'])(
  'the database rejects replacing a row of %s',
  async (table) => {
    const { database, balance } = await setUp();

    expect(() =>
      database.$client.exec(`INSERT OR REPLACE INTO ${table} SELECT * FROM ${table}`),
    ).toThrow(/append-only/);

    expect(balance()).toBe(500);
  },
);

test.each([
  ['both a Wallet and an account name', "'Wallet', 1, 'TransferFee'"],
  ['neither a Wallet nor an account name', "'Expense', NULL, NULL"],
  ['a Wallet under another account kind', "'Expense', 1, NULL"],
  ['an unknown account name', "'Expense', NULL, 'Groceries'"],
])('the database refuses a Ledger Entry with %s', async (_, account) => {
  const { database } = await setUp();

  expect(() =>
    database.$client.exec(`
      INSERT INTO ledger_entry (posting_id, direction, amount, account_kind, wallet_id, account_name)
      VALUES (1, 'Debit', 1, ${account})
    `),
  ).toThrow(/CHECK constraint failed/);
});

test.each([
  ['a zero amount', "'Debit', 0"],
  ['an unknown direction', "'Sideways', 1"],
])('the database refuses a Ledger Entry with %s', async (_, leg) => {
  const { database } = await setUp();

  expect(() =>
    database.$client.exec(`
      INSERT INTO ledger_entry (posting_id, direction, amount, account_kind, wallet_id)
      VALUES (1, ${leg}, 'Wallet', 1)
    `),
  ).toThrow(/CHECK constraint failed/);
});
