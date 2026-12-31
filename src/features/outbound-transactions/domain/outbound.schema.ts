import { z } from 'zod';

import type { BudgetPeriodId, WalletId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';

/** The types an outbound transaction can have. */
export const OutboundTypeSchema = z.enum(['Fixed', 'Variable', 'Discretionary', 'Financial']);
export type OutboundType = z.infer<typeof OutboundTypeSchema>;

/** What the user enters to record a Variable Expense. */
export type CreateVariableExpense = {
  type: 'Variable';
  name: string;
  merchant?: string;
  isEssential: boolean;
  amount: Money;
  /** The Wallet the money left, or null when none is chosen. */
  walletId: WalletId | null;
  transactionDate: TransactionDate;
  /** The Budget Period the spending counts against, or null when none is chosen. */
  budgetPeriodId: BudgetPeriodId | null;
};

export type CreateOutbound = CreateVariableExpense;
