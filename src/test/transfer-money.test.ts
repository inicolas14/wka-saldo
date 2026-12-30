import { eq, sql } from 'drizzle-orm';

import { getWallet } from '@/features/wallets-and-ledger/application/get-wallet';
import { openWallet } from '@/features/wallets-and-ledger/application/open-wallet';
import { reviewTransfer } from '@/features/wallets-and-ledger/application/review-transfer';
import { transferMoney } from '@/features/wallets-and-ledger/application/transfer-money';
import type { CreateTransfer } from '@/features/wallets-and-ledger/domain/transfer.schema';
import type { CreateWallet } from '@/features/wallets-and-ledger/domain/wallet.schema';
import { ledgerEntry, ledgerPosting } from '@/features/wallets-and-ledger/infrastructure/ledger.table';
import { transfer } from '@/features/wallets-and-ledger/infrastructure/transfer.table';
import {
  createRepositories,
  createUnitOfWork,
} from '@/features/wallets-and-ledger/infrastructure/unit-of-work';
import type { WalletId } from '@/shared/domain/ids';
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

  const open = (
    name: string,
    units: number,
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

  const send = (
    fromWalletId: WalletId,
    toWalletId: WalletId,
    units: number,
    input: Partial<CreateTransfer> = {},
  ) =>
    transferMoney(
      unitOfWork,
      {
        fromWalletId,
        toWalletId,
        amount: money(units),
        transactionDate: date('2026-03-15'),
        ...input,
      },
      NOW,
    );

  const review = (
    fromWalletId: WalletId,
    toWalletId: WalletId,
    units: number,
    fee = 0,
  ) =>
    reviewTransfer(
      repositories,
      {
        fromWalletId,
        toWalletId,
        amount: money(units),
        fee: money(fee),
        transactionDate: date('2026-03-15'),
      },
      NOW,
    );

  const balance = (walletId: WalletId) => getWallet(repositories, walletId)?.balance;

  const transfers = () => database.select().from(transfer).all();
  /** The Ledger Entries posted by Transfers, leaving out the Opening Balances. */
  const transferEntries = () =>
    database
      .select()
      .from(ledgerEntry)
      .innerJoin(ledgerPosting, eq(ledgerEntry.postingId, ledgerPosting.id))
      .where(eq(ledgerPosting.sourceType, 'Transfer'))
      .all()
      .map((row) => row.ledger_entry);

  return {
    database,
    unitOfWork,
    repositories,
    open,
    send,
    review,
    balance,
    transfers,
    transferEntries,
  };
}

test('the destination receives the amount and the source is reduced by it', async () => {
  const { open, send, balance } = await setUp();
  const gcash = open('GCash', 100000);
  const bpi = open('BPI', 5000, 'BankAccount');

  expect(send(gcash, bpi, 30000)).toEqual({ ok: true, value: expect.any(Number) });

  expect(balance(gcash)).toBe(70000);
  expect(balance(bpi)).toBe(35000);
});

test('a Transfer is saved with a Posting that names it, and is not voided', async () => {
  const { database, open, send, transfers, transferEntries } = await setUp();
  const gcash = open('GCash', 100000);
  const bpi = open('BPI', 0, 'BankAccount');

  const result = send(gcash, bpi, 30000, {
    transactionDate: date('2026-02-01'),
    remarks: '  Rent money  ',
  });

  const transferId = result.ok ? result.value : null;
  expect(transfers()).toEqual([
    {
      id: transferId,
      fromWalletId: gcash,
      toWalletId: bpi,
      amount: 30000,
      fee: 0,
      transactionDate: '2026-02-01',
      remarks: 'Rent money',
      isVoided: false,
      voidedDate: null,
      voidReason: null,
      revisionOfId: null,
    },
  ]);
  expect(database.select().from(ledgerPosting).all().at(-1)).toMatchObject({
    sourceType: 'Transfer',
    sourceId: transferId,
    transactionDate: '2026-02-01',
    remarks: 'Rent money',
    createdDate: NOW.toISOString(),
  });
  // A zero fee adds no entry.
  expect(transferEntries()).toMatchObject([
    { direction: 'Debit', amount: 30000, walletId: bpi },
    { direction: 'Credit', amount: 30000, walletId: gcash },
  ]);
});

test('a fee is charged to the source alone and posted to TransferFee', async () => {
  const { open, send, balance, transfers, transferEntries } = await setUp();
  const gcash = open('GCash', 100000);
  const bpi = open('BPI', 0, 'BankAccount');

  expect(send(gcash, bpi, 30000, { fee: money(1500) }).ok).toBe(true);

  expect(balance(gcash)).toBe(68500);
  expect(balance(bpi)).toBe(30000);
  expect(transfers()).toMatchObject([{ amount: 30000, fee: 1500 }]);
  expect(transferEntries()).toMatchObject([
    { direction: 'Debit', amount: 30000, accountKind: 'Wallet', walletId: bpi },
    { direction: 'Debit', amount: 1500, accountKind: 'Expense', accountName: 'TransferFee' },
    { direction: 'Credit', amount: 31500, accountKind: 'Wallet', walletId: gcash },
  ]);
});

test.each([
  ['lowers what is owed', 20000, 0, 30000],
  ['lowers what is owed by the amount alone when there is a fee', 20000, 2500, 30000],
  ['can overpay it', 70000, 0, -20000],
])('a Transfer to a credit card %s', async (_, units, fee, owed) => {
  const { open, send, balance } = await setUp();
  const gcash = open('GCash', 100000);
  const card = open('Visa', 50000, 'CreditCard');

  expect(send(gcash, card, units, { fee: money(fee) }).ok).toBe(true);

  expect(balance(card)).toBe(owed);
  expect(balance(gcash)).toBe(100000 - units - fee);
});

test.each([
  ['without a fee', 0, 70000],
  ['with a fee', 2500, 72500],
])('a Transfer from a credit card %s raises what is owed', async (_, fee, owed) => {
  const { open, send, balance } = await setUp();
  const card = open('Visa', 50000, 'CreditCard');
  const cash = open('Cash', 0, 'Cash');

  expect(send(card, cash, 20000, { fee: money(fee) }).ok).toBe(true);

  expect(balance(card)).toBe(owed);
  expect(balance(cash)).toBe(20000);
});

test('a Transfer may take the source to exactly zero', async () => {
  const { open, send, balance } = await setUp();
  const gcash = open('GCash', 1000);
  const cash = open('Cash', 0, 'Cash');

  expect(send(gcash, cash, 900, { fee: money(100) }).ok).toBe(true);

  expect(balance(gcash)).toBe(0);
});

test.each([
  ['the amount is more than it holds', 1200, 0, 200],
  ['only the fee takes it below zero', 1000, 150, 150],
  ['the amount and fee are both short', 1200, 150, 350],
])('a Transfer is blocked when %s', async (_, units, fee, shortfall) => {
  const { open, send, balance, transfers, transferEntries } = await setUp();
  const gcash = open('GCash', 1000);
  const cash = open('Cash', 0, 'Cash');

  expect(send(gcash, cash, units, { fee: money(fee) })).toEqual({
    ok: false,
    error: { type: 'InsufficientFunds', walletId: gcash, walletName: 'GCash', shortfall },
  });

  expect(balance(gcash)).toBe(1000);
  expect(balance(cash)).toBe(0);
  expect(transfers()).toEqual([]);
  expect(transferEntries()).toEqual([]);
});

test('a backdated Transfer is checked against the current balance', async () => {
  const { open, send, balance } = await setUp();
  const gcash = open('GCash', 1000);
  const cash = open('Cash', 0, 'Cash');

  // Dated before either Wallet held anything.
  expect(send(gcash, cash, 1000, { transactionDate: date('2020-01-01') }).ok).toBe(true);

  expect(balance(gcash)).toBe(0);
});

test.each([
  ['a zero amount', { amount: money(0) }, 'AmountNotPositive'],
  ['a negative amount', { amount: money(-1) }, 'AmountNotPositive'],
  ['a negative fee', { fee: money(-1) }, 'NegativeFee'],
  ['an amount above 1 trillion', { amount: money(1e12 + 1) }, 'AmountTooLarge'],
  ['a fee above 1 trillion', { fee: money(1e12 + 1) }, 'AmountTooLarge'],
  ['a date after today', { transactionDate: date('2026-03-16') }, 'FutureDate'],
  ['a note over 200 characters', { remarks: 'x'.repeat(201) }, 'RemarksTooLong'],
])('%s is rejected and nothing is saved', async (_, input, error) => {
  const { open, send, transfers } = await setUp();
  const gcash = open('GCash', 1000);
  const cash = open('Cash', 0, 'Cash');

  expect(send(gcash, cash, 100, input)).toEqual({ ok: false, error });

  expect(transfers()).toEqual([]);
});

test('a Wallet cannot send to itself', async () => {
  const { open, send, transfers } = await setUp();
  const gcash = open('GCash', 1000);

  expect(send(gcash, gcash, 100)).toEqual({ ok: false, error: 'SameWallet' });

  expect(transfers()).toEqual([]);
});

test.each(['source', 'destination'])('an archived %s takes no Transfer', async (side) => {
  const { database, open, send, transfers } = await setUp();
  const gcash = open('GCash', 1000);
  const cash = open('Cash', 0, 'Cash');
  const [archived, walletName] = side === 'source' ? [gcash, 'GCash'] : [cash, 'Cash'];
  database.run(sql`UPDATE wallet SET is_active = 0 WHERE id = ${archived}`);

  expect(send(gcash, cash, 100)).toEqual({
    ok: false,
    error: { type: 'ArchivedWallet', walletId: archived, walletName },
  });

  expect(transfers()).toEqual([]);
});

test('a Transfer is not saved when its Posting cannot be saved', async () => {
  const { database, open, send, balance, transfers, transferEntries } = await setUp();
  const gcash = open('GCash', 1000);
  const cash = open('Cash', 0, 'Cash');
  database.run(sql`
    CREATE TRIGGER break_entries BEFORE INSERT ON ledger_entry
    BEGIN SELECT RAISE(ABORT, 'entry could not be saved'); END
  `);

  expect(() => send(gcash, cash, 100)).toThrow('entry could not be saved');

  expect(transfers()).toEqual([]);
  expect(transferEntries()).toEqual([]);
  expect(balance(gcash)).toBe(1000);
});

test('a review shows the change to each Wallet and the fee, and saves nothing', async () => {
  const { open, review, balance, transfers, transferEntries } = await setUp();
  const gcash = open('GCash', 100000);
  const card = open('Visa', 50000, 'CreditCard');

  expect(review(gcash, card, 20000, 1500)).toEqual({
    ok: true,
    value: {
      from: { walletName: 'GCash', walletType: 'EWallet', change: -21500, balance: 78500 },
      to: { walletName: 'Visa', walletType: 'CreditCard', change: -20000, balance: 30000 },
      fee: 1500,
    },
  });

  expect(balance(gcash)).toBe(100000);
  expect(balance(card)).toBe(50000);
  expect(transfers()).toEqual([]);
  expect(transferEntries()).toEqual([]);
});

test('a review refuses what saving would refuse', async () => {
  const { open, review } = await setUp();
  const gcash = open('GCash', 1000);
  const cash = open('Cash', 0, 'Cash');

  expect(review(gcash, gcash, 100)).toEqual({ ok: false, error: 'SameWallet' });
  expect(review(gcash, cash, 1000, 1)).toEqual({
    ok: false,
    error: { type: 'InsufficientFunds', walletId: gcash, walletName: 'GCash', shortfall: 1 },
  });
});
