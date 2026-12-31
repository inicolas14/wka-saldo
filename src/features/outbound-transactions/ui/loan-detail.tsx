import type { ReactNode } from 'react';
import { FlatList, StyleSheet } from 'react-native';
import { Button, Text, YStack } from 'tamagui';

import { formatMonth } from '@/features/budgets-and-periods/ui/month';
import type { Currency } from '@/shared/domain/currency';
import type { DebtPaymentId } from '@/shared/domain/ids';
import { formatMoney } from '@/shared/domain/money';
import { formatTransactionDate } from '@/shared/lib/local-date';
import { AmountRow } from '@/shared/ui/amount-row';
import { DetailRow } from '@/shared/ui/detail-row';

import type { StandingLoan } from '../application/get-loan';
import type { LoanPayment } from '../application/list-loan-payments';
import { INTEREST_TYPE_LABELS, installmentOfTerm, interestRateLabel } from './loan-labels';

type LoanDetailProps = {
  loan: StandingLoan;
  /** The Loan's payments, newest first. */
  payments: LoanPayment[];
  currency: Currency;
  onPay: () => void;
  onOpenPayment: (id: DebtPaymentId) => void;
  /** Shown under the details. */
  actions?: ReactNode;
};

/**
 * A Loan's name above what is owed, the payments left, the monthly payment, its terms and
 * `actions`, followed by its payments in the order given. An unsettled Loan also shows whether this month's Installment
 * is paid, the next due date and a button to pay it. A Settled one is marked as such, and shows the
 * month only when its Installment is paid. A lender left empty is not shown. Pressing a payment
 * opens it.
 */
export function LoanDetail({
  loan,
  payments,
  currency,
  onPay,
  onOpenPayment,
  actions,
}: LoanDetailProps) {
  const { name, lender, nextDueDate } = loan;

  return (
    <FlatList
      data={payments}
      keyExtractor={(payment) => String(payment.id)}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <YStack gap={12} pb={12}>
          <Text role="heading" fontSize={22} fontWeight="700" color="color">
            {name}
          </Text>
          {lender !== null && <DetailRow label="Lender" value={lender} />}
          <DetailRow label="Owed" value={formatMoney(loan.balance, currency)} />
          <DetailRow label="Payments left" value={String(loan.remainingPayments)} />
          <DetailRow label="Monthly payment" value={formatMoney(loan.monthlyPayment, currency)} />
          {(!loan.isSettled || loan.isMonthPaid) && (
            <DetailRow
              label={formatMonth(loan.currentMonth)}
              value={loan.isMonthPaid ? 'Paid' : 'Not paid'}
            />
          )}
          {nextDueDate === null ? (
            <DetailRow label="Status" value="Settled" />
          ) : (
            <DetailRow label="Next due" value={formatTransactionDate(nextDueDate)} />
          )}
          <DetailRow label="Principal" value={formatMoney(loan.principal, currency)} />
          <DetailRow
            label="Interest rate"
            value={interestRateLabel(loan.interestRate, loan.rateUnit)}
          />
          <DetailRow label="Term" value={`${loan.term} ${loan.term === 1 ? 'month' : 'months'}`} />
          <DetailRow label="Interest type" value={INTEREST_TYPE_LABELS[loan.interestType]} />
          <DetailRow label="Start date" value={formatTransactionDate(loan.startDate)} />
          <DetailRow label="Due day" value={String(loan.dueDay)} />
          {!loan.isSettled && (
            <Button accessible onPress={onPay}>
              Pay this Loan
            </Button>
          )}
          {actions}
          <Text role="heading" pt={8} fontSize={18} fontWeight="700" color="color">
            Payments
          </Text>
        </YStack>
      }
      ListEmptyComponent={
        <Text fontSize={16} color="color">
          No payments yet.
        </Text>
      }
      renderItem={({ item }) => (
        <PaymentRow
          payment={item}
          term={loan.term}
          currency={currency}
          onPress={() => onOpenPayment(item.id)}
        />
      )}
    />
  );
}

function PaymentRow({
  payment,
  term,
  currency,
  onPress,
}: {
  payment: LoanPayment;
  term: number;
  currency: Currency;
  onPress: () => void;
}) {
  const { walletName, amount, installmentNumber } = payment;
  const date = formatTransactionDate(payment.date);
  const which =
    installmentNumber === null
      ? 'Extra payment'
      : `Installment ${installmentOfTerm(installmentNumber, term)}`;

  return (
    <AmountRow
      title={date}
      details={[which, walletName]}
      amount={amount}
      currency={currency}
      accessibilityLabel={`Payment, ${date}, ${which}, ${walletName}, ${formatMoney(amount, currency)}`}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
});
