import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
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

const openBudgetTab = () => renderRouter('./src/app', { initialUrl: '/budget' });

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));

/** The names of the listed Budget Periods, top to bottom. */
const listedMonths = () => screen.getAllByTestId('budget-period-month').map((row) => row.props.children);

/** What a screen reader calls each listed Sub-Period, top to bottom. */
const listedSubPeriods = () =>
  screen.getAllByTestId('sub-period').map((row) => row.props.accessibilityLabel);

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

  expect(screen.getByText('Every 10 days')).toBeOnTheScreen();
  expect(screen.getByRole('heading', { name: 'Sub-Periods' })).toBeOnTheScreen();
  expect(listedSubPeriods()).toEqual([
    'Tue Dec 01 2026 to Thu Dec 10 2026',
    'Fri Dec 11 2026 to Sun Dec 20 2026, today',
    'Mon Dec 21 2026 to Wed Dec 30 2026',
    'Thu Dec 31 2026',
  ]);
  expect(screen.getByText('Today')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /Dec/ })).not.toBeOnTheScreen();
});
