import type { WalletId } from '@/shared/domain/ids';
import { addMoney, subtractMoney } from '@/shared/domain/money';
import { ZERO_MONEY, type Money } from '@/shared/domain/money.schema';
import { err, ok, type Result } from '@/shared/lib/result';

import { NO_TOTALS, walletBalance, type LedgerTotals } from '../domain/ledger.rules';
import { LedgerPostingSchema, type LedgerPosting } from '../domain/ledger.schema';
import { canGoBelowZero } from '../domain/wallet.rules';
import type { Repositories } from './ports';

export type PostingError =
  | { type: 'ArchivedWallet'; walletId: WalletId; walletName: string }
  | { type: 'InsufficientFunds'; walletId: WalletId; walletName: string; shortfall: Money };

/**
 * Saves a Posting through the repositories of the caller's unit of work, and returns its id.
 * Refuses one that touches an archived Wallet, or that would leave a Wallet other than a credit
 * card below zero. Throws when the Posting is malformed or unbalanced.
 */
export function postToLedger(
  { wallets, ledger }: Repositories,
  posting: LedgerPosting,
): Result<number, PostingError> {
  const validPosting = LedgerPostingSchema.parse(posting);

  for (const [walletId, change] of changesByWallet(validPosting)) {
    const wallet = wallets.get(walletId);
    if (!wallet) throw new Error(`A Posting names Wallet ${walletId}, which does not exist`);
    const named = { walletId, walletName: wallet.name };
    if (!wallet.isActive) return err({ type: 'ArchivedWallet', ...named });

    const totals = ledger.totalsFor(walletId);
    const balance = walletBalance(wallet.walletType, {
      debit: addMoney(totals.debit, change.debit),
      credit: addMoney(totals.credit, change.credit),
    });
    if (balance < 0 && !canGoBelowZero(wallet.walletType)) {
      const shortfall = subtractMoney(ZERO_MONEY, balance);
      return err({ type: 'InsufficientFunds', ...named, shortfall });
    }
  }

  return ok(ledger.insert(validPosting));
}

/** What the Posting adds to the debit and credit totals of each Wallet it touches. */
function changesByWallet({ entries }: LedgerPosting): Map<WalletId, LedgerTotals> {
  const changes = new Map<WalletId, LedgerTotals>();
  for (const { walletId, direction, amount } of entries) {
    if (walletId === undefined) continue;
    const { debit, credit } = changes.get(walletId) ?? NO_TOTALS;
    changes.set(walletId, {
      debit: direction === 'Debit' ? addMoney(debit, amount) : debit,
      credit: direction === 'Credit' ? addMoney(credit, amount) : credit,
    });
  }
  return changes;
}
