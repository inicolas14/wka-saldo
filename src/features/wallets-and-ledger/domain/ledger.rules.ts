import { subtractMoney } from '@/shared/domain/money';
import type { WalletId } from '@/shared/domain/ids';
import { ZERO_MONEY, type Money } from '@/shared/domain/money.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';

import type { LedgerPosting } from './ledger.schema';
import { normalBalanceFor } from './wallet.rules';
import type { WalletType } from './wallet.schema';

export type LedgerTotals = {
  debit: Money;
  credit: Money;
};

export const NO_TOTALS: LedgerTotals = { debit: ZERO_MONEY, credit: ZERO_MONEY };

/** A Wallet's balance from its debit and credit totals. On a credit card it is the amount owed. */
export function walletBalance(walletType: WalletType, { debit, credit }: LedgerTotals): Money {
  return normalBalanceFor(walletType) === 'Debit'
    ? subtractMoney(debit, credit)
    : subtractMoney(credit, debit);
}

type WalletOpening = {
  walletId: WalletId;
  amountHeld: Money;
  transactionDate: TransactionDate;
  createdDate: string;
};

/** The Posting that brings money held into a new Wallet, or null when it holds nothing. */
export function walletOpeningPosting({
  walletId,
  amountHeld,
  transactionDate,
  createdDate,
}: WalletOpening): LedgerPosting | null {
  if (amountHeld === ZERO_MONEY) return null;

  return {
    transactionDate,
    createdDate,
    sourceType: 'WalletOpening',
    sourceId: walletId,
    entries: [
      { direction: 'Debit', amount: amountHeld, accountKind: 'Wallet', walletId },
      {
        direction: 'Credit',
        amount: amountHeld,
        accountKind: 'Equity',
        accountName: 'OpeningBalanceEquity',
      },
    ],
  };
}
