import { createBudgetPeriod } from '@/features/budgets-and-periods/application/create-budget-period';
import { getStartingSplit } from '@/features/budgets-and-periods/application/get-starting-split';
import type {
  CalendarMonth,
  SplitSettings,
} from '@/features/budgets-and-periods/domain/budget-period.schema';
import {
  createRepositories,
  createUnitOfWork,
} from '@/features/budgets-and-periods/infrastructure/unit-of-work';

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
const WEEKLY_TICKED: SplitSettings = {
  split: 'Weekly',
  splitLength: null,
  useSplitNextMonth: true,
};
const DAILY_UNTICKED: SplitSettings = {
  split: 'Daily',
  splitLength: null,
  useSplitNextMonth: false,
};

async function setUp() {
  const database = await createTestDatabase();
  const unitOfWork = createUnitOfWork(database);
  const repositories = createRepositories(database);

  /** Creates the month's period on the 1st of that month. */
  const create = (month: number, year: number, settings: SplitSettings) => {
    const result = createBudgetPeriod(
      unitOfWork,
      { month, year, ...settings },
      new Date(year, month - 1, 1),
    );
    if (!result.ok) throw new Error(result.error);
  };
  const startingFor = (month: CalendarMonth) => getStartingSplit(repositories, month);

  return { create, startingFor };
}

test('the first Budget Period starts whole and unticked', async () => {
  const { startingFor } = await setUp();

  expect(startingFor({ month: 12, year: 2026 })).toEqual(WHOLE_UNTICKED);
});

test.each([
  ['every 10 days', TENS_TICKED],
  ['weekly', WEEKLY_TICKED],
])('a ticked %s split is carried to the next month', async (_, settings) => {
  const { create, startingFor } = await setUp();
  create(12, 2026, settings);

  expect(startingFor({ month: 1, year: 2027 })).toEqual(settings);
});

test('a split without the tick is not carried to the next month', async () => {
  const { create, startingFor } = await setUp();
  create(12, 2026, DAILY_UNTICKED);

  expect(startingFor({ month: 1, year: 2027 })).toEqual(WHOLE_UNTICKED);
});

test('a ticked split is carried across a gap of several months', async () => {
  const { create, startingFor } = await setUp();
  create(9, 2026, TENS_TICKED);

  expect(startingFor({ month: 1, year: 2027 })).toEqual(TENS_TICKED);
});

test('only the most recent earlier period decides the starting split', async () => {
  const { create, startingFor } = await setUp();
  create(10, 2026, TENS_TICKED);
  create(11, 2026, DAILY_UNTICKED);

  expect(startingFor({ month: 1, year: 2027 })).toEqual(WHOLE_UNTICKED);
});

test('a later period does not decide the starting split', async () => {
  const { create, startingFor } = await setUp();
  create(10, 2026, TENS_TICKED);
  create(1, 2027, DAILY_UNTICKED);

  expect(startingFor({ month: 12, year: 2026 })).toEqual(TENS_TICKED);
});
