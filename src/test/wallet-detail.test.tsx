import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import { chooseCurrency } from '@/features/wallets-and-ledger/application/choose-currency';
import { openWallet } from '@/features/wallets-and-ledger/application/open-wallet';
import type { CreateWallet } from '@/features/wallets-and-ledger/domain/wallet.schema';
import { createUnitOfWork } from '@/features/wallets-and-ledger/infrastructure/unit-of-work';
import { openDatabase } from '@/shared/infrastructure/db/client';
import type { Database } from '@/shared/infrastructure/db/database';
import { MoneySchema } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

import { createTestDatabase } from './database';

jest.mock('@/shared/infrastructure/db/client', () => ({ openDatabase: jest.fn() }));

let database: Database;

beforeEach(async () => {
  database = await createTestDatabase();
  chooseCurrency(createUnitOfWork(database), 'PHP');
  jest.mocked(openDatabase).mockReturnValue(database);
});

function addWallet(name: string, walletType: CreateWallet['walletType'], units: number) {
  openWallet(createUnitOfWork(database), {
    name,
    walletType,
    openingBalance: MoneySchema.parse(units),
    openingDate: TransactionDateSchema.parse('2026-01-31'),
  });
}

async function openWalletFromList(name: string) {
  await renderRouter('./src/app');
  await fireEvent.press(await screen.findByRole('button', { name: 'Go to Wallets' }));
  await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${name}`) }));
}

test('tapping a Wallet shows its name, type, balance and entries', async () => {
  addWallet('GCash', 'EWallet', 150050);

  await openWalletFromList('GCash');

  expect(screen).toHavePathname('/wallet/1');
  expect(screen.getByRole('heading', { name: 'GCash' })).toBeOnTheScreen();
  expect(screen.getByText('E-wallet')).toBeOnTheScreen();
  expect(screen.getByText('₱1,500.50')).toBeOnTheScreen();
  expect(screen.getByText('Opening Balance')).toBeOnTheScreen();
  expect(screen.getByText('Sat Jan 31 2026')).toBeOnTheScreen();
  expect(screen.getByText('+₱1,500.50')).toBeOnTheScreen();
  expect(screen.queryByText(/debit|credit/i)).not.toBeOnTheScreen();
});

test('a credit card reads "You owe" above its entries', async () => {
  addWallet('Visa', 'CreditCard', 500000);

  await openWalletFromList('Visa');

  expect(screen.getByText('Credit card')).toBeOnTheScreen();
  expect(screen.getByText('You owe ₱5,000.00')).toBeOnTheScreen();
  expect(screen.getByText('+₱5,000.00')).toBeOnTheScreen();
});

test('an entry that lowered the balance is shown with −', async () => {
  addWallet('Visa', 'CreditCard', -20000);

  await openWalletFromList('Visa');

  expect(screen.getByText('The bank owes you ₱200.00')).toBeOnTheScreen();
  expect(screen.getByText('−₱200.00')).toBeOnTheScreen();
});

test('a Wallet without entries says so', async () => {
  addWallet('Pocket', 'Cash', 0);

  await openWalletFromList('Pocket');

  expect(screen.getByText('₱0.00')).toBeOnTheScreen();
  expect(screen.getByText('No entries yet.')).toBeOnTheScreen();
});
