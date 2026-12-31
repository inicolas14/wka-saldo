import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core';

import { budgetPeriod } from '@/features/budgets-and-periods/infrastructure/budget-period.table';
import { subPeriod } from '@/features/budgets-and-periods/infrastructure/sub-period.table';
import { wallet } from '@/features/wallets-and-ledger/infrastructure/wallet.table';
import type {
  BillId,
  BudgetPeriodId,
  OutboundId,
  SubPeriodId,
  WalletId,
} from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';
import { oneOf } from '@/shared/infrastructure/db/one-of';

import {
  AssetTypeSchema,
  OutboundTypeSchema,
  type AssetType,
  type OutboundType,
} from '../domain/outbound.schema';
import { bill } from './bill.table';

export const outboundTransaction = sqliteTable(
  'outbound_transaction',
  {
    id: integer('id').primaryKey().$type<OutboundId>(),
    type: text('type').notNull().$type<OutboundType>(),
    /** Held for Variable and Discretionary; the other types are named by their details. */
    name: text('name'),
    amount: integer('amount').notNull().$type<Money>(),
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
    /** The voided transaction that this one replaces. */
    revisionOfId: integer('revision_of_id')
      .references((): AnySQLiteColumn => outboundTransaction.id)
      .$type<OutboundId>(),
  },
  (table) => [
    check('outbound_transaction_type_known', oneOf(table.type, OutboundTypeSchema.options)),
    check('outbound_transaction_amount_positive', sql`${table.amount} > 0`),
    check(
      'outbound_transaction_one_period',
      sql`(${table.budgetPeriodId} is null) <> (${table.subPeriodId} is null)`,
    ),
    check('outbound_transaction_is_voided_boolean', sql`${table.isVoided} in (0, 1)`),
  ],
);

/** The id column of a detail table: the transaction its row belongs to. */
const detailOwnerId = () =>
  integer('outbound_id')
    .primaryKey()
    .references(() => outboundTransaction.id)
    .$type<OutboundId>();

/** The details of a Fixed Expense: the Bill it pays. */
export const fixedExpense = sqliteTable('fixed_expense', {
  outboundId: detailOwnerId(),
  billId: integer('bill_id')
    .notNull()
    .references(() => bill.id)
    .$type<BillId>(),
});

/** The details of a Variable Expense. */
export const variableExpense = sqliteTable(
  'variable_expense',
  {
    outboundId: detailOwnerId(),
    merchant: text('merchant'),
    isEssential: integer('is_essential', { mode: 'boolean' }).notNull(),
  },
  (table) => [check('variable_expense_is_essential_boolean', sql`${table.isEssential} in (0, 1)`)],
);

/** The details of a Discretionary Expense. */
export const discretionaryExpense = sqliteTable('discretionary_expense', {
  outboundId: detailOwnerId(),
  occasion: text('occasion'),
});

/** The details of a Financial Out. */
export const financialOut = sqliteTable(
  'financial_out',
  {
    outboundId: detailOwnerId(),
    targetAsset: text('target_asset').notNull(),
    assetType: text('asset_type').notNull().$type<AssetType>(),
  },
  (table) => [
    check('financial_out_asset_type_known', oneOf(table.assetType, AssetTypeSchema.options)),
  ],
);
