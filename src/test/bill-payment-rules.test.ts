import { coveredDueMonth } from '@/features/outbound-transactions/domain/bill.rules';
import type { BillSchedule } from '@/features/outbound-transactions/domain/bill.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

const date = (text: string) => TransactionDateSchema.parse(text);

const monthly: BillSchedule = { monthsBetween: 1, dueMonth: null, dueDay: 2 };
/** Due in February, May, August and November. */
const quarterly: BillSchedule = { monthsBetween: 3, dueMonth: 2, dueDay: 10 };
/** Due in March and September. */
const halfYearly: BillSchedule = { monthsBetween: 6, dueMonth: 3, dueDay: 10 };
/** Due in March. */
const yearly: BillSchedule = { monthsBetween: 12, dueMonth: 3, dueDay: 10 };

test.each<[BillSchedule, string, string]>([
  // A monthly Bill: always the month of the date, before and after its due day.
  [monthly, '2026-03-01', '2026-3'],
  [monthly, '2026-03-31', '2026-3'],
  // Rent due January 2 and paid on December 30.
  [monthly, '2026-12-30', '2026-12'],
  // Every 3 months: in the month, a month early and a month late.
  [quarterly, '2026-05-25', '2026-5'],
  [quarterly, '2026-04-30', '2026-5'],
  [quarterly, '2026-06-01', '2026-5'],
  // Every 6 months: early, late, and 3 months from both due months.
  [halfYearly, '2026-07-01', '2026-9'],
  [halfYearly, '2026-05-31', '2026-3'],
  [halfYearly, '2026-06-30', '2026-3'],
  [halfYearly, '2026-12-01', '2026-9'],
  // Every year: early, late, and 6 months from both due months.
  [yearly, '2026-02-01', '2026-3'],
  [yearly, '2026-08-01', '2026-3'],
  [yearly, '2026-09-30', '2026-3'],
  [yearly, '2026-10-01', '2027-3'],
  // Across the change of year.
  [quarterly, '2026-12-31', '2026-11'],
  [quarterly, '2027-01-01', '2027-2'],
  [halfYearly, '2027-01-15', '2027-3'],
  [{ monthsBetween: 12, dueMonth: 1, dueDay: 5 }, '2026-12-20', '2027-1'],
  [{ monthsBetween: 12, dueMonth: 12, dueDay: 5 }, '2027-01-20', '2026-12'],
])('a payment for a Bill %o made on %s covers %s', (schedule, paidOn, expected) => {
  const { month, year } = coveredDueMonth(schedule, date(paidOn));

  expect(`${year}-${month}`).toBe(expected);
});
