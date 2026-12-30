import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import type { WalletId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';
import { oneOf } from '@/shared/infrastructure/db/one-of';

import {
  AccountKindSchema,
  AccountNameSchema,
  DirectionSchema,
  SourceTypeSchema,
  type AccountKind,
  type AccountName,
  type Direction,
  type SourceType,
} from '../domain/ledger.schema';
import { wallet } from './wallet.table';

export const ledgerPosting = sqliteTable(
  'ledger_posting',
  {
    id: integer('id').primaryKey(),
    transactionDate: text('transaction_date').notNull().$type<TransactionDate>(),
    sourceType: text('source_type').notNull().$type<SourceType>(),
    sourceId: integer('source_id').notNull(),
    remarks: text('remarks'),
    createdDate: text('created_date').notNull(),
  },
  (table) => [
    check('ledger_posting_source_type_known', oneOf(table.sourceType, SourceTypeSchema.options)),
  ],
);

export const ledgerEntry = sqliteTable(
  'ledger_entry',
  {
    id: integer('id').primaryKey(),
    postingId: integer('posting_id')
      .notNull()
      .references(() => ledgerPosting.id),
    direction: text('direction').notNull().$type<Direction>(),
    amount: integer('amount').notNull().$type<Money>(),
    accountKind: text('account_kind').notNull().$type<AccountKind>(),
    walletId: integer('wallet_id')
      .references(() => wallet.id)
      .$type<WalletId>(),
    accountName: text('account_name').$type<AccountName>(),
  },
  (table) => [
    check('ledger_entry_direction_known', oneOf(table.direction, DirectionSchema.options)),
    check('ledger_entry_amount_positive', sql`${table.amount} > 0`),
    check('ledger_entry_account_kind_known', oneOf(table.accountKind, AccountKindSchema.options)),
    check('ledger_entry_account_name_known', oneOf(table.accountName, AccountNameSchema.options)),
    check(
      'ledger_entry_wallet_or_account_name',
      sql`(${table.walletId} is null) <> (${table.accountName} is null)`,
    ),
    check(
      'ledger_entry_wallet_kind',
      sql`(${table.accountKind} = 'Wallet') = (${table.walletId} is not null)`,
    ),
    index('ledger_entry_wallet').on(table.walletId),
  ],
);
