import { useLocalSearchParams } from 'expo-router';

import { DebtPaymentDetail } from '@/features/outbound-transactions/ui/debt-payment-detail';
import { useDebtPayment } from '@/features/outbound-transactions/ui/use-outbound';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { EmptyState } from '@/shared/ui/empty-state';

export default function DebtPaymentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const currency = useCurrency();
  const payment = useDebtPayment(Number(id));
  if (!currency) return null;

  if (!payment) return <EmptyState message="This Debt Payment couldn't be found." />;

  return <DebtPaymentDetail payment={payment} currency={currency} />;
}
