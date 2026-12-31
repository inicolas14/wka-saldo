import type { UnitOfWork as SharedUnitOfWork } from '@/shared/application/unit-of-work';
import type { BudgetPeriodId } from '@/shared/domain/ids';
import { err, ok, type Result } from '@/shared/lib/result';

import type { BudgetPeriod } from '../domain/budget-period.schema';
import type { Repositories } from './ports';

/**
 * Passes the open Budget Period with this id to `change`, in one unit of work, and returns the
 * refusal `change` returns, if any. Refuses a closed period without calling `change`, and throws
 * when there is no such period.
 */
export function changeOpenPeriod<E = never, R extends Repositories = Repositories>(
  unitOfWork: SharedUnitOfWork<R>,
  id: BudgetPeriodId,
  change: (period: BudgetPeriod, repositories: R) => Result<void, E> | void,
): Result<void, 'PeriodClosed' | E> {
  return unitOfWork.run<void, 'PeriodClosed' | E>((repositories) => {
    const period = repositories.budgetPeriods.get(id);
    if (!period) throw new Error(`Budget Period ${id} does not exist`);
    if (period.isClosed) return err('PeriodClosed');

    return change(period, repositories) ?? ok(undefined);
  });
}
