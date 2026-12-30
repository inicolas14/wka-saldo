import { useLocalSearchParams } from 'expo-router';

import { BudgetPeriodDetail } from '@/features/budgets-and-periods/ui/budget-period-detail';
import { useBudgetPeriod } from '@/features/budgets-and-periods/ui/use-budget-periods';
import { EmptyState } from '@/shared/ui/empty-state';

export default function BudgetPeriodScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const period = useBudgetPeriod(Number(id));

  if (!period) return <EmptyState message="This Budget Period couldn't be found." />;

  return <BudgetPeriodDetail period={period} />;
}
