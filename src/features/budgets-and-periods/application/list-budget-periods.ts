import type { BudgetPeriodId } from '@/shared/domain/ids';
import type { TransactionDate } from '@/shared/domain/transaction-date';
import { toTransactionDate } from '@/shared/lib/local-date';

import { periodLabel, type PeriodLabel } from '../domain/budget-period.rules';
import type { BudgetPeriod, CalendarMonth } from '../domain/budget-period.schema';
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
  return budgetPeriods.list().map((period) => toListed(period, today));
}

/** The period's id and month, labeled by its dates as of `today`. */
export function toListed(period: BudgetPeriod, today: TransactionDate): ListedBudgetPeriod {
  const { id, month, year } = period;
  return { id, month, year, label: periodLabel(period, today) };
}
