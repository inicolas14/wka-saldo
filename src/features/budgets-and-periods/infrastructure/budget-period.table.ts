import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

import type { BudgetPeriodId } from '@/shared/domain/ids';
import type { TransactionDate } from '@/shared/domain/transaction-date';
import { oneOf } from '@/shared/infrastructure/db/one-of';

import {
  SPLIT_LENGTH_MAX,
  SPLIT_LENGTH_MIN,
  SplitSchema,
  type Split,
} from '../domain/budget-period.schema';

export const budgetPeriod = sqliteTable(
  'budget_period',
  {
    id: integer('id').primaryKey().$type<BudgetPeriodId>(),
    month: integer('month').notNull(),
    year: integer('year').notNull(),
    split: text('split').notNull().$type<Split>(),
    splitLength: integer('split_length'),
    useSplitNextMonth: integer('use_split_next_month', { mode: 'boolean' })
      .notNull()
      .default(false),
    startDate: text('start_date').notNull().$type<TransactionDate>(),
    endDate: text('end_date').notNull().$type<TransactionDate>(),
    isClosed: integer('is_closed', { mode: 'boolean' }).notNull().default(false),
    closedDate: text('closed_date'),
  },
  (table) => [
    uniqueIndex('budget_period_month_year').on(table.year, table.month),
    check('budget_period_month_in_year', sql`${table.month} between 1 and 12`),
    check('budget_period_split_known', oneOf(table.split, SplitSchema.options)),
    check(
      'budget_period_split_length',
      sql`case when ${table.split} = 'EveryFewDays'
        then ${table.splitLength} is not null and ${table.splitLength} between ${sql.raw(`${SPLIT_LENGTH_MIN} and ${SPLIT_LENGTH_MAX}`)}
        else ${table.splitLength} is null end`,
    ),
    check('budget_period_use_split_boolean', sql`${table.useSplitNextMonth} in (0, 1)`),
    check('budget_period_is_closed_boolean', sql`${table.isClosed} in (0, 1)`),
    check(
      'budget_period_closed_date',
      sql`(${table.isClosed} = 1) = (${table.closedDate} is not null)`,
    ),
  ],
);
