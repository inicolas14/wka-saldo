import { router } from 'expo-router';
import { useState } from 'react';

import { OutboundList, type TypeFilter } from '@/features/outbound-transactions/ui/outbound-list';
import { useOutboundDays } from '@/features/outbound-transactions/ui/use-outbound';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { EmptyState } from '@/shared/ui/empty-state';

export default function TransactionsScreen() {
  const currency = useCurrency();
  const [filter, setFilter] = useState<TypeFilter>('All');
  const days = useOutboundDays(filter === 'All' ? undefined : filter);
  if (!currency) return null;

  const addTransaction = () => router.push('/add-transaction');
  const openBills = () => router.push('/bills');

  if (filter === 'All' && days.length === 0) {
    return (
      <EmptyState
        message="Record the money you spend here. Each transaction comes out of a Wallet, or adds to what you owe on a credit card."
        action={{ label: 'Add a transaction', onPress: addTransaction }}
        secondaryAction={{ label: 'Bills', onPress: openBills }}
      />
    );
  }

  return (
    <OutboundList
      days={days}
      currency={currency}
      filter={filter}
      onFilter={setFilter}
      onAdd={addTransaction}
      onOpenBills={openBills}
      onOpen={(id) => router.push({ pathname: '/transaction/[id]', params: { id } })}
    />
  );
}
