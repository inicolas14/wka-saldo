import { router, useLocalSearchParams } from 'expo-router';

import { BudgetPeriodForm } from '@/features/budgets-and-periods/ui/budget-period-form';
import {
  useCreatableMonths,
  useCreateBudgetPeriod,
} from '@/features/budgets-and-periods/ui/use-budget-periods';
import { FormScreen } from '@/shared/ui/form-screen';

export default function AddBudgetPeriodScreen() {
  const { month } = useLocalSearchParams<{ month?: string }>();
  const months = useCreatableMonths();
  const createBudgetPeriod = useCreateBudgetPeriod();

  return (
    <FormScreen>
      <BudgetPeriodForm
        months={months}
        initialMonth={month}
        onSubmit={createBudgetPeriod}
        onSaved={() => router.back()}
      />
    </FormScreen>
  );
}
