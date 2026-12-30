import { useLocalSearchParams } from 'expo-router';

import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { useWallet, useWalletChanges } from '@/features/wallets-and-ledger/ui/use-wallets';
import { WalletActions } from '@/features/wallets-and-ledger/ui/wallet-actions';
import { WalletDetail } from '@/features/wallets-and-ledger/ui/wallet-detail';
import { EmptyState } from '@/shared/ui/empty-state';

export default function WalletScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const currency = useCurrency();
  const wallet = useWallet(Number(id));
  const { rename, archive, restore } = useWalletChanges();
  if (!currency) return null;

  if (!wallet) return <EmptyState message="This Wallet couldn't be found." />;

  return (
    <WalletDetail
      wallet={wallet}
      currency={currency}
      actions={
        <WalletActions
          wallet={wallet}
          onRename={(name) => rename(wallet.id, name)}
          onArchive={() => archive(wallet.id)}
          onRestore={(name) => restore(wallet.id, name)}
        />
      }
    />
  );
}
