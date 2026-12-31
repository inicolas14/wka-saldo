import { addBill } from '@/features/outbound-transactions/application/add-bill';
import { getBill } from '@/features/outbound-transactions/application/get-bill';
import { listBills } from '@/features/outbound-transactions/application/list-bills';
import type { CreateBill } from '@/features/outbound-transactions/domain/bill.schema';
import { bill } from '@/features/outbound-transactions/infrastructure/bill.table';
import {
  createRepositories,
  createUnitOfWork,
} from '@/features/outbound-transactions/infrastructure/unit-of-work';
import { openWallet } from '@/features/wallets-and-ledger/application/open-wallet';
import { ledgerPosting } from '@/features/wallets-and-ledger/infrastructure/ledger.table';
import { BillIdSchema } from '@/shared/domain/ids';
import { MAX_AMOUNT } from '@/shared/domain/money';
import { MoneySchema } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

import { createTestDatabase } from './database';

/** 15 March 2026, late in the evening on the phone's clock. */
const NOW = new Date(2026, 2, 15, 23, 30);

const money = (units: number) => MoneySchema.parse(units);

async function setUp() {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  const repositories = createRepositories(database);

  const add = (input: Partial<CreateBill> = {}) =>
    addBill(unitOfWork, {
      name: 'Rent',
      usualAmount: money(1500000),
      monthsBetween: 1,
      dueMonth: null,
      dueDay: 20,
      ...input,
    });

  return { database, unitOfWork, repositories, add };
}

test('an added Bill is listed with its name, usual amount and next due date', async () => {
  const { repositories, add } = await setUp();

  const added = add({ name: '  Rent ', provider: ' Ayala Land ' });

  expect(added.ok).toBe(true);
  expect(listBills(repositories, NOW)).toEqual([
    {
      id: added.ok && added.value,
      name: 'Rent',
      provider: 'Ayala Land',
      usualAmount: 1500000,
      monthsBetween: 1,
      dueMonth: null,
      dueDay: 20,
      isActive: true,
      currentDueMonth: { month: 3, year: 2026 },
      isPaid: false,
      nextDueDate: '2026-03-20',
    },
  ]);
});

test('Bills are listed soonest first, then by name', async () => {
  const { repositories, add } = await setUp();

  add({ name: 'Insurance', monthsBetween: 12, dueMonth: 2, dueDay: 1 });
  add({ name: 'Water', dueDay: 15 });
  add({ name: 'Rent', dueDay: 2 });
  add({ name: 'electricity', dueDay: 15 });

  expect(listBills(repositories, NOW).map((one) => [one.name, one.nextDueDate])).toEqual([
    ['electricity', '2026-03-15'],
    ['Water', '2026-03-15'],
    ['Rent', '2026-04-02'],
    ['Insurance', '2027-02-01'],
  ]);
});

test('a Bill is read back by its id with its next due date as of now', async () => {
  const { repositories, add } = await setUp();
  const added = add({ monthsBetween: 3, dueMonth: 5, dueDay: 31 });
  if (!added.ok) throw new Error('The Bill could not be added');

  expect(getBill(repositories, added.value, NOW)).toMatchObject({
    name: 'Rent',
    provider: null,
    dueMonth: 5,
    nextDueDate: '2026-05-31',
  });
  expect(getBill(repositories, added.value, new Date(2026, 5, 1))).toMatchObject({
    nextDueDate: '2026-08-31',
  });
  expect(getBill(repositories, BillIdSchema.parse(99), NOW)).toBeNull();
});

test('a monthly Bill keeps no due month', async () => {
  const { repositories, add } = await setUp();

  add({ dueMonth: 7 });

  expect(listBills(repositories, NOW)[0].dueMonth).toBeNull();
});

test('an active Bill already having the name, ignoring case, refuses another', async () => {
  const { repositories, add } = await setUp();
  add({ name: 'Électricité' });

  expect(add({ name: ' ÉLECTRICITÉ ' })).toEqual({ ok: false, error: 'NameTaken' });
  expect(listBills(repositories, NOW)).toHaveLength(1);
});

test('a name is free again once no active Bill has it', async () => {
  const { database, add } = await setUp();
  add();
  database.update(bill).set({ isActive: false }).run();

  expect(add().ok).toBe(true);
});

test.each<[string, Partial<CreateBill>, string]>([
  ['a blank name', { name: '  ' }, 'NameRequired'],
  ['no amount', { usualAmount: money(0) }, 'AmountNotPositive'],
  ['an amount above the largest', { usualAmount: money(MAX_AMOUNT + 1) }, 'AmountTooLarge'],
  ['no due day', { dueDay: null }, 'DueDayInvalid'],
  ['due day 0', { dueDay: 0 }, 'DueDayInvalid'],
  ['due day 32', { dueDay: 32 }, 'DueDayInvalid'],
  ['part of a due day', { dueDay: 1.5 }, 'DueDayInvalid'],
  ['a yearly Bill with no due month', { monthsBetween: 12, dueMonth: null }, 'DueMonthRequired'],
  ['a month that does not exist', { monthsBetween: 3, dueMonth: 13 }, 'DueMonthRequired'],
])('%s is refused and nothing is saved', async (_, input, error) => {
  const { repositories, add } = await setUp();

  expect(add(input)).toEqual({ ok: false, error });
  expect(listBills(repositories, NOW)).toEqual([]);
});

test.each<[string, Partial<typeof bill.$inferInsert>]>([
  ['an amount of zero', { usualAmount: money(0) }],
  ['a repeat of 2 months', { monthsBetween: 2 as 3, dueMonth: 1 }],
  ['a due day of 0', { dueDay: 0 }],
  ['a due day of 32', { dueDay: 32 }],
  ['a monthly Bill with a due month', { dueMonth: 1 }],
  ['a yearly Bill with no due month', { monthsBetween: 12 }],
  ['a due month of 13', { monthsBetween: 12, dueMonth: 13 }],
])('the database rejects %s', async (_, values) => {
  const { database } = await setUp();

  expect(() =>
    database
      .insert(bill)
      .values({
        name: 'Rent',
        nameKey: 'rent',
        usualAmount: money(100),
        monthsBetween: 1,
        dueDay: 1,
        ...values,
      })
      .run(),
  ).toThrow();
});

test('adding a Bill changes no Wallet and posts nothing', async () => {
  const { database, unitOfWork, repositories, add } = await setUp();
  const opened = openWallet(
    unitOfWork,
    {
      name: 'GCash',
      walletType: 'EWallet',
      openingBalance: money(200000),
      openingDate: TransactionDateSchema.parse('2026-03-01'),
    },
    NOW,
  );
  if (!opened.ok) throw new Error('The Wallet could not be opened');
  const before = {
    totals: repositories.ledger.totalsFor(opened.value),
    postings: database.select().from(ledgerPosting).all(),
  };

  add();

  expect(repositories.ledger.totalsFor(opened.value)).toEqual(before.totals);
  expect(database.select().from(ledgerPosting).all()).toEqual(before.postings);
});
