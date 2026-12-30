import { absMoney, subtractMoney } from '@/shared/domain/money';
import type { WalletId } from '@/shared/domain/ids';
import { ZERO_MONEY, type Money } from '@/shared/domain/money.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';

import type { Direction, LedgerPosting } from './ledger.schema';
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

/** What one entry adds to a Wallet's balance, negative when the entry lowers it. */
export function balanceChange(walletType: WalletType, direction: Direction, amount: Money): Money {
  return walletBalance(
    walletType,
    direction === 'Debit' ? { ...NO_TOTALS, debit: amount } : { ...NO_TOTALS, credit: amount },
  );
}

type WalletOpening = {
  walletId: WalletId;
  walletType: WalletType;
  /** What the Wallet holds, or what is owed on it for a credit card. */
  openingBalance: Money;
  transactionDate: TransactionDate;
  createdDate: string;
};

/**
 * The Posting that gives a new Wallet its Opening Balance, or null when the balance is zero. A
 * negative balance posts the two entries in the opposite directions.
 */
export function walletOpeningPosting({
  walletId,
  walletType,
  openingBalance,
  transactionDate,
  createdDate,
}: WalletOpening): LedgerPosting | null {
  if (openingBalance === ZERO_MONEY) return null;

  const raises = openingBalance > 0;
  const amount = absMoney(openingBalance);
  const walletDirection: Direction =
    (normalBalanceFor(walletType) === 'Debit') === raises ? 'Debit' : 'Credit';
  const equityDirection: Direction = walletDirection === 'Debit' ? 'Credit' : 'Debit';

  return {
    transactionDate,
    createdDate,
    sourceType: 'WalletOpening',
    sourceId: walletId,
    entries: [
      { direction: walletDirection, amount, accountKind: 'Wallet', walletId },
      {
        direction: equityDirection,
        amount,
        accountKind: 'Equity',
        accountName: 'OpeningBalanceEquity',
      },
    ],
  };
}
