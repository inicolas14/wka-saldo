import { router, useLocalSearchParams } from 'expo-router';

import { useBudgetPeriod } from '@/features/budgets-and-periods/ui/use-budget-periods';
import { formatMonth } from '@/features/budgets-and-periods/ui/month';
import { createRepositories } from '@/features/outbound-transactions/infrastructure/unit-of-work';
import { spendingHref } from '@/features/outbound-transactions/ui/spending-href';
import { SpendingList } from '@/features/outbound-transactions/ui/spending-list';
import { findSpendingPart } from '@/features/outbound-transactions/ui/spending-part';
import { useSpendingDays } from '@/features/outbound-transactions/ui/use-outbound';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { EmptyState } from '@/shared/ui/empty-state';

export default function PeriodTransactionsScreen() {
  const { id, part } = useLocalSearchParams<{ id: string; part: string }>();
  const currency = useCurrency();
  const period = useBudgetPeriod(Number(id), createRepositories);
  const found = period && findSpendingPart(period, part);
  const days = useSpendingDays(found?.scope);
  if (!currency) return null;

  if (!period || !found) return <EmptyState message="This spending couldn't be found." />;

  return (
    <SpendingList
      month={formatMonth(period)}
      heading={found.heading}
      days={days}
      currency={currency}
      onOpen={(transaction) => router.push(spendingHref(transaction))}
    />
  );
}
