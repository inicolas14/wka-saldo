import { router, useLocalSearchParams } from 'expo-router';

import { useOutboundNames } from '@/features/outbound-transactions/ui/use-outbound';
import type { WalletEntry } from '@/features/wallets-and-ledger/application/get-wallet';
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
  const outboundNames = useOutboundNames();
  if (!currency) return null;

  if (!wallet) return <EmptyState message="This Wallet couldn't be found." />;

  const linkFor = ({ sourceType, sourceId }: WalletEntry) => {
    const name = sourceType === 'Outbound' ? outboundNames.get(sourceId) : undefined;
    if (name === undefined) return undefined;
    return {
      name,
      onOpen: () => router.push({ pathname: '/transaction/[id]', params: { id: sourceId } }),
    };
  };

  return (
    <WalletDetail
      wallet={wallet}
      currency={currency}
      linkFor={linkFor}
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
