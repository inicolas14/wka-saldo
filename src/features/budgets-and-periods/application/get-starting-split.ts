import { startingSplit } from '../domain/budget-period.rules';
import type { CalendarMonth, SplitSettings } from '../domain/budget-period.schema';
import type { Repositories } from './ports';

/** The split and tick a new period for this month starts with. */
export function getStartingSplit(
  { budgetPeriods }: Repositories,
  month: CalendarMonth,
): SplitSettings {
  return startingSplit(budgetPeriods.latestBefore(month));
}
