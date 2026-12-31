import { useDatabase } from '@/providers/database-provider';
import { BudgetPeriodIdSchema, type BudgetPeriodId } from '@/shared/domain/ids';
import type { Database } from '@/shared/infrastructure/db/database';
import { notifyIfSaved, useSavedData } from '@/shared/ui/saved-data';

import { changeSplit } from '../application/change-split';
import { closeBudgetPeriod } from '../application/close-budget-period';
import { createBudgetPeriod } from '../application/create-budget-period';
import { getBudgetPeriod, type OpenedBudgetPeriod } from '../application/get-budget-period';
import { getStartingSplit } from '../application/get-starting-split';
import { listBudgetPeriods, type ListedBudgetPeriod } from '../application/list-budget-periods';
import { listCreatableMonths } from '../application/list-creatable-months';
import type { SplitLockRepositories, SplitLockUnitOfWork } from '../application/ports';
import { setUseSplitNextMonth } from '../application/set-use-split-next-month';
import type { CreatableMonth } from '../domain/budget-period.rules';
import type {
  CalendarMonth,
  CreateBudgetPeriod,
  SplitChoice,
} from '../domain/budget-period.schema';
import { createRepositories, createUnitOfWork } from '../infrastructure/unit-of-work';

/** Every Budget Period, the latest month first. Updates after every save. */
export function useBudgetPeriods(): ListedBudgetPeriod[] {
  const database = useDatabase();
  return useSavedData(() => listBudgetPeriods(createRepositories(database)));
}

/** The current and next month that have no Budget Period yet. Updates after every save. */
export function useCreatableMonths(): CreatableMonth[] {
  const database = useDatabase();
  return useSavedData(() => listCreatableMonths(createRepositories(database)));
}

/**
 * The Budget Period with this id, or null when there is none, read through the repositories that
 * `splitLockRepositories` makes. Updates after every save.
 */
export function useBudgetPeriod(
  id: number,
  splitLockRepositories: (database: Database) => SplitLockRepositories,
): OpenedBudgetPeriod | null {
  const database = useDatabase();
  return useSavedData(() => {
    const periodId = BudgetPeriodIdSchema.safeParse(id);
    return periodId.success
      ? getBudgetPeriod(splitLockRepositories(database), periodId.data)
      : null;
  });
}

/** Returns a function that creates a Budget Period and reloads the screens showing them. */
export function useCreateBudgetPeriod() {
  const database = useDatabase();

  return (input: CreateBudgetPeriod) =>
    notifyIfSaved(createBudgetPeriod(createUnitOfWork(database), input));
}

/** Returns a function that gives the split and tick a new period for a month starts with. */
export function useStartingSplit() {
  const database = useDatabase();

  return (month: CalendarMonth) => getStartingSplit(createRepositories(database), month);
}

/**
 * Returns a function that changes a period's split, in the unit of work that `splitLockUnitOfWork`
 * makes, and reloads the screens showing it.
 */
export function useChangeSplit(splitLockUnitOfWork: (database: Database) => SplitLockUnitOfWork) {
  const database = useDatabase();

  return (id: BudgetPeriodId, choice: SplitChoice) =>
    notifyIfSaved(changeSplit(splitLockUnitOfWork(database), id, choice));
}

/** Returns a function that sets or clears a period's tick and reloads the screens showing it. */
export function useSetUseSplitNextMonth() {
  const database = useDatabase();

  return (id: BudgetPeriodId, useSplitNextMonth: boolean) =>
    notifyIfSaved(setUseSplitNextMonth(createUnitOfWork(database), id, useSplitNextMonth));
}

/** Returns a function that closes a period by hand and reloads the screens showing it. */
export function useCloseBudgetPeriod() {
  const database = useDatabase();

  return (id: BudgetPeriodId) => notifyIfSaved(closeBudgetPeriod(createUnitOfWork(database), id));
}
