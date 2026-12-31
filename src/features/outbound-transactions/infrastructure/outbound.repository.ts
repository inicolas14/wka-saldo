import { and, eq, sql, type SQL } from 'drizzle-orm';

import { budgetPeriod } from '@/features/budgets-and-periods/infrastructure/budget-period.table';
import { subPeriod } from '@/features/budgets-and-periods/infrastructure/sub-period.table';
import { ledgerPosting } from '@/features/wallets-and-ledger/infrastructure/ledger.table';
import { wallet } from '@/features/wallets-and-ledger/infrastructure/wallet.table';
import type { BudgetPeriodId, OutboundId, SubPeriodId } from '@/shared/domain/ids';
import { addMoney } from '@/shared/domain/money';
import type { Money } from '@/shared/domain/money.schema';
import type { Database } from '@/shared/infrastructure/db/database';

import type {
  ListedOutbound,
  NewOutbound,
  OutboundRepository,
  TagTotal,
} from '../application/ports';
import { bill } from './bill.table';
import { amountColumn, listPaymentSpending } from './debt-payment.repository';
import { debtPayment } from './debt-payment.table';
import {
  discretionaryExpense,
  financialOut,
  fixedExpense,
  outboundTransaction,
  variableExpense,
} from './outbound.table';
import { countedIn, inScope, postingOf } from './spending-rows';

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

/**
 * The transaction rows that are not voided and meet the condition, each with the id of its
 * Posting.
 */
function listWhere(database: Database, condition: SQL | undefined) {
  return database
    .select({ ...listedColumns, postingId: ledgerPosting.id })
    .from(outboundTransaction)
    .innerJoin(wallet, eq(wallet.id, outboundTransaction.walletId))
    .leftJoin(fixedExpense, eq(fixedExpense.outboundId, outboundTransaction.id))
    .leftJoin(bill, eq(bill.id, fixedExpense.billId))
    .leftJoin(financialOut, eq(financialOut.outboundId, outboundTransaction.id))
    .innerJoin(ledgerPosting, postingOf('Outbound', outboundTransaction.id))
    .where(and(eq(outboundTransaction.isVoided, false), condition))
    .all();
}

/**
 * The rows as one list, newest first: by date, then by Posting id, which rises in the
 * order they were saved.
 */
function newestFirst(rows: (ListedOutbound & { postingId: number })[]): ListedOutbound[] {
  return rows
    .sort(
      (first, second) =>
        second.date.localeCompare(first.date) || second.postingId - first.postingId,
    )
    .map(({ postingId, ...listed }) => listed);
}

/** The totals added up into one for each tag. */
function sumByTag(totals: TagTotal[]): TagTotal[] {
  const byTag = new Map<SubPeriodId | null, Money>();
  for (const { subPeriodId, total } of totals) {
    const sum = byTag.get(subPeriodId);
    byTag.set(subPeriodId, sum === undefined ? total : addMoney(sum, total));
  }
  return [...byTag].map(([subPeriodId, total]) => ({ subPeriodId, total }));
}

/** The totals of each tag counted in the Budget Period, from the transaction rows and payments. */
function totalsByTag(database: Database, budgetPeriodId: BudgetPeriodId): TagTotal[] {
  const transactions = database
    .select({
      subPeriodId: outboundTransaction.subPeriodId,
      total: sql<Money>`sum(${outboundTransaction.amount})`,
    })
    .from(outboundTransaction)
    .where(
      and(
        eq(outboundTransaction.isVoided, false),
        countedIn(database, outboundTransaction, budgetPeriodId),
      ),
    )
    .groupBy(outboundTransaction.subPeriodId)
    .all();
  const payments = database
    .select({
      subPeriodId: debtPayment.subPeriodId,
      total: sql<Money>`sum(${amountColumn})`,
    })
    .from(debtPayment)
    .where(and(eq(debtPayment.isVoided, false), countedIn(database, debtPayment, budgetPeriodId)))
    .groupBy(debtPayment.subPeriodId)
    .all();
  return sumByTag([...transactions, ...payments]);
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
    list: (type) => {
      if (type === 'DebtPayment') return newestFirst(listPaymentSpending(database, undefined));
      if (type) return newestFirst(listWhere(database, eq(outboundTransaction.type, type)));
      return newestFirst([
        ...listWhere(database, undefined),
        ...listPaymentSpending(database, undefined),
      ]);
    },
    listWithin: (scope) =>
      newestFirst([
        ...listWhere(database, inScope(database, outboundTransaction, scope)),
        ...listPaymentSpending(database, inScope(database, debtPayment, scope)),
      ]),
    listForBill: (billId) => newestFirst(listWhere(database, eq(fixedExpense.billId, billId))),
    billHasPayments: (billId) =>
      database
        .select({ outboundId: fixedExpense.outboundId })
        .from(fixedExpense)
        .where(eq(fixedExpense.billId, billId))
        .get() !== undefined,
    totalsByTag: (budgetPeriodId) => totalsByTag(database, budgetPeriodId),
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
