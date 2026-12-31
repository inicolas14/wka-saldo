import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';

import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import { createUnitOfWork as createBudgetUnitOfWork } from '@/features/budgets-and-periods/infrastructure/unit-of-work';
import { addBill } from '@/features/outbound-transactions/application/add-bill';
import { createUnitOfWork as createOutboundUnitOfWork } from '@/features/outbound-transactions/infrastructure/unit-of-work';
import { chooseCurrency } from '@/features/wallets-and-ledger/application/choose-currency';
import { openWallet } from '@/features/wallets-and-ledger/application/open-wallet';
import { createUnitOfWork } from '@/features/wallets-and-ledger/infrastructure/unit-of-work';
import { MoneySchema } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';
import { openDatabase } from '@/shared/infrastructure/db/client';

import { createTestDatabase } from './database';

let database: Awaited<ReturnType<typeof createTestDatabase>>;

jest.mock('@/shared/infrastructure/db/client', () => ({ openDatabase: jest.fn() }));

beforeEach(async () => {
  database = await createTestDatabase();
  chooseCurrency(createUnitOfWork(database), 'PHP');
  jest.mocked(openDatabase).mockReturnValue(database);
  jest.useFakeTimers({ now: new Date(2026, 11, 15, 12) });

  const wallet = openWallet(createUnitOfWork(database), {
    name: 'GCash',
    walletType: 'EWallet',
    openingBalance: MoneySchema.parse(5000000),
    openingDate: TransactionDateSchema.parse('2026-12-01'),
  });
  if (!wallet.ok) throw new Error('The Wallet could not be opened');

  const period = createBudgetPeriod(createBudgetUnitOfWork(database), {
    month: 12,
    year: 2026,
    split: 'Whole',
    splitLength: null,
    useSplitNextMonth: false,
  });
  if (!period.ok) throw new Error('The Budget Period could not be created');
});

afterEach(() => {
  jest.useRealTimers();
});

/** Adds a monthly Bill due on the 20th. */
function addMonthlyBill(name: string, units: number) {
  const result = addBill(createOutboundUnitOfWork(database), {
    name,
    usualAmount: MoneySchema.parse(units),
    monthsBetween: 1,
    dueMonth: null,
    dueDay: 20,
  });
  if (!result.ok) throw new Error('The Bill could not be added');
}

const openAt = (url: string) => renderRouter('./src/app', { initialUrl: url });

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));

const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

const choose = (name: string | RegExp) => fireEvent.press(screen.getByRole('radio', { name }));

const PAID_NOTE = /is already paid for December 2026/;

test('the user pays a Bill from its screen and sees it paid, with the payment listed', async () => {
  addMonthlyBill('Rent', 1500000);
  await openAt('/bills');

  expect(
    screen.getByRole('button', {
      name: 'Rent, ₱15,000.00, December 2026 not paid, due Sun Dec 20 2026',
    }),
  ).toBeOnTheScreen();

  await press(/^Rent/);

  expect(screen.getByText('No payments yet.')).toBeOnTheScreen();

  await press('Pay this Bill');

  expect(screen).toHavePathname('/add-transaction');
  expect(screen.getByRole('radio', { name: /^Type Fixed/ })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'Bill Rent' })).toBeChecked();
  expect(screen.getByLabelText('Amount')).toHaveDisplayValue('15000.00');
  expect(screen.queryByLabelText('Name')).not.toBeOnTheScreen();
  expect(screen.queryByText(PAID_NOTE)).not.toBeOnTheScreen();

  await type('Amount', '15500');
  await choose('Wallet GCash');
  await press('Save');

  expect(screen.getByRole('heading', { name: 'Rent' })).toBeOnTheScreen();
  const details = () =>
    screen.getAllByTestId('detail').map((row) => row.props.accessibilityLabel);
  expect(details()).toEqual(
    expect.arrayContaining([
      'Usual amount, ₱15,000.00',
      'December 2026, Paid',
      'Next due, Wed Jan 20 2027',
    ]),
  );

  await press('Payment, Tue Dec 15 2026, GCash, ₱15,500.00');

  expect(screen.getByRole('heading', { name: 'Rent' })).toBeOnTheScreen();
  expect(details()).toEqual(expect.arrayContaining(['Type, Fixed', 'Amount, ₱15,500.00']));

  await act(() => router.navigate('/transactions'));

  expect(screen.getByRole('button', { name: 'Rent, Fixed, GCash, ₱15,500.00' })).toBeOnTheScreen();

  await act(() => router.navigate('/wallets'));
  await press(/^GCash/);

  expect(screen.getByRole('button', { name: /Rent/ })).toBeOnTheScreen();
});

test('paying a paid Bill again shows a note and still saves', async () => {
  addMonthlyBill('Rent', 1500000);
  await openAt('/bills');
  await press(/^Rent/);
  await press('Pay this Bill');
  await choose('Wallet GCash');
  await press('Save');
  await press('Pay this Bill');

  expect(screen.getByText(PAID_NOTE)).toBeOnTheScreen();

  await choose('Wallet GCash');
  await press('Save');

  expect(screen.getAllByRole('button', { name: /^Payment, / })).toHaveLength(2);
});

test('choosing Fixed asks for the Bill and fills in its usual amount', async () => {
  addMonthlyBill('Rent', 1500000);
  addMonthlyBill('Water', 45050);
  await openAt('/add-transaction');
  await choose(/^Type Fixed/);

  expect(screen.getByRole('radio', { name: 'Bill Rent' })).not.toBeChecked();
  await choose('Wallet GCash');
  await press('Save');

  expect(screen.getByText('Choose a Bill.')).toBeOnTheScreen();

  await choose('Bill Water');

  expect(screen.getByLabelText('Amount')).toHaveDisplayValue('450.50');
  expect(screen.queryByText('Choose a Bill.')).not.toBeOnTheScreen();

  await type('Amount', '500');
  await choose('Bill Water');

  expect(screen.getByLabelText('Amount')).toHaveDisplayValue('500');

  await choose('Bill Rent');

  expect(screen.getByLabelText('Amount')).toHaveDisplayValue('15000.00');
});

test('with no Bills, choosing Fixed offers to add one', async () => {
  await openAt('/add-transaction');
  await choose(/^Type Fixed/);

  expect(screen.getByText(/You have no Bills to pay/)).toBeOnTheScreen();

  await press('Add a Bill');
  expect(screen).toHavePathname('/add-bill');

  await type('Name', 'Rent');
  await type('Usual amount', '15000');
  await type('Due day', '20');
  await press('Save');

  expect(screen).toHavePathname('/add-transaction');
  await choose('Bill Rent');
  expect(screen.getByLabelText('Amount')).toHaveDisplayValue('15000.00');
});
