import { FlatList, StyleSheet } from 'react-native';
import { Button, YStack } from 'tamagui';

import { formatMonth } from '@/features/budgets-and-periods/ui/month';
import type { Currency } from '@/shared/domain/currency';
import type { BillId } from '@/shared/domain/ids';
import { formatMoney } from '@/shared/domain/money';
import { formatTransactionDate } from '@/shared/lib/local-date';
import { AmountRow } from '@/shared/ui/amount-row';

import type { DatedBill } from '../application/get-bill';

type BillListProps = {
  bills: DatedBill[];
  currency: Currency;
  onAdd: () => void;
  onOpen: (id: BillId) => void;
};

/**
 * A button to add a Bill above each Bill's name, usual amount, whether its current due month is
 * paid and the next due date that isn't, in the order given. Pressing a Bill opens it.
 */
export function BillList({ bills, currency, onAdd, onOpen }: BillListProps) {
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

const styles = StyleSheet.create({
  content: { padding: 16 },
});
