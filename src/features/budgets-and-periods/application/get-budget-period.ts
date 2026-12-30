import type { BudgetPeriodId } from '@/shared/domain/ids';
import { toTransactionDate } from '@/shared/lib/local-date';

import { containsDate } from '../domain/budget-period.rules';
import type {
  BudgetPeriod,
  PeriodDates,
  SplitChoice,
  SubPeriod,
} from '../domain/budget-period.schema';
import { toListed, type ListedBudgetPeriod } from './list-budget-periods';
import type { Repositories } from './ports';

export type OpenedSubPeriod = Pick<SubPeriod, 'id'> & PeriodDates & { isToday: boolean };

export type OpenedBudgetPeriod = ListedBudgetPeriod &
  PeriodDates &
  SplitChoice &
  Pick<BudgetPeriod, 'useSplitNextMonth' | 'isClosed'> & { subPeriods: OpenedSubPeriod[] };

/**
 * The Budget Period with this id and its Sub-Periods in order, or null when there is none. The
 * label and the Sub-Period marked as today's are worked out as of `now`.
 */
export function getBudgetPeriod(
  { budgetPeriods, subPeriods }: Repositories,
  id: BudgetPeriodId,
  now: Date = new Date(),
): OpenedBudgetPeriod | null {
  const period = budgetPeriods.get(id);
  if (!period) return null;

  const today = toTransactionDate(now);
  const { split, splitLength, useSplitNextMonth, isClosed, startDate, endDate } = period;
  return {
    ...toListed(period, today),
    split,
    splitLength,
    useSplitNextMonth,
    isClosed,
    startDate,
    endDate,
    subPeriods: subPeriods.list(id).map(({ id, startDate, endDate }) => ({
      id,
      startDate,
      endDate,
      isToday: containsDate({ startDate, endDate }, today),
    })),
  };
}
