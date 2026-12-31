import { FlatList, StyleSheet } from 'react-native';
import { Button, Text, YStack } from 'tamagui';

import { formatMonth } from '@/features/budgets-and-periods/ui/month';
import type { Currency } from '@/shared/domain/currency';
import type { BillId } from '@/shared/domain/ids';
import { formatMoney } from '@/shared/domain/money';
import { formatTransactionDate } from '@/shared/lib/local-date';
import { AmountRow } from '@/shared/ui/amount-row';

import type { DatedBill, StoppedBill } from '../application/get-bill';

type BillListProps = {
  bills: DatedBill[];
  stoppedBills: StoppedBill[];
  currency: Currency;
  onAdd: () => void;
  onOpen: (id: BillId) => void;
};

/**
 * A button to add a Bill above each active Bill's name, usual amount, whether its current due
 * month is paid and the next due date that isn't, followed by the name and usual amount of each
 * Stopped Bill under their own heading, in the order given. Pressing a Bill opens it.
 */
export function BillList({ bills, stoppedBills, currency, onAdd, onOpen }: BillListProps) {
  return (
    <FlatList
      data={bills}
      keyExtractor={(bill) => String(bill.id)}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <YStack pb={16}>
          <Button accessible onPress={onAdd}>
            Add a Bill
          </Button>
        </YStack>
      }
      renderItem={({ item }) => (
        <BillRow bill={item} currency={currency} onPress={() => onOpen(item.id)} />
      )}
      ListFooterComponent={
        stoppedBills.length === 0 ? undefined : (
          <YStack>
            <Text role="heading" pt={16} pb={8} fontSize={18} fontWeight="700" color="color">
              Stopped
            </Text>
            {stoppedBills.map((bill) => (
              <StoppedBillRow
                key={bill.id}
                bill={bill}
                currency={currency}
                onPress={() => onOpen(bill.id)}
              />
            ))}
          </YStack>
        )
      }
    />
  );
}

function BillRow({
  bill,
  currency,
  onPress,
}: {
  bill: DatedBill;
  currency: Currency;
  onPress: () => void;
}) {
  const { name, usualAmount } = bill;
  const due = formatTransactionDate(bill.nextDueDate);
  const standing = `${formatMonth(bill.currentDueMonth)} ${bill.isPaid ? 'paid' : 'not paid'}`;

  return (
    <AmountRow
      title={name}
      details={[standing, `Due ${due}`]}
      amount={usualAmount}
      currency={currency}
      accessibilityLabel={`${name}, ${formatMoney(usualAmount, currency)}, ${standing}, due ${due}`}
      onPress={onPress}
    />
  );
}

function StoppedBillRow({
  bill,
  currency,
  onPress,
}: {
  bill: StoppedBill;
  currency: Currency;
  onPress: () => void;
}) {
  const { name, usualAmount } = bill;

  return (
    <AmountRow
      title={name}
      details={['Stopped']}
      amount={usualAmount}
      currency={currency}
      accessibilityLabel={`${name}, ${formatMoney(usualAmount, currency)}, stopped`}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
});
