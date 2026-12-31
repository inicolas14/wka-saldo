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

test('the user adds a yearly Bill from the Transactions tab and sees when it is due', async () => {
  await openTransactionsTab();
  await press('Bills');

  expect(screen).toHavePathname('/bills');
  expect(screen.getByText(/A Bill is something you pay regularly/)).toBeOnTheScreen();

  await press('Add a Bill');

  expect(screen).toHavePathname('/add-bill');
  expect(screen.getByRole('radio', { name: 'Repeats every month' })).toBeChecked();
  expect(screen.queryByRole('radio', { name: /^Next due/ })).not.toBeOnTheScreen();

  await type('Name', 'Car insurance');
  await type('Provider', 'Malayan');
  await type('Usual amount', '12000');
  await choose('Repeats every year');
  await type('Due day', '10');
  await choose('Next due March 2027');
  await press('Save');

  expect(screen).toHavePathname('/bills');
  expect(
    screen.getByRole('button', { name: 'Car insurance, ₱12,000.00, March 2027 not paid, due Wed Mar 10 2027' }),
  ).toBeOnTheScreen();

  await press(/^Car insurance/);

  expect(screen.getByRole('heading', { name: 'Car insurance' })).toBeOnTheScreen();
  expect(screen.getAllByTestId('detail').map((row) => row.props.accessibilityLabel)).toEqual([
    'Provider, Malayan',
    'Usual amount, ₱12,000.00',
    'Repeats, Every year',
    'Due day, 10',
    'Due in, March',
    'March 2027, Not paid',
    'Next due, Wed Mar 10 2027',
  ]);
});

test('a Bill form left incomplete says what is missing and keeps what was typed', async () => {
  await openTransactionsTab();
  await press('Bills');
  await press('Add a Bill');
  await choose('Repeats every 3 months');
  await type('Provider', 'PLDT');
  await press('Save');

  expect(screen).toHavePathname('/add-bill');
  expect(screen.getByText('Enter a name.')).toBeOnTheScreen();
  expect(screen.getByText('Enter a day from 1 to 31.')).toBeOnTheScreen();
  expect(screen.getByText('Choose the month it is next due.')).toBeOnTheScreen();
  expect(screen.getByLabelText('Provider')).toHaveDisplayValue('PLDT');

  await type('Name', 'Internet');
  await type('Due day', '31');
  await choose('Next due February 2027');
  await press('Save');

  expect(screen.getByRole('alert')).toHaveTextContent('Enter an amount above zero.');

  await type('Usual amount', '1699');
  await press('Save');

  expect(
    screen.getByRole('button', {
      name: 'Internet, ₱1,699.00, November 2026 not paid, due Sun Feb 28 2027',
    }),
  ).toBeOnTheScreen();
});

test('a month that is no longer offered has to be chosen again', async () => {
  await openTransactionsTab();
  await press('Bills');
  await press('Add a Bill');
  await type('Name', 'Water');
  await type('Usual amount', '900');
  await type('Due day', '20');
  await choose('Repeats every year');
  await choose('Next due March 2027');
  await choose('Repeats every 3 months');

  expect(screen.queryByRole('radio', { name: 'Next due March 2027' })).not.toBeOnTheScreen();
  expect(screen.queryByRole('radio', { name: /^Next due/, checked: true })).not.toBeOnTheScreen();

  await press('Save');

  expect(screen).toHavePathname('/add-bill');
  expect(screen.getByRole('alert')).toHaveTextContent('Choose the month it is next due.');
});
