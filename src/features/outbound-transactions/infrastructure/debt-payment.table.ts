import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core';

import { budgetPeriod } from '@/features/budgets-and-periods/infrastructure/budget-period.table';
import { subPeriod } from '@/features/budgets-and-periods/infrastructure/sub-period.table';
import { wallet } from '@/features/wallets-and-ledger/infrastructure/wallet.table';
import type {
  BudgetPeriodId,
  DebtPaymentId,
  LoanId,
  SubPeriodId,
  WalletId,
} from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';

import { loan } from './loan.table';

export const debtPayment = sqliteTable(
  'debt_payment',
  {
    id: integer('id').primaryKey().$type<DebtPaymentId>(),
    loanId: integer('loan_id')
      .notNull()
      .references(() => loan.id)
      .$type<LoanId>(),
    principal: integer('principal').notNull().$type<Money>(),
    /** The interest and charges. */
    interest: integer('interest').notNull().$type<Money>(),
    isExtra: integer('is_extra', { mode: 'boolean' }).notNull(),
    transactionDate: text('transaction_date').notNull().$type<TransactionDate>(),
    walletId: integer('wallet_id')
      .notNull()
      .references(() => wallet.id)
      .$type<WalletId>(),
    budgetPeriodId: integer('budget_period_id')
      .references(() => budgetPeriod.id)
      .$type<BudgetPeriodId>(),
    subPeriodId: integer('sub_period_id')
      .references(() => subPeriod.id)
      .$type<SubPeriodId>(),
    isVoided: integer('is_voided', { mode: 'boolean' }).notNull().default(false),
    voidedDate: text('voided_date'),
    voidReason: text('void_reason'),
    /** The voided payment that this one replaces. */
    revisionOfId: integer('revision_of_id')
      .references((): AnySQLiteColumn => debtPayment.id)
      .$type<DebtPaymentId>(),
  },
  (table) => [
    check('debt_payment_principal_not_negative', sql`${table.principal} >= 0`),
    check('debt_payment_interest_not_negative', sql`${table.interest} >= 0`),
    check('debt_payment_amount_positive', sql`${table.principal} + ${table.interest} > 0`),
    check(
      'debt_payment_one_period',
      sql`(${table.budgetPeriodId} is null) <> (${table.subPeriodId} is null)`,
    ),
    check('debt_payment_is_extra_boolean', sql`${table.isExtra} in (0, 1)`),
    check('debt_payment_is_voided_boolean', sql`${table.isVoided} in (0, 1)`),
  ],
);
