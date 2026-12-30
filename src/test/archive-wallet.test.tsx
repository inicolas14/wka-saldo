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

function addWallet(name: string, walletType: CreateWallet['walletType'] = 'EWallet', units = 0) {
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

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const goBack = () => act(() => router.back());

test('the user archives a Wallet, finds it among the Archived Wallets and restores it', async () => {
  addWallet('GCash');
  addWallet('BPI', 'BankAccount', 50000);
  await openWalletsTab();

  expect(screen.queryByRole('button', { name: 'Archived Wallets' })).not.toBeOnTheScreen();

  await press(/^GCash/);
  await press('Archive');

  expect(screen.getByText('Archived')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Rename' })).not.toBeOnTheScreen();

  await goBack();

  expect(screen.queryByRole('button', { name: /^GCash/ })).not.toBeOnTheScreen();

  await press('Archived Wallets');

  expect(screen).toHavePathname('/archived-wallets');

  await press(/^GCash/);
  await press('Restore');

  expect(screen.queryByText('Archived')).not.toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Rename' })).toBeOnTheScreen();

  await goBack();

  expect(screen.getByText('No Archived Wallets.')).toBeOnTheScreen();

  await goBack();

  expect(screen.getByRole('button', { name: /^GCash/ })).toBeOnTheScreen();
});

test('an Archived Wallet shows its entries', async () => {
  addWallet('GCash', 'EWallet', 10000);
  addWallet('BPI', 'BankAccount');
  await openWalletsTab();
  await press('Transfer money');
  await fireEvent.press(screen.getByRole('radio', { name: 'From GCash' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'To BPI' }));
  await fireEvent.changeText(screen.getByLabelText('Amount'), '100');
  await press('Review');
  await press('Save Transfer');

  await press(/^GCash/);
  await press('Archive');
  await goBack();
  await press('Archived Wallets');
  await press(/^GCash/);

  expect(screen.getByText('Opening Balance')).toBeOnTheScreen();
  expect(screen.getByText('Transfer to BPI')).toBeOnTheScreen();
});

test.each([
  ['money in it', 'EWallet', 100, 'Move the money out first.'],
  ['money owed on it', 'CreditCard', 100, 'Settle the card first.'],
  ['an overpayment on it', 'CreditCard', -100, 'Settle the card first.'],
] as const)('a Wallet with %s is not archived', async (_, walletType, units, instruction) => {
  addWallet('Spare', walletType, units);
  await openWalletsTab();
  await press(/^Spare/);

  await press('Archive');

  expect(screen.getByRole('alert')).toHaveTextContent(
    `${instruction} Only a Wallet with a zero balance can be archived.`,
  );
  expect(screen.queryByText('Archived')).not.toBeOnTheScreen();
});

test('the Archived Wallets can still be reached when there are no others', async () => {
  addWallet('GCash');
  await openWalletsTab();
  await press(/^GCash/);
  await press('Archive');
  await goBack();

  expect(screen.getByRole('button', { name: 'Add a Wallet' })).toBeOnTheScreen();

  await press('Archived Wallets');

  expect(screen.getByRole('button', { name: /^GCash/ })).toBeOnTheScreen();
});

test('the user renames a Wallet from its screen', async () => {
  addWallet('gcash');
  addWallet('BPI', 'BankAccount');
  await openWalletsTab();
  await press(/^gcash/);
  await press('Rename');

  expect(screen.getByLabelText('Name')).toHaveDisplayValue('gcash');

  await fireEvent.changeText(screen.getByLabelText('Name'), ' ');
  await press('Save');

  expect(screen.getByRole('alert')).toHaveTextContent('Enter a name.');

  await fireEvent.changeText(screen.getByLabelText('Name'), 'bpi');
  await press('Save');

  expect(screen.getByRole('alert')).toHaveTextContent('An active Wallet already has this name.');

  await fireEvent.changeText(screen.getByLabelText('Name'), 'GCash');
  await press('Save');

  expect(screen.getByRole('heading', { name: 'GCash' })).toBeOnTheScreen();
  expect(screen.queryByLabelText('Name')).not.toBeOnTheScreen();

  await goBack();

  expect(screen.getByRole('button', { name: /^GCash/ })).toBeOnTheScreen();
});

test('leaving the rename without saving keeps the name', async () => {
  addWallet('GCash');
  await openWalletsTab();
  await press(/^GCash/);
  await press('Rename');
  await fireEvent.changeText(screen.getByLabelText('Name'), 'Maya');

  await press('Cancel');

  expect(screen.getByRole('heading', { name: 'GCash' })).toBeOnTheScreen();
  expect(screen.queryByLabelText('Name')).not.toBeOnTheScreen();
});

test('restoring a Wallet whose name is taken asks for a new name first', async () => {
  addWallet('GCash');
  await openWalletsTab();
  await press(/^GCash/);
  await press('Archive');
  await act(() => {
    addWallet('GCash');
  });
  await goBack();
  await press('Archived Wallets');
  await press(/^GCash/);

  await press('Restore');

  expect(
    screen.getByText('An active Wallet is already named GCash. Enter a new name to restore this one.'),
  ).toBeOnTheScreen();
  expect(screen.getByText('Archived')).toBeOnTheScreen();

  await press('Restore');

  expect(screen.getByRole('alert')).toHaveTextContent('An active Wallet already has this name.');

  await fireEvent.changeText(screen.getByLabelText('Name'), 'Old GCash');
  await press('Restore');

  expect(screen.getByRole('heading', { name: 'Old GCash' })).toBeOnTheScreen();
  expect(screen.queryByText('Archived')).not.toBeOnTheScreen();
});
