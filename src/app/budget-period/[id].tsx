import { useLocalSearchParams } from 'expo-router';

import { BudgetPeriodDetail } from '@/features/budgets-and-periods/ui/budget-period-detail';
import {
  useBudgetPeriod,
  useChangeSplit,
  useCloseBudgetPeriod,
  useSetUseSplitNextMonth,
} from '@/features/budgets-and-periods/ui/use-budget-periods';
import { EmptyState } from '@/shared/ui/empty-state';

export default function BudgetPeriodScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const period = useBudgetPeriod(Number(id));
  const changeSplit = useChangeSplit();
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
