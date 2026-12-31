import { useLocalSearchParams } from 'expo-router';

import { LoanDetail } from '@/features/outbound-transactions/ui/loan-detail';
import { useLoan } from '@/features/outbound-transactions/ui/use-loans';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { EmptyState } from '@/shared/ui/empty-state';

export default function LoanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const currency = useCurrency();
  const loan = useLoan(Number(id));
  if (!currency) return null;

  if (!loan) return <EmptyState message="This Loan couldn't be found." />;

  return <LoanDetail loan={loan} currency={currency} />;
}
