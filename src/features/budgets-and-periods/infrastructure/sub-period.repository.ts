import { asc, eq } from 'drizzle-orm';

import type { Database } from '@/shared/infrastructure/db/database';

import type { SubPeriodRepository } from '../application/ports';
import { subPeriod } from './sub-period.table';

export function createSubPeriodRepository(database: Database): SubPeriodRepository {
  return {
    insert: (budgetPeriodId, blocks) => {
      if (blocks.length === 0) return;
      database
        .insert(subPeriod)
        .values(blocks.map((dates) => ({ budgetPeriodId, ...dates })))
        .run();
    },
    get: (id) => database.select().from(subPeriod).where(eq(subPeriod.id, id)).get() ?? null,
    list: (budgetPeriodId) =>
      database
        .select()
        .from(subPeriod)
        .where(eq(subPeriod.budgetPeriodId, budgetPeriodId))
        .orderBy(asc(subPeriod.startDate))
        .all(),
    deleteAll: (budgetPeriodId) => {
      database.delete(subPeriod).where(eq(subPeriod.budgetPeriodId, budgetPeriodId)).run();
    },
  };
}
