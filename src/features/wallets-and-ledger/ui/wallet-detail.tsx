import type { ReactNode } from 'react';
import { FlatList, StyleSheet } from 'react-native';
import { Text, XStack, YStack } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import { formatTransactionDate } from '@/shared/lib/local-date';
import { EmptyState } from '@/shared/ui/empty-state';
import { MoneyText } from '@/shared/ui/money-text';

import type { WalletEntry, WalletWithEntries } from '../application/get-wallet';
import type { SourceType } from '../domain/ledger.schema';
import { WalletBalance } from './wallet-balance';
import { WALLET_TYPE_LABELS } from './wallet-type-labels';

const ENTRY_DESCRIPTIONS: Record<SourceType, string> = {
  WalletOpening: 'Opening Balance',
  Transfer: 'Transfer',
  Inbound: 'Inbound Transaction',
  Outbound: 'Outbound Transaction',
  DebtPayment: 'Debt Payment',
  Void: 'Void',
};

const TRANSFER_DESCRIPTIONS = { to: 'Transfer to', from: 'Transfer from' };

/** What an entry is, naming the other Wallet of a Transfer. */
function describeEntry({ sourceType, counterpart }: WalletEntry): string {
  if (sourceType !== 'Transfer' || !counterpart) return ENTRY_DESCRIPTIONS[sourceType];
  return `${TRANSFER_DESCRIPTIONS[counterpart.flow]} ${counterpart.name}`;
}

type WalletDetailProps = {
  wallet: WalletWithEntries;
  currency: Currency;
  /** Shown under the balance. */
  actions?: ReactNode;
};

/**
 * A Wallet's name, type, whether it is archived, and balance, above its entries in the order
 * given.
 */
export function WalletDetail({ wallet, currency, actions }: WalletDetailProps) {
  return (
    <FlatList
      data={wallet.entries}
      keyExtractor={(entry) => String(entry.id)}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <YStack gap={4} pb={16}>
          <Text role="heading" fontSize={22} fontWeight="700" color="color">
            {wallet.name}
          </Text>
          <Text fontSize={14} color="color-8">
            {WALLET_TYPE_LABELS[wallet.walletType].one}
          </Text>
          {!wallet.isActive && (
            <Text fontSize={14} fontWeight="700" color="color-8">
              Archived
            </Text>
          )}
          <WalletBalance
            walletType={wallet.walletType}
            balance={wallet.balance}
            currency={currency}
            fontSize={28}
            fontWeight="700"
          />
          {actions}
        </YStack>
      }
      ListEmptyComponent={<EmptyState message="No entries yet." />}
      renderItem={({ item }) => <EntryRow entry={item} currency={currency} />}
    />
  );
}

function EntryRow({ entry, currency }: { entry: WalletEntry; currency: Currency }) {
  return (
    <XStack
      py={12}
      gap={12}
      items="center"
      justify="space-between"
      borderTopWidth={1}
      borderColor="border-color">
      <YStack flex={1} gap={2}>
        <Text fontSize={16} color="color">
          {describeEntry(entry)}
        </Text>
        <Text fontSize={14} color="color-8">
          {formatTransactionDate(entry.date)}
        </Text>
      </YStack>
      <MoneyText amount={entry.change} currency={currency} signed fontSize={16} />
    </XStack>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, padding: 16 },
});
