import type { BudgetPeriodId } from '@/shared/domain/ids';
import { toTransactionDate } from '@/shared/lib/local-date';

import type { PeriodDates } from '../domain/budget-period.schema';
import { toListed, type ListedBudgetPeriod } from './list-budget-periods';
import type { Repositories } from './ports';

export type OpenedBudgetPeriod = ListedBudgetPeriod & PeriodDates;

/** The Budget Period with this id, labeled by its dates as of `now`, or null when there is none. */
export function getBudgetPeriod(
  { budgetPeriods }: Repositories,
  id: BudgetPeriodId,
  now: Date = new Date(),
): OpenedBudgetPeriod | null {
  const period = budgetPeriods.get(id);
  if (!period) return null;

  const { startDate, endDate } = period;
  return { ...toListed(period, toTransactionDate(now)), startDate, endDate };
}
