import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import type { LoanId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';
import { oneOf } from '@/shared/infrastructure/db/one-of';

import { INTEREST_TYPES, RATE_UNITS, type InterestType, type RateUnit } from '../domain/loan.schema';

export const loan = sqliteTable(
  'loan',
  {
    id: integer('id').primaryKey().$type<LoanId>(),
    name: text('name').notNull(),
    /** The name folded to lower case. */
    nameKey: text('name_key').notNull(),
    lender: text('lender'),
    principal: integer('principal').notNull().$type<Money>(),
    /** The percentage as typed. */
    interestRate: text('interest_rate').notNull(),
    rateUnit: text('rate_unit').notNull().$type<RateUnit>(),
    term: integer('term').notNull(),
    interestType: text('interest_type').notNull().$type<InterestType>(),
    replacedPayment: integer('replaced_payment').$type<Money>(),
    startDate: text('start_date').notNull().$type<TransactionDate>(),
    dueDay: integer('due_day').notNull(),
    paymentsMade: integer('payments_made').notNull(),
    owedWhenAdded: integer('owed_when_added').notNull().$type<Money>(),
  },
  (table) => [
    check('loan_principal_positive', sql`${table.principal} > 0`),
    check(
      'loan_interest_rate_unsigned',
      sql`${table.interestRate} glob '*[0-9]*' and ${table.interestRate} not glob '*[^0-9.]*'`,
    ),
    check('loan_rate_unit_known', oneOf(table.rateUnit, RATE_UNITS)),
    check('loan_term_positive', sql`${table.term} > 0`),
    check('loan_interest_type_known', oneOf(table.interestType, INTEREST_TYPES)),
    check('loan_replaced_payment_positive', sql`${table.replacedPayment} > 0`),
    check('loan_due_day_in_month', sql`${table.dueDay} between 1 and 31`),
    check('loan_payments_made_within_term', sql`${table.paymentsMade} between 0 and ${table.term}`),
    check(
      'loan_owed_within_principal',
      sql`${table.owedWhenAdded} between 0 and ${table.principal}`,
    ),
  ],
);
