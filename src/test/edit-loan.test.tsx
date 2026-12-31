import { act, fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Alert, type AlertButton } from 'react-native';

import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import { createUnitOfWork as createBudgetUnitOfWork } from '@/features/budgets-and-periods/infrastructure/unit-of-work';
import { addLoan } from '@/features/outbound-transactions/application/add-loan';
import type { CreateLoan } from '@/features/outbound-transactions/domain/loan.schema';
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
  jest.restoreAllMocks();
});

/** Adds a Loan of 100,000 at 1.5% a month over 12 months, with 5 payments made. */
function addCarLoan(input: Partial<CreateLoan> = {}) {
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
    ...input,
  });
  if (!result.ok) throw new Error('The Loan could not be added');
}

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));

const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

const details = () =>
  screen.getAllByTestId('detail').map((row) => row.props.accessibilityLabel);

async function openCarLoan() {
  await renderRouter('./src/app', { initialUrl: '/loans' });
  await press(/^Car loan/);
}

/** Pays this month's Installment from the Loan's screen. */
async function payCarLoan() {
  await press('Pay this Loan');
  await fireEvent.press(screen.getByRole('radio', { name: 'Wallet GCash' }));
  await press('Save');
}

test('the user edits a Loan and sees the new figures', async () => {
  addCarLoan({ lender: 'BPI' });
  await openCarLoan();
  await press('Edit');

  expect(screen).toHavePathname('/edit-loan/1');
  expect(screen.getByLabelText('Name')).toHaveDisplayValue('Car loan');
  expect(screen.getByLabelText('Lender')).toHaveDisplayValue('BPI');
  expect(screen.getByLabelText('Principal')).toHaveDisplayValue('100000.00');
  expect(screen.getByLabelText('Interest rate')).toHaveDisplayValue('1.5');
  expect(screen.getByRole('radio', { name: 'Rate per month' })).toBeChecked();
  expect(screen.getByLabelText('Term in months')).toHaveDisplayValue('12');
  expect(screen.getByRole('radio', { name: /^Reducing balance/ })).toBeChecked();
  expect(screen.getByRole('button', { name: 'Start date, Wed Jul 01 2026' })).toBeOnTheScreen();
  expect(screen.getByLabelText('Due day')).toHaveDisplayValue('20');
  expect(screen.getByLabelText('Payments already made')).toHaveDisplayValue('5');
  expect(screen.getByLabelText('Principal still owed')).toHaveDisplayValue('60492.42');

  await type('Name', 'Motorcycle');
  await type('Interest rate', '1');
  await type('Term in months', '24');
  await type('Due day', '25');
  await press('Save');

  expect(screen).toHavePathname('/loan/1');
  expect(screen.getByRole('heading', { name: 'Motorcycle' })).toBeOnTheScreen();
  expect(details()).toEqual(
    expect.arrayContaining([
      'Owed, ₱81,088.80',
      'Payments left, 19',
      'Monthly payment, ₱4,707.35',
      'Next due, Fri Dec 25 2026',
      'Interest rate, 1% a month',
      'Term, 24 months',
    ]),
  );
});

test("the lender's figure and a corrected principal owed stay when other details change", async () => {
  addCarLoan({
    replacedPayment: MoneySchema.parse(917500),
    owedWhenAdded: MoneySchema.parse(6000000),
  });
  await openCarLoan();
  await press('Edit');

  expect(screen.getByLabelText('Monthly payment')).toHaveDisplayValue('9175.00');
  expect(screen.getByLabelText('Principal still owed')).toHaveDisplayValue('60000.00');

  await type('Term in months', '24');

  expect(screen.getByLabelText('Monthly payment')).toHaveDisplayValue('9175.00');
  expect(screen.getByLabelText('Principal still owed')).toHaveDisplayValue('60000.00');

  await press('Save');

  expect(details()).toEqual(
    expect.arrayContaining(['Owed, ₱60,000.00', 'Monthly payment, ₱9,175.00']),
  );
});

test('an edit that contradicts the payments recorded says why and keeps the Loan', async () => {
  addCarLoan({ paymentsMade: 0 });
  await openCarLoan();
  await payCarLoan();
  await press('Edit');
  await type('Principal', '5000');
  await press('Save');

  expect(screen).toHavePathname('/edit-loan/1');
  expect(screen.getByRole('alert')).toHaveTextContent(
    'This is less than the principal already paid on this Loan.',
  );

  await type('Principal', '100000');
  await type('Payments already made', '1');
  await type('Term in months', '1');
  await press('Save');

  expect(screen.getByRole('alert')).toHaveTextContent(
    'This is fewer than the payments already made on this Loan.',
  );

  await type('Payments already made', '5');
  await type('Term in months', '12');
  await type('Principal still owed', '100');
  await press('Save');

  expect(screen.getByRole('alert')).toHaveTextContent(
    'This is less than the principal already paid on this Loan.',
  );
});

/** Presses the button of the last confirmation shown. */
const answer = (alert: jest.SpyInstance, text: string) => {
  const [, , buttons] = alert.mock.calls.at(-1)!;
  const button = (buttons as AlertButton[]).find((candidate) => candidate.text === text)!;
  return act(() => button.onPress?.());
};

test('the user deletes a Loan with no payments after confirming', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  addCarLoan();
  await openCarLoan();
  await press('Delete');

  expect(alert).toHaveBeenLastCalledWith(
    'Delete Car loan?',
    "You can't undo this.",
    expect.any(Array),
    { cancelable: true },
  );

  await answer(alert, 'Cancel');

  expect(screen.getByRole('heading', { name: 'Car loan' })).toBeOnTheScreen();

  await press('Delete');
  await answer(alert, 'Delete');

  expect(screen).toHavePathname('/loans');
  expect(screen.queryByRole('button', { name: /^Car loan/ })).not.toBeOnTheScreen();
});

test('a Loan with a payment is not deleted, and the screen says why', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  addCarLoan();
  await openCarLoan();
  await payCarLoan();

  await press('Delete');

  expect(alert).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toHaveTextContent(
    "A Loan with any payment, even a voided one, can't be deleted.",
  );
});

test('a saved correction of the principal owed goes once the payments made change', async () => {
  addCarLoan({ owedWhenAdded: MoneySchema.parse(6000000) });
  await openCarLoan();
  await press('Edit');

  await type('Payments already made', '6');

  expect(screen.getByLabelText('Principal still owed')).toHaveDisplayValue('52231.81');

  await type('Payments already made', '5');

  expect(screen.getByLabelText('Principal still owed')).toHaveDisplayValue('60000.00');
});
