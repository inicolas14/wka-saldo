import type { TransactionDate } from '@/shared/domain/transaction-date';
import { toTransactionDate } from '@/shared/lib/local-date';

import type { BudgetPeriod, CalendarMonth } from './budget-period.schema';

export type PeriodLabel = 'Upcoming' | 'Current';

export type CreatableMonth = CalendarMonth & { when: 'Current' | 'Next' };

/** The month of `today` and the one after it, the only months a period can be created for. */
export function creatableMonths(today: TransactionDate): CreatableMonth[] {
  const [year, month] = today.split('-').map(Number);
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
export function monthDates({
  month,
  year,
}: CalendarMonth): Pick<BudgetPeriod, 'startDate' | 'endDate'> {
  return {
    startDate: toTransactionDate(new Date(year, month - 1, 1)),
    endDate: toTransactionDate(new Date(year, month, 0)),
  };
}

/**
 * `Upcoming` before the period's first day, `Current` from then to its last, and null once it
 * has ended.
 */
export function periodLabel(
  { startDate, endDate }: Pick<BudgetPeriod, 'startDate' | 'endDate'>,
  today: TransactionDate,
): PeriodLabel | null {
  if (today < startDate) return 'Upcoming';
  return today <= endDate ? 'Current' : null;
}
