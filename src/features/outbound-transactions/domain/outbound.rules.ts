import type { NewLedgerEntry } from '@/features/wallets-and-ledger/domain/ledger.schema';
import type { WalletId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';

import type { SpendingType } from './outbound.schema';

/** What decides the effect of spending on the Ledger. */
export type OutboundLegs = {
  type: SpendingType;
  walletId: WalletId;
  amount: Money;
};

/**
 * The entries of an outbound transaction or a Debt Payment: a debit to the expense account named
 * after its type and a credit to the Wallet.
 */
export function outboundEntries({ type, walletId, amount }: OutboundLegs): NewLedgerEntry[] {
  return [
    { direction: 'Debit', amount, accountKind: 'Expense', accountName: type },
    { direction: 'Credit', amount, accountKind: 'Wallet', walletId },
  ];
}
