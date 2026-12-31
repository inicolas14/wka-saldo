import {
  walletEffects,
  type PostingError,
  type WalletEffect,
} from '@/features/wallets-and-ledger/application/post-to-ledger';
import { ok, type Result } from '@/shared/lib/result';

import { outboundEntries, type OutboundLegs } from '../domain/outbound.rules';
import type { Repositories } from './ports';

/**
 * What saving a transaction or a Debt Payment of this amount would do to the Wallet, or why the
 * Wallet would refuse it. Saves nothing.
 */
export function previewOutbound(
  repositories: Repositories,
  spending: OutboundLegs,
): Result<WalletEffect, PostingError> {
  const effects = walletEffects(repositories, outboundEntries(spending));
  return effects.ok ? ok(effects.value.get(spending.walletId)!) : effects;
}
