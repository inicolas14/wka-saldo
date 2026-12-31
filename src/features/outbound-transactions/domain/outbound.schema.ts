import { z } from 'zod';

import type { BillId, DebtPaymentId, OutboundId, WalletId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';

import type { PeriodTag } from './tagging.rules';

/** The types an outbound transaction with a base record can have. */
export const OutboundTypeSchema = z.enum(['Fixed', 'Variable', 'Discretionary', 'Financial']);
export type OutboundType = z.infer<typeof OutboundTypeSchema>;

/** Every type of spending: those of an outbound transaction, and a Debt Payment. */
export type SpendingType = OutboundType | 'DebtPayment';

/** Which record a piece of spending is. Ids are unique only among records of the same kind. */
export type SpendingRef =
  | { type: OutboundType; id: OutboundId }
  | { type: 'DebtPayment'; id: DebtPaymentId };

/** Where the money of a Financial Out can go. */
export const AssetTypeSchema = z.enum([
  'Savings',
  'Stocks',
  'Crypto',
  'REITs',
  'Insurance',
  'Other',
]);
export type AssetType = z.infer<typeof AssetTypeSchema>;

/** What the user enters for a transaction of any type. */
type CreateSharedFields = {
  amount: Money;
  /** The Wallet the money left, or null when none is chosen. */
  walletId: WalletId | null;
  transactionDate: TransactionDate;
  /** The Budget Period or Sub-Period the spending counts against, or null when none is chosen. */
  tag: PeriodTag | null;
};

export type CreateFixedExpense = CreateSharedFields & {
  type: 'Fixed';
  /** The Bill being paid, or null when none is chosen. */
  billId: BillId | null;
};

export type CreateVariableExpense = CreateSharedFields & {
  type: 'Variable';
  name: string;
  merchant?: string;
  isEssential: boolean;
};

export type CreateDiscretionaryExpense = CreateSharedFields & {
  type: 'Discretionary';
  name: string;
  occasion?: string;
};

export type CreateFinancialOut = CreateSharedFields & {
  type: 'Financial';
  targetAsset: string;
  /** Null when none is chosen. */
  assetType: AssetType | null;
};

export type CreateOutbound =
  | CreateFixedExpense
  | CreateVariableExpense
  | CreateDiscretionaryExpense
  | CreateFinancialOut;
