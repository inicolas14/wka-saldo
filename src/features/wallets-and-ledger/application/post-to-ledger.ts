import type { WalletId } from '@/shared/domain/ids';
import { addMoney, negateMoney } from '@/shared/domain/money';
import type { Money } from '@/shared/domain/money.schema';
import { err, ok, type Result } from '@/shared/lib/result';

import { NO_TOTALS, walletBalance, type LedgerTotals } from '../domain/ledger.rules';
import {
  LedgerPostingSchema,
  type LedgerPosting,
  type NewLedgerEntry,
} from '../domain/ledger.schema';
import { canGoBelowZero } from '../domain/wallet.rules';
import type { WalletType } from '../domain/wallet.schema';
import type { Repositories } from './ports';

export type PostingError =
  | { type: 'ArchivedWallet'; walletId: WalletId; walletName: string }
  | { type: 'InsufficientFunds'; walletId: WalletId; walletName: string; shortfall: Money };

/** What a Posting does to one Wallet. On a credit card the amounts are what is owed. */
export type WalletEffect = {
  walletName: string;
  walletType: WalletType;
  /** What the Posting adds to the balance, negative when it lowers it. */
  change: Money;
  /** The balance once the Posting is saved. */
  balance: Money;
};

/**
 * What these entries would do to each Wallet they touch, saving nothing. Refuses entries that
 * touch an archived Wallet, or that would leave a Wallet other than a credit card below zero.
 */
export function walletEffects(
  { wallets, ledger }: Repositories,
  entries: NewLedgerEntry[],
): Result<Map<WalletId, WalletEffect>, PostingError> {
  const effects = new Map<WalletId, WalletEffect>();

  for (const [walletId, change] of changesByWallet(entries)) {
    const wallet = wallets.get(walletId);
    if (!wallet) throw new Error(`A Posting names Wallet ${walletId}, which does not exist`);
    const { name: walletName, walletType } = wallet;
    const named = { walletId, walletName };
    if (!wallet.isActive) return err({ type: 'ArchivedWallet', ...named });

    const totals = ledger.totalsFor(walletId);
    const balance = walletBalance(walletType, {
      debit: addMoney(totals.debit, change.debit),
      credit: addMoney(totals.credit, change.credit),
    });
    if (balance < 0 && !canGoBelowZero(walletType)) {
      const shortfall = negateMoney(balance);
      return err({ type: 'InsufficientFunds', ...named, shortfall });
    }
    effects.set(walletId, {
      walletName,
      walletType,
      change: walletBalance(walletType, change),
      balance,
    });
  }

  return ok(effects);
}

/**
 * Saves a Posting through the repositories of the caller's unit of work, and returns its id.
 * Refuses one that touches an archived Wallet, or that would leave a Wallet other than a credit
 * card below zero. Throws when the Posting is malformed or unbalanced.
 */
export function postToLedger(
  repositories: Repositories,
  posting: LedgerPosting,
): Result<number, PostingError> {
  const validPosting = LedgerPostingSchema.parse(posting);

  const effects = walletEffects(repositories, validPosting.entries);
  if (!effects.ok) return effects;

  return ok(repositories.ledger.insert(validPosting));
}

/** What the entries add to the debit and credit totals of each Wallet they touch. */
function changesByWallet(entries: NewLedgerEntry[]): Map<WalletId, LedgerTotals> {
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
