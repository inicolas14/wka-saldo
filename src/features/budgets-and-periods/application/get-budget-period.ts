import type { BudgetPeriodId } from '@/shared/domain/ids';
import type { TransactionDate } from '@/shared/domain/transaction-date';
import { toTransactionDate } from '@/shared/lib/local-date';

import { closingRefusal, containsDate } from '../domain/budget-period.rules';
import type {
  BudgetPeriod,
  PeriodDates,
  SplitChoice,
  SubPeriod,
} from '../domain/budget-period.schema';
import { toListed, type ListedBudgetPeriod } from './list-budget-periods';
import type { SplitLockRepositories } from './ports';

export type OpenedSubPeriod = Pick<SubPeriod, 'id'> & PeriodDates & { isToday: boolean };

export type OpenedBudgetPeriod = ListedBudgetPeriod &
  PeriodDates &
  SplitChoice &
  Pick<BudgetPeriod, 'useSplitNextMonth' | 'isClosed'> & {
    /** Whether the split can no longer change because something is tagged to a Sub-Period. */
    isSplitLocked: boolean;
    /** Whether the period can be closed by hand. */
    canClose: boolean;
    /** The day the period was closed, or null while it is open. */
    closedOn: TransactionDate | null;
    subPeriods: OpenedSubPeriod[];
  };

/**
 * The Budget Period with this id and its Sub-Periods in order, or null when there is none. The
 * label, whether it can be closed and the Sub-Period marked as today's are worked out as of `now`.
 */
export function getBudgetPeriod(
  { budgetPeriods, subPeriods, subPeriodTags }: SplitLockRepositories,
  id: BudgetPeriodId,
  now: Date = new Date(),
): OpenedBudgetPeriod | null {
  const period = budgetPeriods.get(id);
  if (!period) return null;

  const today = toTransactionDate(now);
  const { split, splitLength, useSplitNextMonth, isClosed, closedDate, startDate, endDate } =
    period;
  return {
    ...toListed(period, today),
    split,
    splitLength,
    useSplitNextMonth,
    isClosed,
    isSplitLocked: subPeriodTags.anyIn(id),
    canClose: closingRefusal(period, today) === null,
    closedOn: closedDate === null ? null : toTransactionDate(new Date(closedDate)),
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
