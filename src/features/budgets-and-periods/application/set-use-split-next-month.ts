import type { BudgetPeriodId } from '@/shared/domain/ids';
import { err, ok, type Result } from '@/shared/lib/result';

import type { UnitOfWork } from './ports';

export type SetUseSplitNextMonthError = 'PeriodClosed';

/** Sets or clears "Use this split next month" on an open Budget Period. */
export function setUseSplitNextMonth(
  unitOfWork: UnitOfWork,
  id: BudgetPeriodId,
  useSplitNextMonth: boolean,
): Result<void, SetUseSplitNextMonthError> {
  return unitOfWork.run<void, SetUseSplitNextMonthError>(({ budgetPeriods }) => {
    const period = budgetPeriods.get(id);
    if (!period) throw new Error(`Budget Period ${id} does not exist`);
    if (period.isClosed) return err('PeriodClosed');

    budgetPeriods.updateUseSplitNextMonth(id, useSplitNextMonth);
    return ok(undefined);
  });
}
