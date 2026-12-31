import { router, useLocalSearchParams } from 'expo-router';

import { BudgetPeriodDetail } from '@/features/budgets-and-periods/ui/budget-period-detail';
import {
  useBudgetPeriod,
  useChangeSplit,
  useCloseBudgetPeriod,
  useSetUseSplitNextMonth,
} from '@/features/budgets-and-periods/ui/use-budget-periods';
import {
  createRepositories,
  createUnitOfWork,
} from '@/features/outbound-transactions/infrastructure/unit-of-work';
import { usePeriodSpending } from '@/features/outbound-transactions/ui/use-outbound';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { EmptyState } from '@/shared/ui/empty-state';

export default function BudgetPeriodScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const currency = useCurrency();
  const period = useBudgetPeriod(Number(id), createRepositories);
  const spending = usePeriodSpending(Number(id));
  const changeSplit = useChangeSplit(createUnitOfWork);
  const setUseSplitNextMonth = useSetUseSplitNextMonth();
  const closeBudgetPeriod = useCloseBudgetPeriod();

  if (!currency) return null;

  if (!period || !spending) {
    return <EmptyState message="This Budget Period couldn't be found." />;
  }

  return (
    <BudgetPeriodDetail
      key={period.id}
      period={period}
      spending={spending}
      currency={currency}
      onOpenSpending={(part) =>
        router.push({ pathname: '/period-transactions', params: { id: period.id, part } })
      }
      onChangeSplit={(choice) => changeSplit(period.id, choice)}
      onChangeUseSplitNextMonth={(value) => setUseSplitNextMonth(period.id, value)}
      onClose={() => closeBudgetPeriod(period.id)}
    />
  );
}
