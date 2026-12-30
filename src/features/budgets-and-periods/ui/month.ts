import type { TransactionDate } from '@/shared/domain/transaction-date';
import { toLocalMidnight } from '@/shared/lib/local-date';

import type { CalendarMonth } from '../domain/budget-period.schema';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** The month as shown to the user, such as "December 2026". */
export function formatMonth({ month, year }: CalendarMonth): string {
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

/** The date without its year, such as "Jan 3". */
export function formatShortDate(date: TransactionDate): string {
  const day = toLocalMidnight(date);
  return `${MONTH_NAMES[day.getMonth()].slice(0, 3)} ${day.getDate()}`;
}

/** A string naming the month, such as "2026-12", for use as a choice value or route parameter. */
export function monthKey({ month, year }: CalendarMonth): string {
  return `${year}-${month}`;
}
