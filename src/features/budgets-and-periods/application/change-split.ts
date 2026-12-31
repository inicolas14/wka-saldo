import type { BudgetPeriodId } from '@/shared/domain/ids';
import { err, type Result } from '@/shared/lib/result';

import { isValidSplitLength, subPeriodDates } from '../domain/budget-period.rules';
import type { SplitChoice } from '../domain/budget-period.schema';
import { changeOpenPeriod } from './change-open-period';
import type { SplitLockUnitOfWork } from './ports';

export type ChangeSplitError = 'InvalidSplitLength' | 'PeriodClosed' | 'SplitLocked';

/**
 * Gives an open Budget Period a new split and replaces all its Sub-Periods with those of that split.
 * Refused once anything is tagged to one of its Sub-Periods.
 */
export function changeSplit(
  unitOfWork: SplitLockUnitOfWork,
  id: BudgetPeriodId,
  choice: SplitChoice,
): Result<void, ChangeSplitError> {
  if (!isValidSplitLength(choice)) return err('InvalidSplitLength');

  return changeOpenPeriod(unitOfWork, id, (period, repositories) => {
    const { budgetPeriods, subPeriods, subPeriodTags } = repositories;
    if (subPeriodTags.anyIn(id)) return err('SplitLocked');

    budgetPeriods.updateSplit(id, choice);
    subPeriods.deleteAll(id);
    subPeriods.insert(id, subPeriodDates(period, choice));
  });
}
