import type { TransactionDate } from '@/shared/domain/transaction-date';

import type { SpendingType } from '../domain/outbound.schema';
import type { SpendingScope } from '../domain/tagging.rules';
import type { ListedOutbound, Repositories } from './ports';

export type OutboundDay = { date: TransactionDate; transactions: ListedOutbound[] };

/**
 * The transactions and Debt Payments that are not voided, grouped by date, the newest date and
 * entry first. With a type, only those of that type.
 */
export function listOutbound({ outbound }: Repositories, type?: SpendingType): OutboundDay[] {
  return groupByDay(outbound.list(type));
}

/**
 * The transactions and Debt Payments of this part of the spending, grouped as `listOutbound` groups
 * them.
 */
export function listSpending({ outbound }: Repositories, scope: SpendingScope): OutboundDay[] {
  return groupByDay(outbound.listWithin(scope));
}

/** Consecutive transactions of the same date gathered under it, in the order given. */
function groupByDay(transactions: ListedOutbound[]): OutboundDay[] {
  const days: OutboundDay[] = [];
  for (const transaction of transactions) {
    const day = days.at(-1);
    if (day?.date === transaction.date) day.transactions.push(transaction);
    else days.push({ date: transaction.date, transactions: [transaction] });
  }
  return days;
}
