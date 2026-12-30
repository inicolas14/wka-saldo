import type { BudgetPeriodId } from '@/shared/domain/ids';
import type { Result } from '@/shared/lib/result';

import { changeOpenPeriod } from './change-open-period';
import type { UnitOfWork } from './ports';

export type SetUseSplitNextMonthError = 'PeriodClosed';

/** Sets or clears "Use this split next month" on an open Budget Period. */
export function setUseSplitNextMonth(
  unitOfWork: UnitOfWork,
  id: BudgetPeriodId,
  useSplitNextMonth: boolean,
): Result<void, SetUseSplitNextMonthError> {
  return changeOpenPeriod(unitOfWork, id, (_, { budgetPeriods }) => {
    budgetPeriods.updateUseSplitNextMonth(id, useSplitNextMonth);
  });
}
