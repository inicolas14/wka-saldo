import { and, desc, eq, inArray, or, sql, type SQL } from 'drizzle-orm';

import { budgetPeriod } from '@/features/budgets-and-periods/infrastructure/budget-period.table';
import { subPeriod } from '@/features/budgets-and-periods/infrastructure/sub-period.table';
import { wallet } from '@/features/wallets-and-ledger/infrastructure/wallet.table';
import type { BudgetPeriodId, OutboundId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';
import type { Database } from '@/shared/infrastructure/db/database';

import type { NewOutbound, OutboundRepository } from '../application/ports';
import type { SpendingScope } from '../domain/tagging.rules';
import { bill } from './bill.table';
import {
  discretionaryExpense,
  financialOut,
  fixedExpense,
  outboundTransaction,
  variableExpense,
} from './outbound.table';

/**
 * The columns of a listed transaction, from the transaction joined to its Wallet, to the Bill of
 * a Fixed Expense and to the details of a Financial Out.
 */
const listedColumns = {
  id: outboundTransaction.id,
  type: outboundTransaction.type,
  name: sql<string>`coalesce(${outboundTransaction.name}, ${bill.name}, ${financialOut.targetAsset})`,
  walletName: wallet.name,
  amount: outboundTransaction.amount,
  date: outboundTransaction.transactionDate,
};

/** Saves the details of a transaction's type under its id. */
function insertDetails(database: Database, outboundId: OutboundId, outbound: NewOutbound): void {
  switch (outbound.type) {
    case 'Fixed': {
      const { billId } = outbound;
      database.insert(fixedExpense).values({ outboundId, billId }).run();
      return;
    }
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

/** The listed transactions that are not voided and meet the condition, newest first. */
function listWhere(database: Database, condition: SQL | undefined) {
  return database
    .select(listedColumns)
    .from(outboundTransaction)
    .innerJoin(wallet, eq(wallet.id, outboundTransaction.walletId))
    .leftJoin(fixedExpense, eq(fixedExpense.outboundId, outboundTransaction.id))
    .leftJoin(bill, eq(bill.id, fixedExpense.billId))
    .leftJoin(financialOut, eq(financialOut.outboundId, outboundTransaction.id))
    .where(and(eq(outboundTransaction.isVoided, false), condition))
    .orderBy(desc(outboundTransaction.transactionDate), desc(outboundTransaction.id))
    .all();
}

/** Matches what is tagged to the Budget Period or to one of its Sub-Periods. */
function countedIn(database: Database, budgetPeriodId: BudgetPeriodId) {
  return or(
    eq(outboundTransaction.budgetPeriodId, budgetPeriodId),
    inArray(
      outboundTransaction.subPeriodId,
      database
        .select({ id: subPeriod.id })
        .from(subPeriod)
        .where(eq(subPeriod.budgetPeriodId, budgetPeriodId)),
    ),
  );
}

/** Matches the transactions of this part of the spending. */
function inScope(database: Database, { totalOf, tag }: SpendingScope) {
  if (totalOf !== undefined) return countedIn(database, totalOf);
  return tag.budgetPeriodId === undefined
    ? eq(outboundTransaction.subPeriodId, tag.subPeriodId)
    : eq(outboundTransaction.budgetPeriodId, tag.budgetPeriodId);
}

export function createOutboundRepository(database: Database): OutboundRepository {
  return {
    insert: (outbound) => {
      const { type, amount, walletId, transactionDate, tag } = outbound;
      const name = 'name' in outbound ? outbound.name : null;
      const { id } = database
        .insert(outboundTransaction)
        .values({ type, name, amount, walletId, transactionDate, ...tag })
        .returning({ id: outboundTransaction.id })
        .get();
      insertDetails(database, id, outbound);
      return id;
    },
    list: (type) => listWhere(database, type && eq(outboundTransaction.type, type)),
    listWithin: (scope) => listWhere(database, inScope(database, scope)),
    listForBill: (billId) => listWhere(database, eq(fixedExpense.billId, billId)),
    billHasPayments: (billId) =>
      database
        .select({ outboundId: fixedExpense.outboundId })
        .from(fixedExpense)
        .where(eq(fixedExpense.billId, billId))
        .get() !== undefined,
    totalsByTag: (budgetPeriodId) =>
      database
        .select({
          subPeriodId: outboundTransaction.subPeriodId,
          total: sql<Money>`sum(${outboundTransaction.amount})`,
        })
        .from(outboundTransaction)
        .where(
          and(eq(outboundTransaction.isVoided, false), countedIn(database, budgetPeriodId)),
        )
        .groupBy(outboundTransaction.subPeriodId)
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
        .leftJoin(fixedExpense, eq(fixedExpense.outboundId, outboundTransaction.id))
        .leftJoin(bill, eq(bill.id, fixedExpense.billId))
        .leftJoin(variableExpense, eq(variableExpense.outboundId, outboundTransaction.id))
        .leftJoin(discretionaryExpense, eq(discretionaryExpense.outboundId, outboundTransaction.id))
        .leftJoin(financialOut, eq(financialOut.outboundId, outboundTransaction.id))
        .where(eq(outboundTransaction.id, id))
        .get() ?? null,
  };
}
