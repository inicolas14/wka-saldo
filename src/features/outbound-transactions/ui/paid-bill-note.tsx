import { formatMonth } from '@/features/budgets-and-periods/ui/month';
import type { TransactionDate } from '@/shared/domain/transaction-date';
import { WarningText } from '@/shared/ui/form-field';

import type { Bill } from '../domain/bill.schema';
import { usePaidDueMonth } from './use-bills';

type PaidBillNoteProps = {
  bill: Bill;
  /** The date of the payment being entered. */
  paidOn: TransactionDate;
};

/**
 * Says that the Bill is already paid for the due month a payment on this date would cover. Empty
 * when it isn't.
 */
export function PaidBillNote({ bill, paidOn }: PaidBillNoteProps) {
  const paidMonth = usePaidDueMonth(bill.id, paidOn);
  if (!paidMonth) return null;

  return (
    <WarningText
      message={`${bill.name} is already paid for ${formatMonth(paidMonth)}. You can still save this payment.`}
    />
  );
}
