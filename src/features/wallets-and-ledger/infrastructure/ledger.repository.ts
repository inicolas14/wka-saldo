import { and, desc, eq, isNotNull, ne, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';

import type { WalletId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';
import type { Database } from '@/shared/infrastructure/db/database';

import type { LedgerRepository } from '../application/ports';
import { NO_TOTALS } from '../domain/ledger.rules';
import type { Direction } from '../domain/ledger.schema';
import { ledgerEntry, ledgerPosting } from './ledger.table';
import { wallet } from './wallet.table';

const sumOf = (direction: Direction) =>
  sql<Money>`coalesce(sum(case when ${ledgerEntry.direction} = ${direction} then ${ledgerEntry.amount} else 0 end), 0)`;

/** The other entries of an entry's Posting. */
const otherEntry = alias(ledgerEntry, 'other_entry');

const totalColumns = {
  walletId: ledgerEntry.walletId,
  debit: sumOf('Debit'),
  credit: sumOf('Credit'),
};

export function createLedgerRepository(database: Database): LedgerRepository {
  return {
    insert: ({ entries, ...posting }) => {
      const { id } = database
        .insert(ledgerPosting)
        .values(posting)
        .returning({ id: ledgerPosting.id })
        .get();
      database
        .insert(ledgerEntry)
        .values(entries.map((entry) => ({ ...entry, postingId: id })))
        .run();
      return id;
    },
    totalsFor: (walletId) => {
      const totals = database
        .select(totalColumns)
        .from(ledgerEntry)
        .where(eq(ledgerEntry.walletId, walletId))
        .get();
      return totals ? { debit: totals.debit, credit: totals.credit } : NO_TOTALS;
    },
    totalsByWallet: () => {
      const rows = database
        .select(totalColumns)
        .from(ledgerEntry)
        .where(isNotNull(ledgerEntry.walletId))
        .groupBy(ledgerEntry.walletId)
        .all();
      return new Map(
        rows.map(({ walletId, debit, credit }) => [walletId as WalletId, { debit, credit }]),
      );
    },
    entriesFor: (walletId) =>
      database
        .select({
          id: ledgerEntry.id,
          date: ledgerPosting.transactionDate,
          sourceType: ledgerPosting.sourceType,
          sourceId: ledgerPosting.sourceId,
          direction: ledgerEntry.direction,
          amount: ledgerEntry.amount,
          otherWalletName: wallet.name,
        })
        .from(ledgerEntry)
        .innerJoin(ledgerPosting, eq(ledgerEntry.postingId, ledgerPosting.id))
        .leftJoin(
          otherEntry,
          and(
            eq(otherEntry.postingId, ledgerEntry.postingId),
            ne(otherEntry.walletId, ledgerEntry.walletId),
          ),
        )
        .leftJoin(wallet, eq(wallet.id, otherEntry.walletId))
        .where(eq(ledgerEntry.walletId, walletId))
        .orderBy(desc(ledgerPosting.transactionDate), desc(ledgerEntry.id))
        .all(),
  };
}
