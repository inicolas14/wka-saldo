import { Pressable } from 'react-native';
import { Text, XStack } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import type { WalletId } from '@/shared/domain/ids';
import { SectionCard } from '@/shared/ui/section-card';

import type { WalletGroup } from '../application/list-wallets';
import { WalletBalance } from './wallet-balance';
import { WALLET_TYPE_LABELS } from './wallet-type-labels';

type WalletGroupCardsProps = {
  groups: WalletGroup[];
  currency: Currency;
  onOpen: (id: WalletId) => void;
};

/** A card of Wallets and their balances for each type. Pressing a Wallet opens it. */
export function WalletGroupCards({ groups, currency, onOpen }: WalletGroupCardsProps) {
  return groups.map((group) => (
    <SectionCard key={group.walletType} title={WALLET_TYPE_LABELS[group.walletType].many}>
      {group.wallets.map((wallet) => (
        <Pressable key={wallet.id} accessibilityRole="button" onPress={() => onOpen(wallet.id)}>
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
  ));
}
