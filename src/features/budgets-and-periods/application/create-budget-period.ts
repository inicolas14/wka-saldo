import type { BudgetPeriodId } from '@/shared/domain/ids';
import { toTransactionDate } from '@/shared/lib/local-date';
import { err, ok, type Result } from '@/shared/lib/result';

import { creatableMonths, isSameMonth, monthDates } from '../domain/budget-period.rules';
import type { CalendarMonth } from '../domain/budget-period.schema';
import type { UnitOfWork } from './ports';

export type CreateBudgetPeriodError = 'MonthNotAllowed' | 'MonthExists';

/**
 * Adds an open whole-month Budget Period and returns its id. Only the current and the next month
 * at `now` are allowed, each once.
 */
export function createBudgetPeriod(
  unitOfWork: UnitOfWork,
  { month, year }: CalendarMonth,
  now: Date = new Date(),
): Result<BudgetPeriodId, CreateBudgetPeriodError> {
  const allowed = creatableMonths(toTransactionDate(now));
  if (!allowed.some((candidate) => isSameMonth(candidate, { month, year }))) {
    return err('MonthNotAllowed');
  }

  return unitOfWork.run<BudgetPeriodId, CreateBudgetPeriodError>(({ budgetPeriods }) => {
    if (budgetPeriods.monthExists({ month, year })) return err('MonthExists');
    return ok(
      budgetPeriods.insert({
        month,
        year,
        split: 'Whole',
        splitLength: null,
        useSplitNextMonth: false,
        ...monthDates({ month, year }),
      }),
    );
  });
}
