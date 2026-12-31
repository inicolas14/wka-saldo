import type { BudgetPeriod } from '@/features/budgets-and-periods/domain/budget-period.schema';
import type { PostingError } from '@/features/wallets-and-ledger/application/post-to-ledger';
import type { BudgetPeriodId, WalletId } from '@/shared/domain/ids';
import { MAX_AMOUNT } from '@/shared/domain/money';
import type { Money } from '@/shared/domain/money.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';
import { toTransactionDate } from '@/shared/lib/local-date';
import { err, ok, type Result } from '@/shared/lib/result';

import type { PeriodTag } from '../domain/tagging.rules';
import type { Repositories } from './ports';

/** Why any spending can be refused. */
export type SpendingError =
  | 'WalletRequired'
  | 'PeriodRequired'
  | 'AmountNotPositive'
  | 'AmountTooLarge'
  | 'FutureDate'
  | 'PeriodClosed'
  | PostingError;

/** What all spending has, as entered. */
type EnteredSpending = {
  amount: Money;
  walletId: WalletId | null;
  transactionDate: TransactionDate;
  tag: PeriodTag | null;
};

type CheckedSpending = EnteredSpending & { walletId: WalletId; tag: PeriodTag };

/**
 * The spending with its Wallet and tag chosen, or why it is refused whatever the Wallet and Budget
 * Period hold. `now` decides which dates are in the future.
 */
export function checkSpending(
  { amount, walletId, transactionDate, tag }: EnteredSpending,
  now: Date,
): Result<CheckedSpending, SpendingError> {
  if (walletId === null) return err('WalletRequired');
  if (tag === null) return err('PeriodRequired');
  if (amount <= 0) return err('AmountNotPositive');
  if (amount > MAX_AMOUNT) return err('AmountTooLarge');
  if (transactionDate > toTransactionDate(now)) return err('FutureDate');

  return ok({ amount, walletId, transactionDate, tag });
}

/** The Budget Period the tag counts against. Throws when the tagged record doesn't exist. */
export function taggedPeriod(
  { budgetPeriods, subPeriods }: Repositories,
  tag: PeriodTag,
): BudgetPeriod {
  let periodId: BudgetPeriodId;
  if (tag.budgetPeriodId === undefined) {
    const subPeriod = subPeriods.get(tag.subPeriodId);
    if (!subPeriod) throw new Error(`Sub-Period ${tag.subPeriodId} does not exist`);
    periodId = subPeriod.budgetPeriodId;
  } else {
    periodId = tag.budgetPeriodId;
  }
  const period = budgetPeriods.get(periodId);
  if (!period) throw new Error(`Budget Period ${periodId} does not exist`);
  return period;
}
