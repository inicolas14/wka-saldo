import type { BudgetPeriodId } from '@/shared/domain/ids';
import { err, ok, type Result } from '@/shared/lib/result';

import type { BudgetPeriod } from '../domain/budget-period.schema';
import type { Repositories, UnitOfWork } from './ports';

/**
 * Passes the open Budget Period with this id to `change`, in one unit of work. Refuses a closed
 * one without calling `change`, and throws when there is no such period.
 */
export function changeOpenPeriod(
  unitOfWork: UnitOfWork,
  id: BudgetPeriodId,
  change: (period: BudgetPeriod, repositories: Repositories) => void,
): Result<void, 'PeriodClosed'> {
  return unitOfWork.run<void, 'PeriodClosed'>((repositories) => {
    const period = repositories.budgetPeriods.get(id);
    if (!period) throw new Error(`Budget Period ${id} does not exist`);
    if (period.isClosed) return err('PeriodClosed');

    change(period, repositories);
    return ok(undefined);
  });
}
