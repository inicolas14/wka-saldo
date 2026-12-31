import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';

import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import { createUnitOfWork as createBudgetUnitOfWork } from '@/features/budgets-and-periods/infrastructure/unit-of-work';
import { recordOutbound } from '@/features/outbound-transactions/application/record-outbound';
import type { CreateVariableExpense } from '@/features/outbound-transactions/domain/outbound.schema';
import { createUnitOfWork as createOutboundUnitOfWork } from '@/features/outbound-transactions/infrastructure/unit-of-work';
import { chooseCurrency } from '@/features/wallets-and-ledger/application/choose-currency';
import { openWallet } from '@/features/wallets-and-ledger/application/open-wallet';
import { transferMoney } from '@/features/wallets-and-ledger/application/transfer-money';
import type { CreateWallet } from '@/features/wallets-and-ledger/domain/wallet.schema';
import { createUnitOfWork } from '@/features/wallets-and-ledger/infrastructure/unit-of-work';
import type { BudgetPeriodId, WalletId } from '@/shared/domain/ids';
import { MoneySchema } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';
import { openDatabase } from '@/shared/infrastructure/db/client';

import { createTestDatabase } from './database';

let database: Awaited<ReturnType<typeof createTestDatabase>>;

jest.mock('@/shared/infrastructure/db/client', () => ({ openDatabase: jest.fn() }));

/** The date the next opening of the date picker chooses. */
let mockPickedDate: Date;

jest.mock('@expo/ui/community/datetime-picker', () => {
  const { Text } = jest.requireActual('react-native');
  return function DateTimePicker({
    onValueChange,
  }: {
    onValueChange: (event: unknown, date: Date) => void;
  }) {
    return <Text onPress={() => onValueChange({}, mockPickedDate)}>Pick a date</Text>;
  };
});

beforeEach(async () => {
  database = await createTestDatabase();
  chooseCurrency(createUnitOfWork(database), 'PHP');
  jest.mocked(openDatabase).mockReturnValue(database);
  jest.useFakeTimers({ now: new Date(2026, 11, 15, 12) });
});

afterEach(() => {
  jest.useRealTimers();
});

function addWallet(
  name: string,
  walletType: CreateWallet['walletType'],
  units: number,
): WalletId {
  const result = openWallet(createUnitOfWork(database), {
    name,
    walletType,
    openingBalance: MoneySchema.parse(units),
    openingDate: TransactionDateSchema.parse('2026-12-01'),
  });
  if (!result.ok) throw new Error('The Wallet could not be opened');
  return result.value;
}

function addDecember(split: 'Whole' | 'Weekly' | 'Daily' = 'Whole'): BudgetPeriodId {
  const result = createBudgetPeriod(createBudgetUnitOfWork(database), {
    month: 12,
    year: 2026,
    split,
    splitLength: null,
    useSplitNextMonth: false,
  });
  if (!result.ok) throw new Error('The Budget Period could not be created');
  return result.value;
}

/** Saves a Variable Expense of ₱350.50 on 10 December. */
function addGroceries(
  walletId: WalletId,
  budgetPeriodId: BudgetPeriodId,
  input: Partial<CreateVariableExpense> = {},
) {
  const result = recordOutbound(createOutboundUnitOfWork(database), {
    type: 'Variable',
    name: 'Groceries',
    isEssential: true,
    amount: MoneySchema.parse(35050),
    walletId,
    tag: { budgetPeriodId },
    transactionDate: TransactionDateSchema.parse('2026-12-10'),
    ...input,
  });
  if (!result.ok) throw new Error('The transaction could not be saved');
}

const openTransactionsTab = () => renderRouter('./src/app', { initialUrl: '/transactions' });

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));

const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

const choose = (name: string | RegExp) => fireEvent.press(screen.getByRole('radio', { name }));

async function chooseDate(date: Date) {
  mockPickedDate = date;
  await press(/^Date, /);
  await fireEvent.press(screen.getByText('Pick a date'));
}

/** What a screen reader calls each listed transaction, top to bottom. */
const listedTransactions = () =>
  screen.getAllByTestId('transaction').map((row) => row.props.accessibilityLabel);

test('the user records a Variable Expense and sees it in the list and its Wallet', async () => {
  addWallet('GCash', 'EWallet', 200000);
  addDecember();
  await openTransactionsTab();

  expect(await screen.findByText(/Record the money you spend here/)).toBeOnTheScreen();

  await press('Add a transaction');

  expect(screen).toHavePathname('/add-transaction');
  await choose(/^Type Variable/);
  expect(screen.getByRole('checkbox', { name: 'Essential' })).toBeChecked();
  expect(screen.getByRole('button', { name: 'Date, Tue Dec 15 2026' })).toBeOnTheScreen();
  expect(screen.getByRole('radio', { name: 'Budget Period December 2026' })).toBeChecked();
  expect(screen.getByText(/can't be edited yet/)).toBeOnTheScreen();

  await type('Name', 'Groceries');
  await type('Merchant', 'SM');
  await choose('Wallet GCash');
  await type('Amount', '350.50');

  expect(screen.getByText('GCash will have ₱1,649.50 left.')).toBeOnTheScreen();

  await press('Save');

  expect(screen).toHavePathname('/transactions');
  expect(screen.getByRole('heading', { name: 'Tue Dec 15 2026' })).toBeOnTheScreen();
  expect(listedTransactions()).toEqual(['Groceries, Variable, GCash, ₱350.50']);

  await act(() => router.navigate('/wallets'));
  await press(/^GCash/);

  expect(screen.getByRole('button', { name: /Groceries/ })).toBeOnTheScreen();
  expect(screen.getByText('−₱350.50')).toBeOnTheScreen();
  expect(screen.getByText('₱1,649.50')).toBeOnTheScreen();
});

test('with no Budget Period the form explains that one is needed and offers it', async () => {
  addWallet('Visa', 'CreditCard', 100000);
  await openTransactionsTab();
  await press('Add a transaction');
  await choose(/^Type Variable/);

  expect(screen.getByText(/none is open/)).toBeOnTheScreen();
  await type('Name', 'Dinner');
  await choose('Wallet Visa');
  await type('Amount', '500');
  expect(screen.getByText('You will owe ₱1,500.00 on Visa.')).toBeOnTheScreen();

  await press('Save');

  expect(screen.getByRole('alert')).toHaveTextContent('Choose a Budget Period.');

  await press('Create a Budget Period');
  expect(screen).toHavePathname('/add-budget-period');
  await press('Save');

  // Everything typed is kept, and the new period is suggested.
  expect(screen).toHavePathname('/add-transaction');
  expect(screen.getByLabelText('Name')).toHaveDisplayValue('Dinner');
  expect(screen.getByLabelText('Amount')).toHaveDisplayValue('500');
  expect(screen.getByRole('radio', { name: 'Budget Period December 2026' })).toBeChecked();
  expect(screen.queryByText('Choose a Budget Period.')).not.toBeOnTheScreen();

  await press('Save');

  expect(listedTransactions()).toEqual(['Dinner, Variable, Visa, ₱500.00']);
});

test('the suggested period follows the date until the user picks one', async () => {
  addWallet('GCash', 'EWallet', 200000);
  addDecember();
  await openTransactionsTab();
  await press('Add a transaction');
  await choose(/^Type Variable/);
  const december = () => screen.getByRole('radio', { name: 'Budget Period December 2026' });

  await chooseDate(new Date(2026, 10, 30));

  // No open period contains the date, so nothing is suggested.
  expect(december()).not.toBeChecked();
  expect(screen.queryByRole('alert')).not.toBeOnTheScreen();

  await chooseDate(new Date(2026, 11, 3));
  expect(december()).toBeChecked();

  await choose('Budget Period December 2026');
  await chooseDate(new Date(2026, 10, 30));

  expect(december()).toBeChecked();
  expect(screen.getByRole('alert')).toHaveTextContent(
    'This date is outside December 2026. You can still save it there.',
  );

  await type('Name', 'Fare');
  await choose('Wallet GCash');
  await type('Amount', '20');
  await press('Save');

  expect(screen.getByRole('heading', { name: 'Mon Nov 30 2026' })).toBeOnTheScreen();
});

test('in a split month the Sub-Period follows the date until the user picks one', async () => {
  addWallet('GCash', 'EWallet', 200000);
  addDecember('Weekly');
  await openTransactionsTab();
  await press('Add a transaction');
  await choose(/^Type Variable/);
  const block = (days: string) => screen.getByRole('radio', { name: `Sub-Period ${days}` });

  expect(screen.getByRole('radio', { name: 'Budget Period December 2026' })).toBeChecked();
  expect(block('Dec 15 to Dec 21')).toBeChecked();

  await chooseDate(new Date(2026, 11, 3));
  expect(block('Dec 1 to Dec 7')).toBeChecked();

  await choose('Sub-Period Dec 8 to Dec 14');

  expect(block('Dec 8 to Dec 14')).toBeChecked();
  expect(screen.getByRole('alert')).toHaveTextContent(
    'This date is outside Dec 8 to Dec 14. You can still save it there.',
  );

  await chooseDate(new Date(2026, 11, 10));
  await chooseDate(new Date(2026, 11, 2));

  expect(block('Dec 8 to Dec 14')).toBeChecked();

  await type('Name', 'Fare');
  await choose('Wallet GCash');
  await type('Amount', '20');
  await press('Save');
  await press(/^Fare/);

  expect(details()).toContain('Budget Period, December 2026');
  expect(details()).toContain('Sub-Period, Tue Dec 08 2026 to Mon Dec 14 2026');
});

test('a month split into days offers each day and the whole month', async () => {
  addWallet('GCash', 'EWallet', 200000);
  addDecember('Daily');
  await openTransactionsTab();
  await press('Add a transaction');
  await choose(/^Type Variable/);

  expect(screen.getAllByRole('radio', { name: /^Sub-Period / })).toHaveLength(31);
  expect(screen.getByRole('radio', { name: 'Sub-Period Dec 15' })).toBeChecked();

  await choose('Whole month');
  await choose('Budget Period December 2026');

  // Pressing the chosen month again keeps the choice within it.
  expect(screen.getByRole('radio', { name: 'Whole month' })).toBeChecked();

  await chooseDate(new Date(2026, 11, 3));

  expect(screen.getByRole('radio', { name: 'Whole month' })).toBeChecked();
  expect(screen.queryByRole('alert')).not.toBeOnTheScreen();

  await type('Name', 'Rent');
  await choose('Wallet GCash');
  await type('Amount', '20');
  await press('Save');
  await press(/^Rent/);

  expect(details()).toContain('Budget Period, December 2026');
  expect(details().some((detail) => detail.startsWith('Sub-Period'))).toBe(false);
});

test('a refused entry names the problem and keeps everything typed', async () => {
  addWallet('GCash', 'EWallet', 10000);
  addDecember();
  await openTransactionsTab();
  await press('Add a transaction');
  await choose(/^Type Variable/);

  await press('Save');

  expect(screen.getByText('Enter a name.')).toBeOnTheScreen();
  expect(screen.getByText('Choose a Wallet.')).toBeOnTheScreen();

  await type('Name', 'Shoes');
  await choose('Wallet GCash');
  await press('Save');

  expect(screen.getByRole('alert')).toHaveTextContent('Enter an amount above zero.');

  await type('Amount', '115');
  expect(screen.getByText('GCash would be short by ₱15.00.')).toHaveProp('role', 'alert');
  await press('Save');

  expect(screen.getByText('GCash would go below zero. It is short by ₱15.00.')).toHaveProp(
    'role',
    'alert',
  );
  expect(screen.getByLabelText('Name')).toHaveDisplayValue('Shoes');
  expect(screen.getByLabelText('Amount')).toHaveDisplayValue('115');
});

test('a shortfall is shown once, and goes away when the amount is corrected', async () => {
  addWallet('GCash', 'EWallet', 10000);
  addDecember();
  await openTransactionsTab();
  await press('Add a transaction');
  await choose(/^Type Discretionary/);
  await type('Name', 'Shoes');
  await choose('Wallet GCash');
  await type('Amount', '115');

  await press('Save');

  expect(screen.getByText('GCash would go below zero. It is short by ₱15.00.')).toBeOnTheScreen();
  expect(screen.queryByText(/would be short by/)).not.toBeOnTheScreen();

  await type('Amount', '30');

  expect(screen.queryByText(/short by/)).not.toBeOnTheScreen();
  expect(screen.getByText('GCash will have ₱70.00 left.')).toBeOnTheScreen();
});

test('the type comes first, and switching it keeps the amount, Wallet, date and period', async () => {
  addWallet('GCash', 'EWallet', 200000);
  addDecember();
  await openTransactionsTab();
  await press('Add a transaction');

  // Nothing is chosen, and no field is asked for until something is.
  for (const radio of screen.getAllByRole('radio', { name: /^Type / })) {
    expect(radio).not.toBeChecked();
  }
  expect(screen.queryByLabelText('Amount')).not.toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeOnTheScreen();
  expect(screen.getByText(/A regular part of life/)).toBeOnTheScreen();
  expect(screen.getByText(/An occasional want/)).toBeOnTheScreen();

  await choose(/^Type Variable/);
  await type('Amount', '350');
  await choose('Wallet GCash');
  await chooseDate(new Date(2026, 10, 30));
  await choose('Budget Period December 2026');

  await choose(/^Type Financial Out/);

  expect(screen.getByRole('radio', { name: /^Type Financial Out/ })).toBeChecked();
  expect(screen.queryByLabelText('Name')).not.toBeOnTheScreen();
  expect(screen.queryByRole('checkbox', { name: 'Essential' })).not.toBeOnTheScreen();
  expect(screen.getByText(/to one of your own Wallets is a Transfer/)).toBeOnTheScreen();
  expect(screen.getByLabelText('Amount')).toHaveDisplayValue('350');
  expect(screen.getByRole('radio', { name: 'Wallet GCash' })).toBeChecked();
  expect(screen.getByRole('button', { name: 'Date, Mon Nov 30 2026' })).toBeOnTheScreen();
  expect(screen.getByRole('radio', { name: 'Budget Period December 2026' })).toBeChecked();

  await press('Save');

  expect(screen.getByText('Enter where the money went.')).toBeOnTheScreen();
  expect(screen.getByText('Choose an asset type.')).toBeOnTheScreen();

  await type('Target asset', 'Emergency Fund');
  await choose('Asset type Savings');
  await press('Save');

  expect(listedTransactions()).toEqual(['Emergency Fund, Financial Out, GCash, ₱350.00']);

  await act(() => router.navigate('/wallets'));
  await press(/^GCash/);
  await press(/^Emergency Fund/);

  expect(screen.getByRole('heading', { name: 'Emergency Fund' })).toBeOnTheScreen();
  expect(details()).toContain('Type, Financial Out');
  expect(details()).toContain('Asset type, Savings');
});

test('a Discretionary Expense is listed, named in its Wallet and shown with its occasion', async () => {
  addWallet('GCash', 'EWallet', 200000);
  addDecember();
  await openTransactionsTab();
  await press('Add a transaction');
  await choose(/^Type Discretionary/);
  await press('Save');

  expect(screen.getByText('Enter a name.')).toBeOnTheScreen();

  await type('Name', 'Concert');
  await type('Occasion', 'Birthday');
  await type('Amount', '500');
  await choose('Wallet GCash');
  await press('Save');

  expect(listedTransactions()).toEqual(['Concert, Discretionary, GCash, ₱500.00']);

  await act(() => router.navigate('/wallets'));
  await press(/^GCash/);
  await press(/^Concert/);

  expect(details()).toContain('Type, Discretionary');
  expect(details()).toContain('Occasion, Birthday');
});

test('the list can be filtered by type, and says when a type has nothing', async () => {
  const gcash = addWallet('GCash', 'EWallet', 200000);
  addGroceries(gcash, addDecember());
  await openTransactionsTab();

  expect(screen.getByRole('radio', { name: 'Show all types' })).toBeChecked();

  await choose('Show Discretionary');

  expect(screen.getByText('No Discretionary transactions yet.')).toBeOnTheScreen();
  expect(screen.queryByTestId('transaction')).not.toBeOnTheScreen();

  await choose('Show Variable');

  expect(listedTransactions()).toEqual(['Groceries, Variable, GCash, ₱350.50']);

  await choose('Show all types');

  expect(listedTransactions()).toEqual(['Groceries, Variable, GCash, ₱350.50']);
});

/** What a screen reader calls each detail of the open transaction, top to bottom. */
const details = () =>
  screen.getAllByTestId('detail').map((row) => row.props.accessibilityLabel);

test('tapping a listed transaction shows everything recorded about it', async () => {
  addGroceries(addWallet('GCash', 'EWallet', 200000), addDecember(), {
    merchant: 'SM',
    isEssential: false,
  });
  await openTransactionsTab();

  await press(/^Groceries/);

  expect(screen).toHavePathname('/transaction/1');
  expect(screen.getByRole('heading', { name: 'Groceries' })).toBeOnTheScreen();
  expect(details()).toEqual([
    'Type, Variable',
    'Amount, ₱350.50',
    'Date, Thu Dec 10 2026',
    'Wallet, GCash',
    'Budget Period, December 2026',
    'Merchant, SM',
    'Essential, No',
  ]);
  expect(screen.queryByRole('button', { name: /edit|void|delete/i })).not.toBeOnTheScreen();
});

test('a detail that was left empty is left out', async () => {
  addGroceries(addWallet('GCash', 'EWallet', 200000), addDecember());
  await openTransactionsTab();

  await press(/^Groceries/);

  expect(screen.queryByText('Merchant')).not.toBeOnTheScreen();
  expect(details()).toContain('Essential, Yes');
});

test("a Wallet's entries name their transactions and open them", async () => {
  const gcash = addWallet('GCash', 'EWallet', 200000);
  const bank = addWallet('BPI', 'BankAccount', 100000);
  addGroceries(gcash, addDecember());
  transferMoney(createUnitOfWork(database), {
    fromWalletId: gcash,
    toWalletId: bank,
    amount: MoneySchema.parse(1000),
    fee: MoneySchema.parse(0),
    transactionDate: TransactionDateSchema.parse('2026-12-12'),
  });
  await renderRouter('./src/app', { initialUrl: '/wallets' });
  await press(/^GCash/);

  expect(screen.getByText('Transfer to BPI')).toBeOnTheScreen();
  expect(screen.getByText('Opening Balance')).toBeOnTheScreen();
  expect(screen.queryByText('Outbound Transaction')).not.toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /Transfer to/ })).not.toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /Opening Balance/ })).not.toBeOnTheScreen();

  await press(/^Groceries/);

  expect(screen).toHavePathname('/transaction/1');
  expect(screen.getByRole('heading', { name: 'Groceries' })).toBeOnTheScreen();
  expect(details()).toContain('Wallet, GCash');
});

test('a transaction that does not exist says so', async () => {
  await renderRouter('./src/app', { initialUrl: '/transaction/99' });

  expect(await screen.findByText("This transaction couldn't be found.")).toBeOnTheScreen();
});
