import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import { getBudgetPeriod } from '@/features/budgets-and-periods/application/get-budget-period';
import { setUseSplitNextMonth } from '@/features/budgets-and-periods/application/set-use-split-next-month';
import { createUnitOfWork } from '@/features/budgets-and-periods/infrastructure/unit-of-work';
import { createRepositories } from '@/features/outbound-transactions/infrastructure/unit-of-work';

import { closePeriods } from './close-periods';
import { createTestDatabase } from './database';

/** 15 December 2026, at noon on the phone's clock. */
const NOW = new Date(2026, 11, 15, 12);

/** A database with one weekly December 2026 period. */
async function setUp() {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  const repositories = createRepositories(database);

  const created = createBudgetPeriod(
    unitOfWork,
    { month: 12, year: 2026, split: 'Weekly', splitLength: null, useSplitNextMonth: false },
    NOW,
  );
  if (!created.ok) throw new Error(created.error);
  const id = created.value;

  const tick = (value: boolean) => setUseSplitNextMonth(unitOfWork, id, value);
  const opened = () => getBudgetPeriod(repositories, id, NOW)!;

  return { database, tick, opened };
}

test('the tick can be set and cleared while the period is open', async () => {
  const { tick, opened } = await setUp();
  expect(opened().useSplitNextMonth).toBe(false);

  expect(tick(true)).toEqual({ ok: true, value: undefined });
  expect(opened().useSplitNextMonth).toBe(true);

  expect(tick(false)).toEqual({ ok: true, value: undefined });
  expect(opened().useSplitNextMonth).toBe(false);
});

test('the tick of a closed period cannot be changed', async () => {
  const { database, tick, opened } = await setUp();
  closePeriods(database);

  expect(tick(true)).toEqual({ ok: false, error: 'PeriodClosed' });

  expect(opened()).toMatchObject({ useSplitNextMonth: false, isClosed: true });
});
