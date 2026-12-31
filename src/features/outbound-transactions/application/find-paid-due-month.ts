import type { CalendarMonth } from '@/features/budgets-and-periods/domain/budget-period.schema';
import type { BillId } from '@/shared/domain/ids';
import type { TransactionDate } from '@/shared/domain/transaction-date';

import { billStanding } from '../domain/bill.rules';
import { paymentDates } from './list-bill-payments';
import type { Repositories } from './ports';

/**
 * The due month that a payment made on `paidOn` would cover, when it is already paid. Null when it
 * isn't, or when there is no such Bill.
 */
export function findPaidDueMonth(
  repositories: Repositories,
  billId: BillId,
  paidOn: TransactionDate,
): CalendarMonth | null {
  const bill = repositories.bills.get(billId);
  if (!bill) return null;
  const dates = paymentDates(repositories, billId);
  const { currentDueMonth, isPaid } = billStanding(bill, dates, paidOn);
  return isPaid ? currentDueMonth : null;
}
