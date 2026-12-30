import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

/** A Drizzle SQLite database with a synchronous driver. */
export type Database = BaseSQLiteDatabase<'sync', unknown>;
