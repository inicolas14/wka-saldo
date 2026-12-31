import { containsDate } from '@/features/budgets-and-periods/domain/budget-period.rules';
import type { PeriodDates } from '@/features/budgets-and-periods/domain/budget-period.schema';
import type { BudgetPeriodId } from '@/shared/domain/ids';
import type { TransactionDate } from '@/shared/domain/transaction-date';

/** The id of the first of these periods whose dates contain `date`, or null when none does. */
export function suggestedPeriodId(
  periods: (PeriodDates & { id: BudgetPeriodId })[],
  date: TransactionDate,
): BudgetPeriodId | null {
  return periods.find((period) => containsDate(period, date))?.id ?? null;
}
