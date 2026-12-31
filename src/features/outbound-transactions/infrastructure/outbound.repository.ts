import { desc, eq, sql } from 'drizzle-orm';

import { wallet } from '@/features/wallets-and-ledger/infrastructure/wallet.table';
import type { Database } from '@/shared/infrastructure/db/database';

import type { OutboundRepository } from '../application/ports';
import { outboundTransaction, variableExpense } from './outbound.table';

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
        .select({
          id: outboundTransaction.id,
          type: outboundTransaction.type,
          name: sql<string>`${outboundTransaction.name}`,
          walletName: wallet.name,
          amount: outboundTransaction.amount,
          date: outboundTransaction.transactionDate,
        })
        .from(outboundTransaction)
        .innerJoin(wallet, eq(wallet.id, outboundTransaction.walletId))
        .where(eq(outboundTransaction.isVoided, false))
        .orderBy(desc(outboundTransaction.transactionDate), desc(outboundTransaction.id))
        .all(),
  };
}
