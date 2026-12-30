import { z } from 'zod';

import { WalletIdSchema } from '@/shared/domain/ids';
import { PositiveMoneySchema } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

export const REMARKS_MAX_LENGTH = 200;

export const DirectionSchema = z.enum(['Debit', 'Credit']);
export type Direction = z.infer<typeof DirectionSchema>;

export const AccountKindSchema = z.enum(['Wallet', 'Income', 'Expense', 'Equity']);
export type AccountKind = z.infer<typeof AccountKindSchema>;

/** The outbound types, the inbound types and the two System Accounts. */
export const AccountNameSchema = z.enum([
  'Fixed',
  'Variable',
  'Discretionary',
  'Financial',
  'DebtPayment',
  'Employment',
  'Freelance',
  'Passive',
  'Liquidation',
  'Windfall',
  'TransferFee',
  'OpeningBalanceEquity',
]);
export type AccountName = z.infer<typeof AccountNameSchema>;

export const SourceTypeSchema = z.enum([
  'Inbound',
  'Outbound',
  'DebtPayment',
  'Transfer',
  'WalletOpening',
  'Void',
]);
export type SourceType = z.infer<typeof SourceTypeSchema>;

export const NewLedgerEntrySchema = z
  .object({
    direction: DirectionSchema,
    amount: PositiveMoneySchema,
    accountKind: AccountKindSchema,
    walletId: WalletIdSchema.optional(),
    accountName: AccountNameSchema.optional(),
  })
  .refine(
    (entry) => (entry.walletId === undefined) !== (entry.accountName === undefined),
    'An entry has either a walletId or an accountName',
  )
  .refine(
    (entry) => (entry.accountKind === 'Wallet') === (entry.walletId !== undefined),
    'walletId is set exactly when accountKind is Wallet',
  );

export type NewLedgerEntry = z.infer<typeof NewLedgerEntrySchema>;

function isBalanced(entries: { direction: Direction; amount: number }[]): boolean {
  const sum = (direction: Direction) =>
    entries
      .filter((entry) => entry.direction === direction)
      .reduce((total, entry) => total + entry.amount, 0);
  return sum('Debit') === sum('Credit');
}

export const LedgerPostingSchema = z
  .object({
    transactionDate: TransactionDateSchema,
    createdDate: z.iso.datetime(),
    sourceType: SourceTypeSchema,
    sourceId: z.number().int().positive(),
    remarks: z.string().max(REMARKS_MAX_LENGTH).optional(),
    entries: z.array(NewLedgerEntrySchema).min(2),
  })
  .refine((posting) => isBalanced(posting.entries), 'Debits must equal credits');

export type LedgerPosting = z.infer<typeof LedgerPostingSchema>;
