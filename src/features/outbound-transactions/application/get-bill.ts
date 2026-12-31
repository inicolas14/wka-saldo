import type { BillId } from '@/shared/domain/ids';
import { toTransactionDate } from '@/shared/lib/local-date';

import { billStanding, type BillStanding } from '../domain/bill.rules';
import type { Bill } from '../domain/bill.schema';
import { paymentDates } from './list-bill-payments';
import type { Repositories } from './ports';

/**
 * An active Bill with whether its current due month is paid and the next due date that isn't.
 */
export type DatedBill = Bill & BillStanding & { isActive: true };

/** A Bill that is not active. It has no due date. */
export type StoppedBill = Bill & { isActive: false };

/** The active Bill with where its payments leave it as of `now`. */
export function datedBill(repositories: Repositories, bill: Bill, now: Date): DatedBill {
  const dates = paymentDates(repositories, bill.id);
  return { ...bill, isActive: true, ...billStanding(bill, dates, toTransactionDate(now)) };
}

/** The Bill as a Stopped one. */
export function stoppedBill(bill: Bill): StoppedBill {
  return { ...bill, isActive: false };
}

/** The Bill with this id. Throws when there is none. */
export function requireBill({ bills }: Repositories, id: BillId): Bill {
  const bill = bills.get(id);
  if (!bill) throw new Error(`Bill ${id} does not exist`);
  return bill;
}

/**
 * The Bill with this id, or null when there is none. `now` decides where an active one stands.
 */
export function getBill(
  repositories: Repositories,
  id: BillId,
  now: Date = new Date(),
): DatedBill | StoppedBill | null {
  const bill = repositories.bills.get(id);
  if (!bill) return null;
  return bill.isActive ? datedBill(repositories, bill, now) : stoppedBill(bill);
}
