import type { TransactionDate } from '@/shared/domain/transaction-date';
import { formatTransactionDate, toLocalMidnight } from '@/shared/lib/local-date';

import type { CalendarMonth, PeriodDates } from '../domain/budget-period.schema';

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

/** The name of the month, such as "December" for 12. */
export function monthName(month: number): string {
  return MONTH_NAMES[month - 1];
}

/** The month as shown to the user, such as "December 2026". */
export function formatMonth({ month, year }: CalendarMonth): string {
  return `${monthName(month)} ${year}`;
}

/** The date without its year, such as "Jan 3". */
export function formatShortDate(date: TransactionDate): string {
  const day = toLocalMidnight(date);
  return `${MONTH_NAMES[day.getMonth()].slice(0, 3)} ${day.getDate()}`;
}

/** The two ends of the dates as `format` shows them, or the one day when they are the same. */
function formatRange(
  { startDate, endDate }: PeriodDates,
  format: (date: TransactionDate) => string,
): string {
  return startDate === endDate ? format(startDate) : `${format(startDate)} to ${format(endDate)}`;
}

/** The days from the first to the last without their year, such as "Dec 1 to Dec 7". */
export function formatShortDays(dates: PeriodDates): string {
  return formatRange(dates, formatShortDate);
}

/** The days from the first to the last, such as "Tue Dec 01 2026 to Mon Dec 07 2026". */
export function formatDays(dates: PeriodDates): string {
  return formatRange(dates, formatTransactionDate);
}

/** A string naming the month, such as "2026-12", for use as a choice value or route parameter. */
export function monthKey({ month, year }: CalendarMonth): string {
  return `${year}-${month}`;
}
