import type { BudgetPeriodId } from '@/shared/domain/ids';
import { err, type Result } from '@/shared/lib/result';

import { isValidSplitLength, subPeriodDates } from '../domain/budget-period.rules';
import type { SplitChoice } from '../domain/budget-period.schema';
import { changeOpenPeriod } from './change-open-period';
import type { UnitOfWork } from './ports';

export type ChangeSplitError = 'InvalidSplitLength' | 'PeriodClosed';

/** Gives an open Budget Period a new split and replaces all its Sub-Periods with those of that split. */
export function changeSplit(
  unitOfWork: UnitOfWork,
  id: BudgetPeriodId,
  choice: SplitChoice,
): Result<void, ChangeSplitError> {
  if (!isValidSplitLength(choice)) return err('InvalidSplitLength');

  return changeOpenPeriod(unitOfWork, id, (period, { budgetPeriods, subPeriods }) => {
    budgetPeriods.updateSplit(id, choice);
    subPeriods.deleteAll(id);
    subPeriods.insert(id, subPeriodDates(period, choice));
  });
}
