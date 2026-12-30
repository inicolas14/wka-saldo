import { toTransactionDate } from '@/shared/lib/local-date';

import { creatableMonths, type CreatableMonth } from '../domain/budget-period.rules';
import type { Repositories } from './ports';

/** The current and next month at `now` that have no Budget Period yet. */
export function listCreatableMonths(
  { budgetPeriods }: Repositories,
  now: Date = new Date(),
): CreatableMonth[] {
  return creatableMonths(toTransactionDate(now)).filter(
    (month) => !budgetPeriods.monthExists(month),
  );
}
