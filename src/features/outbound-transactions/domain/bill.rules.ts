import { monthOf } from '@/features/budgets-and-periods/domain/budget-period.rules';
import type { CalendarMonth } from '@/features/budgets-and-periods/domain/budget-period.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';
import { dueDateIn } from '@/shared/lib/day-due';

import type { BillSchedule, MonthsBetween } from './bill.schema';

/** The latest day of a month a Bill can be due. */
const LAST_DUE_DAY = 31;

/** Whether this is a day of the month a Bill can be due: a whole number from 1 to 31. */
export function isDueDay(day: number | null): day is number {
  return day !== null && Number.isInteger(day) && day >= 1 && day <= LAST_DUE_DAY;
}

/** The month that many months after this one. */
function addMonths({ month, year }: CalendarMonth, count: number): CalendarMonth {
  const index = year * 12 + (month - 1) + count;
  return { month: (index % 12) + 1, year: Math.floor(index / 12) };
}

/** The first date, on or after `today`, that the Bill is due. */
export function nextDueDate(
  { monthsBetween, dueMonth, dueDay }: BillSchedule,
  today: TransactionDate,
): TransactionDate {
  const current = monthOf(today);
  const monthsAhead =
    dueMonth === null ? 0 : (dueMonth - current.month + 12) % monthsBetween;
  const first = addMonths(current, monthsAhead);
  const date = dueDateIn(first, dueDay);
  return date >= today ? date : dueDateIn(addMonths(first, monthsBetween), dueDay);
}

/**
 * The months, in order, that a Bill can next be due in: as many as lie between its due dates,
 * starting with the first whose due day is not before `today`. Without a due day they start with
 * the month of `today`.
 */
export function nextDueMonths(
  monthsBetween: MonthsBetween,
  dueDay: number | null,
  today: TransactionDate,
): CalendarMonth[] {
  const everyMonth: BillSchedule = {
    monthsBetween: 1,
    dueMonth: null,
    dueDay: dueDay ?? LAST_DUE_DAY,
  };
  const first = monthOf(nextDueDate(everyMonth, today));
  return Array.from({ length: monthsBetween }, (_, index) => addMonths(first, index));
}

/**
 * The months of the year, 1 to 12 in order, that the Bill is due in. Empty for a monthly Bill,
 * which is due in all of them.
 */
export function dueMonthsOfYear({ monthsBetween, dueMonth }: BillSchedule): number[] {
  if (dueMonth === null) return [];
  const first = ((dueMonth - 1) % monthsBetween) + 1;
  return Array.from({ length: 12 / monthsBetween }, (_, index) => first + index * monthsBetween);
}
