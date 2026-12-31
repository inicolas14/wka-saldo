import { closeBudgetPeriod } from '@/features/budgets-and-periods/application/close-budget-period';
import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import { getBudgetPeriod } from '@/features/budgets-and-periods/application/get-budget-period';
import { listBudgetPeriods } from '@/features/budgets-and-periods/application/list-budget-periods';
import { createUnitOfWork } from '@/features/budgets-and-periods/infrastructure/unit-of-work';
import { createRepositories } from '@/features/outbound-transactions/infrastructure/unit-of-work';
import { BudgetPeriodIdSchema } from '@/shared/domain/ids';

import { createTestDatabase } from './database';

/** 15 December 2026, at noon on the phone's clock. */
const DECEMBER_15 = new Date(2026, 11, 15, 12);

async function setUp() {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  const repositories = createRepositories(database);

  /** Creates the month's period, split by week, as of `now`. */
  const create = (month: number, year: number, now = DECEMBER_15) => {
    const result = createBudgetPeriod(
      unitOfWork,
      { month, year, split: 'Weekly', splitLength: null, useSplitNextMonth: false },
      now,
    );
    if (!result.ok) throw new Error(result.error);
    return result.value;
  };
  const december = create(12, 2026);

  const close = (now: Date, id = december) => closeBudgetPeriod(unitOfWork, id, now);
  const opened = (now: Date, id = december) => getBudgetPeriod(repositories, id, now)!;
  const listed = (now: Date) =>
    listBudgetPeriods(repositories, now).map(({ month, year, label }) => [month, year, label]);

  return { create, december, close, opened, listed };
}

const UNTIL_JANUARY_3 = { lateEntriesUntil: '2027-01-03' };

test.each([
  ['the last day of the month', new Date(2026, 11, 31, 23, 59), 'Current', false],
  ['the first Late-Entry Day', new Date(2027, 0, 1, 0, 0), UNTIL_JANUARY_3, true],
  ['the third Late-Entry Day', new Date(2027, 0, 3, 23, 59), UNTIL_JANUARY_3, true],
  ['the day after the Late-Entry Days', new Date(2027, 0, 4, 0, 0), UNTIL_JANUARY_3, false],
])('on %s an open December period is labeled and offers closing by the date', async (
  _,
  now,
  label,
  canClose,
) => {
  const { opened, listed } = await setUp();

  expect(listed(now)).toEqual([[12, 2026, label]]);
  expect(opened(now)).toMatchObject({ label, canClose, closedOn: null });
});

test.each([
  ['the first Late-Entry Day', new Date(2027, 0, 1, 0, 0), '2027-01-01'],
  ['the third Late-Entry Day', new Date(2027, 0, 3, 23, 59), '2027-01-03'],
])('the period can be closed on %s, recording the moment', async (_, now, closedOn) => {
  const { close, opened, listed } = await setUp();

  expect(close(now)).toEqual({ ok: true, value: undefined });

  expect(listed(now)).toEqual([[12, 2026, 'Closed']]);
  expect(opened(now)).toMatchObject({
    label: 'Closed',
    isClosed: true,
    canClose: false,
    closedOn,
    split: 'Weekly',
    startDate: '2026-12-01',
    endDate: '2026-12-31',
  });
  expect(opened(now).subPeriods).toHaveLength(5);
});

test.each([
  ['on the last day of its month', new Date(2026, 11, 31, 23, 59), 'PeriodNotEnded'],
  ['before its month ends', DECEMBER_15, 'PeriodNotEnded'],
  ['after its Late-Entry Days', new Date(2027, 0, 4, 0, 0), 'LateEntryDaysOver'],
])('closing %s is refused and leaves the period open', async (_, now, error) => {
  const { close, opened } = await setUp();

  expect(close(now)).toEqual({ ok: false, error });

  expect(opened(now)).toMatchObject({ isClosed: false, closedOn: null });
});

test('an upcoming period cannot be closed', async () => {
  const { create, close } = await setUp();
  const january = create(1, 2027);

  expect(close(DECEMBER_15, january)).toEqual({ ok: false, error: 'PeriodNotEnded' });
});

test('a closed period cannot be closed again and keeps its closing date', async () => {
  const { close, opened } = await setUp();
  close(new Date(2027, 0, 1));

  expect(close(new Date(2027, 0, 2))).toEqual({ ok: false, error: 'PeriodClosed' });

  expect(opened(new Date(2027, 0, 2)).closedOn).toBe('2027-01-01');
});

test('closing a period that does not exist throws', async () => {
  const { close } = await setUp();

  expect(() => close(new Date(2027, 0, 1), BudgetPeriodIdSchema.parse(99))).toThrow();
});

test('closed periods are listed below the open ones, newest first', async () => {
  const { create, close, listed } = await setUp();
  const january = create(1, 2027);
  close(new Date(2027, 0, 1));
  close(new Date(2027, 1, 1), january);
  const february = new Date(2027, 1, 2);
  create(2, 2027, february);
  create(3, 2027, february);

  expect(listed(february)).toEqual([
    [3, 2027, 'Upcoming'],
    [2, 2027, 'Current'],
    [1, 2027, 'Closed'],
    [12, 2026, 'Closed'],
  ]);
});

test('an older open period is listed above a newer closed one', async () => {
  const { create, close, listed } = await setUp();
  const january = create(1, 2027);
  const february = new Date(2027, 1, 1);
  close(february, january);

  expect(listed(february)).toEqual([
    [12, 2026, { lateEntriesUntil: '2027-01-03' }],
    [1, 2027, 'Closed'],
  ]);
});

test('the Late-Entry Days after a February run into March', async () => {
  const { create, listed } = await setUp();
  create(2, 2028, new Date(2028, 1, 10));

  expect(listed(new Date(2028, 2, 3))[0]).toEqual([2, 2028, { lateEntriesUntil: '2028-03-03' }]);
});
