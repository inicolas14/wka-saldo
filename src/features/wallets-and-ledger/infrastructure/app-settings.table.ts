import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** The app-wide settings, held in the single row with id 1. */
export const appSettings = sqliteTable(
  'app_settings',
  {
    id: integer('id').primaryKey(),
    currencyCode: text('currency_code').notNull(),
  },
  (table) => [check('app_settings_single_row', sql`${table.id} = 1`)],
);
