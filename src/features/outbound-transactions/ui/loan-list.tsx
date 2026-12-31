import { FlatList, StyleSheet } from 'react-native';
import { Button, Text, YStack } from 'tamagui';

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
 * A button to add a Loan above each unsettled Loan's name, what is owed, the payments left, the
 * monthly payment and the next due date, followed by each Settled Loan under their own heading, in
 * the order given. Pressing a Loan opens it.
 */
export function LoanList({ loans, currency, onAdd, onOpen }: LoanListProps) {
  const settled = loans.filter((loan) => loan.isSettled);

  return (
    <FlatList
      data={loans.filter((loan) => !loan.isSettled)}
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
      ListFooterComponent={
        settled.length === 0 ? undefined : (
          <YStack>
            <Text role="heading" pt={16} pb={8} fontSize={18} fontWeight="700" color="color">
              Settled
            </Text>
            {settled.map((loan) => (
              <LoanRow
                key={loan.id}
                loan={loan}
                currency={currency}
                onPress={() => onOpen(loan.id)}
              />
            ))}
          </YStack>
        )
      }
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
