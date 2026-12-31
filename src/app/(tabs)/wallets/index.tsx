import { router } from 'expo-router';

import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { useArchivedWalletGroups, useWalletGroups } from '@/features/wallets-and-ledger/ui/use-wallets';
import { WalletList } from '@/features/wallets-and-ledger/ui/wallet-list';
import { EmptyState } from '@/shared/ui/empty-state';

export default function WalletsScreen() {
  const currency = useCurrency();
  const groups = useWalletGroups();
  const hasArchived = useArchivedWalletGroups().length > 0;
  if (!currency) return null;

  const addWallet = () => router.push('/add-wallet');
  const openArchived = hasArchived ? () => router.push('/archived-wallets') : undefined;

  if (groups.length === 0) {
    return (
      <EmptyState
        message="A Wallet is a place your money lives or a card you owe money on, such as cash on hand, a bank account, an e-wallet or a credit card. Add one to see its balance here."
        action={{ label: 'Add a Wallet', onPress: addWallet }}
        secondaryActions={openArchived && [{ label: 'Archived Wallets', onPress: openArchived }]}
      />
    );
  }

  return (
    <WalletList
      groups={groups}
      currency={currency}
      onOpen={(id) => router.push({ pathname: '/wallet/[id]', params: { id } })}
      onAdd={addWallet}
      onTransfer={() => router.push('/transfer')}
      onOpenArchived={openArchived}
    />
  );
}
