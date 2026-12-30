import type { WalletId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';

import { balanceChange, walletBalance } from '../domain/ledger.rules';
import type { Wallet } from '../domain/wallet.schema';
import type { RecordedEntry, Repositories } from './ports';

export type WalletEntry = Pick<RecordedEntry, 'id' | 'date' | 'sourceType'> & {
  /** What the entry added to the balance, negative when it lowered it. */
  change: Money;
  /** The other Wallet the money went to or came from, or null when only one Wallet was involved. */
  counterpart: { name: string; flow: 'to' | 'from' } | null;
};

export type WalletWithEntries = Pick<Wallet, 'name' | 'walletType'> & {
  balance: Money;
  /** Newest first: by date, then by id. */
  entries: WalletEntry[];
};

/** A Wallet, active or archived, with its balance and the entries behind it, or null. */
export function getWallet({ wallets, ledger }: Repositories, id: WalletId): WalletWithEntries | null {
  const wallet = wallets.get(id);
  if (!wallet) return null;

  const { name, walletType } = wallet;
  return {
    name,
    walletType,
    balance: walletBalance(walletType, ledger.totalsFor(id)),
    entries: ledger
      .entriesFor(id)
      .map(({ id, date, sourceType, direction, amount, otherWalletName }) => ({
        id,
        date,
        sourceType,
        change: balanceChange(walletType, direction, amount),
        counterpart:
          otherWalletName === null
            ? null
            : { name: otherWalletName, flow: direction === 'Debit' ? 'from' : 'to' },
      })),
  };
}
