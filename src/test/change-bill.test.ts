import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import { addBill } from '@/features/outbound-transactions/application/add-bill';
import {
  deleteBill,
  editBill,
  startBill,
  stopBill,
} from '@/features/outbound-transactions/application/change-bill';
import { getBill } from '@/features/outbound-transactions/application/get-bill';
import {
  billHasPayments,
  listBillPayments,
} from '@/features/outbound-transactions/application/list-bill-payments';
import {
  listBills,
  listStoppedBills,
} from '@/features/outbound-transactions/application/list-bills';
import { listOutbound } from '@/features/outbound-transactions/application/list-outbound';
import { recordOutbound } from '@/features/outbound-transactions/application/record-outbound';
import type { CreateBill } from '@/features/outbound-transactions/domain/bill.schema';
import { outboundTransaction } from '@/features/outbound-transactions/infrastructure/outbound.table';
import {
  createRepositories,
  createUnitOfWork,
} from '@/features/outbound-transactions/infrastructure/unit-of-work';
import { openWallet } from '@/features/wallets-and-ledger/application/open-wallet';
import type { BillId } from '@/shared/domain/ids';
import { MoneySchema } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

import { createTestDatabase } from './database';

/** 15 March 2026, late in the evening on the phone's clock. */
const NOW = new Date(2026, 2, 15, 23, 30);

const money = (units: number) => MoneySchema.parse(units);
const date = (text: string) => TransactionDateSchema.parse(text);

/** A monthly Rent of ₱15,000 due on the 20th. */
const RENT: CreateBill = {
  name: 'Rent',
  usualAmount: money(1500000),
  monthsBetween: 1,
  dueMonth: null,
  dueDay: 20,
};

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

  const period = createBudgetPeriod(
    unitOfWork,
    { month: 3, year: 2026, split: 'Whole', splitLength: null, useSplitNextMonth: false },
    NOW,
  );
  if (!period.ok) throw new Error('The Budget Period could not be created');

  const add = (input: Partial<CreateBill> = {}): BillId => {
    const result = addBill(unitOfWork, { ...RENT, ...input });
    if (!result.ok) throw new Error('The Bill could not be added');
    return result.value;
  };

  const record = (billId: BillId) =>
    recordOutbound(
      unitOfWork,
      {
        type: 'Fixed',
        billId,
        walletId: opened.value,
        tag: { budgetPeriodId: period.value },
        amount: money(1500000),
        transactionDate: date('2026-03-10'),
      },
      NOW,
    );

  const pay = (billId: BillId) => {
    const result = record(billId);
    if (!result.ok) throw new Error('The payment could not be saved');
    return result.value;
  };

  const edit = (id: BillId, input: Partial<CreateBill> = {}) =>
    editBill(unitOfWork, id, { ...RENT, ...input });

  const stop = (id: BillId) => stopBill(unitOfWork, id);
  const start = (id: BillId, newName?: string) => startBill(unitOfWork, id, newName);

  const remove = (id: BillId) => deleteBill(unitOfWork, id);

  return { database, unitOfWork, repositories, add, record, pay, edit, stop, start, remove };
}

test('every field of a Bill can be edited', async () => {
  const { repositories, add, edit } = await setUp();
  const rent = add({ provider: 'Ayala Land' });

  const edited = edit(rent, {
    name: ' Condo dues ',
    provider: ' DMCI ',
    usualAmount: money(450000),
    monthsBetween: 3,
    dueMonth: 5,
    dueDay: 31,
  });

  expect(edited.ok).toBe(true);
  expect(getBill(repositories, rent, NOW)).toMatchObject({
    name: 'Condo dues',
    provider: 'DMCI',
    usualAmount: 450000,
    monthsBetween: 3,
    dueMonth: 5,
    dueDay: 31,
    nextDueDate: '2026-05-31',
  });
});

test('a renamed Bill shows its new name on past payments, which keep their amounts', async () => {
  const { repositories, add, pay, edit } = await setUp();
  const rent = add();
  pay(rent);

  edit(rent, { name: 'Condo dues', usualAmount: money(1600000) });

  const payment = { name: 'Condo dues', amount: 1500000 };
  expect(listBillPayments(repositories, rent)).toMatchObject([payment]);
  expect(listOutbound(repositories)[0].transactions).toMatchObject([payment]);
});

test('renaming to the name of another active Bill is refused, ignoring case', async () => {
  const { repositories, add, edit } = await setUp();
  add({ name: 'Électricité' });
  const rent = add();

  expect(edit(rent, { name: ' ÉLECTRICITÉ ' })).toEqual({ ok: false, error: 'NameTaken' });
  expect(getBill(repositories, rent, NOW)).toMatchObject({ name: 'Rent' });
});

test('a Bill can change the case of its own name', async () => {
  const { repositories, add, edit } = await setUp();
  const rent = add();

  expect(edit(rent, { name: 'RENT' }).ok).toBe(true);
  expect(getBill(repositories, rent, NOW)).toMatchObject({ name: 'RENT' });
});

test.each<[string, Partial<CreateBill>, string]>([
  ['a blank name', { name: '  ' }, 'NameRequired'],
  ['no amount', { usualAmount: money(0) }, 'AmountNotPositive'],
  ['no due day', { dueDay: null }, 'DueDayInvalid'],
  ['a yearly Bill with no due month', { monthsBetween: 12 }, 'DueMonthRequired'],
])('an edit leaving %s is refused and nothing changes', async (_, input, error) => {
  const { repositories, add, edit } = await setUp();
  const rent = add();

  expect(edit(rent, input)).toEqual({ ok: false, error });
  expect(getBill(repositories, rent, NOW)).toMatchObject({
    name: 'Rent',
    usualAmount: 1500000,
    monthsBetween: 1,
    dueDay: 20,
  });
});

test('a Stopped Bill is listed apart from the active ones, with no due date', async () => {
  const { repositories, add, stop } = await setUp();
  const rent = add();
  add({ name: 'Water' });

  expect(stop(rent).ok).toBe(true);

  expect(listBills(repositories, NOW)).toMatchObject([{ name: 'Water' }]);
  const stopped = { id: rent, ...RENT, provider: null, isActive: false };
  expect(listStoppedBills(repositories)).toEqual([stopped]);
  expect(getBill(repositories, rent, NOW)).toEqual(stopped);
});

test('Stopped Bills are listed by name', async () => {
  const { repositories, add, stop } = await setUp();
  stop(add({ name: 'Water' }));
  stop(add({ name: 'internet' }));

  expect(listStoppedBills(repositories).map((one) => one.name)).toEqual(['internet', 'Water']);
});

test('paying a Stopped Bill is refused and nothing is saved', async () => {
  const { repositories, add, record, stop } = await setUp();
  const rent = add();
  stop(rent);

  expect(record(rent)).toEqual({ ok: false, error: 'BillStopped' });
  expect(listOutbound(repositories)).toEqual([]);
});

test('the payments of a Stopped Bill can still be seen', async () => {
  const { repositories, add, pay, stop } = await setUp();
  const rent = add();
  pay(rent);

  stop(rent);

  expect(listBillPayments(repositories, rent)).toMatchObject([{ name: 'Rent' }]);
});

test('a Stopped Bill can be started and paid again', async () => {
  const { repositories, add, record, stop, start } = await setUp();
  const rent = add();
  stop(rent);

  expect(start(rent).ok).toBe(true);

  expect(listStoppedBills(repositories)).toEqual([]);
  expect(listBills(repositories, NOW)).toMatchObject([{ name: 'Rent', isActive: true }]);
  expect(record(rent).ok).toBe(true);
});

test('starting a Bill whose name is taken asks for a new one', async () => {
  const { repositories, add, stop, start } = await setUp();
  const old = add();
  stop(old);
  add({ name: 'RENT' });

  expect(start(old)).toEqual({ ok: false, error: 'NameTaken' });
  expect(start(old, ' rent ')).toEqual({ ok: false, error: 'NameTaken' });
  expect(start(old, '  ')).toEqual({ ok: false, error: 'NameRequired' });
  expect(listStoppedBills(repositories)).toMatchObject([{ id: old, name: 'Rent' }]);

  expect(start(old, ' Old rent ').ok).toBe(true);
  expect(getBill(repositories, old, NOW)).toMatchObject({ name: 'Old rent', isActive: true });
});

test('a Stopped Bill can be edited, even to the name of an active one', async () => {
  const { repositories, add, stop, edit } = await setUp();
  add({ name: 'Water' });
  const rent = add();
  stop(rent);

  expect(edit(rent, { name: 'Water' }).ok).toBe(true);
  expect(getBill(repositories, rent, NOW)).toMatchObject({ name: 'Water', isActive: false });
});

test('a Bill is stopped only when active, and started only when stopped', async () => {
  const { add, stop, start } = await setUp();
  const rent = add();

  expect(start(rent)).toEqual({ ok: false, error: 'NotStopped' });
  stop(rent);
  expect(stop(rent)).toEqual({ ok: false, error: 'AlreadyStopped' });
});

test('a Bill with no payments can be deleted', async () => {
  const { repositories, add, remove } = await setUp();
  const rent = add();

  expect(remove(rent)).toEqual({ ok: true, value: rent });

  expect(getBill(repositories, rent, NOW)).toBeNull();
  expect(listBills(repositories, NOW)).toEqual([]);
});

test('a Stopped Bill with no payments can be deleted', async () => {
  const { repositories, add, stop, remove } = await setUp();
  const rent = add();
  stop(rent);

  expect(remove(rent).ok).toBe(true);
  expect(listStoppedBills(repositories)).toEqual([]);
});

test('a Bill with a payment cannot be deleted', async () => {
  const { repositories, add, pay, remove } = await setUp();
  const rent = add();
  pay(rent);

  expect(remove(rent)).toEqual({ ok: false, error: 'HasPayments' });

  expect(getBill(repositories, rent, NOW)).not.toBeNull();
  expect(billHasPayments(repositories, rent)).toBe(true);
});

test('a Bill with only a voided payment cannot be deleted', async () => {
  const { database, repositories, add, pay, remove } = await setUp();
  const rent = add();
  pay(rent);
  database.update(outboundTransaction).set({ isVoided: true }).run();

  expect(listBillPayments(repositories, rent)).toEqual([]);
  expect(billHasPayments(repositories, rent)).toBe(true);
  expect(remove(rent)).toEqual({ ok: false, error: 'HasPayments' });
});
