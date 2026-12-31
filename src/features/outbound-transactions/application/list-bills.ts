import { datedBill, stoppedBill, type DatedBill, type StoppedBill } from './get-bill';
import type { Repositories } from './ports';

/**
 * The active Bills with where their payments leave them as of `now`, the soonest next due date
 * first and those due the same day by name.
 */
export function listBills(repositories: Repositories, now: Date = new Date()): DatedBill[] {
  return repositories.bills
    .listActive()
    .map((bill) => datedBill(repositories, bill, now))
    .sort(
      (first, second) =>
        first.nextDueDate.localeCompare(second.nextDueDate) ||
        first.name.localeCompare(second.name),
    );
}

/** The Stopped Bills, by name. */
export function listStoppedBills({ bills }: Repositories): StoppedBill[] {
  return bills
    .listStopped()
    .map(stoppedBill)
    .sort((first, second) => first.name.localeCompare(second.name));
}
