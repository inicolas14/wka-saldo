import { eq } from 'drizzle-orm';

import type { SubPeriodTagRepository } from '@/features/budgets-and-periods/application/ports';
import { subPeriod } from '@/features/budgets-and-periods/infrastructure/sub-period.table';
import type { BudgetPeriodId } from '@/shared/domain/ids';
import type { Database } from '@/shared/infrastructure/db/database';

import { debtPayment } from './debt-payment.table';
import { outboundTransaction } from './outbound.table';

/** Answers from the outbound transactions and Debt Payments, voided ones included. */
export function createSubPeriodTagRepository(database: Database): SubPeriodTagRepository {
  const anyTagged = (
    table: typeof outboundTransaction | typeof debtPayment,
    periodId: BudgetPeriodId,
  ) =>
    database
      .select({ id: table.id })
      .from(table)
      .innerJoin(subPeriod, eq(subPeriod.id, table.subPeriodId))
      .where(eq(subPeriod.budgetPeriodId, periodId))
      .limit(1)
      .get() !== undefined;

  return {
    anyIn: (budgetPeriodId) =>
      anyTagged(outboundTransaction, budgetPeriodId) || anyTagged(debtPayment, budgetPeriodId),
  };
}
