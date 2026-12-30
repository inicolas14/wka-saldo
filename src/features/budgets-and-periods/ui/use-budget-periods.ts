import { useDatabase } from '@/providers/database-provider';
import { BudgetPeriodIdSchema } from '@/shared/domain/ids';
import { notifyIfSaved, useSavedData } from '@/shared/ui/saved-data';

import { createBudgetPeriod } from '../application/create-budget-period';
import { getBudgetPeriod, type OpenedBudgetPeriod } from '../application/get-budget-period';
import { listBudgetPeriods, type ListedBudgetPeriod } from '../application/list-budget-periods';
import { listCreatableMonths } from '../application/list-creatable-months';
import type { CreatableMonth } from '../domain/budget-period.rules';
import type { CreateBudgetPeriod } from '../domain/budget-period.schema';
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

/** The Budget Period with this id, or null when there is none. Updates after every save. */
export function useBudgetPeriod(id: number): OpenedBudgetPeriod | null {
  const database = useDatabase();
  return useSavedData(() => {
    const periodId = BudgetPeriodIdSchema.safeParse(id);
    return periodId.success
      ? getBudgetPeriod(createRepositories(database), periodId.data)
      : null;
  });
}

/** Returns a function that creates a Budget Period and reloads the screens showing them. */
export function useCreateBudgetPeriod() {
  const database = useDatabase();

  return (input: CreateBudgetPeriod) =>
    notifyIfSaved(createBudgetPeriod(createUnitOfWork(database), input));
}
