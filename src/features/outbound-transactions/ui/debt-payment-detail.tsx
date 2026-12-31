import type { Currency } from '@/shared/domain/currency';
import { formatMoney } from '@/shared/domain/money';
import { DetailRow } from '@/shared/ui/detail-row';

import type { DebtPaymentDetails } from '../application/get-debt-payment';
import { installmentOfTerm } from './loan-labels';
import { SpendingDetail } from './spending-detail';

type DebtPaymentDetailProps = {
  payment: DebtPaymentDetails;
  currency: Currency;
};

/**
 * A Debt Payment's Loan name above everything recorded about it, with its principal, its interest
 * and charges, and either which Installment it is or that it is an Extra Payment.
 */
export function DebtPaymentDetail({ payment, currency }: DebtPaymentDetailProps) {
  const { principal, interest, isExtra, installmentNumber, term } = payment;

  return (
    <SpendingDetail {...payment} currency={currency}>
      <DetailRow label="Principal" value={formatMoney(principal, currency)} />
      <DetailRow label="Interest and charges" value={formatMoney(interest, currency)} />
      {isExtra && <DetailRow label="Extra payment" value="Yes" />}
      {installmentNumber !== null && (
        <DetailRow label="Installment" value={installmentOfTerm(installmentNumber, term)} />
      )}
    </SpendingDetail>
  );
}
