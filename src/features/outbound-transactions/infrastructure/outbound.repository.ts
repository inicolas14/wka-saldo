import { and, desc, eq, sql } from 'drizzle-orm';

import { budgetPeriod } from '@/features/budgets-and-periods/infrastructure/budget-period.table';
import { subPeriod } from '@/features/budgets-and-periods/infrastructure/sub-period.table';
import { wallet } from '@/features/wallets-and-ledger/infrastructure/wallet.table';
import type { OutboundId } from '@/shared/domain/ids';
import type { Database } from '@/shared/infrastructure/db/database';

import type { NewOutbound, OutboundRepository } from '../application/ports';
import {
  discretionaryExpense,
  financialOut,
  outboundTransaction,
  variableExpense,
} from './outbound.table';

/**
 * The columns of a listed transaction, from the transaction joined to its Wallet and to the
 * details of a Financial Out.
 */
const listedColumns = {
  id: outboundTransaction.id,
  type: outboundTransaction.type,
  name: sql<string>`coalesce(${outboundTransaction.name}, ${financialOut.targetAsset})`,
  walletName: wallet.name,
  amount: outboundTransaction.amount,
  date: outboundTransaction.transactionDate,
};

/** Saves the details of a transaction's type under its id. */
function insertDetails(database: Database, outboundId: OutboundId, outbound: NewOutbound): void {
  switch (outbound.type) {
    case 'Variable': {
      const { merchant, isEssential } = outbound;
      database.insert(variableExpense).values({ outboundId, merchant, isEssential }).run();
      return;
    }
    case 'Discretionary': {
      const { occasion } = outbound;
      database.insert(discretionaryExpense).values({ outboundId, occasion }).run();
      return;
    }
    case 'Financial': {
      const { targetAsset, assetType } = outbound;
      database.insert(financialOut).values({ outboundId, targetAsset, assetType }).run();
      return;
    }
  }
}

export function createOutboundRepository(database: Database): OutboundRepository {
  return {
    insert: (outbound) => {
      const { type, amount, walletId, transactionDate, tag } = outbound;
      const name = outbound.type === 'Financial' ? null : outbound.name;
      const { id } = database
        .insert(outboundTransaction)
        .values({ type, name, amount, walletId, transactionDate, ...tag })
        .returning({ id: outboundTransaction.id })
        .get();
      insertDetails(database, id, outbound);
      return id;
    },
    list: (type) =>
      database
        .select(listedColumns)
        .from(outboundTransaction)
        .innerJoin(wallet, eq(wallet.id, outboundTransaction.walletId))
        .leftJoin(financialOut, eq(financialOut.outboundId, outboundTransaction.id))
        .where(
          and(
            eq(outboundTransaction.isVoided, false),
            type && eq(outboundTransaction.type, type),
          ),
        )
        .orderBy(desc(outboundTransaction.transactionDate), desc(outboundTransaction.id))
        .all(),
    get: (id) =>
      database
        .select({
          ...listedColumns,
          budgetPeriod: { month: budgetPeriod.month, year: budgetPeriod.year },
          subPeriod: { startDate: subPeriod.startDate, endDate: subPeriod.endDate },
          merchant: variableExpense.merchant,
          isEssential: variableExpense.isEssential,
          occasion: discretionaryExpense.occasion,
          assetType: financialOut.assetType,
        })
        .from(outboundTransaction)
        .innerJoin(wallet, eq(wallet.id, outboundTransaction.walletId))
        .leftJoin(subPeriod, eq(subPeriod.id, outboundTransaction.subPeriodId))
        .innerJoin(
          budgetPeriod,
          eq(
            budgetPeriod.id,
            sql`coalesce(${outboundTransaction.budgetPeriodId}, ${subPeriod.budgetPeriodId})`,
          ),
        )
        .leftJoin(variableExpense, eq(variableExpense.outboundId, outboundTransaction.id))
        .leftJoin(discretionaryExpense, eq(discretionaryExpense.outboundId, outboundTransaction.id))
        .leftJoin(financialOut, eq(financialOut.outboundId, outboundTransaction.id))
        .where(eq(outboundTransaction.id, id))
        .get() ?? null,
  };
}
