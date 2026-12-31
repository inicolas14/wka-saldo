import type { TransactionDate } from '@/shared/domain/transaction-date';

import { toTransactionDate } from './local-date';

/**
 * The date a due day falls on in a month: that day, or the month's last day when the month is
 * shorter. `month` is 1 for January to 12 for December, and `dueDay` is from 1 to 31.
 */
export function dueDateIn(
  { year, month }: { year: number; month: number },
  dueDay: number,
): TransactionDate {
  const lastDay = new Date(year, month, 0).getDate();
  return toTransactionDate(new Date(year, month - 1, Math.min(dueDay, lastDay)));
}
