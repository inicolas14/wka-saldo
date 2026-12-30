import type { Money } from '@/shared/domain/money.schema';
import { ok, type Result } from '@/shared/lib/result';

import { transferEntries } from '../domain/ledger.rules';
import type { CreateTransfer } from '../domain/transfer.schema';
import type { Repositories } from './ports';
import { walletEffects, type WalletEffect } from './post-to-ledger';
import { checkTransfer, type TransferError } from './transfer-money';

export type TransferReview = {
  from: WalletEffect;
  to: WalletEffect;
  fee: Money;
};

/**
 * What saving this Transfer would do to each Wallet, or why it would be refused. Saves nothing.
 * `now` decides which dates are in the future.
 */
export function reviewTransfer(
  repositories: Repositories,
  input: CreateTransfer,
  now: Date = new Date(),
): Result<TransferReview, TransferError> {
  const checked = checkTransfer(input, now);
  if (!checked.ok) return checked;

  const effects = walletEffects(repositories, transferEntries(checked.value));
  if (!effects.ok) return effects;

  const { fromWalletId, toWalletId, fee } = checked.value;
  return ok({
    from: effects.value.get(fromWalletId)!,
    to: effects.value.get(toWalletId)!,
    fee,
  });
}
