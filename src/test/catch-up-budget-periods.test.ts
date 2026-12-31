import { sql } from 'drizzle-orm';

import { catchUpBudgetPeriods } from '@/features/budgets-and-periods/application/catch-up-budget-periods';
import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import { getBudgetPeriod } from '@/features/budgets-and-periods/application/get-budget-period';
import { listBudgetPeriods } from '@/features/budgets-and-periods/application/list-budget-periods';
import type { SplitSettings } from '@/features/budgets-and-periods/domain/budget-period.schema';
import { createUnitOfWork } from '@/features/budgets-and-periods/infrastructure/unit-of-work';
import { createRepositories } from '@/features/outbound-transactions/infrastructure/unit-of-work';

import { createTestDatabase } from './database';

const WHOLE_UNTICKED: SplitSettings = {
  split: 'Whole',
  splitLength: null,
  useSplitNextMonth: false,
};
const TENS_TICKED: SplitSettings = {
  split: 'EveryFewDays',
  splitLength: 10,
  useSplitNextMonth: true,
};

async function setUp() {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  const repositories = createRepositories(database);

  /** Creates the month's period on the 15th of `createdIn`, that same month by default. */
  const create = (
    month: number,
    year: number,
    settings: SplitSettings = WHOLE_UNTICKED,
    createdIn = new Date(year, month - 1, 15, 12),
  ) => {
    const result = createBudgetPeriod(unitOfWork, { month, year, ...settings }, createdIn);
    if (!result.ok) throw new Error(result.error);
    return result.value;
  };
  const catchUp = (now: Date) => catchUpBudgetPeriods(unitOfWork, now);
  const listed = (now: Date) =>
    listBudgetPeriods(repositories, now).map(({ month, year, label }) => [month, year, label]);
  const opened = (month: number, year: number, now: Date) => {
    const { id } = listBudgetPeriods(repositories, now).find(
      (period) => period.month === month && period.year === year,
    )!;
    return getBudgetPeriod(repositories, id, now)!;
  };

  return { database, create, catchUp, listed, opened };
}

const UNTIL_JANUARY_3 = { lateEntriesUntil: '2027-01-03' };

test('December is still open on January 3, beside the new January', async () => {
  const { create, catchUp, listed } = await setUp();
  create(12, 2026);
  const january3 = new Date(2027, 0, 3, 23, 59);

  catchUp(january3);

  expect(listed(january3)).toEqual([
    [1, 2027, 'Current'],
    [12, 2026, UNTIL_JANUARY_3],
  ]);
});

test.each([
  ['on January 4', new Date(2027, 0, 4, 0, 0), '2027-01-04'],
  ['on the first use after January 4', new Date(2027, 0, 20, 9), '2027-01-20'],
])('December closes %s, recording that moment', async (_, now, closedOn) => {
  const { create, catchUp, listed, opened } = await setUp();
  create(12, 2026);
  catchUp(new Date(2027, 0, 3, 23, 59));

  catchUp(now);

  expect(listed(now)).toEqual([
    [1, 2027, 'Current'],
    [12, 2026, 'Closed'],
  ]);
  expect(opened(12, 2026, now)).toMatchObject({ isClosed: true, closedOn });
});

test('nothing is created before the first Budget Period', async () => {
  const { catchUp, listed } = await setUp();
  const now = new Date(2026, 11, 15, 12);

  catchUp(now);

  expect(listed(now)).toEqual([]);
});

test('this month is not added for a user who has only an upcoming period', async () => {
  const { create, catchUp, listed } = await setUp();
  const now = new Date(2026, 11, 15, 12);
  create(1, 2027, TENS_TICKED, now);

  catchUp(now);

  expect(listed(now)).toEqual([[1, 2027, 'Upcoming']]);
});

test('a new month starts whole and unticked after an unticked split', async () => {
  const { create, catchUp, opened } = await setUp();
  create(12, 2026, { ...TENS_TICKED, useSplitNextMonth: false });
  const now = new Date(2027, 0, 1);

  catchUp(now);

  expect(opened(1, 2027, now)).toMatchObject({
    ...WHOLE_UNTICKED,
    startDate: '2027-01-01',
    endDate: '2027-01-31',
    subPeriods: [],
  });
});

test('a ticked split carries over to the new month with its Sub-Periods', async () => {
  const { create, catchUp, opened } = await setUp();
  create(12, 2026, TENS_TICKED);
  const now = new Date(2027, 0, 1);

  catchUp(now);

  const january = opened(1, 2027, now);
  expect(january).toMatchObject(TENS_TICKED);
  expect(january.subPeriods.map(({ startDate, endDate }) => [startDate, endDate])).toEqual([
    ['2027-01-01', '2027-01-10'],
    ['2027-01-11', '2027-01-20'],
    ['2027-01-21', '2027-01-30'],
    ['2027-01-31', '2027-01-31'],
  ]);
});

test('after several months only the current one is created, with the ticked split', async () => {
  const { create, catchUp, listed, opened } = await setUp();
  create(9, 2026, TENS_TICKED);
  // January 2 is within the Late-Entry Days of December, which has no period.
  const now = new Date(2027, 0, 2);

  catchUp(now);

  expect(listed(now)).toEqual([
    [1, 2027, 'Current'],
    [9, 2026, 'Closed'],
  ]);
  expect(opened(1, 2027, now)).toMatchObject(TENS_TICKED);
});

test('every period whose Late-Entry Days are over is closed', async () => {
  const { create, catchUp, listed } = await setUp();
  create(11, 2026);
  create(12, 2026, WHOLE_UNTICKED, new Date(2026, 10, 15));
  const now = new Date(2027, 0, 4);

  catchUp(now);

  expect(listed(now)).toEqual([
    [1, 2027, 'Current'],
    [12, 2026, 'Closed'],
    [11, 2026, 'Closed'],
  ]);
});

test('a month created ahead by hand is not created again', async () => {
  const { create, catchUp, listed } = await setUp();
  create(12, 2026);
  create(1, 2027, TENS_TICKED, new Date(2026, 11, 15));
  const now = new Date(2027, 0, 4);

  catchUp(now);

  expect(listed(now)).toEqual([
    [1, 2027, 'Current'],
    [12, 2026, 'Closed'],
  ]);
});

test('running it a second time changes nothing', async () => {
  const { create, catchUp, listed, opened } = await setUp();
  create(12, 2026, TENS_TICKED);
  const first = new Date(2027, 0, 4, 9);
  catchUp(first);
  const later = new Date(2027, 0, 5, 9);
  const before = [listed(later), opened(12, 2026, later), opened(1, 2027, later)];

  catchUp(later);

  expect([listed(later), opened(12, 2026, later), opened(1, 2027, later)]).toEqual(before);
});

test('a failure partway through saves nothing, and the next run does it all', async () => {
  const { database, create, catchUp, listed } = await setUp();
  create(12, 2026, TENS_TICKED);
  // December is closed and January inserted before January's Sub-Periods are refused.
  database.run(sql`CREATE TRIGGER refuse_sub_periods BEFORE INSERT ON sub_period
    BEGIN SELECT RAISE(ABORT, 'refused'); END`);
  const now = new Date(2027, 0, 4);

  expect(() => catchUp(now)).toThrow();

  expect(listed(now)).toEqual([[12, 2026, UNTIL_JANUARY_3]]);

  database.run(sql`DROP TRIGGER refuse_sub_periods`);
  catchUp(now);

  expect(listed(now)).toEqual([
    [1, 2027, 'Current'],
    [12, 2026, 'Closed'],
  ]);
});
