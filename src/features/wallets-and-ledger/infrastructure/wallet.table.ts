import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

import type { WalletId } from '@/shared/domain/ids';
import { oneOf } from '@/shared/infrastructure/db/one-of';

import { WalletTypeSchema, type WalletType } from '../domain/wallet.schema';

export const wallet = sqliteTable(
  'wallet',
  {
    id: integer('id').primaryKey().$type<WalletId>(),
    name: text('name').notNull(),
    /** The name folded to lower case, which active Wallets cannot share. */
    nameKey: text('name_key').notNull(),
    walletType: text('wallet_type').notNull().$type<WalletType>(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  },
  (table) => [
    check('wallet_type_known', oneOf(table.walletType, WalletTypeSchema.options)),
    check('wallet_is_active_boolean', sql`${table.isActive} in (0, 1)`),
    uniqueIndex('wallet_active_name')
      .on(table.nameKey)
      .where(sql`is_active = 1`),
  ],
);
