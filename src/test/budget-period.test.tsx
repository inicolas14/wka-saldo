import { act, fireEvent } from '@testing-library/react-native';
import { sql } from 'drizzle-orm';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Alert, AppState, type AlertButton, type AppStateStatus } from 'react-native';

import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import { subPeriod } from '@/features/budgets-and-periods/infrastructure/sub-period.table';
import {
  createUnitOfWork as createBudgetUnitOfWork,
} from '@/features/budgets-and-periods/infrastructure/unit-of-work';
import { recordOutbound } from '@/features/outbound-transactions/application/record-outbound';
import type { PeriodTag } from '@/features/outbound-transactions/domain/tagging.rules';
import {
  createUnitOfWork as createOutboundUnitOfWork,
} from '@/features/outbound-transactions/infrastructure/unit-of-work';
import { chooseCurrency } from '@/features/wallets-and-ledger/application/choose-currency';
import { openWallet } from '@/features/wallets-and-ledger/application/open-wallet';
import { createUnitOfWork } from '@/features/wallets-and-ledger/infrastructure/unit-of-work';
import { BudgetPeriodIdSchema } from '@/shared/domain/ids';
import { MoneySchema } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';
import { openDatabase } from '@/shared/infrastructure/db/client';

import { closePeriods } from './close-periods';
import { createTestDatabase } from './database';

let database: Awaited<ReturnType<typeof createTestDatabase>>;

/** What the mounted app has subscribed to app state changes. */
const appStateListeners = new Set<(state: AppStateStatus) => void>();

jest.mock('@/shared/infrastructure/db/client', () => ({ openDatabase: jest.fn() }));

beforeEach(async () => {
  database = await createTestDatabase();
  chooseCurrency(createUnitOfWork(database), 'PHP');
  jest.mocked(openDatabase).mockReturnValue(database);
  jest.useFakeTimers({ now: new Date(2026, 11, 15, 12) });
  appStateListeners.clear();
  jest.mocked(AppState.addEventListener).mockImplementation((type, listener) => {
    const onChange = listener as (state: AppStateStatus) => void;
    if (type === 'change') appStateListeners.add(onChange);
    return { remove: () => appStateListeners.delete(onChange) };
  });
});

afterEach(() => {
  jest.useRealTimers();
});

const openBudgetTab = () => renderRouter('./src/app', { initialUrl: '/budget' });

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));

/** The names of the listed Budget Periods, top to bottom. */
const listedMonths = () => screen.getAllByTestId('budget-period-month').map((row) => row.props.children);

/**
 * What a screen reader calls each listed Sub-Period, top to bottom, leaving out "nothing spent".
 */
const listedSubPeriods = () =>
  screen
    .getAllByTestId('sub-period')
    .map((row) => row.props.accessibilityLabel.replace(', ₱0.00 spent', ''));

test('the user creates their first Budget Period and finds it in the list', async () => {
  await openBudgetTab();

  expect(await screen.findByText(/A Budget Period is one month of your budget/)).toBeOnTheScreen();

  await press('Create your first Budget Period');

  expect(screen).toHavePathname('/add-budget-period');
  expect(screen.getByRole('radio', { name: 'December 2026' })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'January 2027' })).not.toBeChecked();

  await press('Save');

  expect(screen).toHavePathname('/budget');
  expect(listedMonths()).toEqual(['December 2026']);
  expect(screen.getByText('Current')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Create this month' })).not.toBeOnTheScreen();

  await press('Create next month');

  expect(screen.queryByRole('radio', { name: 'December 2026' })).not.toBeOnTheScreen();
  expect(screen.getByRole('radio', { name: 'January 2027' })).toBeChecked();

  await press('Save');

  expect(listedMonths()).toEqual(['January 2027', 'December 2026']);
  expect(screen.getByText('Upcoming')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Create/ })).not.toBeOnTheScreen();
});

test('opening a Budget Period shows its dates and label', async () => {
  await openBudgetTab();
  await press('Create your first Budget Period');
  await press('Save');

  await press(/December 2026/);

  expect(screen).toHavePathname('/budget-period/1');
  expect(screen.getByRole('heading', { name: 'December 2026' })).toBeOnTheScreen();
  expect(screen.getByText('Tue Dec 01 2026')).toBeOnTheScreen();
  expect(screen.getByText('Thu Dec 31 2026')).toBeOnTheScreen();
  expect(screen.getByText('Current')).toBeOnTheScreen();
  expect(screen.getByText('Whole month')).toBeOnTheScreen();
  expect(screen.queryByText(/Sub-Period/)).not.toBeOnTheScreen();

  await act(() => router.back());

  expect(screen).toHavePathname('/budget');
});

test('a user who started with next month can still create this month', async () => {
  await openBudgetTab();
  await press('Create your first Budget Period');
  await fireEvent.press(screen.getByRole('radio', { name: 'January 2027' }));
  await press('Save');

  expect(screen.queryByRole('button', { name: 'Create next month' })).not.toBeOnTheScreen();

  await press('Create this month');

  expect(screen.getByRole('radio', { name: 'December 2026' })).toBeChecked();

  await press('Save');

  expect(listedMonths()).toEqual(['January 2027', 'December 2026']);
});

test('the user creates a period split every few days and sees its Sub-Periods', async () => {
  await openBudgetTab();
  await press('Create your first Budget Period');

  expect(screen.getByRole('radio', { name: 'Whole month' })).toBeChecked();
  expect(screen.queryByRole('radio', { name: '10 days' })).not.toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('radio', { name: 'Every few days' }));

  expect(screen.getByRole('radio', { name: '2 days' })).not.toBeChecked();
  expect(screen.getByRole('radio', { name: '15 days' })).toBeOnTheScreen();
  expect(screen.queryByRole('radio', { name: '1 days' })).not.toBeOnTheScreen();
  expect(screen.queryByRole('radio', { name: '16 days' })).not.toBeOnTheScreen();

  await press('Save');

  expect(await screen.findByText('Choose a length from 2 to 15 days.')).toBeOnTheScreen();
  expect(screen).toHavePathname('/add-budget-period');

  await fireEvent.press(screen.getByRole('radio', { name: '10 days' }));
  await press('Save');
  await press(/December 2026/);

  expect(screen.getByRole('radio', { name: 'Every few days' })).toBeChecked();
  expect(screen.getByRole('radio', { name: '10 days' })).toBeChecked();
  expect(screen.getByRole('heading', { name: 'Sub-Periods' })).toBeOnTheScreen();
  expect(listedSubPeriods()).toEqual([
    'Tue Dec 01 2026 to Thu Dec 10 2026',
    'Fri Dec 11 2026 to Sun Dec 20 2026, today',
    'Mon Dec 21 2026 to Wed Dec 30 2026',
    'Thu Dec 31 2026',
  ]);
  expect(screen.getByText('Today')).toBeOnTheScreen();
});

const radio = (name: string) => screen.getByRole('radio', { name });

const tickBox = () => screen.getByRole('checkbox', { name: 'Use this split next month' });

test('the user changes the split of a period and sees the new Sub-Periods', async () => {
  await openBudgetTab();
  await press('Create your first Budget Period');
  await press('Save');
  await press(/December 2026/);

  expect(radio('Whole month')).toBeChecked();
  expect(screen.queryByTestId('sub-period')).not.toBeOnTheScreen();

  await fireEvent.press(radio('Weekly'));

  expect(radio('Weekly')).toBeChecked();
  expect(listedSubPeriods()).toEqual([
    'Tue Dec 01 2026 to Mon Dec 07 2026',
    'Tue Dec 08 2026 to Mon Dec 14 2026',
    'Tue Dec 15 2026 to Mon Dec 21 2026, today',
    'Tue Dec 22 2026 to Mon Dec 28 2026',
    'Tue Dec 29 2026 to Thu Dec 31 2026',
  ]);

  expect(screen.queryByText('Choose a length to apply it.')).not.toBeOnTheScreen();

  await fireEvent.press(radio('Every few days'));

  // Nothing is replaced until a length is chosen.
  expect(screen.getByText('Choose a length to apply it.')).toBeOnTheScreen();
  expect(radio('Every few days')).toBeChecked();
  expect(radio('10 days')).not.toBeChecked();
  expect(listedSubPeriods()).toHaveLength(5);

  await fireEvent.press(radio('15 days'));

  expect(screen.queryByText('Choose a length to apply it.')).not.toBeOnTheScreen();
  expect(listedSubPeriods()).toEqual([
    'Tue Dec 01 2026 to Tue Dec 15 2026, today',
    'Wed Dec 16 2026 to Wed Dec 30 2026',
    'Thu Dec 31 2026',
  ]);

  await fireEvent.press(radio('10 days'));

  expect(radio('10 days')).toBeChecked();
  expect(listedSubPeriods()).toHaveLength(4);

  await fireEvent.press(radio('Whole month'));

  expect(screen.queryByRole('radio', { name: '10 days' })).not.toBeOnTheScreen();
  expect(screen.queryByTestId('sub-period')).not.toBeOnTheScreen();
});

/**
 * Opens a Wallet and returns a function that saves a Variable Expense from it, dated 15 December.
 */
function openSpendingWallet() {
  const today = TransactionDateSchema.parse('2026-12-15');
  const wallet = openWallet(createUnitOfWork(database), {
    name: 'GCash',
    walletType: 'EWallet',
    openingBalance: MoneySchema.parse(100000),
    openingDate: today,
  });
  if (!wallet.ok) throw new Error('The Wallet could not be opened');

  return (name: string, units: number, tag: PeriodTag) => {
    const result = recordOutbound(createOutboundUnitOfWork(database), {
      type: 'Variable',
      name,
      isEssential: true,
      walletId: wallet.value,
      tag,
      amount: MoneySchema.parse(units),
      transactionDate: today,
    });
    if (!result.ok) throw new Error('The transaction could not be saved');
  };
}

/** The first Sub-Period there is, as a tag. */
function firstSubPeriod(): PeriodTag {
  const [{ id }] = database.select().from(subPeriod).all();
  return { subPeriodId: id };
}

/** What a screen reader calls each listed transaction, top to bottom. */
const listedTransactions = () =>
  screen.getAllByTestId('transaction').map((row) => row.props.accessibilityLabel);

test('the period screen totals its spending and opens the transactions of a Sub-Period', async () => {
  await openBudgetTab();
  await press('Create your first Budget Period');
  await fireEvent.press(radio('Weekly'));
  await press('Save');
  await act(() => {
    const spend = openSpendingWallet();
    spend('Groceries', 10000, firstSubPeriod());
    spend('Rent', 50000, { budgetPeriodId: BudgetPeriodIdSchema.parse(1) });
  });

  await press(/December 2026/);

  expect(screen.getByRole('button', { name: 'Total spent, ₱600.00' })).toBeOnTheScreen();
  expect(
    screen.getByRole('button', { name: 'Tagged to the whole month, ₱500.00 spent' }),
  ).toBeOnTheScreen();
  expect(listedSubPeriods().slice(0, 2)).toEqual([
    'Tue Dec 01 2026 to Mon Dec 07 2026, ₱100.00 spent',
    'Tue Dec 08 2026 to Mon Dec 14 2026',
  ]);

  await press(/^Tue Dec 01 2026 to Mon Dec 07 2026/);

  expect(screen).toHavePathname('/period-transactions');
  expect(
    screen.getByRole('heading', { name: 'Tue Dec 01 2026 to Mon Dec 07 2026' }),
  ).toBeOnTheScreen();
  expect(listedTransactions()).toEqual(['Groceries, Variable, GCash, ₱100.00']);

  await act(() => router.back());
  await press(/^Tue Dec 08 2026/);

  expect(screen.getByText('No transactions.')).toBeOnTheScreen();

  await act(() => router.back());
  await press(/^Tagged to the whole month/);

  expect(listedTransactions()).toEqual(['Rent, Variable, GCash, ₱500.00']);

  await act(() => router.back());
  await press(/^Total spent/);

  expect(listedTransactions()).toEqual([
    'Rent, Variable, GCash, ₱500.00',
    'Groceries, Variable, GCash, ₱100.00',
  ]);

  await press(/^Groceries/);

  expect(screen).toHavePathname('/transaction/1');
});

test('the totals include a transaction saved while the period screen is open', async () => {
  await openBudgetTab();
  await press('Create your first Budget Period');
  await press('Save');
  await act(() => {
    openSpendingWallet();
  });
  await press(/December 2026/);

  expect(screen.getByRole('button', { name: 'Total spent, ₱0.00' })).toBeOnTheScreen();
  expect(screen.queryByText('Tagged to the whole month')).not.toBeOnTheScreen();

  await act(() => router.push('/add-transaction'));
  await fireEvent.press(screen.getByRole('radio', { name: /^Type Variable/ }));
  await fireEvent.changeText(screen.getByLabelText('Name'), 'Fare');
  await fireEvent.press(screen.getByRole('radio', { name: 'Wallet GCash' }));
  await fireEvent.changeText(screen.getByLabelText('Amount'), '20');
  await press('Save');

  expect(screen).toHavePathname('/budget-period/1');
  expect(screen.getByRole('button', { name: 'Total spent, ₱20.00' })).toBeOnTheScreen();
});

test('a closed period shows what it spent', async () => {
  await openBudgetTab();
  await press('Create your first Budget Period');
  await press('Save');
  await act(() => {
    openSpendingWallet()('Groceries', 10000, { budgetPeriodId: BudgetPeriodIdSchema.parse(1) });
  });
  closePeriods(database);

  await press(/December 2026/);
  await press('Total spent, ₱100.00');

  expect(listedTransactions()).toEqual(['Groceries, Variable, GCash, ₱100.00']);
});

test('a split with spending in a Sub-Period is only shown, with the reason', async () => {
  await openBudgetTab();
  await press('Create your first Budget Period');
  await fireEvent.press(radio('Weekly'));
  await press('Save');
  await act(() => {
    openSpendingWallet()('Groceries', 10000, firstSubPeriod());
  });

  await press(/December 2026/);

  expect(screen.getByLabelText('Split, Weekly')).toBeOnTheScreen();
  expect(
    screen.getByText(
      "The split can't be changed, because spending is recorded in one of its Sub-Periods.",
    ),
  ).toBeOnTheScreen();
  expect(screen.queryByRole('radio')).not.toBeOnTheScreen();
  expect(listedSubPeriods()).toHaveLength(5);

  await fireEvent.press(tickBox());

  expect(tickBox()).toBeChecked();
});

test('the next period starts from a split ticked on the period screen', async () => {
  await openBudgetTab();
  await press('Create your first Budget Period');

  expect(tickBox()).not.toBeChecked();

  await press('Save');
  await press(/December 2026/);

  expect(tickBox()).not.toBeChecked();

  await fireEvent.press(radio('Every few days'));
  await fireEvent.press(radio('10 days'));
  await fireEvent.press(tickBox());

  expect(tickBox()).toBeChecked();

  await act(() => router.back());
  await press('Create next month');

  expect(radio('Every few days')).toBeChecked();
  expect(radio('10 days')).toBeChecked();
  expect(tickBox()).toBeChecked();

  // The starting values can be changed.
  await fireEvent.press(radio('Weekly'));
  await fireEvent.press(tickBox());
  await press('Save');
  await press(/January 2027/);

  expect(radio('Weekly')).toBeChecked();
  expect(tickBox()).not.toBeChecked();
});

test('a tick set in the creation form is saved with the period', async () => {
  await openBudgetTab();
  await press('Create your first Budget Period');
  await fireEvent.press(tickBox());
  await press('Save');
  await press(/December 2026/);

  expect(tickBox()).toBeChecked();

  await fireEvent.press(tickBox());

  expect(tickBox()).not.toBeChecked();
});

test('a closed period shows its split and tick without controls', async () => {
  await openBudgetTab();
  await press('Create your first Budget Period');
  await press('Save');
  closePeriods(database);

  await press(/December 2026/);

  expect(screen.getByText('Whole month')).toBeOnTheScreen();
  expect(screen.getByText('Use this split next month')).toBeOnTheScreen();
  expect(screen.getByText('No')).toBeOnTheScreen();
  expect(screen.queryByRole('radio')).not.toBeOnTheScreen();
  expect(screen.queryByRole('checkbox')).not.toBeOnTheScreen();
});

/** Presses the button with this text on the confirmation last shown. */
const answer = (alert: jest.SpyInstance, text: string) => {
  const [, , buttons] = alert.mock.calls.at(-1)!;
  const button = (buttons as AlertButton[]).find((candidate) => candidate.text === text)!;
  return act(() => button.onPress?.());
};

test('the user closes a period during its Late-Entry Days after confirming', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await openBudgetTab();
  await press('Create your first Budget Period');
  await press('Save');
  await press(/December 2026/);

  expect(screen.queryByRole('button', { name: 'Close' })).not.toBeOnTheScreen();

  await act(() => router.back());
  jest.setSystemTime(new Date(2027, 0, 2, 12));
  await press(/December 2026/);

  expect(screen.getByText('Late entries until Jan 3')).toBeOnTheScreen();

  await press('Close');

  expect(alert).toHaveBeenLastCalledWith(
    'Close December 2026?',
    "You won't be able to add spending to it again.",
    expect.any(Array),
    { cancelable: true },
  );

  await answer(alert, 'Cancel');

  expect(screen.getByText('Late entries until Jan 3')).toBeOnTheScreen();
  expect(radio('Whole month')).toBeChecked();

  await press('Close');
  await answer(alert, 'Close');

  expect(screen.getByText('Closed')).toBeOnTheScreen();
  expect(screen.getByText('Closed on')).toBeOnTheScreen();
  expect(screen.getByText('Sat Jan 02 2027')).toBeOnTheScreen();
  expect(screen.getByText('Tue Dec 01 2026')).toBeOnTheScreen();
  expect(screen.getByText('Thu Dec 31 2026')).toBeOnTheScreen();
  expect(screen.getByText('Whole month')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Close' })).not.toBeOnTheScreen();
  expect(screen.queryByRole('radio')).not.toBeOnTheScreen();
  expect(screen.queryByRole('checkbox')).not.toBeOnTheScreen();

  await act(() => router.back());

  expect(screen.getByText('Closed')).toBeOnTheScreen();
  alert.mockRestore();
});

/** Leaves the app and comes back to it. */
const returnToApp = () =>
  act(() => {
    for (const state of ['background', 'active'] as const) {
      appStateListeners.forEach((listener) => listener(state));
    }
  });

/** Saves a ticked weekly December 2026 period before the app is opened. */
const addWeeklyDecember = () =>
  createBudgetPeriod(createBudgetUnitOfWork(database), {
    month: 12,
    year: 2026,
    split: 'Weekly',
    splitLength: null,
    useSplitNextMonth: true,
  });

test('returning to the app after the month has changed shows the new period', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  addWeeklyDecember();
  await openBudgetTab();

  expect(listedMonths()).toEqual(['December 2026']);

  jest.setSystemTime(new Date(2027, 0, 4, 12));
  await returnToApp();

  expect(listedMonths()).toEqual(['January 2027', 'December 2026']);
  expect(screen.getByText('Current')).toBeOnTheScreen();
  expect(screen.getByText('Closed')).toBeOnTheScreen();
  expect(alert).not.toHaveBeenCalled();
  alert.mockRestore();
});

test('an open period screen shows the period closing on return to the app', async () => {
  addWeeklyDecember();
  await openBudgetTab();
  await press(/December 2026/);

  jest.setSystemTime(new Date(2027, 0, 4, 12));
  await returnToApp();

  expect(screen.getByText('Closed')).toBeOnTheScreen();
  expect(screen.queryByRole('radio')).not.toBeOnTheScreen();
});

test('months that began while the app was not running are there when it opens', async () => {
  addWeeklyDecember();
  jest.setSystemTime(new Date(2027, 0, 4, 12));

  await openBudgetTab();

  expect(listedMonths()).toEqual(['January 2027', 'December 2026']);
  expect(screen.getByText('Closed')).toBeOnTheScreen();
});

test('the app opens normally when catching up fails, and tries again on return', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  addWeeklyDecember();
  database.run(sql`CREATE TRIGGER refuse_periods BEFORE INSERT ON budget_period
    BEGIN SELECT RAISE(ABORT, 'refused'); END`);
  jest.setSystemTime(new Date(2027, 0, 4, 12));

  await openBudgetTab();

  expect(listedMonths()).toEqual(['December 2026']);
  expect(screen.getByText('Late entries until Jan 3')).toBeOnTheScreen();
  expect(warn).toHaveBeenCalledWith('Catching up the Budget Periods failed', expect.anything());

  database.run(sql`DROP TRIGGER refuse_periods`);
  await returnToApp();

  expect(listedMonths()).toEqual(['January 2027', 'December 2026']);
  expect(screen.getByText('Closed')).toBeOnTheScreen();
  warn.mockRestore();
});
