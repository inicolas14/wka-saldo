import type { TransactionDate } from '@/shared/domain/transaction-date';

import type { OutboundType } from '../domain/outbound.schema';
import type { ListedOutbound, Repositories } from './ports';

export type OutboundDay = { date: TransactionDate; transactions: ListedOutbound[] };

/**
 * The transactions that are not voided, grouped by date, the newest date and entry first. With a
 * type, only the transactions of that type.
 */
export function listOutbound({ outbound }: Repositories, type?: OutboundType): OutboundDay[] {
  const days: OutboundDay[] = [];
  for (const transaction of outbound.list(type)) {
    const day = days.at(-1);
    if (day?.date === transaction.date) day.transactions.push(transaction);
    else days.push({ date: transaction.date, transactions: [transaction] });
  }
  return days;
}
