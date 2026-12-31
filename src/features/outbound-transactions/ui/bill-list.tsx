import { FlatList, Pressable, StyleSheet } from 'react-native';
import { Button, Text, XStack, YStack } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import type { BillId } from '@/shared/domain/ids';
import { formatMoney } from '@/shared/domain/money';
import { formatTransactionDate } from '@/shared/lib/local-date';
import { MoneyText } from '@/shared/ui/money-text';

import type { DatedBill } from '../application/get-bill';

type BillListProps = {
  bills: DatedBill[];
  currency: Currency;
  onAdd: () => void;
  onOpen: (id: BillId) => void;
};

/**
 * A button to add a Bill above each Bill's name, usual amount and next due date, in the order
 * given. Pressing a Bill opens it.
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

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${formatMoney(usualAmount, currency)}, due ${due}`}
      onPress={onPress}>
      <XStack
        minH={48}
        py={12}
        gap={12}
        items="center"
        justify="space-between"
        borderTopWidth={1}
        borderColor="border-color">
        <YStack flex={1} gap={2}>
          <Text fontSize={16} color="color">
            {name}
          </Text>
          <Text fontSize={14} color="color-8">
            Due {due}
          </Text>
        </YStack>
        <MoneyText amount={usualAmount} currency={currency} fontSize={16} />
      </XStack>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
});
