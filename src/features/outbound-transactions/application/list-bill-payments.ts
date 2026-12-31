import type { BillId } from '@/shared/domain/ids';
import type { TransactionDate } from '@/shared/domain/transaction-date';

import type { ListedOutbound, Repositories } from './ports';

/** The payments of the Bill that are not voided, newest first: by date, then by id. */
export function listBillPayments(
  { outbound }: Repositories,
  billId: BillId,
): ListedOutbound[] {
  return outbound.listForBill(billId);
}

/** Whether the Bill has any payment, voided ones included. */
export function billHasPayments({ outbound }: Repositories, billId: BillId): boolean {
  return outbound.billHasPayments(billId);
}

/** The dates of the Bill's payments that are not voided. */
export function paymentDates(repositories: Repositories, billId: BillId): TransactionDate[] {
  return listBillPayments(repositories, billId).map((payment) => payment.date);
}
