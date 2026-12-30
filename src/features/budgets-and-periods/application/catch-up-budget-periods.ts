import { toTransactionDate } from '@/shared/lib/local-date';
import { ok } from '@/shared/lib/result';

import { areLateEntryDaysOver, monthOf, startingSplit } from '../domain/budget-period.rules';
import { addPeriod } from './add-period';
import { closePeriod } from './close-period';
import type { UnitOfWork } from './ports';

/**
 * Closes every open Budget Period whose Late-Entry Days are over at `now`, then adds the period of
 * the month at `now` with its starting split, when that month has none and an earlier month has
 * one. Both happen in one unit of work.
 */
export function catchUpBudgetPeriods(unitOfWork: UnitOfWork, now: Date = new Date()): void {
  const today = toTransactionDate(now);
  const month = monthOf(today);

  unitOfWork.run((repositories) => {
    const { budgetPeriods } = repositories;

    for (const period of budgetPeriods.list()) {
      if (!period.isClosed && areLateEntryDaysOver(period, today)) {
        closePeriod(repositories, period.id, now);
      }
    }

    const previous = budgetPeriods.latestBefore(month);
    if (previous && !budgetPeriods.monthExists(month)) {
      addPeriod(repositories, { ...month, ...startingSplit(previous) });
    }
    return ok(undefined);
  });
}
