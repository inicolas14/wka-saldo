import type { BudgetPeriodId } from '@/shared/domain/ids';
import { toTransactionDate } from '@/shared/lib/local-date';
import { err, type Result } from '@/shared/lib/result';

import { closingRefusal } from '../domain/budget-period.rules';
import { changeOpenPeriod } from './change-open-period';
import { closePeriod } from './close-period';
import type { UnitOfWork } from './ports';

export type CloseBudgetPeriodError = 'PeriodClosed' | 'PeriodNotEnded' | 'LateEntryDaysOver';

/** Closes an open Budget Period by hand, which is allowed only during its Late-Entry Days. */
export function closeBudgetPeriod(
  unitOfWork: UnitOfWork,
  id: BudgetPeriodId,
  now: Date = new Date(),
): Result<void, CloseBudgetPeriodError> {
  return changeOpenPeriod(unitOfWork, id, (period, repositories) => {
    const refusal = closingRefusal(period, toTransactionDate(now));
    if (refusal) return err(refusal);

    closePeriod(repositories, id, now);
  });
}
