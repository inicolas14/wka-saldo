import { router } from 'expo-router';

import { BillList } from '@/features/outbound-transactions/ui/bill-list';
import { useBills, useStoppedBills } from '@/features/outbound-transactions/ui/use-bills';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { EmptyState } from '@/shared/ui/empty-state';

export default function BillsScreen() {
  const currency = useCurrency();
  const bills = useBills();
  const stoppedBills = useStoppedBills();
  if (!currency) return null;

  const addBill = () => router.push('/add-bill');

  if (bills.length === 0 && stoppedBills.length === 0) {
    return (
      <EmptyState
        message="A Bill is something you pay regularly, such as rent, electricity or a yearly subscription. Add one to see when it is next due."
        action={{ label: 'Add a Bill', onPress: addBill }}
      />
    );
  }

  return (
    <BillList
      bills={bills}
      stoppedBills={stoppedBills}
      currency={currency}
      onAdd={addBill}
      onOpen={(id) => router.push({ pathname: '/bill/[id]', params: { id } })}
    />
  );
}
