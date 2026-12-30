import { ScrollView } from 'react-native';
import { Button, Text, XStack, YStack } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import { MoneyText } from '@/shared/ui/money-text';
import { SectionCard } from '@/shared/ui/section-card';

import type { WalletGroup } from '../application/list-wallets';
import { WALLET_TYPE_LABELS } from './wallet-type-labels';

type WalletListProps = {
  groups: WalletGroup[];
  currency: Currency;
  onAdd: () => void;
};

/** A card of Wallets and their balances for each type, followed by a button to add another. */
export function WalletList({ groups, currency, onAdd }: WalletListProps) {
  return (
    <ScrollView>
      <YStack gap={16} p={16}>
        {groups.map((group) => (
          <SectionCard key={group.walletType} title={WALLET_TYPE_LABELS[group.walletType].many}>
            {group.wallets.map((wallet) => (
              <XStack key={wallet.id} items="center" justify="space-between" gap={12}>
                <Text flex={1} fontSize={16} color="color">
                  {wallet.name}
                </Text>
                <MoneyText amount={wallet.balance} currency={currency} fontSize={16} />
              </XStack>
            ))}
          </SectionCard>
        ))}
        <Button onPress={onAdd}>Add a Wallet</Button>
      </YStack>
    </ScrollView>
  );
}
