import { sql } from 'drizzle-orm';

import { changeSplit } from '@/features/budgets-and-periods/application/change-split';
import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import { getBudgetPeriod } from '@/features/budgets-and-periods/application/get-budget-period';
import type { SplitChoice } from '@/features/budgets-and-periods/domain/budget-period.schema';
import { budgetPeriod } from '@/features/budgets-and-periods/infrastructure/budget-period.table';
import {
  createRepositories,
  createUnitOfWork,
} from '@/features/budgets-and-periods/infrastructure/unit-of-work';

import { createTestDatabase } from './database';

/** 15 December 2026, at noon on the phone's clock. */
const NOW = new Date(2026, 11, 15, 12);

const WHOLE: SplitChoice = { split: 'Whole', splitLength: null };
const WEEKLY: SplitChoice = { split: 'Weekly', splitLength: null };
const DAILY: SplitChoice = { split: 'Daily', splitLength: null };
const everyFewDays = (splitLength: number): SplitChoice => ({ split: 'EveryFewDays', splitLength });

/** Marks every period closed, as closing one does. */
const close = (database: Awaited<ReturnType<typeof createTestDatabase>>) =>
  database.update(budgetPeriod).set({ isClosed: true, closedDate: '2027-01-04T00:00:00.000Z' }).run();

/** A database with one December 2026 period, created with this split. */
async function setUp(choice: SplitChoice = WHOLE) {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  const repositories = createRepositories(database);

  const created = createBudgetPeriod(
    unitOfWork,
    { month: 12, year: 2026, ...choice, useSplitNextMonth: false },
    NOW,
  );
  if (!created.ok) throw new Error(created.error);
  const id = created.value;

  const change = (to: SplitChoice) => changeSplit(unitOfWork, id, to);
  const opened = () => getBudgetPeriod(repositories, id, NOW)!;
  /** The first and last day of the month of each Sub-Period. */
  const blockDays = () =>
    opened().subPeriods.map(({ startDate, endDate }) => [
      Number(startDate.slice(8)),
      Number(endDate.slice(8)),
    ]);

  return { database, id, change, opened, blockDays };
}

const WEEKS = [[1, 7], [8, 14], [15, 21], [22, 28], [29, 31]];
const TENS = [[1, 10], [11, 20], [21, 30], [31, 31]];

test.each([
  ['a whole month into weeks', WHOLE, WEEKLY, WEEKS],
  ['weeks into blocks of 10 days', WEEKLY, everyFewDays(10), TENS],
  ['blocks of 15 days into blocks of 10', everyFewDays(15), everyFewDays(10), TENS],
  ['blocks of 10 days into weeks', everyFewDays(10), WEEKLY, WEEKS],
  ['days into a whole month', DAILY, WHOLE, []],
])('changing %s replaces the Sub-Periods', async (_, from, to, expected) => {
  const { change, opened, blockDays } = await setUp(from);

  expect(change(to)).toEqual({ ok: true, value: undefined });

  expect(opened()).toMatchObject(to);
  expect(blockDays()).toEqual(expected);
});

test.each([
  ['a length of 16', everyFewDays(16)],
  ['every few days with no length', { split: 'EveryFewDays' as const, splitLength: null }],
])('changing to %s is refused and leaves the period as it was', async (_, to) => {
  const { change, opened, blockDays } = await setUp(WEEKLY);

  expect(change(to)).toEqual({ ok: false, error: 'InvalidSplitLength' });

  expect(opened()).toMatchObject(WEEKLY);
  expect(blockDays()).toEqual(WEEKS);
});

test('a closed period keeps its split and Sub-Periods', async () => {
  const { database, change, opened, blockDays } = await setUp(WEEKLY);
  close(database);

  expect(change(DAILY)).toEqual({ ok: false, error: 'PeriodClosed' });

  expect(opened()).toMatchObject(WEEKLY);
  expect(blockDays()).toEqual(WEEKS);
});

test('the split is not changed when the new Sub-Periods cannot be saved', async () => {
  const { database, change, opened, blockDays } = await setUp(WEEKLY);
  database.run(sql`create trigger refuse_sub_period before insert on sub_period
    begin select raise(abort, 'Sub-Period refused'); end`);

  expect(() => change(DAILY)).toThrow();

  expect(opened()).toMatchObject(WEEKLY);
  expect(blockDays()).toEqual(WEEKS);
});
