import { Pressable, SectionList, StyleSheet } from 'react-native';
import { Button, Text, XStack, YStack } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import { formatMoney } from '@/shared/domain/money';
import type { OutboundId } from '@/shared/domain/ids';
import { formatTransactionDate } from '@/shared/lib/local-date';
import { MoneyText } from '@/shared/ui/money-text';

import type { OutboundDay } from '../application/list-outbound';
import type { ListedOutbound } from '../application/ports';
import { OUTBOUND_TYPE_LABELS } from './outbound-type-labels';

type OutboundListProps = {
  days: OutboundDay[];
  currency: Currency;
  onAdd: () => void;
  onOpen: (id: OutboundId) => void;
};

/**
 * A button to add a transaction above the transactions of each day, under its date, in the order
 * given. Pressing a transaction opens it.
 */
export function OutboundList({ days, currency, onAdd, onOpen }: OutboundListProps) {
  return (
    <SectionList
      sections={days.map(({ date, transactions }) => ({ date, data: transactions }))}
      keyExtractor={(transaction) => String(transaction.id)}
      contentContainerStyle={styles.content}
      stickySectionHeadersEnabled={false}
      ListHeaderComponent={
        <Button accessible onPress={onAdd}>
          Add a transaction
        </Button>
      }
      renderSectionHeader={({ section }) => (
        <Text role="heading" pt={20} pb={8} fontSize={14} fontWeight="700" color="color-8">
          {formatTransactionDate(section.date)}
        </Text>
      )}
      renderItem={({ item }) => (
        <OutboundRow transaction={item} currency={currency} onPress={() => onOpen(item.id)} />
      )}
    />
  );
}

function OutboundRow({
  transaction,
  currency,
  onPress,
}: {
  transaction: ListedOutbound;
  currency: Currency;
  onPress: () => void;
}) {
  const { name, type, walletName, amount } = transaction;
  const typeLabel = OUTBOUND_TYPE_LABELS[type];

  return (
    <Pressable
      testID="transaction"
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${typeLabel}, ${walletName}, ${formatMoney(amount, currency)}`}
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
            {typeLabel} · {walletName}
          </Text>
        </YStack>
        <MoneyText amount={amount} currency={currency} fontSize={16} />
      </XStack>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
});
