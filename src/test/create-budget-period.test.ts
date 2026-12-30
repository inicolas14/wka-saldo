import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import { getBudgetPeriod } from '@/features/budgets-and-periods/application/get-budget-period';
import { listBudgetPeriods } from '@/features/budgets-and-periods/application/list-budget-periods';
import { listCreatableMonths } from '@/features/budgets-and-periods/application/list-creatable-months';
import { budgetPeriod } from '@/features/budgets-and-periods/infrastructure/budget-period.table';
import {
  createRepositories,
  createUnitOfWork,
} from '@/features/budgets-and-periods/infrastructure/unit-of-work';
import { BudgetPeriodIdSchema, type BudgetPeriodId } from '@/shared/domain/ids';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

import { createTestDatabase } from './database';

/** 15 December 2026, late in the evening on the phone's clock. */
const NOW = new Date(2026, 11, 15, 23, 30);

async function setUp() {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  const repositories = createRepositories(database);

  const create = (month: number, year: number, now = NOW) =>
    createBudgetPeriod(unitOfWork, { month, year }, now);
  const listed = (now = NOW) =>
    listBudgetPeriods(repositories, now).map(({ month, year, label }) => [month, year, label]);

  const creatable = (now = NOW) => listCreatableMonths(repositories, now);
  const opened = (id: BudgetPeriodId, now = NOW) => getBudgetPeriod(repositories, id, now);

  return { database, create, listed, creatable, opened };
}

test('a Budget Period for the current month is listed as Current', async () => {
  const { create, listed } = await setUp();

  expect(create(12, 2026)).toEqual({ ok: true, value: expect.any(Number) });

  expect(listed()).toEqual([[12, 2026, 'Current']]);
});

test('in December the next month is January of the next year', async () => {
  const { create, listed, creatable } = await setUp();

  expect(creatable()).toEqual([
    { month: 12, year: 2026, when: 'Current' },
    { month: 1, year: 2027, when: 'Next' },
  ]);
  expect(create(1, 2027).ok).toBe(true);

  expect(listed()).toEqual([[1, 2027, 'Upcoming']]);
  // Starting with next month leaves the current one available.
  expect(creatable()).toEqual([{ month: 12, year: 2026, when: 'Current' }]);
});

test('Budget Periods are listed newest first, across the change of year', async () => {
  const { create, listed, creatable } = await setUp();

  create(12, 2026);
  create(1, 2027);

  expect(listed()).toEqual([
    [1, 2027, 'Upcoming'],
    [12, 2026, 'Current'],
  ]);
  expect(creatable()).toEqual([]);
});

test.each([
  ['the previous month', 11, 2026],
  ['the month after next', 2, 2027],
  ['the current month of another year', 12, 2025],
  ['the next month of the wrong year', 1, 2026],
])('%s cannot be created', async (_, month, year) => {
  const { create, listed } = await setUp();

  expect(create(month, year)).toEqual({ ok: false, error: 'MonthNotAllowed' });

  expect(listed()).toEqual([]);
});

test('a month cannot be created twice', async () => {
  const { create, listed } = await setUp();
  create(12, 2026);

  expect(create(12, 2026)).toEqual({ ok: false, error: 'MonthExists' });

  expect(listed()).toEqual([[12, 2026, 'Current']]);
});

test.each([
  ['the last day before its month', new Date(2026, 11, 31, 23, 59), 'Upcoming'],
  ['its first day', new Date(2027, 0, 1, 0, 0), 'Current'],
  ['its last day', new Date(2027, 0, 31, 23, 59), 'Current'],
  ['the day after it ends', new Date(2027, 1, 1, 0, 0), null],
])('a January period is labeled by the date on %s', async (_, now, label) => {
  const { create, listed } = await setUp();
  create(1, 2027);

  expect(listed(now)).toEqual([[1, 2027, label]]);
});

test.each([
  [2, 2027, '2027-02-01', '2027-02-28'],
  [2, 2028, '2028-02-01', '2028-02-29'],
  [4, 2027, '2027-04-01', '2027-04-30'],
  [12, 2026, '2026-12-01', '2026-12-31'],
])('month %i of %i runs from %s to %s', async (month, year, startDate, endDate) => {
  const { create, opened } = await setUp();
  const now = new Date(year, month - 1, 10);

  const result = create(month, year, now);

  expect(result.ok && opened(result.value, now)).toEqual({
    id: expect.any(Number),
    month,
    year,
    startDate,
    endDate,
    label: 'Current',
  });
});

test('there is nothing to open for an id with no Budget Period', async () => {
  const { opened } = await setUp();

  expect(opened(BudgetPeriodIdSchema.parse(99))).toBeNull();
});

test('a new Budget Period is whole, open and not carried to the next month', async () => {
  const { database, create } = await setUp();

  create(12, 2026);

  expect(database.select().from(budgetPeriod).all()).toMatchObject([
    {
      split: 'Whole',
      splitLength: null,
      useSplitNextMonth: false,
      isClosed: false,
      closedDate: null,
    },
  ]);
});

/** A valid row, which each case below breaks in one way. */
const ROW = {
  month: 3,
  year: 2027,
  split: 'Whole' as const,
  splitLength: null,
  useSplitNextMonth: false,
  startDate: TransactionDateSchema.parse('2027-03-01'),
  endDate: TransactionDateSchema.parse('2027-03-31'),
  isClosed: false,
  closedDate: null,
};

test.each([
  ['a month of 0', { month: 0 }, /budget_period_month_in_year/],
  ['a month of 13', { month: 13 }, /budget_period_month_in_year/],
  ['an unknown split', { split: 'Monthly' as never }, /budget_period_split_known/],
  ['every few days with no length', { split: 'EveryFewDays' as const }, /budget_period_split_length/],
  [
    'a split length of 1',
    { split: 'EveryFewDays' as const, splitLength: 1 },
    /budget_period_split_length/,
  ],
  [
    'a split length of 16',
    { split: 'EveryFewDays' as const, splitLength: 16 },
    /budget_period_split_length/,
  ],
  ['a length on a whole month', { splitLength: 7 }, /budget_period_split_length/],
  [
    'a closing time on an open period',
    { closedDate: '2027-04-04T00:00:00.000Z' },
    /budget_period_closed_date/,
  ],
  ['a closed period with no closing time', { isClosed: true }, /budget_period_closed_date/],
])('the database refuses %s', async (_, broken, constraint) => {
  const { database } = await setUp();

  expect(() =>
    database
      .insert(budgetPeriod)
      .values({ ...ROW, ...broken })
      .run(),
  ).toThrow(constraint);
});

test.each([
  ['the shortest split length', { split: 'EveryFewDays' as const, splitLength: 2 }],
  ['the longest split length', { split: 'EveryFewDays' as const, splitLength: 15 }],
  ['a closed period with its closing time', { isClosed: true, closedDate: '2027-04-04T00:00:00.000Z' }],
])('the database accepts %s', async (_, values) => {
  const { database } = await setUp();

  expect(() =>
    database
      .insert(budgetPeriod)
      .values({ ...ROW, ...values })
      .run(),
  ).not.toThrow();
});

test('the database refuses a second period for one month', async () => {
  const { database } = await setUp();
  database.insert(budgetPeriod).values(ROW).run();

  expect(() => database.insert(budgetPeriod).values(ROW).run()).toThrow(/UNIQUE/);
});
