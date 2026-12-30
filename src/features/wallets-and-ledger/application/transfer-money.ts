import type { TransferId } from '@/shared/domain/ids';
import { MAX_AMOUNT } from '@/shared/domain/money';
import { ZERO_MONEY } from '@/shared/domain/money.schema';
import { toTransactionDate } from '@/shared/lib/local-date';
import { err, ok, type Result } from '@/shared/lib/result';

import { transferPosting } from '../domain/ledger.rules';
import { CreateTransferSchema, type CreateTransfer } from '../domain/transfer.schema';
import type { NewTransfer, UnitOfWork } from './ports';
import { postToLedger, type PostingError } from './post-to-ledger';

export type TransferError =
  | 'SameWallet'
  | 'AmountNotPositive'
  | 'NegativeFee'
  | 'AmountTooLarge'
  | 'FutureDate'
  | 'RemarksTooLong'
  | PostingError;

/**
 * Saves a Transfer and its Posting, both or neither, and returns the Transfer's id. The
 * destination receives the amount and the source loses the amount plus the fee.
 * `now` decides which dates are in the future and when the Posting was created.
 */
export function transferMoney(
  unitOfWork: UnitOfWork,
  input: CreateTransfer,
  now: Date = new Date(),
): Result<TransferId, TransferError> {
  const checked = checkTransfer(input, now);
  if (!checked.ok) return checked;

  return unitOfWork.run<TransferId, TransferError>((repositories) => {
    const transferId = repositories.transfers.insert(checked.value);
    const posted = postToLedger(
      repositories,
      transferPosting({ ...checked.value, transferId, createdDate: now.toISOString() }),
    );
    return posted.ok ? ok(transferId) : posted;
  });
}

/**
 * The Transfer to save, with the fee filled in and a blank note left out, or why the input is
 * refused whatever the Wallets hold.
 */
export function checkTransfer(
  { fromWalletId, toWalletId, amount, fee = ZERO_MONEY, transactionDate, remarks }: CreateTransfer,
  now: Date,
): Result<NewTransfer, TransferError> {
  if (fromWalletId === toWalletId) return err('SameWallet');
  if (amount <= 0) return err('AmountNotPositive');
  if (fee < 0) return err('NegativeFee');
  if (amount > MAX_AMOUNT || fee > MAX_AMOUNT) return err('AmountTooLarge');
  if (transactionDate > toTransactionDate(now)) return err('FutureDate');
  const validRemarks = CreateTransferSchema.shape.remarks.safeParse(remarks);
  if (!validRemarks.success) return err('RemarksTooLong');

  return ok({
    fromWalletId,
    toWalletId,
    amount,
    fee,
    transactionDate,
    remarks: validRemarks.data || undefined,
  });
}
