import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import { chooseCurrency } from '@/features/wallets-and-ledger/application/choose-currency';
import { createUnitOfWork } from '@/features/wallets-and-ledger/infrastructure/unit-of-work';
import { openDatabase } from '@/shared/infrastructure/db/client';

import { createTestDatabase } from './database';

jest.mock('@/shared/infrastructure/db/client', () => ({ openDatabase: jest.fn() }));

beforeEach(async () => {
  const database = await createTestDatabase();
  chooseCurrency(createUnitOfWork(database), 'PHP');
  jest.mocked(openDatabase).mockReturnValue(database);
  jest.useFakeTimers({ now: new Date(2026, 11, 15, 12) });
});

afterEach(() => {
  jest.useRealTimers();
});

const openTransactionsTab = () => renderRouter('./src/app', { initialUrl: '/transactions' });

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));

const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

const choose = (name: string) => fireEvent.press(screen.getByRole('radio', { name }));

const details = () =>
  screen.getAllByTestId('detail').map((row) => row.props.accessibilityLabel);

test('the user adds a Loan partway through and sees what is owed', async () => {
  await openTransactionsTab();
  await press('Loans');

  expect(screen).toHavePathname('/loans');
  expect(screen.getByText(/A Loan is money you pay back every month/)).toBeOnTheScreen();

  await press('Add a Loan');

  expect(screen).toHavePathname('/add-loan');
  expect(screen.queryByLabelText('Principal still owed')).not.toBeOnTheScreen();

  await type('Name', 'Car loan');
  await type('Lender', 'BPI');
  await type('Principal', '100000');
  await type('Interest rate', '1,5');
  await type('Term in months', '12');
  await choose('Reducing balance');
  await type('Due day', '20');

  expect(details()).toEqual(['Monthly payment, ₱9,168.00']);

  await type('Payments already made', '5');

  expect(screen.getByLabelText('Principal still owed')).toHaveDisplayValue('60492.42');
  expect(screen.getByText(/excludes future interest/)).toBeOnTheScreen();

  await press('Save');

  expect(screen).toHavePathname('/loans');
  const row = 'Car loan, ₱60,492.42 owed, 7 payments left, ₱9,168.00 a month, due Sun Dec 20 2026';
  expect(screen.getByRole('button', { name: row })).toBeOnTheScreen();

  await press(row);

  expect(screen.getByRole('heading', { name: 'Car loan' })).toBeOnTheScreen();
  expect(details()).toEqual([
    'Lender, BPI',
    'Owed, ₱60,492.42',
    'Payments left, 7',
    'Monthly payment, ₱9,168.00',
    'December 2026, Not paid',
    'Next due, Sun Dec 20 2026',
    'Principal, ₱100,000.00',
    'Interest rate, 1.5% a month',
    'Term, 12 months',
    'Interest type, Reducing balance',
    'Start date, Tue Dec 15 2026',
    'Due day, 20',
  ]);
});

test("the lender's figure replaces the calculated payment, and can be given up", async () => {
  await openTransactionsTab();
  await press('Loans');
  await press('Add a Loan');
  await type('Name', 'Phone');
  await type('Principal', '10000');
  await type('Interest rate', '0');
  await type('Term in months', '3');
  await choose('Add-on');
  await type('Due day', '1');
  await press("Use the lender's figure");

  expect(screen.getByLabelText('Monthly payment')).toHaveDisplayValue('3333.33');

  await type('Monthly payment', '3400');
  await press('Use the calculated payment');

  expect(screen.queryByLabelText('Monthly payment')).not.toBeOnTheScreen();
  expect(details()).toEqual(['Monthly payment, ₱3,333.33']);

  await press("Use the lender's figure");
  await type('Monthly payment', '3400');
  await press('Save');

  expect(
    screen.getByRole('button', {
      name: 'Phone, ₱10,000.00 owed, 3 payments left, ₱3,400.00 a month, due Fri Jan 01 2027',
    }),
  ).toBeOnTheScreen();
});

test('a Loan form left incomplete says what is missing and keeps what was typed', async () => {
  await openTransactionsTab();
  await press('Loans');
  await press('Add a Loan');
  await type('Lender', 'BPI');
  await press('Save');

  expect(screen).toHavePathname('/add-loan');
  expect(screen.getByText('Enter a name.')).toBeOnTheScreen();
  expect(screen.getByText('Enter a rate of 0 or more, such as 1.5.')).toBeOnTheScreen();
  expect(screen.getByText('Choose the interest type.')).toBeOnTheScreen();
  expect(screen.getByText('Enter a term from 1 to 1200 months.')).toBeOnTheScreen();
  expect(screen.getByText('Enter a day from 1 to 31.')).toBeOnTheScreen();
  expect(screen.getByLabelText('Lender')).toHaveDisplayValue('BPI');

  await type('Name', 'Motor');
  await type('Interest rate', '1');
  await type('Term in months', '12');
  await choose('Add-on');
  await type('Due day', '5');
  await press('Save');

  expect(screen.getByRole('alert')).toHaveTextContent('Enter an amount above zero.');

  await type('Principal', '50000');
  await type('Payments already made', '13');
  await press('Save');

  expect(screen.getByRole('alert')).toHaveTextContent('This is more than the term.');

  await type('Payments already made', '5');
  await type('Principal still owed', '');
  await press('Save');

  expect(screen.getByRole('alert')).toHaveTextContent('Enter the principal still owed.');
});

async function startPartwayLoan() {
  await openTransactionsTab();
  await press('Loans');
  await press('Add a Loan');
  await type('Name', 'Car loan');
  await type('Principal', '100000');
  await type('Interest rate', '1.5');
  await type('Term in months', '12');
  await choose('Reducing balance');
  await type('Due day', '20');
  await type('Payments already made', '5');
}

test('a decimal point alone is not taken as nothing owed', async () => {
  await startPartwayLoan();
  await type('Principal still owed', '.');
  await press('Save');

  expect(screen).toHavePathname('/add-loan');
  expect(screen.getByRole('alert')).toHaveTextContent('Enter the principal still owed.');
});

test('a corrected principal owed is filled in afresh when the calculation changes', async () => {
  await startPartwayLoan();
  await type('Principal still owed', '60000');
  await type('Lender', 'BPI');

  expect(screen.getByLabelText('Principal still owed')).toHaveDisplayValue('60000');

  await type('Payments already made', '6');

  expect(screen.getByLabelText('Principal still owed')).toHaveDisplayValue('52231.81');
});

test('a rate typed without a leading digit is shown with one', async () => {
  await openTransactionsTab();
  await press('Loans');
  await press('Add a Loan');
  await type('Name', 'Phone');
  await type('Principal', '10000');
  await type('Interest rate', '.5');
  await type('Term in months', '3');
  await choose('Add-on');
  await type('Due day', '1');
  await press('Save');
  await press(/^Phone/);

  expect(details()).toContain('Interest rate, 0.5% a month');
});
