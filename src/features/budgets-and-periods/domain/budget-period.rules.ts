import type { TransactionDate } from '@/shared/domain/transaction-date';
import { toLocalMidnight, toTransactionDate } from '@/shared/lib/local-date';

import {
  SPLIT_LENGTH_MAX,
  SPLIT_LENGTH_MIN,
  type BudgetPeriod,
  type CalendarMonth,
  type PeriodDates,
  type SplitChoice,
  type SplitSettings,
} from './budget-period.schema';

/** How many days after its last day a period still takes late entries. */
const LATE_ENTRY_DAYS = 3;

export type PeriodLabel =
  | 'Closed'
  | 'Upcoming'
  | 'Current'
  | { lateEntriesUntil: TransactionDate };

export type CreatableMonth = CalendarMonth & { when: 'Current' | 'Next' };

/** The calendar month this date is in. */
export function monthOf(date: TransactionDate): CalendarMonth {
  const day = toLocalMidnight(date);
  return { month: day.getMonth() + 1, year: day.getFullYear() };
}

/** The month of `today` and the one after it, the only months a period can be created for. */
export function creatableMonths(today: TransactionDate): CreatableMonth[] {
  const { month, year } = monthOf(today);
  const next = month === 12 ? { month: 1, year: year + 1 } : { month: month + 1, year };
  return [
    { month, year, when: 'Current' },
    { ...next, when: 'Next' },
  ];
}

export function isSameMonth(first: CalendarMonth, second: CalendarMonth): boolean {
  return first.month === second.month && first.year === second.year;
}

/** The first and last day of the month. */
export function monthDates({ month, year }: CalendarMonth): PeriodDates {
  return {
    startDate: toTransactionDate(new Date(year, month - 1, 1)),
    endDate: toTransactionDate(new Date(year, month, 0)),
  };
}

/**
 * The split a new period starts with, given the most recent period before it, or null when there
 * is none. A ticked period's split, length and tick are copied; otherwise it is whole and
 * unticked.
 */
export function startingSplit(previous: SplitSettings | null): SplitSettings {
  if (!previous?.useSplitNextMonth) {
    return { split: 'Whole', splitLength: null, useSplitNextMonth: false };
  }
  const { split, splitLength, useSplitNextMonth } = previous;
  return { split, splitLength, useSplitNextMonth };
}

/**
 * Whether the length fits the split: a whole number from 2 to 15 for every few days, and null
 * for any other split.
 */
export function isValidSplitLength({ split, splitLength }: SplitChoice): boolean {
  if (split !== 'EveryFewDays') return splitLength === null;
  return (
    splitLength !== null &&
    Number.isInteger(splitLength) &&
    splitLength >= SPLIT_LENGTH_MIN &&
    splitLength <= SPLIT_LENGTH_MAX
  );
}

/** The days in a full block of this split, or null when the month isn't divided. */
function blockLength({ split, splitLength }: SplitChoice): number | null {
  switch (split) {
    case 'Whole':
      return null;
    case 'Weekly':
      return 7;
    case 'Daily':
      return 1;
    case 'EveryFewDays':
      return splitLength;
  }
}

/**
 * The first and last day of each of the month's blocks, in order. Blocks are counted from the
 * 1st and the last one ends on the last day of the month. A whole month has none.
 */
export function subPeriodDates({ month, year }: CalendarMonth, choice: SplitChoice): PeriodDates[] {
  const length = blockLength(choice);
  if (length === null) return [];

  const lastDay = new Date(year, month, 0).getDate();
  const blocks: PeriodDates[] = [];
  for (let day = 1; day <= lastDay; day += length) {
    blocks.push({
      startDate: toTransactionDate(new Date(year, month - 1, day)),
      endDate: toTransactionDate(new Date(year, month - 1, Math.min(day + length - 1, lastDay))),
    });
  }
  return blocks;
}

/** Whether `date` is one of the days from the first to the last. */
export function containsDate({ startDate, endDate }: PeriodDates, date: TransactionDate): boolean {
  return startDate <= date && date <= endDate;
}

/** The last of the Late-Entry Days that follow the period's last day. */
export function lastLateEntryDay({ endDate }: PeriodDates): TransactionDate {
  const date = toLocalMidnight(endDate);
  date.setDate(date.getDate() + LATE_ENTRY_DAYS);
  return toTransactionDate(date);
}

/** Whether `today` is past the period's last Late-Entry Day. */
export function areLateEntryDaysOver(period: PeriodDates, today: TransactionDate): boolean {
  return today > lastLateEntryDay(period);
}

export type ClosingRefusal = 'PeriodClosed' | 'PeriodNotEnded' | 'LateEntryDaysOver';

/**
 * Why a period can't be closed by hand on `today`, or null when it is open and `today` is one of
 * its Late-Entry Days.
 */
export function closingRefusal(
  period: PeriodDates & Pick<BudgetPeriod, 'isClosed'>,
  today: TransactionDate,
): ClosingRefusal | null {
  if (period.isClosed) return 'PeriodClosed';
  if (today <= period.endDate) return 'PeriodNotEnded';
  return areLateEntryDaysOver(period, today) ? 'LateEntryDaysOver' : null;
}

/**
 * `Closed` once the period is closed. While open: `Upcoming` before its first day, `Current`
 * from then to its last, and after that its last Late-Entry Day.
 */
export function periodLabel(
  period: PeriodDates & Pick<BudgetPeriod, 'isClosed'>,
  today: TransactionDate,
): PeriodLabel {
  if (period.isClosed) return 'Closed';
  if (today < period.startDate) return 'Upcoming';
  if (today <= period.endDate) return 'Current';
  return { lateEntriesUntil: lastLateEntryDay(period) };
}
