import type { BudgetPeriodId } from '@/shared/domain/ids';
import { toTransactionDate } from '@/shared/lib/local-date';

import { periodLabel, type PeriodLabel } from '../domain/budget-period.rules';
import type { CalendarMonth } from '../domain/budget-period.schema';
import type { Repositories } from './ports';

export type ListedBudgetPeriod = CalendarMonth & {
  id: BudgetPeriodId;
  label: PeriodLabel | null;
};

/** Every Budget Period, the latest month first, labeled by its dates as of `now`. */
export function listBudgetPeriods(
  { budgetPeriods }: Repositories,
  now: Date = new Date(),
): ListedBudgetPeriod[] {
  const today = toTransactionDate(now);
  return budgetPeriods.list().map((period) => ({
    id: period.id,
    month: period.month,
    year: period.year,
    label: periodLabel(period, today),
  }));
}
