import { ScrollView } from 'react-native';
import { Button, YStack } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import type { WalletId } from '@/shared/domain/ids';

import type { WalletGroup } from '../application/list-wallets';
import { WalletGroupCards } from './wallet-group-cards';

type WalletListProps = {
  groups: WalletGroup[];
  currency: Currency;
  onOpen: (id: WalletId) => void;
  onAdd: () => void;
  onTransfer: () => void;
  /** Given when there are Archived Wallets to see. */
  onOpenArchived?: () => void;
};

/**
 * A card of Wallets and their balances for each type, followed by a button to add another, when
 * there are two or more one to move money between them, and when given `onOpenArchived` one to
 * see the Archived Wallets.
 */
export function WalletList({
  groups,
  currency,
  onOpen,
  onAdd,
  onTransfer,
  onOpenArchived,
}: WalletListProps) {
  const walletCount = groups.reduce((count, group) => count + group.wallets.length, 0);

  return (
    <ScrollView>
      <YStack gap={16} p={16}>
        <WalletGroupCards groups={groups} currency={currency} onOpen={onOpen} />
        {walletCount >= 2 && (
          <Button accessible onPress={onTransfer}>
            Transfer money
          </Button>
        )}
        <Button onPress={onAdd}>Add a Wallet</Button>
        {onOpenArchived && (
          <Button accessible onPress={onOpenArchived}>
            Archived Wallets
          </Button>
        )}
      </YStack>
    </ScrollView>
  );
}
