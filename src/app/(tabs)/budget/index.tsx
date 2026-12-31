import { router } from 'expo-router';

import { BudgetPeriodList } from '@/features/budgets-and-periods/ui/budget-period-list';
import { monthKey } from '@/features/budgets-and-periods/ui/month';
import {
  useBudgetPeriods,
  useCreatableMonths,
} from '@/features/budgets-and-periods/ui/use-budget-periods';
import { EmptyState } from '@/shared/ui/empty-state';

export default function BudgetScreen() {
  const periods = useBudgetPeriods();
  const creatable = useCreatableMonths();

  if (periods.length === 0) {
    return (
      <EmptyState
        message="A Budget Period is one month of your budget, and where that month's spending will be counted. Create one to start budgeting."
        action={{
          label: 'Create your first Budget Period',
          onPress: () => router.push('/add-budget-period'),
        }}
      />
    );
  }

  return (
    <BudgetPeriodList
      periods={periods}
      creatable={creatable}
      onOpen={(id) => router.push({ pathname: '/budget-period/[id]', params: { id } })}
      onCreate={(month) =>
        router.push({ pathname: '/add-budget-period', params: { month: monthKey(month) } })
      }
    />
  );
}
