import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Alert, type AlertButton } from 'react-native';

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
  jest.restoreAllMocks();
});

/** Adds a monthly Bill of ₱15,000 due on the 20th. */
function addMonthlyBill(name: string) {
  const result = addBill(createOutboundUnitOfWork(database), {
    name,
    usualAmount: MoneySchema.parse(1500000),
    monthsBetween: 1,
    dueMonth: null,
    dueDay: 20,
  });
  if (!result.ok) throw new Error('The Bill could not be added');
}

const openBills = () => renderRouter('./src/app', { initialUrl: '/bills' });

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));

const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

const choose = (name: string | RegExp) => fireEvent.press(screen.getByRole('radio', { name }));

const goBack = () => act(() => router.back());

const details = () => screen.getAllByTestId('detail').map((row) => row.props.accessibilityLabel);

const RENT_ROW = 'Rent, ₱15,000.00, December 2026 not paid, due Sun Dec 20 2026';
const STOPPED_RENT_ROW = 'Rent, ₱15,000.00, stopped';

test('the user stops a Bill and starts it again', async () => {
  addMonthlyBill('Rent');
  await openBills();

  expect(screen.queryByRole('heading', { name: 'Stopped' })).not.toBeOnTheScreen();

  await press(/^Rent/);
  await press('Stop');

  expect(screen.getByText('Stopped')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Pay this Bill' })).not.toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Stop' })).not.toBeOnTheScreen();
  expect(details()).toEqual(['Usual amount, ₱15,000.00', 'Repeats, Every month', 'Due day, 20']);

  await goBack();

  expect(screen.getByRole('heading', { name: 'Stopped' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: STOPPED_RENT_ROW })).toBeOnTheScreen();

  await act(() => router.push('/add-transaction'));
  await choose(/^Type Fixed/);

  expect(screen.queryByRole('radio', { name: 'Bill Rent' })).not.toBeOnTheScreen();

  await goBack();
  await press(STOPPED_RENT_ROW);
  await press('Start again');

  expect(screen.queryByText('Stopped')).not.toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Pay this Bill' })).toBeOnTheScreen();

  await goBack();

  expect(screen.getByRole('button', { name: RENT_ROW })).toBeOnTheScreen();
  expect(screen.queryByRole('heading', { name: 'Stopped' })).not.toBeOnTheScreen();
});

test('starting a Bill whose name is taken asks for a new name first', async () => {
  addMonthlyBill('Rent');
  await openBills();
  await press(/^Rent/);
  await press('Stop');
  await act(() => {
    addMonthlyBill('Rent');
  });

  await press('Start again');

  expect(
    screen.getByText('An active Bill is already named Rent. Enter a new name to start this one again.'),
  ).toBeOnTheScreen();
  expect(screen.getByText('Stopped')).toBeOnTheScreen();

  await press('Start again');

  expect(screen.getByRole('alert')).toHaveTextContent('An active Bill already has this name.');

  await type('Name', 'Old rent');
  await press('Start again');

  expect(screen.getByRole('heading', { name: 'Old rent' })).toBeOnTheScreen();
  expect(screen.queryByText('Stopped')).not.toBeOnTheScreen();
});

test('the user edits every field of a Bill and sees the new name on its payment', async () => {
  addMonthlyBill('Rent');
  addMonthlyBill('Water');
  await openBills();
  await press(/^Rent/);
  await press('Pay this Bill');
  await choose('Wallet GCash');
  await press('Save');
  await press('Edit');

  expect(screen).toHavePathname('/edit-bill/1');
  expect(screen.getByLabelText('Name')).toHaveDisplayValue('Rent');
  expect(screen.getByLabelText('Provider')).toHaveDisplayValue('');
  expect(screen.getByLabelText('Usual amount')).toHaveDisplayValue('15000.00');
  expect(screen.getByRole('radio', { name: 'Repeats every month' })).toBeChecked();
  expect(screen.getByLabelText('Due day')).toHaveDisplayValue('20');

  await type('Name', 'water');
  await press('Save');

  expect(screen.getByRole('alert')).toHaveTextContent('An active Bill already has this name.');

  await type('Name', 'Condo dues');
  await type('Provider', 'DMCI');
  await type('Usual amount', '4500');
  await choose('Repeats every year');
  await type('Due day', '10');
  await choose('Next due March 2027');
  await press('Save');

  expect(screen).toHavePathname('/bill/1');
  expect(screen.getByRole('heading', { name: 'Condo dues' })).toBeOnTheScreen();
  expect(details()).toEqual(
    expect.arrayContaining([
      'Provider, DMCI',
      'Usual amount, ₱4,500.00',
      'Repeats, Every year',
      'Due day, 10',
      'Due in, March',
    ]),
  );

  await press('Payment, Tue Dec 15 2026, GCash, ₱15,000.00');

  expect(screen.getByRole('heading', { name: 'Condo dues' })).toBeOnTheScreen();
});

test('editing a yearly Bill starts with the month it is next due chosen', async () => {
  const added = addBill(createOutboundUnitOfWork(database), {
    name: 'Car insurance',
    usualAmount: MoneySchema.parse(1200000),
    monthsBetween: 12,
    dueMonth: 3,
    dueDay: 10,
  });
  if (!added.ok) throw new Error('The Bill could not be added');
  await openBills();
  await press(/^Car insurance/);
  await press('Edit');

  expect(screen.getByRole('radio', { name: 'Next due March 2027' })).toBeChecked();

  await press('Save');

  expect(screen).toHavePathname('/bill/1');
  expect(details()).toEqual(expect.arrayContaining(['Due in, March']));
});

/** Presses the button of the last confirmation shown. */
const answer = (alert: jest.SpyInstance, text: string) => {
  const [, , buttons] = alert.mock.calls.at(-1)!;
  const button = (buttons as AlertButton[]).find((candidate) => candidate.text === text)!;
  return act(() => button.onPress?.());
};

test('the user deletes a Bill with no payments after confirming', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  addMonthlyBill('Rent');
  await openBills();
  await press(/^Rent/);
  await press('Delete');

  expect(alert).toHaveBeenLastCalledWith(
    'Delete Rent?',
    "You can't undo this.",
    expect.any(Array),
    { cancelable: true },
  );

  await answer(alert, 'Cancel');

  expect(screen.getByRole('heading', { name: 'Rent' })).toBeOnTheScreen();

  await press('Delete');
  await answer(alert, 'Delete');

  expect(screen).toHavePathname('/bills');
  expect(screen.queryByRole('button', { name: /^Rent/ })).not.toBeOnTheScreen();
});

test('a Bill with a payment is not deleted, and stopping it is suggested', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  addMonthlyBill('Rent');
  await openBills();
  await press(/^Rent/);
  await press('Pay this Bill');
  await choose('Wallet GCash');
  await press('Save');

  await press('Delete');

  expect(alert).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toHaveTextContent(
    "A Bill with payments can't be deleted. Stop it instead.",
  );

  await press('Stop');

  expect(screen.queryByRole('alert')).not.toBeOnTheScreen();

  await press('Delete');

  expect(screen.getByRole('alert')).toHaveTextContent("A Bill with payments can't be deleted.");
  expect(screen.getByRole('button', { name: /^Payment, / })).toBeOnTheScreen();
});
