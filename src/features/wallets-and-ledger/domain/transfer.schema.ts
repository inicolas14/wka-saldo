import { z } from 'zod';

import { WalletIdSchema } from '@/shared/domain/ids';
import { MoneySchema } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

import { REMARKS_MAX_LENGTH } from './ledger.schema';

export const CreateTransferSchema = z.object({
  fromWalletId: WalletIdSchema,
  toWalletId: WalletIdSchema,
  /** What the destination Wallet receives. */
  amount: MoneySchema,
  /** The Transfer Fee, paid by the source Wallet on top of the amount. */
  fee: MoneySchema.optional(),
  transactionDate: TransactionDateSchema,
  remarks: z.string().trim().max(REMARKS_MAX_LENGTH).optional(),
});

export type CreateTransfer = z.infer<typeof CreateTransferSchema>;
