import { sql, type SQL } from 'drizzle-orm';
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core';

/** The check-constraint condition that a column holds one of these values. */
export function oneOf(column: SQLiteColumn, values: readonly (string | number)[]): SQL {
  const list = values
    .map((value) => (typeof value === 'number' ? String(value) : `'${value}'`))
    .join(', ');
  return sql`${column} in (${sql.raw(list)})`;
}
