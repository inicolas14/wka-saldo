import type { PeriodLabel } from '../domain/budget-period.rules';
import { formatShortDate } from './month';

/** The label as shown to the user, such as "Late entries until Jan 3". */
export function formatPeriodLabel(label: PeriodLabel): string {
  return typeof label === 'string'
    ? label
    : `Late entries until ${formatShortDate(label.lateEntriesUntil)}`;
}
