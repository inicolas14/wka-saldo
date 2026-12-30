import { migrate } from 'drizzle-orm/expo-sqlite/migrator';

import type { Database } from './database';
import migrations from './migrations/migrations';

/** Applies the generated migrations the database has not run yet, all in one transaction. */
export function migrateDatabase(database: Database): Promise<void> {
  return migrate(database as Parameters<typeof migrate>[0], migrations);
}
