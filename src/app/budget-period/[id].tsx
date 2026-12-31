import { useLocalSearchParams } from 'expo-router';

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
import { EmptyState } from '@/shared/ui/empty-state';

export default function BudgetPeriodScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const period = useBudgetPeriod(Number(id), createRepositories);
  const changeSplit = useChangeSplit(createUnitOfWork);
  const setUseSplitNextMonth = useSetUseSplitNextMonth();
  const closeBudgetPeriod = useCloseBudgetPeriod();

  if (!period) return <EmptyState message="This Budget Period couldn't be found." />;

  return (
    <BudgetPeriodDetail
      key={period.id}
      period={period}
      onChangeSplit={(choice) => changeSplit(period.id, choice)}
      onChangeUseSplitNextMonth={(value) => setUseSplitNextMonth(period.id, value)}
      onClose={() => closeBudgetPeriod(period.id)}
    />
  );
}
