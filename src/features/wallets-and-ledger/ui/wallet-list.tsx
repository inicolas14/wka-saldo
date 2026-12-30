import { Pressable, ScrollView } from 'react-native';
import { Button, Text, XStack, YStack } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import type { WalletId } from '@/shared/domain/ids';
import { SectionCard } from '@/shared/ui/section-card';

import type { WalletGroup } from '../application/list-wallets';
import { WalletBalance } from './wallet-balance';
import { WALLET_TYPE_LABELS } from './wallet-type-labels';

type WalletListProps = {
  groups: WalletGroup[];
  currency: Currency;
  onOpen: (id: WalletId) => void;
  onAdd: () => void;
  onTransfer: () => void;
};

/**
 * A card of Wallets and their balances for each type, followed by a button to add another and,
 * when there are two or more, one to move money between them.
 */
export function WalletList({ groups, currency, onOpen, onAdd, onTransfer }: WalletListProps) {
  const walletCount = groups.reduce((count, group) => count + group.wallets.length, 0);

  return (
    <ScrollView>
      <YStack gap={16} p={16}>
        {groups.map((group) => (
          <SectionCard key={group.walletType} title={WALLET_TYPE_LABELS[group.walletType].many}>
            {group.wallets.map((wallet) => (
              <Pressable
                key={wallet.id}
                accessibilityRole="button"
                onPress={() => onOpen(wallet.id)}>
                <XStack minH={48} items="center" justify="space-between" gap={12}>
                  <Text flex={1} fontSize={16} color="color">
                    {wallet.name}
                  </Text>
                  <WalletBalance
                    walletType={group.walletType}
                    balance={wallet.balance}
                    currency={currency}
                    fontSize={16}
                  />
                </XStack>
              </Pressable>
            ))}
          </SectionCard>
        ))}
        {walletCount >= 2 && (
          <Button accessible onPress={onTransfer}>
            Transfer money
          </Button>
        )}
        <Button onPress={onAdd}>Add a Wallet</Button>
      </YStack>
    </ScrollView>
  );
}
