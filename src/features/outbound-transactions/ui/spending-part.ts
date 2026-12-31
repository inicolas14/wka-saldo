import type { OpenedBudgetPeriod } from '@/features/budgets-and-periods/application/get-budget-period';
import { formatDays } from '@/features/budgets-and-periods/ui/month';
import {
  WHOLE_MONTH_SPENDING_LABEL,
  type SpendingPart,
} from '@/features/budgets-and-periods/ui/period-spending';

import type { SpendingScope } from '../domain/tagging.rules';

/**
 * The scope and heading of this part of a period's spending, or null when it names a Sub-Period that
 * isn't one of the period's. `part` is a `SpendingPart` written as text.
 */
export function findSpendingPart(
  period: OpenedBudgetPeriod,
  part: string,
): { scope: SpendingScope; heading: string } | null {
  if (part === ('Total' satisfies SpendingPart)) {
    return { scope: { totalOf: period.id }, heading: 'All spending' };
  }
  if (part === ('WholeMonth' satisfies SpendingPart)) {
    return { scope: { tag: { budgetPeriodId: period.id } }, heading: WHOLE_MONTH_SPENDING_LABEL };
  }
  const subPeriod = period.subPeriods.find(({ id }) => String(id) === part);
  return subPeriod
    ? { scope: { tag: { subPeriodId: subPeriod.id } }, heading: formatDays(subPeriod) }
    : null;
}
