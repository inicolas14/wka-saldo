import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';

import { chooseCurrency } from '@/features/wallets-and-ledger/application/choose-currency';
import { createUnitOfWork } from '@/features/wallets-and-ledger/infrastructure/unit-of-work';
import { openDatabase } from '@/shared/infrastructure/db/client';

import { createTestDatabase } from './database';

jest.mock('@/shared/infrastructure/db/client', () => ({ openDatabase: jest.fn() }));

// Stands in for the native date dialog: a button that picks 31 January 2026.
jest.mock('@expo/ui/community/datetime-picker', () => {
  const { Text } = jest.requireActual('react-native');
  return function DateTimePicker({
    onValueChange,
  }: {
    onValueChange: (event: unknown, date: Date) => void;
  }) {
    return <Text onPress={() => onValueChange({}, new Date(2026, 0, 31))}>Pick 31 January</Text>;
  };
});

beforeEach(async () => {
  const database = await createTestDatabase();
  chooseCurrency(createUnitOfWork(database), 'PHP');
  jest.mocked(openDatabase).mockReturnValue(database);
});

async function openWalletsTab() {
  await renderRouter('./src/app');
  await fireEvent.press(await screen.findByRole('button', { name: 'Go to Wallets' }));
}

async function startWallet(name: string, type: string) {
  await fireEvent.press(screen.getByRole('button', { name: 'Add a Wallet' }));
  await fireEvent.changeText(screen.getByLabelText('Name'), name);
  await fireEvent.press(screen.getByRole('radio', { name: type }));
}

async function addWallet(name: string, type: string, balance: string) {
  await startWallet(name, type);
  await fireEvent.changeText(screen.getByLabelText('Opening Balance'), balance);
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
}

test('the user adds a Wallet and sees it listed with its balance', async () => {
  await openWalletsTab();

  expect(screen.getByText(/A Wallet is a place your money lives/)).toBeOnTheScreen();

  await addWallet('GCash', 'E-wallet', '1500.5');

  expect(screen).toHavePathname('/wallets');
  expect(screen.getByRole('heading', { name: 'E-wallets' })).toBeOnTheScreen();
  expect(screen.getByText('GCash')).toBeOnTheScreen();
  expect(screen.getByText('₱1,500.50')).toBeOnTheScreen();

  await addWallet('Pocket', 'Cash', '');

  expect(screen.getByRole('heading', { name: 'Cash' })).toBeOnTheScreen();
  expect(screen.getByText('₱0.00')).toBeOnTheScreen();
});

test('the user adds a credit card by what is owed and sees "You owe"', async () => {
  await openWalletsTab();
  await startWallet('Visa', 'Credit card');

  expect(screen.getByText('How much do you owe? (₱)')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Opening Balance')).not.toBeOnTheScreen();

  await fireEvent.changeText(screen.getByLabelText('How much do you owe?'), '5000');
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

  expect(screen.getByRole('heading', { name: 'Credit cards' })).toBeOnTheScreen();
  expect(screen.getByText('You owe ₱5,000.00')).toBeOnTheScreen();
});

test('the user records an overpaid card and sees that the bank owes them', async () => {
  await openWalletsTab();
  await startWallet('Visa', 'Credit card');
  await fireEvent.press(screen.getByRole('radio', { name: 'The bank owes me' }));
  await fireEvent.changeText(screen.getByLabelText('How much does the bank owe you?'), '200');
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

  expect(screen.getByText('The bank owes you ₱200.00')).toBeOnTheScreen();
  expect(screen.queryByText(/You owe/)).not.toBeOnTheScreen();
});

test('choosing that the bank owes does not carry over to another type', async () => {
  await openWalletsTab();
  await startWallet('Pocket', 'Credit card');
  await fireEvent.press(screen.getByRole('radio', { name: 'The bank owes me' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Cash' }));
  await fireEvent.changeText(screen.getByLabelText('Opening Balance'), '50');
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

  expect(screen.getByText('₱50.00')).toBeOnTheScreen();
});

test('the form keeps the user on it while something is wrong', async () => {
  await openWalletsTab();
  await addWallet('GCash', 'E-wallet', '');

  await fireEvent.press(screen.getByRole('button', { name: 'Add a Wallet' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

  expect(screen.getByText('Enter a name.')).toBeOnTheScreen();

  await fireEvent.changeText(screen.getByLabelText('Name'), 'gcash');
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

  expect(screen.getByText('An active Wallet already has this name.')).toBeOnTheScreen();
  expect(screen).toHavePathname('/add-wallet');
});

test('the amount field refuses what the currency cannot hold', async () => {
  await openWalletsTab();
  await fireEvent.press(screen.getByRole('button', { name: 'Add a Wallet' }));
  const field = screen.getByLabelText('Opening Balance');

  expect(field.props.keyboardType).toBe('decimal-pad');

  await fireEvent.changeText(field, '12.34');
  for (const refused of ['12.345', '-12', '10000000000.01']) {
    await fireEvent.changeText(field, refused);
    expect(field).toHaveDisplayValue('12.34');
  }
});

test('a comma from the keypad is typed as the decimal point', async () => {
  await openWalletsTab();
  await fireEvent.press(screen.getByRole('button', { name: 'Add a Wallet' }));
  const field = screen.getByLabelText('Opening Balance');

  await fireEvent.changeText(field, '1500,5');

  expect(field).toHaveDisplayValue('1500.5');
});

test('the opening date starts as today and can be moved back', async () => {
  await openWalletsTab();
  await fireEvent.press(screen.getByRole('button', { name: 'Add a Wallet' }));

  expect(
    screen.getByRole('button', { name: `Opening date, ${new Date().toDateString()}` }),
  ).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: /^Opening date/ }));
  await fireEvent.press(screen.getByText('Pick 31 January'));

  expect(
    screen.getByRole('button', { name: 'Opening date, Sat Jan 31 2026' }),
  ).toBeOnTheScreen();
  expect(screen.queryByText('Pick 31 January')).not.toBeOnTheScreen();
});

test('Settings says why the currency is locked once a Wallet exists', async () => {
  await openWalletsTab();
  await addWallet('Pocket', 'Cash', '');

  await act(() => router.push('/settings'));

  expect(screen.getByText('Philippine Peso (PHP) · ₱')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Change currency' })).not.toBeOnTheScreen();
  expect(screen.getByText(/can't be changed because you have a Wallet/)).toBeOnTheScreen();
});
