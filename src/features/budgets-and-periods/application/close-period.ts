import type { BudgetPeriodId } from '@/shared/domain/ids';

import type { Repositories } from './ports';

/**
 * The closing step: marks an open Budget Period closed, recording `now` as the moment. Call it
 * inside a unit of work.
 */
export function closePeriod(
  { budgetPeriods }: Repositories,
  id: BudgetPeriodId,
  now: Date,
): void {
  budgetPeriods.close(id, now.toISOString());
}
