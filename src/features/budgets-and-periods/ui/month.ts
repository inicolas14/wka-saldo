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

/** A string naming the month, such as "2026-12", for use as a choice value or route parameter. */
export function monthKey({ month, year }: CalendarMonth): string {
  return `${year}-${month}`;
}
