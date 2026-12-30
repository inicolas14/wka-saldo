import { and, desc, eq } from 'drizzle-orm';

import type { Database } from '@/shared/infrastructure/db/database';

import type { BudgetPeriodRepository } from '../application/ports';
import { budgetPeriod } from './budget-period.table';

export function createBudgetPeriodRepository(database: Database): BudgetPeriodRepository {
  return {
    insert: (period) =>
      database.insert(budgetPeriod).values(period).returning({ id: budgetPeriod.id }).get().id,
    get: (id) =>
      database.select().from(budgetPeriod).where(eq(budgetPeriod.id, id)).get() ?? null,
    monthExists: ({ month, year }) =>
      database
        .select({ id: budgetPeriod.id })
        .from(budgetPeriod)
        .where(and(eq(budgetPeriod.year, year), eq(budgetPeriod.month, month)))
        .get() !== undefined,
    list: () =>
      database
        .select()
        .from(budgetPeriod)
        .orderBy(desc(budgetPeriod.year), desc(budgetPeriod.month))
        .all(),
  };
}
