import type { BillId } from '@/shared/domain/ids';
import { toTransactionDate } from '@/shared/lib/local-date';

import { billStanding, type BillStanding } from '../domain/bill.rules';
import type { Bill } from '../domain/bill.schema';
import { paymentDates } from './list-bill-payments';
import type { Repositories } from './ports';

/** A Bill with whether its current due month is paid and the next due date that isn't. */
export type DatedBill = Bill & BillStanding;

/** The Bill with where its payments leave it as of `now`. */
export function datedBill(repositories: Repositories, bill: Bill, now: Date): DatedBill {
  const dates = paymentDates(repositories, bill.id);
  return { ...bill, ...billStanding(bill, dates, toTransactionDate(now)) };
}

/** The Bill with this id, or null when there is none. `now` decides where it stands. */
export function getBill(
  repositories: Repositories,
  id: BillId,
  now: Date = new Date(),
): DatedBill | null {
  const bill = repositories.bills.get(id);
  return bill && datedBill(repositories, bill, now);
}
