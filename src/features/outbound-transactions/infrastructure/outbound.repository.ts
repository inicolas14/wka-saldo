import { desc, eq, sql } from 'drizzle-orm';

import { budgetPeriod } from '@/features/budgets-and-periods/infrastructure/budget-period.table';
import { wallet } from '@/features/wallets-and-ledger/infrastructure/wallet.table';
import type { Database } from '@/shared/infrastructure/db/database';

import type { OutboundRepository } from '../application/ports';
import { outboundTransaction, variableExpense } from './outbound.table';

/** The columns of a listed transaction, from the transaction joined to its Wallet. */
const listedColumns = {
  id: outboundTransaction.id,
  type: outboundTransaction.type,
  name: sql<string>`${outboundTransaction.name}`,
  walletName: wallet.name,
  amount: outboundTransaction.amount,
  date: outboundTransaction.transactionDate,
};

export function createOutboundRepository(database: Database): OutboundRepository {
  return {
    insert: ({ merchant, isEssential, ...transaction }) => {
      const { id } = database
        .insert(outboundTransaction)
        .values(transaction)
        .returning({ id: outboundTransaction.id })
        .get();
      database.insert(variableExpense).values({ outboundId: id, merchant, isEssential }).run();
      return id;
    },
    list: () =>
      database
        .select(listedColumns)
        .from(outboundTransaction)
        .innerJoin(wallet, eq(wallet.id, outboundTransaction.walletId))
        .where(eq(outboundTransaction.isVoided, false))
        .orderBy(desc(outboundTransaction.transactionDate), desc(outboundTransaction.id))
        .all(),
    get: (id) =>
      database
        .select({
          ...listedColumns,
          budgetPeriod: { month: budgetPeriod.month, year: budgetPeriod.year },
          merchant: variableExpense.merchant,
          isEssential: variableExpense.isEssential,
        })
        .from(outboundTransaction)
        .innerJoin(wallet, eq(wallet.id, outboundTransaction.walletId))
        .innerJoin(budgetPeriod, eq(budgetPeriod.id, outboundTransaction.budgetPeriodId))
        .leftJoin(variableExpense, eq(variableExpense.outboundId, outboundTransaction.id))
        .where(eq(outboundTransaction.id, id))
        .get() ?? null,
  };
}
