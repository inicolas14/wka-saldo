import type { BudgetPeriodId } from '@/shared/domain/ids';
import { toTransactionDate } from '@/shared/lib/local-date';
import { err, ok, type Result } from '@/shared/lib/result';

import { creatableMonths, isSameMonth, isValidSplitLength } from '../domain/budget-period.rules';
import type { CreateBudgetPeriod } from '../domain/budget-period.schema';
import { addPeriod } from './add-period';
import type { UnitOfWork } from './ports';

export type CreateBudgetPeriodError = 'MonthNotAllowed' | 'MonthExists' | 'InvalidSplitLength';

/**
 * Adds an open Budget Period with its Sub-Periods and returns its id. Only the current and the
 * next month at `now` are allowed, each once.
 */
export function createBudgetPeriod(
  unitOfWork: UnitOfWork,
  input: CreateBudgetPeriod,
  now: Date = new Date(),
): Result<BudgetPeriodId, CreateBudgetPeriodError> {
  const { month, year, split, splitLength } = input;
  const allowed = creatableMonths(toTransactionDate(now));
  if (!allowed.some((candidate) => isSameMonth(candidate, { month, year }))) {
    return err('MonthNotAllowed');
  }
  if (!isValidSplitLength({ split, splitLength })) return err('InvalidSplitLength');

  return unitOfWork.run<BudgetPeriodId, CreateBudgetPeriodError>((repositories) => {
    if (repositories.budgetPeriods.monthExists({ month, year })) return err('MonthExists');
    return ok(addPeriod(repositories, input));
  });
}
