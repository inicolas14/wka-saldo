import type { BudgetPeriodId } from '@/shared/domain/ids';
import { toTransactionDate } from '@/shared/lib/local-date';

import { periodLabel } from '../domain/budget-period.rules';
import type { BudgetPeriod } from '../domain/budget-period.schema';
import type { ListedBudgetPeriod } from './list-budget-periods';
import type { Repositories } from './ports';

export type OpenedBudgetPeriod = ListedBudgetPeriod &
  Pick<BudgetPeriod, 'startDate' | 'endDate'>;

/** The Budget Period with this id, labeled by its dates as of `now`, or null when there is none. */
export function getBudgetPeriod(
  { budgetPeriods }: Repositories,
  id: BudgetPeriodId,
  now: Date = new Date(),
): OpenedBudgetPeriod | null {
  const period = budgetPeriods.get(id);
  if (!period) return null;

  const { month, year, startDate, endDate } = period;
  const label = periodLabel(period, toTransactionDate(now));
  return { id, month, year, startDate, endDate, label };
}
