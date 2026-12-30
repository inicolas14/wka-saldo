import type { WalletId } from '@/shared/domain/ids';
import { MAX_AMOUNT } from '@/shared/domain/money';
import { ZERO_MONEY } from '@/shared/domain/money.schema';
import { toTransactionDate } from '@/shared/lib/local-date';
import { err, ok, type Result } from '@/shared/lib/result';

import { walletOpeningPosting } from '../domain/ledger.rules';
import { canGoBelowZero } from '../domain/wallet.rules';
import { WalletSchema, type CreateWallet } from '../domain/wallet.schema';
import type { UnitOfWork } from './ports';
import { postToLedger, type PostingError } from './post-to-ledger';

export type OpenWalletError =
  | 'InvalidName'
  | 'NameTaken'
  | 'NegativeBalance'
  | 'AmountTooLarge'
  | 'FutureDate'
  | PostingError;

/**
 * Adds a Wallet and posts its Opening Balance, both or neither, and returns the Wallet's id. On a
 * credit card the Opening Balance is the amount owed, negative when the card is overpaid.
 * `now` decides which opening dates are in the future and when the Posting was created.
 */
export function openWallet(
  unitOfWork: UnitOfWork,
  { name, walletType, openingBalance = ZERO_MONEY, openingDate }: CreateWallet,
  now: Date = new Date(),
): Result<WalletId, OpenWalletError> {
  const validName = WalletSchema.shape.name.safeParse(name);
  if (!validName.success) return err('InvalidName');
  if (openingBalance < 0 && !canGoBelowZero(walletType)) return err('NegativeBalance');
  if (Math.abs(openingBalance) > MAX_AMOUNT) return err('AmountTooLarge');
  if (openingDate > toTransactionDate(now)) return err('FutureDate');

  return unitOfWork.run<WalletId, OpenWalletError>((repositories) => {
    if (repositories.wallets.activeNameExists(validName.data)) return err('NameTaken');

    const walletId = repositories.wallets.insert({ name: validName.data, walletType });
    const posting = walletOpeningPosting({
      walletId,
      walletType,
      openingBalance,
      transactionDate: openingDate,
      createdDate: now.toISOString(),
    });
    if (posting) {
      const posted = postToLedger(repositories, posting);
      if (!posted.ok) return posted;
    }
    return ok(walletId);
  });
}
