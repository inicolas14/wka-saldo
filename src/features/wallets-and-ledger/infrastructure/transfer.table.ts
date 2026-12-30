import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core';

import type { TransferId, WalletId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';

import { wallet } from './wallet.table';

export const transfer = sqliteTable(
  'transfer',
  {
    id: integer('id').primaryKey().$type<TransferId>(),
    fromWalletId: integer('from_wallet_id')
      .notNull()
      .references(() => wallet.id)
      .$type<WalletId>(),
    toWalletId: integer('to_wallet_id')
      .notNull()
      .references(() => wallet.id)
      .$type<WalletId>(),
    amount: integer('amount').notNull().$type<Money>(),
    fee: integer('fee').notNull().$type<Money>(),
    transactionDate: text('transaction_date').notNull().$type<TransactionDate>(),
    remarks: text('remarks'),
    isVoided: integer('is_voided', { mode: 'boolean' }).notNull().default(false),
    voidedDate: text('voided_date'),
    voidReason: text('void_reason'),
    /** The voided Transfer that this one replaces. */
    revisionOfId: integer('revision_of_id')
      .references((): AnySQLiteColumn => transfer.id)
      .$type<TransferId>(),
  },
  (table) => [
    check('transfer_amount_positive', sql`${table.amount} > 0`),
    check('transfer_fee_not_negative', sql`${table.fee} >= 0`),
    check('transfer_wallets_differ', sql`${table.fromWalletId} <> ${table.toWalletId}`),
    check('transfer_is_voided_boolean', sql`${table.isVoided} in (0, 1)`),
  ],
);
