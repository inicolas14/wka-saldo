import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

import type { BillId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';
import { oneOf } from '@/shared/infrastructure/db/one-of';

import { BILL_REPEATS, type MonthsBetween } from '../domain/bill.schema';

export const bill = sqliteTable(
  'bill',
  {
    id: integer('id').primaryKey().$type<BillId>(),
    name: text('name').notNull(),
    /** The name folded to lower case, which active Bills cannot share. */
    nameKey: text('name_key').notNull(),
    provider: text('provider'),
    usualAmount: integer('usual_amount').notNull().$type<Money>(),
    monthsBetween: integer('months_between').notNull().$type<MonthsBetween>(),
    dueMonth: integer('due_month'),
    dueDay: integer('due_day').notNull(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  },
  (table) => [
    check('bill_usual_amount_positive', sql`${table.usualAmount} > 0`),
    check('bill_months_between_known', oneOf(table.monthsBetween, BILL_REPEATS)),
    check(
      'bill_due_month_unless_monthly',
      sql`(${table.dueMonth} is null) = (${table.monthsBetween} = 1)`,
    ),
    check('bill_due_month_in_year', sql`${table.dueMonth} between 1 and 12`),
    check('bill_due_day_in_month', sql`${table.dueDay} between 1 and 31`),
    check('bill_is_active_boolean', sql`${table.isActive} in (0, 1)`),
    uniqueIndex('bill_active_name')
      .on(table.nameKey)
      .where(sql`is_active = 1`),
  ],
);
