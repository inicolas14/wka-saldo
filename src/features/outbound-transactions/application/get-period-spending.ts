import type { PeriodSpending } from '@/features/budgets-and-periods/application/ports';
import type { BudgetPeriodId } from '@/shared/domain/ids';
import { addMoney } from '@/shared/domain/money';
import { ZERO_MONEY } from '@/shared/domain/money.schema';

import type { Repositories } from './ports';

/** What the Budget Period has spent, by tag, leaving out voided records. */
export function getPeriodSpending(
  { outbound, subPeriods }: Repositories,
  budgetPeriodId: BudgetPeriodId,
): PeriodSpending {
  const bySubPeriod = new Map(subPeriods.list(budgetPeriodId).map(({ id }) => [id, ZERO_MONEY]));
  let total = ZERO_MONEY;
  let wholeMonth = ZERO_MONEY;
  for (const tagTotal of outbound.totalsByTag(budgetPeriodId)) {
    total = addMoney(total, tagTotal.total);
    if (tagTotal.subPeriodId === null) wholeMonth = tagTotal.total;
    else bySubPeriod.set(tagTotal.subPeriodId, tagTotal.total);
  }
  return { total, wholeMonth, subPeriods: bySubPeriod };
}
