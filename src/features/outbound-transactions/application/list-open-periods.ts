import type { BudgetPeriod } from '@/features/budgets-and-periods/domain/budget-period.schema';

import type { Repositories } from './ports';

/** The Budget Periods a transaction can be tagged to, the latest month first. */
export function listOpenPeriods({ budgetPeriods }: Repositories): BudgetPeriod[] {
  return budgetPeriods.list().filter((period) => !period.isClosed);
}
