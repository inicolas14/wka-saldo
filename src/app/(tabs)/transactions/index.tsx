import { router } from 'expo-router';
import { useState } from 'react';

import { OutboundList, type TypeFilter } from '@/features/outbound-transactions/ui/outbound-list';
import { spendingHref } from '@/features/outbound-transactions/ui/spending-href';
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
  const openLoans = () => router.push('/loans');

  if (filter === 'All' && days.length === 0) {
    return (
      <EmptyState
        message="Record the money you spend here. Each transaction comes out of a Wallet, or adds to what you owe on a credit card."
        action={{ label: 'Add a transaction', onPress: addTransaction }}
        secondaryActions={[
          { label: 'Bills', onPress: openBills },
          { label: 'Loans', onPress: openLoans },
        ]}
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
      onOpenLoans={openLoans}
      onOpen={(transaction) => router.push(spendingHref(transaction))}
    />
  );
}
