import { FlatList, StyleSheet } from 'react-native';
import { Button, YStack } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import type { LoanId } from '@/shared/domain/ids';
import { formatMoney } from '@/shared/domain/money';
import { formatTransactionDate } from '@/shared/lib/local-date';
import { AmountRow } from '@/shared/ui/amount-row';

import type { StandingLoan } from '../application/get-loan';
import { paymentsLeftLabel } from './loan-labels';

type LoanListProps = {
  loans: StandingLoan[];
  currency: Currency;
  onAdd: () => void;
  onOpen: (id: LoanId) => void;
};

/**
 * A button to add a Loan above each Loan's name, what is owed, the payments left, the monthly
 * payment and the next due date, in the order given. A Settled Loan is marked as such in their
 * place. Pressing a Loan opens it.
 */
export function LoanList({ loans, currency, onAdd, onOpen }: LoanListProps) {
  return (
    <FlatList
      data={loans}
      keyExtractor={(loan) => String(loan.id)}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <YStack pb={16}>
          <Button accessible onPress={onAdd}>
            Add a Loan
          </Button>
        </YStack>
      }
      renderItem={({ item }) => (
        <LoanRow loan={item} currency={currency} onPress={() => onOpen(item.id)} />
      )}
    />
  );
}

function LoanRow({
  loan,
  currency,
  onPress,
}: {
  loan: StandingLoan;
  currency: Currency;
  onPress: () => void;
}) {
  const { name, balance, nextDueDate } = loan;
  const left = paymentsLeftLabel(loan.remainingPayments);
  const monthly = `${formatMoney(loan.monthlyPayment, currency)} a month`;
  const due = nextDueDate && formatTransactionDate(nextDueDate);
  const owed = `${formatMoney(balance, currency)} owed`;

  return (
    <AmountRow
      title={name}
      details={due === null ? ['Settled'] : [left, monthly, `Due ${due}`]}
      amount={balance}
      currency={currency}
      accessibilityLabel={
        due === null
          ? `${name}, ${owed}, settled`
          : `${name}, ${owed}, ${left}, ${monthly}, due ${due}`
      }
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
});
