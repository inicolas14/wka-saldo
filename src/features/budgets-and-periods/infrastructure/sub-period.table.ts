import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

import type { BudgetPeriodId, SubPeriodId } from '@/shared/domain/ids';
import type { TransactionDate } from '@/shared/domain/transaction-date';

import { budgetPeriod } from './budget-period.table';

export const subPeriod = sqliteTable(
  'sub_period',
  {
    id: integer('id').primaryKey().$type<SubPeriodId>(),
    budgetPeriodId: integer('budget_period_id')
      .notNull()
      .references(() => budgetPeriod.id)
      .$type<BudgetPeriodId>(),
    startDate: text('start_date').notNull().$type<TransactionDate>(),
    endDate: text('end_date').notNull().$type<TransactionDate>(),
  },
  (table) => [
    uniqueIndex('sub_period_budget_period_start').on(table.budgetPeriodId, table.startDate),
    check('sub_period_dates_in_order', sql`${table.startDate} <= ${table.endDate}`),
  ],
);
