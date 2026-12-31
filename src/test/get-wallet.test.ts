import { getWallet } from '@/features/wallets-and-ledger/application/get-wallet';
import { openWallet } from '@/features/wallets-and-ledger/application/open-wallet';
import { postToLedger } from '@/features/wallets-and-ledger/application/post-to-ledger';
import { transferMoney } from '@/features/wallets-and-ledger/application/transfer-money';
import type { CreateWallet } from '@/features/wallets-and-ledger/domain/wallet.schema';
import {
  createRepositories,
  createUnitOfWork,
} from '@/features/wallets-and-ledger/infrastructure/unit-of-work';
import { WalletIdSchema, type WalletId } from '@/shared/domain/ids';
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

  const open = (input: Partial<CreateWallet> = {}): WalletId => {
    const result = openWallet(
      unitOfWork,
      { name: 'Cash on Hand', walletType: 'Cash', openingDate: date('2026-01-31'), ...input },
      NOW,
    );
    if (!result.ok) throw new Error('The Wallet could not be opened');
    return result.value;
  };

  /** Moves money from one Wallet to another on the given date. */
  const move = (from: WalletId, to: WalletId, units: number, on: string) => {
    const amount = money(units);
    const result = unitOfWork.run((within) =>
      postToLedger(within, {
        transactionDate: date(on),
        createdDate: NOW.toISOString(),
        sourceType: 'Transfer',
        sourceId: 1,
        entries: [
          { direction: 'Debit', amount, accountKind: 'Wallet', walletId: to },
          { direction: 'Credit', amount, accountKind: 'Wallet', walletId: from },
        ],
      }),
    );
    if (!result.ok) throw new Error('The money could not be moved');
  };

  /** The date and signed amount of each of the Wallet's entries, as listed. */
  const listed = (walletId: WalletId) =>
    getWallet(repositories, walletId)?.entries.map((entry) => [entry.date, entry.change]);

  return { repositories, unitOfWork, open, move, listed };
}

test('a Wallet is shown with its name, type, balance and Opening Balance entry', async () => {
  const { repositories, open } = await setUp();
  const walletId = open({ openingBalance: money(50000) });

  expect(getWallet(repositories, walletId)).toEqual({
    id: walletId,
    name: 'Cash on Hand',
    walletType: 'Cash',
    isActive: true,
    balance: 50000,
    entries: [
      {
        id: expect.any(Number),
        date: '2026-01-31',
        sourceType: 'WalletOpening',
        sourceId: walletId,
        change: 50000,
        counterpart: null,
      },
    ],
  });
});

test('entries are listed newest first, by date and then by the order they were saved', async () => {
  const { open, move, listed } = await setUp();
  const cash = open({ openingBalance: money(1000), openingDate: date('2026-02-01') });
  const bank = open({ name: 'BPI', walletType: 'BankAccount', openingBalance: money(1000) });

  move(cash, bank, 1, '2026-03-01');
  move(cash, bank, 2, '2026-01-15');
  move(cash, bank, 3, '2026-03-01');

  expect(listed(cash)).toEqual([
    ['2026-03-01', -3],
    ['2026-03-01', -1],
    ['2026-02-01', 1000],
    ['2026-01-15', -2],
  ]);
});

test('+ is money a Wallet gained and − money it lost, adding up to the balance', async () => {
  const { repositories, open, move, listed } = await setUp();
  const cash = open({ openingBalance: money(1000), openingDate: date('2026-01-01') });
  const bank = open({ name: 'BPI', walletType: 'BankAccount' });

  move(cash, bank, 300, '2026-01-02');
  move(bank, cash, 50, '2026-01-03');

  expect(listed(cash)).toEqual([
    ['2026-01-03', 50],
    ['2026-01-02', -300],
    ['2026-01-01', 1000],
  ]);
  expect(getWallet(repositories, cash)?.balance).toBe(750);
  expect(listed(bank)).toEqual([
    ['2026-01-03', -50],
    ['2026-01-02', 300],
  ]);
  expect(getWallet(repositories, bank)?.balance).toBe(250);
});

test('on a credit card + is more owed and − less owed, adding up to what is owed', async () => {
  const { repositories, open, move, listed } = await setUp();
  const cash = open({ openingBalance: money(10000) });
  const card = open({
    name: 'Visa',
    walletType: 'CreditCard',
    openingBalance: money(5000),
    openingDate: date('2026-01-01'),
  });

  move(cash, card, 2000, '2026-01-02');
  move(card, cash, 700, '2026-01-03');

  expect(listed(card)).toEqual([
    ['2026-01-03', 700],
    ['2026-01-02', -2000],
    ['2026-01-01', 5000],
  ]);
  expect(getWallet(repositories, card)?.balance).toBe(3700);
});

test('an overpaid credit card opens with a − entry', async () => {
  const { repositories, open, listed } = await setUp();
  const card = open({ name: 'Visa', walletType: 'CreditCard', openingBalance: money(-200) });

  expect(listed(card)).toEqual([['2026-01-31', -200]]);
  expect(getWallet(repositories, card)?.balance).toBe(-200);
});

test('a Wallet opened with nothing in it has no entries', async () => {
  const { repositories, open } = await setUp();

  expect(getWallet(repositories, open())).toMatchObject({ balance: 0, entries: [] });
});

test('a Wallet that does not exist is not shown', async () => {
  const { repositories } = await setUp();

  expect(getWallet(repositories, WalletIdSchema.parse(99))).toBeNull();
});

test('a Transfer entry names the other Wallet and which way the money went', async () => {
  const { repositories, unitOfWork, open } = await setUp();
  const cash = open({ openingBalance: money(1000) });
  const card = open({ name: 'Visa', walletType: 'CreditCard', openingBalance: money(500) });
  transferMoney(
    unitOfWork,
    {
      fromWalletId: cash,
      toWalletId: card,
      amount: money(200),
      fee: money(10),
      transactionDate: date('2026-02-15'),
    },
    NOW,
  );

  const newest = (walletId: WalletId) => getWallet(repositories, walletId)?.entries[0];

  expect(newest(cash)).toMatchObject({ change: -210, counterpart: { flow: 'to', name: 'Visa' } });
  expect(newest(card)).toMatchObject({
    change: -200,
    counterpart: { flow: 'from', name: 'Cash on Hand' },
  });
});
