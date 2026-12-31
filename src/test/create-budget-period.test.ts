import { sql } from 'drizzle-orm';

import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import { getBudgetPeriod } from '@/features/budgets-and-periods/application/get-budget-period';
import { listBudgetPeriods } from '@/features/budgets-and-periods/application/list-budget-periods';
import { listCreatableMonths } from '@/features/budgets-and-periods/application/list-creatable-months';
import type { SplitChoice } from '@/features/budgets-and-periods/domain/budget-period.schema';
import { budgetPeriod } from '@/features/budgets-and-periods/infrastructure/budget-period.table';
import { createUnitOfWork } from '@/features/budgets-and-periods/infrastructure/unit-of-work';
import { createRepositories } from '@/features/outbound-transactions/infrastructure/unit-of-work';
import { BudgetPeriodIdSchema, type BudgetPeriodId } from '@/shared/domain/ids';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

import { createTestDatabase } from './database';

/** 15 December 2026, late in the evening on the phone's clock. */
const NOW = new Date(2026, 11, 15, 23, 30);

const WHOLE: SplitChoice = { split: 'Whole', splitLength: null };
const WEEKLY: SplitChoice = { split: 'Weekly', splitLength: null };
const DAILY: SplitChoice = { split: 'Daily', splitLength: null };
const everyFewDays = (splitLength: number): SplitChoice => ({ split: 'EveryFewDays', splitLength });

async function setUp() {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  const repositories = createRepositories(database);

  const create = (month: number, year: number, now = NOW, choice: SplitChoice = WHOLE) =>
    createBudgetPeriod(unitOfWork, { month, year, ...choice, useSplitNextMonth: false }, now);
  const listed = (now = NOW) =>
    listBudgetPeriods(repositories, now).map(({ month, year, label }) => [month, year, label]);

  const creatable = (now = NOW) => listCreatableMonths(repositories, now);
  const opened = (id: BudgetPeriodId, now = NOW) => getBudgetPeriod(repositories, id, now);

  /** Creates December 2026 with this split and returns what its screen shows as of `now`. */
  const createSplit = (choice: SplitChoice, now = NOW) => {
    const result = create(12, 2026, NOW, choice);
    return result.ok ? opened(result.value, now) : null;
  };

  return { database, create, listed, creatable, opened, createSplit };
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
  ['the day after it ends', new Date(2027, 1, 1, 0, 0), { lateEntriesUntil: '2027-02-03' }],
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
    split: 'Whole',
    splitLength: null,
    useSplitNextMonth: false,
    isClosed: false,
    isSplitLocked: false,
    canClose: false,
    closedOn: null,
    subPeriods: [],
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

/** The first and last day of the month of each Sub-Period. */
const blockDays = (period: { subPeriods: { startDate: string; endDate: string }[] } | null) =>
  period?.subPeriods.map(({ startDate, endDate }) => [
    Number(startDate.slice(8)),
    Number(endDate.slice(8)),
  ]);

test('a weekly split counts blocks of 7 days from the 1st, the last one ending with the month', async () => {
  const { createSplit } = await setUp();

  const period = createSplit(WEEKLY);

  expect(period).toMatchObject({ split: 'Weekly', splitLength: null });
  expect(blockDays(period)).toEqual([
    [1, 7],
    [8, 14],
    [15, 21],
    [22, 28],
    [29, 31],
  ]);
});

type Blocks = number[][];

const FOUR_WEEKS: Blocks = [[1, 7], [8, 14], [15, 21], [22, 28]];

/** Pairs of days up to the 28th. */
const PAIRS: Blocks = [
  [1, 2], [3, 4], [5, 6], [7, 8], [9, 10], [11, 12], [13, 14],
  [15, 16], [17, 18], [19, 20], [21, 22], [23, 24], [25, 26], [27, 28],
];

/** One month of each length, with the blocks expected of each split that lists dates. */
const MONTHS: [days: number, month: number, year: number, Record<string, Blocks>][] = [
  [28, 2, 2027, {
    weekly: FOUR_WEEKS,
    twos: PAIRS,
    fifteens: [[1, 15], [16, 28]],
  }],
  [29, 2, 2028, {
    weekly: [...FOUR_WEEKS, [29, 29]],
    twos: [...PAIRS, [29, 29]],
    fifteens: [[1, 15], [16, 29]],
  }],
  [30, 4, 2027, {
    weekly: [...FOUR_WEEKS, [29, 30]],
    twos: [...PAIRS, [29, 30]],
    fifteens: [[1, 15], [16, 30]],
  }],
  [31, 12, 2026, {
    weekly: [...FOUR_WEEKS, [29, 31]],
    twos: [...PAIRS, [29, 30], [31, 31]],
    fifteens: [[1, 15], [16, 30], [31, 31]],
  }],
];

describe.each(MONTHS)('a month of %i days', (days, month, year, expected) => {
  const now = new Date(year, month - 1, 10);

  const blocksOf = async (choice: SplitChoice) => {
    const { create, opened } = await setUp();
    const result = create(month, year, now, choice);
    return blockDays(result.ok ? opened(result.value, now) : null);
  };

  test('has no Sub-Periods when kept whole', async () => {
    expect(await blocksOf(WHOLE)).toEqual([]);
  });

  test('has one Sub-Period for each day when split by day', async () => {
    const blocks = await blocksOf(DAILY);

    expect(blocks).toHaveLength(days);
    expect(blocks?.every(([start, end], index) => start === index + 1 && end === start)).toBe(true);
  });

  test.each([
    ['week', WEEKLY, 'weekly'],
    ['2 days', everyFewDays(2), 'twos'],
    ['15 days', everyFewDays(15), 'fifteens'],
  ])('split every %s ends its last block on the last day', async (_, choice, key) => {
    expect(await blocksOf(choice)).toEqual(expected[key]);
  });
});

test.each([
  ['a length of 1', everyFewDays(1)],
  ['a length of 16', everyFewDays(16)],
  ['a length that is not a whole number', everyFewDays(2.5)],
  ['every few days with no length', { split: 'EveryFewDays' as const, splitLength: null }],
  ['a length on a weekly split', { split: 'Weekly' as const, splitLength: 7 }],
])('a Budget Period with %s is refused', async (_, choice) => {
  const { create, listed } = await setUp();

  expect(create(12, 2026, NOW, choice)).toEqual({ ok: false, error: 'InvalidSplitLength' });

  expect(listed()).toEqual([]);
});

test.each([
  ['the first day of a block', new Date(2026, 11, 8, 0, 0), '2026-12-08'],
  ['the last day of a block', new Date(2026, 11, 14, 23, 59), '2026-12-08'],
  ['the last day of the month', new Date(2026, 11, 31, 23, 59), '2026-12-29'],
])("today's Sub-Period is marked on %s", async (_, now, startDate) => {
  const { createSplit } = await setUp();

  const period = createSplit(WEEKLY, now);

  expect(period?.subPeriods.filter((block) => block.isToday)).toMatchObject([{ startDate }]);
});

test('no Sub-Period is marked outside the month', async () => {
  const { createSplit } = await setUp();

  const period = createSplit(WEEKLY, new Date(2027, 0, 1));

  expect(period?.subPeriods.some((block) => block.isToday)).toBe(false);
});

test('a Budget Period is not saved when its Sub-Periods cannot be', async () => {
  const { database, create, listed } = await setUp();
  database.run(sql`create trigger refuse_sub_period before insert on sub_period
    begin select raise(abort, 'Sub-Period refused'); end`);

  expect(() => create(12, 2026, NOW, WEEKLY)).toThrow();

  expect(listed()).toEqual([]);
});
