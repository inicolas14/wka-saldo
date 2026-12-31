import type { BudgetPeriodId } from '@/shared/domain/ids';

import { monthDates, subPeriodDates } from '../domain/budget-period.rules';
import type { CreateBudgetPeriod } from '../domain/budget-period.schema';
import type { Repositories } from './ports';

/**
 * The adding step: saves an open Budget Period for the month with its Sub-Periods and returns its
 * id. Call it inside a unit of work, for a month that has no period.
 */
export function addPeriod(
  { budgetPeriods, subPeriods }: Repositories,
  { month, year, split, splitLength, useSplitNextMonth }: CreateBudgetPeriod,
): BudgetPeriodId {
  const id = budgetPeriods.insert({
    month,
    year,
    split,
    splitLength,
    useSplitNextMonth,
    ...monthDates({ month, year }),
  });
  subPeriods.insert(id, subPeriodDates({ month, year }, { split, splitLength }));
  return id;
}
