import type { BudgetPeriodId } from '@/shared/domain/ids';
import { err, ok, type Result } from '@/shared/lib/result';

import { isValidSplitLength, subPeriodDates } from '../domain/budget-period.rules';
import type { SplitChoice } from '../domain/budget-period.schema';
import type { UnitOfWork } from './ports';

export type ChangeSplitError = 'InvalidSplitLength' | 'PeriodClosed';

/** Gives an open Budget Period a new split and replaces all its Sub-Periods with those of that split. */
export function changeSplit(
  unitOfWork: UnitOfWork,
  id: BudgetPeriodId,
  choice: SplitChoice,
): Result<void, ChangeSplitError> {
  if (!isValidSplitLength(choice)) return err('InvalidSplitLength');

  return unitOfWork.run<void, ChangeSplitError>(({ budgetPeriods, subPeriods }) => {
    const period = budgetPeriods.get(id);
    if (!period) throw new Error(`Budget Period ${id} does not exist`);
    if (period.isClosed) return err('PeriodClosed');

    budgetPeriods.updateSplit(id, choice);
    subPeriods.deleteAll(id);
    subPeriods.insert(id, subPeriodDates(period, choice));
    return ok(undefined);
  });
}
