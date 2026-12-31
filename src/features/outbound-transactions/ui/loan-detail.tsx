import { ScrollView, StyleSheet } from 'react-native';
import { Text, YStack } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import { formatMoney } from '@/shared/domain/money';
import { formatTransactionDate } from '@/shared/lib/local-date';
import { DetailRow } from '@/shared/ui/detail-row';

import type { StandingLoan } from '../application/get-loan';
import { INTEREST_TYPE_LABELS, interestRateLabel } from './loan-labels';

/**
 * A Loan's name above what is owed, the payments left, the monthly payment, the next due date and
 * its terms. A lender left empty is not shown, and a Settled Loan is marked as such in place of a
 * due date.
 */
export function LoanDetail({ loan, currency }: { loan: StandingLoan; currency: Currency }) {
  const { name, lender, nextDueDate } = loan;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <YStack gap={12}>
        <Text role="heading" fontSize={22} fontWeight="700" color="color">
          {name}
        </Text>
        {lender !== null && <DetailRow label="Lender" value={lender} />}
        <DetailRow label="Owed" value={formatMoney(loan.balance, currency)} />
        <DetailRow label="Payments left" value={String(loan.remainingPayments)} />
        <DetailRow label="Monthly payment" value={formatMoney(loan.monthlyPayment, currency)} />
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
      </YStack>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
});
