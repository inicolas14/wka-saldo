import { router } from 'expo-router';

import { OutboundList } from '@/features/outbound-transactions/ui/outbound-list';
import { useOutboundDays } from '@/features/outbound-transactions/ui/use-outbound';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { EmptyState } from '@/shared/ui/empty-state';

export default function TransactionsScreen() {
  const currency = useCurrency();
  const days = useOutboundDays();
  if (!currency) return null;

  const addTransaction = () => router.push('/add-transaction');

  if (days.length === 0) {
    return (
      <EmptyState
        message="Record the money you spend here. Each transaction comes out of a Wallet, or adds to what you owe on a credit card."
        action={{ label: 'Add a transaction', onPress: addTransaction }}
      />
    );
  }

  return (
    <OutboundList
      days={days}
      currency={currency}
      onAdd={addTransaction}
      onOpen={(id) => router.push({ pathname: '/transaction/[id]', params: { id } })}
    />
  );
}
