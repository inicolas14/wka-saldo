import type { BillId } from '@/shared/domain/ids';
import type { TransactionDate } from '@/shared/domain/transaction-date';
import { toTransactionDate } from '@/shared/lib/local-date';

import { nextDueDate } from '../domain/bill.rules';
import type { Bill } from '../domain/bill.schema';
import type { Repositories } from './ports';

export type DatedBill = Bill & {
  /** The first date, today or later, that the Bill is due. */
  nextDueDate: TransactionDate;
};

/** The Bill with its next due date as of `now`. */
export function datedBill(bill: Bill, now: Date): DatedBill {
  return { ...bill, nextDueDate: nextDueDate(bill, toTransactionDate(now)) };
}

/** The Bill with this id, or null when there is none. `now` decides its next due date. */
export function getBill(
  { bills }: Repositories,
  id: BillId,
  now: Date = new Date(),
): DatedBill | null {
  const bill = bills.get(id);
  return bill && datedBill(bill, now);
}
