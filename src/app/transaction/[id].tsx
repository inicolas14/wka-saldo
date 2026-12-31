import { useLocalSearchParams } from 'expo-router';

import { OutboundDetail } from '@/features/outbound-transactions/ui/outbound-detail';
import { useOutbound } from '@/features/outbound-transactions/ui/use-outbound';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { EmptyState } from '@/shared/ui/empty-state';

export default function TransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const currency = useCurrency();
  const transaction = useOutbound(Number(id));
  if (!currency) return null;

  if (!transaction) return <EmptyState message="This transaction couldn't be found." />;

  return <OutboundDetail transaction={transaction} currency={currency} />;
}
