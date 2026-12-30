import { router } from 'expo-router';
import { ScrollView } from 'react-native';
import { YStack } from 'tamagui';

import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { useArchivedWalletGroups } from '@/features/wallets-and-ledger/ui/use-wallets';
import { WalletGroupCards } from '@/features/wallets-and-ledger/ui/wallet-group-cards';
import { EmptyState } from '@/shared/ui/empty-state';

export default function ArchivedWalletsScreen() {
  const currency = useCurrency();
  const groups = useArchivedWalletGroups();
  if (!currency) return null;

  if (groups.length === 0) return <EmptyState message="No Archived Wallets." />;

  return (
    <ScrollView>
      <YStack gap={16} p={16}>
        <WalletGroupCards
          groups={groups}
          currency={currency}
          onOpen={(id) => router.push({ pathname: '/wallet/[id]', params: { id } })}
        />
      </YStack>
    </ScrollView>
  );
}
