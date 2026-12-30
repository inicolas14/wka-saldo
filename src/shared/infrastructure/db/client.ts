import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import type { Database } from './database';

const DATABASE_NAME = 'saldo.db';

let database: Database | undefined;

/** Opens the on-device database on the first call and returns the same one afterwards. */
export function openDatabase(): Database {
  if (!database) {
    const sqlite = openDatabaseSync(DATABASE_NAME);
    sqlite.execSync('PRAGMA foreign_keys = ON');
    database = drizzle(sqlite);
  }
  return database;
}
