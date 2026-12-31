import {
  dueMonthsOfYear,
  nextDueDate,
  nextDueMonths,
} from '@/features/outbound-transactions/domain/bill.rules';
import type { BillSchedule } from '@/features/outbound-transactions/domain/bill.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

const date = (text: string) => TransactionDateSchema.parse(text);

const monthly = (dueDay: number): BillSchedule => ({ monthsBetween: 1, dueMonth: null, dueDay });

test.each([
  // Before the due day, on it, and after it.
  [monthly(20), '2026-03-15', '2026-03-20'],
  [monthly(15), '2026-03-15', '2026-03-15'],
  [monthly(14), '2026-03-15', '2026-04-14'],
  // Across the change of year.
  [monthly(5), '2026-12-31', '2027-01-05'],
  // A due day the month is too short for.
  [monthly(31), '2027-02-28', '2027-02-28'],
  [monthly(31), '2028-02-01', '2028-02-29'],
  [monthly(30), '2027-03-31', '2027-04-30'],
])('a monthly Bill %o on %s is next due on %s', (schedule, today, expected) => {
  expect(nextDueDate(schedule, date(today))).toBe(expected);
});

test.each<[BillSchedule, string, string]>([
  // Every 3 months: February, May, August and November.
  [{ monthsBetween: 3, dueMonth: 2, dueDay: 10 }, '2026-11-10', '2026-11-10'],
  [{ monthsBetween: 3, dueMonth: 2, dueDay: 10 }, '2026-11-11', '2027-02-10'],
  [{ monthsBetween: 3, dueMonth: 11, dueDay: 30 }, '2026-12-01', '2027-02-28'],
  // Every 6 months: March and September.
  [{ monthsBetween: 6, dueMonth: 9, dueDay: 1 }, '2026-09-01', '2026-09-01'],
  [{ monthsBetween: 6, dueMonth: 9, dueDay: 1 }, '2026-09-02', '2027-03-01'],
  [{ monthsBetween: 6, dueMonth: 3, dueDay: 31 }, '2026-12-31', '2027-03-31'],
  // Every year.
  [{ monthsBetween: 12, dueMonth: 12, dueDay: 31 }, '2026-12-31', '2026-12-31'],
  [{ monthsBetween: 12, dueMonth: 12, dueDay: 30 }, '2026-12-31', '2027-12-30'],
  [{ monthsBetween: 12, dueMonth: 1, dueDay: 15 }, '2026-12-31', '2027-01-15'],
  [{ monthsBetween: 12, dueMonth: 2, dueDay: 29 }, '2027-03-01', '2028-02-29'],
])('a Bill %o on %s is next due on %s', (schedule, today, expected) => {
  expect(nextDueDate(schedule, date(today))).toBe(expected);
});

test.each([
  // The due day is still ahead this month, so this month is the first that can be next.
  [3, 20, ['2026-12', '2027-1', '2027-2']],
  // It has passed, so next month is.
  [3, 10, ['2027-1', '2027-2', '2027-3']],
  [6, 15, ['2026-12', '2027-1', '2027-2', '2027-3', '2027-4', '2027-5']],
  // With no due day yet, the months start from this one.
  [3, null, ['2026-12', '2027-1', '2027-2']],
] as const)(
  'a Bill repeating every %i months, due on day %s, can next be due in %j',
  (monthsBetween, dueDay, expected) => {
    const months = nextDueMonths(monthsBetween, dueDay, date('2026-12-15'));

    expect(months.map(({ month, year }) => `${year}-${month}`)).toEqual(expected);
  },
);

test('a yearly Bill can next be due in any of the twelve months ahead', () => {
  const months = nextDueMonths(12, 10, date('2026-12-15'));

  expect(months).toHaveLength(12);
  expect(months[0]).toEqual({ month: 1, year: 2027 });
  expect(months[11]).toEqual({ month: 12, year: 2027 });
});

test.each<[BillSchedule, number[]]>([
  [monthly(1), []],
  [{ monthsBetween: 3, dueMonth: 11, dueDay: 1 }, [2, 5, 8, 11]],
  [{ monthsBetween: 6, dueMonth: 6, dueDay: 1 }, [6, 12]],
  [{ monthsBetween: 12, dueMonth: 12, dueDay: 1 }, [12]],
])('a Bill %o is due in the months %j of each year', (schedule, expected) => {
  expect(dueMonthsOfYear(schedule)).toEqual(expected);
});
