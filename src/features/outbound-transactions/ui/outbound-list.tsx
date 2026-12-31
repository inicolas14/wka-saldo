import type { ReactElement } from 'react';
import { Pressable, SectionList, StyleSheet } from 'react-native';
import { Button, Text, XStack, YStack } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import { formatMoney } from '@/shared/domain/money';
import type { OutboundId } from '@/shared/domain/ids';
import { formatTransactionDate } from '@/shared/lib/local-date';
import { Choice, type ChoiceOption } from '@/shared/ui/choice';
import { MoneyText } from '@/shared/ui/money-text';

import type { OutboundDay } from '../application/list-outbound';
import type { ListedOutbound } from '../application/ports';
import type { RecordableType } from '../domain/outbound.schema';
import { OUTBOUND_TYPE_LABELS, RECORDABLE_TYPES } from './outbound-type-labels';

/** The type the list is narrowed to, or `All`. */
export type TypeFilter = RecordableType | 'All';

const FILTER_OPTIONS: ChoiceOption<TypeFilter>[] = [
  { value: 'All', label: 'All', accessibilityLabel: 'Show all types' },
  ...RECORDABLE_TYPES.map(({ type, label }) => ({
    value: type,
    label,
    accessibilityLabel: `Show ${label}`,
  })),
];

type OutboundListProps = {
  days: OutboundDay[];
  currency: Currency;
  filter: TypeFilter;
  onFilter: (filter: TypeFilter) => void;
  onAdd: () => void;
  onOpenBills: () => void;
  onOpen: (id: OutboundId) => void;
};

/**
 * Buttons to add a transaction and to open the Bills, and a choice of type, above the transactions
 * of each day, under its date, in the order given. With a type filtered and no days, a message says
 * it has none. Pressing a transaction opens it.
 */
export function OutboundList({
  days,
  currency,
  filter,
  onFilter,
  onAdd,
  onOpenBills,
  onOpen,
}: OutboundListProps) {
  return (
    <OutboundDayList
      days={days}
      currency={currency}
      header={
        <YStack gap={12}>
          <Button accessible onPress={onAdd}>
            Add a transaction
          </Button>
          <Button accessible onPress={onOpenBills}>
            Bills
          </Button>
          <Choice options={FILTER_OPTIONS} value={filter} onChange={onFilter} />
        </YStack>
      }
      emptyMessage={
        filter === 'All' ? undefined : `No ${OUTBOUND_TYPE_LABELS[filter]} transactions yet.`
      }
      onOpen={onOpen}
    />
  );
}

type OutboundDayListProps = {
  days: OutboundDay[];
  currency: Currency;
  header: ReactElement;
  /** Shown when there are no days. */
  emptyMessage?: string;
  onOpen: (id: OutboundId) => void;
};

/**
 * The header above the transactions of each day, under its date, in the order given. Pressing a
 * transaction opens it.
 */
export function OutboundDayList({
  days,
  currency,
  header,
  emptyMessage,
  onOpen,
}: OutboundDayListProps) {
  return (
    <SectionList
      sections={days.map(({ date, transactions }) => ({ date, data: transactions }))}
      keyExtractor={(transaction) => String(transaction.id)}
      contentContainerStyle={styles.content}
      stickySectionHeadersEnabled={false}
      ListHeaderComponent={header}
      ListEmptyComponent={
        emptyMessage === undefined ? undefined : (
          <Text pt={20} fontSize={16} text="center" color="color">
            {emptyMessage}
          </Text>
        )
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
