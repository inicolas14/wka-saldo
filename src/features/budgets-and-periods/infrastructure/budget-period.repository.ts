import { and, asc, desc, eq, lt, or } from 'drizzle-orm';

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
    latestBefore: ({ month, year }) =>
      database
        .select()
        .from(budgetPeriod)
        .where(
          or(
            lt(budgetPeriod.year, year),
            and(eq(budgetPeriod.year, year), lt(budgetPeriod.month, month)),
          ),
        )
        .orderBy(desc(budgetPeriod.year), desc(budgetPeriod.month))
        .limit(1)
        .get() ?? null,
    list: () =>
      database
        .select()
        .from(budgetPeriod)
        .orderBy(asc(budgetPeriod.isClosed), desc(budgetPeriod.year), desc(budgetPeriod.month))
        .all(),
    updateSplit: (id, { split, splitLength }) => {
      database.update(budgetPeriod).set({ split, splitLength }).where(eq(budgetPeriod.id, id)).run();
    },
    updateUseSplitNextMonth: (id, useSplitNextMonth) => {
      database.update(budgetPeriod).set({ useSplitNextMonth }).where(eq(budgetPeriod.id, id)).run();
    },
    close: (id, closedDate) => {
      database
        .update(budgetPeriod)
        .set({ isClosed: true, closedDate })
        .where(eq(budgetPeriod.id, id))
        .run();
    },
  };
}
