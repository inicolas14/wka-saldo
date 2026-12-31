import type { NewLedgerEntry } from '@/features/wallets-and-ledger/domain/ledger.schema';
import type { WalletId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';

import type { OutboundType } from './outbound.schema';

/** What decides an outbound transaction's effect on the Ledger. */
export type OutboundLegs = {
  type: OutboundType;
  walletId: WalletId;
  amount: Money;
};

/**
 * The entries of an outbound transaction: a debit to the expense account named after its type
 * and a credit to the Wallet.
 */
export function outboundEntries({ type, walletId, amount }: OutboundLegs): NewLedgerEntry[] {
  return [
    { direction: 'Debit', amount, accountKind: 'Expense', accountName: type },
    { direction: 'Credit', amount, accountKind: 'Wallet', walletId },
  ];
}
