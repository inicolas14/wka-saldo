import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';

import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import { createUnitOfWork as createBudgetUnitOfWork } from '@/features/budgets-and-periods/infrastructure/unit-of-work';
import { addLoan } from '@/features/outbound-transactions/application/add-loan';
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
    openingBalance: MoneySchema.parse(20000000),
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

/** Adds a Loan of 100,000 at 1.5% a month over 12 months, with 5 payments made. */
function addCarLoan() {
  const result = addLoan(createOutboundUnitOfWork(database), {
    name: 'Car loan',
    principal: MoneySchema.parse(10000000),
    interestRate: '1.5',
    rateUnit: 'Month',
    term: 12,
    interestType: 'ReducingBalance',
    replacedPayment: null,
    startDate: TransactionDateSchema.parse('2026-07-01'),
    dueDay: 20,
    paymentsMade: 5,
    owedWhenAdded: null,
  });
  if (!result.ok) throw new Error('The Loan could not be added');
}

const openAt = (url: string) => renderRouter('./src/app', { initialUrl: url });

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));

const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

const choose = (name: string | RegExp) => fireEvent.press(screen.getByRole('radio', { name }));

const details = () =>
  screen.getAllByTestId('detail').map((row) => row.props.accessibilityLabel);

test('the user pays a Loan from its screen and sees what is owed, with the payment listed', async () => {
  addCarLoan();
  await openAt('/loans');
  await press(/^Car loan/);

  expect(screen.getByText('No payments yet.')).toBeOnTheScreen();
  expect(details()).toEqual(expect.arrayContaining(['December 2026, Not paid']));

  await press('Pay this Loan');

  expect(screen).toHavePathname('/add-transaction');
  expect(screen.getByRole('radio', { name: /^Type Debt Payment/ })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'Loan Car loan' })).toBeChecked();
  expect(screen.getByLabelText('Principal')).toHaveDisplayValue('8260.61');
  expect(screen.getByLabelText('Interest and charges')).toHaveDisplayValue('907.39');
  expect(screen.queryByLabelText('Amount')).not.toBeOnTheScreen();
  expect(screen.getByRole('checkbox', { name: 'Extra payment' })).not.toBeChecked();
  expect(details()).toEqual(['Total, ₱9,168.00']);

  await choose('Wallet GCash');

  expect(screen.getByText('GCash will have ₱190,832.00 left.')).toBeOnTheScreen();

  await press('Save');

  expect(screen.getByRole('heading', { name: 'Car loan' })).toBeOnTheScreen();
  expect(details()).toEqual(
    expect.arrayContaining([
      'Owed, ₱52,231.81',
      'Payments left, 6',
      'December 2026, Paid',
      'Next due, Wed Jan 20 2027',
    ]),
  );

  await press('Payment, Tue Dec 15 2026, Installment 6 of 12, GCash, ₱9,168.00');

  expect(screen.getByRole('heading', { name: 'Car loan' })).toBeOnTheScreen();
  expect(details()).toEqual(
    expect.arrayContaining([
      'Type, Debt Payment',
      'Amount, ₱9,168.00',
      'Principal, ₱8,260.61',
      'Interest and charges, ₱907.39',
      'Installment, 6 of 12',
      'Budget Period, December 2026',
    ]),
  );

  await act(() => router.navigate('/transactions'));
  await choose('Show Debt Payment');

  const row = 'Car loan, Debt Payment, GCash, ₱9,168.00';
  expect(screen.getByRole('button', { name: row })).toBeOnTheScreen();

  await press(row);

  expect(screen).toHavePathname('/debt-payment/1');

  await act(() => router.navigate('/wallets'));
  await press(/^GCash/);
  await press(/^Car loan/);

  expect(screen).toHavePathname('/debt-payment/1');
});

test('a payment that is refused says why, and paying everything off settles the Loan', async () => {
  addCarLoan();
  await openAt('/add-transaction');
  await choose(/^Type Debt Payment/);
  await choose('Wallet GCash');
  await press('Save');

  expect(screen.getByText('Choose a Loan.')).toBeOnTheScreen();

  await choose('Loan Car loan');

  expect(screen.queryByText('Choose a Loan.')).not.toBeOnTheScreen();

  await type('Principal', '70000');
  await press('Save');

  expect(screen.getByRole('alert')).toHaveTextContent(
    "Principal can't be more than what is still owed.",
  );

  await type('Principal', '60492.42');
  await press('Save');

  await act(() => router.navigate('/loans'));

  expect(screen.getByRole('heading', { name: 'Settled' })).toBeOnTheScreen();

  await press('Car loan, ₱0.00 owed, settled');

  expect(details()).toEqual(
    expect.arrayContaining(['December 2026, Paid', 'Status, Settled']),
  );
  expect(screen.queryByRole('button', { name: 'Pay this Loan' })).not.toBeOnTheScreen();
});

test('with no Loans, choosing Debt Payment offers to add one', async () => {
  await openAt('/add-transaction');
  await choose(/^Type Debt Payment/);

  expect(screen.getByText(/You have no Loans to pay/)).toBeOnTheScreen();

  await press('Add a Loan');

  expect(screen).toHavePathname('/add-loan');
});
