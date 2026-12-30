import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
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

async function openWalletsTab() {
  await renderRouter('./src/app');
  await fireEvent.press(await screen.findByRole('button', { name: 'Go to Wallets' }));
}

async function startTransfer(from: string, to: string, amount: string) {
  await fireEvent.press(screen.getByRole('button', { name: 'Transfer money' }));
  await fireEvent.press(screen.getByRole('radio', { name: `From ${from}` }));
  await fireEvent.press(screen.getByRole('radio', { name: `To ${to}` }));
  await fireEvent.changeText(screen.getByLabelText('Amount'), amount);
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

test('the user reviews a Transfer, saves it and sees both Wallets updated', async () => {
  addWallet('GCash', 'EWallet', 200000);
  addWallet('BPI', 'BankAccount', 50000);
  await openWalletsTab();
  await startTransfer('GCash', 'BPI', '1000');
  await fireEvent.changeText(screen.getByLabelText('Transfer Fee'), '25');
  await fireEvent.changeText(screen.getByLabelText('Note'), 'Savings');

  await press('Review');

  expect(screen.getByRole('heading', { name: 'From GCash' })).toBeOnTheScreen();
  expect(screen.getByText('−₱1,025.00')).toBeOnTheScreen();
  expect(screen.getByText('₱975.00')).toBeOnTheScreen();
  expect(screen.getByRole('heading', { name: 'To BPI' })).toBeOnTheScreen();
  expect(screen.getByText('+₱1,000.00')).toBeOnTheScreen();
  expect(screen.getByText('₱1,500.00')).toBeOnTheScreen();
  expect(screen.getByText('₱25.00')).toBeOnTheScreen();
  expect(screen.getByText(new Date().toDateString())).toBeOnTheScreen();
  expect(screen.getByText('Savings')).toBeOnTheScreen();

  await press('Save Transfer');

  expect(screen).toHavePathname('/wallets');
  expect(screen.getByText('₱975.00')).toBeOnTheScreen();
  expect(screen.getByText('₱1,500.00')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: /^GCash/ }));

  expect(screen.getByText('Transfer to BPI')).toBeOnTheScreen();
  expect(screen.getByText('−₱1,025.00')).toBeOnTheScreen();
});

test('an open Wallet shows where a Transfer came from', async () => {
  addWallet('GCash', 'EWallet', 200000);
  addWallet('Visa', 'CreditCard', 500000);
  await openWalletsTab();
  await startTransfer('GCash', 'Visa', '1000');
  await press('Review');

  // Both the money held and the amount owed go down.
  expect(screen.getAllByText('−₱1,000.00')).toHaveLength(2);
  expect(screen.getByText('You owe ₱4,000.00')).toBeOnTheScreen();

  await press('Save Transfer');
  await fireEvent.press(screen.getByRole('button', { name: /^Visa/ }));

  expect(screen.getByText('Transfer from GCash')).toBeOnTheScreen();
  expect(screen.getByText('You owe ₱4,000.00')).toBeOnTheScreen();
});

test.each([
  ['the Go back button', () => press('Go back')],
  ['leaving by the header or Android back', () => act(() => router.back())],
])('%s returns from the review with everything still filled in', async (_, goBack) => {
  addWallet('GCash', 'EWallet', 200000);
  addWallet('BPI', 'BankAccount', 0);
  await openWalletsTab();
  await startTransfer('GCash', 'BPI', '1000');
  await press('Review');

  await goBack();

  expect(screen).toHavePathname('/transfer');
  expect(screen.getByLabelText('Amount')).toHaveDisplayValue('1000');
  expect(screen.getByRole('radio', { name: 'From GCash' })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'To BPI' })).toBeChecked();

  await fireEvent.changeText(screen.getByLabelText('Amount'), '400');
  await press('Review');

  expect(screen.getByText('+₱400.00')).toBeOnTheScreen();
});

test('a Transfer that would take the source below zero names it and the shortfall', async () => {
  addWallet('GCash', 'EWallet', 100000);
  addWallet('BPI', 'BankAccount', 0);
  await openWalletsTab();
  await startTransfer('GCash', 'BPI', '1000');
  await fireEvent.changeText(screen.getByLabelText('Transfer Fee'), '15');

  await press('Review');

  expect(screen.getByRole('alert')).toHaveTextContent(
    'GCash would go below zero. It is short by ₱15.00.',
  );
  expect(screen.queryByRole('button', { name: 'Save Transfer' })).not.toBeOnTheScreen();
});

test('the same Wallet cannot be both the source and the destination', async () => {
  addWallet('GCash', 'EWallet', 100000);
  addWallet('BPI', 'BankAccount', 0);
  await openWalletsTab();
  await press('Transfer money');
  await fireEvent.press(screen.getByRole('radio', { name: 'From GCash' }));

  expect(screen.getByRole('radio', { name: 'To GCash' })).toBeDisabled();

  await fireEvent.press(screen.getByRole('radio', { name: 'To BPI' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'From BPI' }));

  expect(screen.getByRole('radio', { name: 'To BPI' })).not.toBeChecked();
  expect(screen.getByRole('radio', { name: 'To BPI' })).toBeDisabled();
});

test('the form asks for both Wallets and an amount', async () => {
  addWallet('GCash', 'EWallet', 100000);
  addWallet('BPI', 'BankAccount', 0);
  await openWalletsTab();
  await press('Transfer money');

  await press('Review');

  expect(screen.getAllByText('Choose a Wallet.')).toHaveLength(2);

  await fireEvent.press(screen.getByRole('radio', { name: 'From GCash' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'To BPI' }));
  await press('Review');

  expect(screen.getByText('Enter an amount above zero.')).toBeOnTheScreen();
});

test('a Transfer is offered only when there are two Wallets to move money between', async () => {
  addWallet('GCash', 'EWallet', 100000);
  await openWalletsTab();

  expect(screen.queryByRole('button', { name: 'Transfer money' })).not.toBeOnTheScreen();
});

test('the user can leave the Transfer form before the review', async () => {
  addWallet('GCash', 'EWallet', 100000);
  addWallet('BPI', 'BankAccount', 0);
  await openWalletsTab();
  await press('Transfer money');

  await act(() => router.back());

  expect(screen).toHavePathname('/wallets');
});
