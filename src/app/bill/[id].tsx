import { useLocalSearchParams } from 'expo-router';

import { BillDetail } from '@/features/outbound-transactions/ui/bill-detail';
import { useBill } from '@/features/outbound-transactions/ui/use-bills';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { EmptyState } from '@/shared/ui/empty-state';

export default function BillScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const currency = useCurrency();
  const bill = useBill(Number(id));
  if (!currency) return null;

  if (!bill) return <EmptyState message="This Bill couldn't be found." />;

  return <BillDetail bill={bill} currency={currency} />;
}
