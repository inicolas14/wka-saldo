import type { Currency } from '@/shared/domain/currency';
import { formatMoney } from '@/shared/domain/money';

import type { PostingError } from '../application/post-to-ledger';

/** The message for a Posting refused because of one of its Wallets. */
export function describePostingError(error: PostingError, currency: Currency): string {
  if (error.type === 'ArchivedWallet') return `${error.walletName} is archived.`;
  const shortfall = formatMoney(error.shortfall, currency);
  return `${error.walletName} would go below zero. It is short by ${shortfall}.`;
}
