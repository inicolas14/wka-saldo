import { eq } from 'drizzle-orm';

import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import { addBill } from '@/features/outbound-transactions/application/add-bill';
import { findPaidDueMonth } from '@/features/outbound-transactions/application/find-paid-due-month';
import { getBill } from '@/features/outbound-transactions/application/get-bill';
import { getOutbound } from '@/features/outbound-transactions/application/get-outbound';
import { listBillPayments } from '@/features/outbound-transactions/application/list-bill-payments';
import { listBills } from '@/features/outbound-transactions/application/list-bills';
import { listOutbound } from '@/features/outbound-transactions/application/list-outbound';
import { recordOutbound } from '@/features/outbound-transactions/application/record-outbound';
import type { CreateBill } from '@/features/outbound-transactions/domain/bill.schema';
import type { CreateFixedExpense } from '@/features/outbound-transactions/domain/outbound.schema';
import { outboundTransaction } from '@/features/outbound-transactions/infrastructure/outbound.table';
import {
  createRepositories,
  createUnitOfWork,
} from '@/features/outbound-transactions/infrastructure/unit-of-work';
import { getWallet } from '@/features/wallets-and-ledger/application/get-wallet';
import { openWallet } from '@/features/wallets-and-ledger/application/open-wallet';
import { ledgerEntry } from '@/features/wallets-and-ledger/infrastructure/ledger.table';
import { BillIdSchema, type BillId, type OutboundId } from '@/shared/domain/ids';
import { MoneySchema } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

import { createTestDatabase } from './database';

/** 15 March 2026, late in the evening on the phone's clock. */
const NOW = new Date(2026, 2, 15, 23, 30);

const money = (units: number) => MoneySchema.parse(units);
const date = (text: string) => TransactionDateSchema.parse(text);

/** A database with a GCash Wallet of ₱50,000 and a March Budget Period. */
async function setUp() {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  const repositories = createRepositories(database);

  const opened = openWallet(
    unitOfWork,
    {
      name: 'GCash',
      walletType: 'EWallet',
      openingBalance: money(5000000),
      openingDate: date('2026-01-31'),
    },
    NOW,
  );
  if (!opened.ok) throw new Error('The Wallet could not be opened');
  const gcash = opened.value;

  const period = createBudgetPeriod(
    unitOfWork,
    { month: 3, year: 2026, split: 'Whole', splitLength: null, useSplitNextMonth: false },
    NOW,
  );
  if (!period.ok) throw new Error('The Budget Period could not be created');

  /** Adds a monthly Rent of ₱15,000 due on the 20th. */
  const add = (input: Partial<CreateBill> = {}): BillId => {
    const result = addBill(unitOfWork, {
      name: 'Rent',
      usualAmount: money(1500000),
      monthsBetween: 1,
      dueMonth: null,
      dueDay: 20,
      ...input,
    });
    if (!result.ok) throw new Error('The Bill could not be added');
    return result.value;
  };

  const record = (billId: BillId | null, input: Partial<CreateFixedExpense> = {}) =>
    recordOutbound(
      unitOfWork,
      {
        type: 'Fixed',
        billId,
        walletId: gcash,
        tag: { budgetPeriodId: period.value },
        amount: money(1500000),
        transactionDate: date('2026-03-10'),
        ...input,
      },
      NOW,
    );

  const pay = (billId: BillId, input: Partial<CreateFixedExpense> = {}): OutboundId => {
    const result = record(billId, input);
    if (!result.ok) throw new Error('The payment could not be saved');
    return result.value;
  };

  return { database, repositories, gcash, add, record, pay };
}

test('paying a Bill marks its current due month paid and moves on to the next due date', async () => {
  const { repositories, add, pay } = await setUp();
  const rent = add();

  expect(getBill(repositories, rent, NOW)).toMatchObject({
    currentDueMonth: { month: 3, year: 2026 },
    isPaid: false,
    nextDueDate: '2026-03-20',
  });

  pay(rent);

  const paid = {
    currentDueMonth: { month: 3, year: 2026 },
    isPaid: true,
    nextDueDate: '2026-04-20',
  };
  expect(getBill(repositories, rent, NOW)).toMatchObject(paid);
  expect(listBills(repositories, NOW)).toMatchObject([paid]);
});

test('a payment takes from the Wallet, posts to the Fixed account and is named after its Bill', async () => {
  const { database, repositories, gcash, add, pay } = await setUp();
  const rent = add();

  const payment = pay(rent);

  expect(getWallet(repositories, gcash)?.balance).toBe(3500000);
  expect(
    database
      .select()
      .from(ledgerEntry)
      .all()
      .filter((entry) => entry.accountKind === 'Expense'),
  ).toMatchObject([{ accountName: 'Fixed', amount: 1500000 }]);
  expect(listOutbound(repositories, 'Fixed')).toMatchObject([
    { transactions: [{ id: payment, type: 'Fixed', name: 'Rent', amount: 1500000 }] },
  ]);
  expect(getOutbound(repositories, payment)).toMatchObject({ type: 'Fixed', name: 'Rent' });
});

test('an amount other than the usual one leaves the usual amount alone', async () => {
  const { repositories, add, pay } = await setUp();
  const rent = add();

  pay(rent, { amount: money(1650000) });

  expect(getBill(repositories, rent, NOW)).toMatchObject({ usualAmount: 1500000, isPaid: true });
  expect(listBillPayments(repositories, rent)).toMatchObject([{ amount: 1650000 }]);
});

test('a second payment in the same month is saved, and its due month is known to be paid', async () => {
  const { repositories, add, pay } = await setUp();
  const rent = add();

  expect(findPaidDueMonth(repositories, rent, date('2026-03-12'))).toBeNull();

  const first = pay(rent, { amount: money(500000), transactionDate: date('2026-03-01') });

  expect(findPaidDueMonth(repositories, rent, date('2026-03-12'))).toEqual({
    month: 3,
    year: 2026,
  });
  expect(findPaidDueMonth(repositories, rent, date('2026-02-28'))).toBeNull();

  const second = pay(rent, { amount: money(1000000) });

  expect(listBillPayments(repositories, rent).map((payment) => payment.id)).toEqual([
    second,
    first,
  ]);
  expect(getBill(repositories, rent, NOW)).toMatchObject({
    isPaid: true,
    nextDueDate: '2026-04-20',
  });
});

test('a Bill lists only its own payments', async () => {
  const { repositories, add, pay } = await setUp();
  const rent = add();
  const water = add({ name: 'Water' });

  pay(water);

  expect(listBillPayments(repositories, rent)).toEqual([]);
  expect(getBill(repositories, rent, NOW)).toMatchObject({ isPaid: false });
});

test('a payment made early covers the nearest due month, which is then skipped', async () => {
  const { repositories, add, pay } = await setUp();
  const insurance = add({ name: 'Insurance', monthsBetween: 12, dueMonth: 4, dueDay: 1 });

  pay(insurance);

  expect(getBill(repositories, insurance, NOW)).toMatchObject({
    currentDueMonth: { month: 4, year: 2026 },
    isPaid: true,
    nextDueDate: '2027-04-01',
  });
});

test('a voided payment does not count as paid', async () => {
  const { database, repositories, add, pay } = await setUp();
  const rent = add();
  const payment = pay(rent);

  database
    .update(outboundTransaction)
    .set({ isVoided: true })
    .where(eq(outboundTransaction.id, payment))
    .run();

  expect(getBill(repositories, rent, NOW)).toMatchObject({
    isPaid: false,
    nextDueDate: '2026-03-20',
  });
  expect(listBillPayments(repositories, rent)).toEqual([]);
  expect(findPaidDueMonth(repositories, rent, date('2026-03-12'))).toBeNull();
});

test('a payment with no Bill chosen is refused and nothing is saved', async () => {
  const { repositories, gcash, record } = await setUp();

  expect(record(null)).toEqual({ ok: false, error: 'BillRequired' });
  expect(listOutbound(repositories)).toEqual([]);
  expect(getWallet(repositories, gcash)?.balance).toBe(5000000);
});

test('a payment for a Bill that does not exist saves nothing', async () => {
  const { repositories, gcash, record } = await setUp();

  expect(() => record(BillIdSchema.parse(99))).toThrow();
  expect(listOutbound(repositories)).toEqual([]);
  expect(getWallet(repositories, gcash)?.balance).toBe(5000000);
});
