import type { BudgetPeriodId } from '@/shared/domain/ids';
import type { TransactionDate } from '@/shared/domain/transaction-date';
import { toTransactionDate } from '@/shared/lib/local-date';

import { periodLabel, type PeriodLabel } from '../domain/budget-period.rules';
import type { BudgetPeriod, CalendarMonth } from '../domain/budget-period.schema';
import type { Repositories } from './ports';

export type ListedBudgetPeriod = CalendarMonth & {
  id: BudgetPeriodId;
  label: PeriodLabel;
};

/**
 * Every Budget Period, open ones before closed ones and each group with the latest month first,
 * labeled as of `now`.
 */
export function listBudgetPeriods(
  { budgetPeriods }: Repositories,
  now: Date = new Date(),
): ListedBudgetPeriod[] {
  const today = toTransactionDate(now);
  return budgetPeriods.list().map((period) => toListed(period, today));
}

/** The period's id and month, labeled as of `today`. */
export function toListed(period: BudgetPeriod, today: TransactionDate): ListedBudgetPeriod {
  const { id, month, year } = period;
  return { id, month, year, label: periodLabel(period, today) };
}
