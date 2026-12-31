import { eq } from 'drizzle-orm';

import type { SubPeriodTagRepository } from '@/features/budgets-and-periods/application/ports';
import { subPeriod } from '@/features/budgets-and-periods/infrastructure/sub-period.table';
import type { Database } from '@/shared/infrastructure/db/database';

import { outboundTransaction } from './outbound.table';

/** Answers from the outbound transactions, voided ones included. */
export function createSubPeriodTagRepository(database: Database): SubPeriodTagRepository {
  return {
    anyIn: (budgetPeriodId) =>
      database
        .select({ id: outboundTransaction.id })
        .from(outboundTransaction)
        .innerJoin(subPeriod, eq(subPeriod.id, outboundTransaction.subPeriodId))
        .where(eq(subPeriod.budgetPeriodId, budgetPeriodId))
        .limit(1)
        .get() !== undefined,
  };
}
