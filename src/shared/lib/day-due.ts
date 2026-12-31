import type { TransactionDate } from '@/shared/domain/transaction-date';

import { toTransactionDate } from './local-date';

/** A month of a year. `month` is 1 for January to 12 for December. */
type Month = { year: number; month: number };

/** The latest day of a month something can be due. */
export const LAST_DUE_DAY = 31;

/** Whether this is a day of the month something can be due: a whole number from 1 to 31. */
export function isDueDay(day: number | null): day is number {
  return day !== null && Number.isInteger(day) && day >= 1 && day <= LAST_DUE_DAY;
}

/** The month that many months after this one. */
export function addMonths({ year, month }: Month, count: number): Month {
  const index = year * 12 + (month - 1) + count;
  return { month: (index % 12) + 1, year: Math.floor(index / 12) };
}

/**
 * The date a due day falls on in a month: that day, or the month's last day when the month is
 * shorter. `dueDay` is from 1 to 31.
 */
export function dueDateIn({ year, month }: Month, dueDay: number): TransactionDate {
  const lastDay = new Date(year, month, 0).getDate();
  return toTransactionDate(new Date(year, month - 1, Math.min(dueDay, lastDay)));
}
