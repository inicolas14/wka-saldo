import type { MonthsBetween } from '../domain/bill.schema';

/** How often a Bill repeats, as shown to the user. */
export const BILL_REPEAT_LABELS: Record<MonthsBetween, string> = {
  1: 'Every month',
  3: 'Every 3 months',
  6: 'Every 6 months',
  12: 'Every year',
};
