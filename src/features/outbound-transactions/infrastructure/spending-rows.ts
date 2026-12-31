import { and, eq, inArray, or, type SQL } from 'drizzle-orm';
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core';

import { subPeriod } from '@/features/budgets-and-periods/infrastructure/sub-period.table';
import { ledgerPosting } from '@/features/wallets-and-ledger/infrastructure/ledger.table';
import type { SourceType } from '@/features/wallets-and-ledger/domain/ledger.schema';
import type { BudgetPeriodId } from '@/shared/domain/ids';
import type { Database } from '@/shared/infrastructure/db/database';

import type { SpendingScope } from '../domain/tagging.rules';

/** The columns that hold what a record of spending is tagged to. */
type TagColumns = { budgetPeriodId: SQLiteColumn; subPeriodId: SQLiteColumn };

/** Matches what is tagged to the Budget Period or to one of its Sub-Periods. */
export function countedIn(
  database: Database,
  columns: TagColumns,
  budgetPeriodId: BudgetPeriodId,
): SQL | undefined {
  return or(
    eq(columns.budgetPeriodId, budgetPeriodId),
    inArray(
      columns.subPeriodId,
      database
        .select({ id: subPeriod.id })
        .from(subPeriod)
        .where(eq(subPeriod.budgetPeriodId, budgetPeriodId)),
    ),
  );
}

/** Matches the records of this part of the spending. */
export function inScope(
  database: Database,
  columns: TagColumns,
  { totalOf, tag }: SpendingScope,
): SQL | undefined {
  if (totalOf !== undefined) return countedIn(database, columns, totalOf);
  return tag.budgetPeriodId === undefined
    ? eq(columns.subPeriodId, tag.subPeriodId)
    : eq(columns.budgetPeriodId, tag.budgetPeriodId);
}

/** Matches the Posting made for the record with this id. */
export const postingOf = (sourceType: SourceType, id: SQLiteColumn) =>
  and(eq(ledgerPosting.sourceType, sourceType), eq(ledgerPosting.sourceId, id));
