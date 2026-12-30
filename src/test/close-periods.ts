import { budgetPeriod } from '@/features/budgets-and-periods/infrastructure/budget-period.table';

import type { createTestDatabase } from './database';

/** Marks every Budget Period closed. */
export function closePeriods(database: Awaited<ReturnType<typeof createTestDatabase>>) {
  database
    .update(budgetPeriod)
    .set({ isClosed: true, closedDate: '2027-01-04T00:00:00.000Z' })
    .run();
}
