import { datedBill, type DatedBill } from './get-bill';
import type { Repositories } from './ports';

/**
 * The active Bills with their next due dates as of `now`, the soonest first and those due the
 * same day by name.
 */
export function listBills({ bills }: Repositories, now: Date = new Date()): DatedBill[] {
  return bills
    .listActive()
    .map((bill) => datedBill(bill, now))
    .sort(
      (first, second) =>
        first.nextDueDate.localeCompare(second.nextDueDate) ||
        first.name.localeCompare(second.name),
    );
}
