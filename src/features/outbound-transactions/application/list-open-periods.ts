import type { TaggablePeriod } from '../domain/tagging.rules';
import type { Repositories } from './ports';

/**
 * The Budget Periods a transaction can be tagged to, the latest month first, each with its
 * Sub-Periods.
 */
export function listOpenPeriods({ budgetPeriods, subPeriods }: Repositories): TaggablePeriod[] {
  return budgetPeriods
    .list()
    .filter((period) => !period.isClosed)
    .map((period) => ({ ...period, subPeriods: subPeriods.list(period.id) }));
}
