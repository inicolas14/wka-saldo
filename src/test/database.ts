import BetterSqlite3 from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';

import type { Database } from '@/shared/infrastructure/db/database';
import { migrateDatabase } from '@/shared/infrastructure/db/migrate';

/** Opens an in-memory SQLite database with no tables. */
export function createEmptyDatabase() {
  const sqlite = new BetterSqlite3(':memory:');
  return drizzle(sqlite) satisfies Database;
}

/** Opens an in-memory SQLite database with the app's migrations applied. */
export async function createTestDatabase() {
  const database = createEmptyDatabase();
  await migrateDatabase(database);
  return database;
}
