import type { DebtPaymentId, LoanId, WalletId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';

import type { PeriodTag } from './tagging.rules';

/** How a Loan's interest is worked out: on what is still owed, or always on the principal. */
export const INTEREST_TYPES = ['ReducingBalance', 'AddOn'] as const;
export type InterestType = (typeof INTEREST_TYPES)[number];

/** The stretch of time an interest rate is quoted for. */
export const RATE_UNITS = ['Month', 'Year'] as const;
export type RateUnit = (typeof RATE_UNITS)[number];

/** What decides a Loan's monthly payment. */
export type LoanTerms = {
  principal: Money;
  /** The percentage as typed, such as "1.5". */
  interestRate: string;
  rateUnit: RateUnit;
  /** The number of monthly payments. */
  term: number;
  interestType: InterestType;
};

/** What is saved about a Loan that its standing is worked out from. */
export type LoanFigures = LoanTerms & {
  /** The lender's monthly payment, used in place of the calculated one. Null when not replaced. */
  replacedPayment: Money | null;
  startDate: TransactionDate;
  /** The day of the month a payment is due, from 1 to 31. */
  dueDay: number;
  /** The monthly payments made before the Loan was added. */
  paymentsMade: number;
  /** The principal still owed when the Loan was added. */
  owedWhenAdded: Money;
};

export type Loan = LoanFigures & {
  id: LoanId;
  name: string;
  lender: string | null;
};

/** What the user enters for a new Loan. */
export type CreateLoan = {
  name: string;
  lender?: string;
  principal: Money;
  interestRate: string;
  rateUnit: RateUnit;
  /** Null when none is entered. */
  term: number | null;
  /** Null when none is chosen. */
  interestType: InterestType | null;
  replacedPayment: Money | null;
  startDate: TransactionDate;
  /** Null when none is entered. */
  dueDay: number | null;
  paymentsMade: number;
  /** Null to take the figure worked out from the terms and the payments made. */
  owedWhenAdded: Money | null;
};

/** What is saved about a Debt Payment that a Loan's standing is worked out from. */
export type LoanPaymentFigures = {
  id: DebtPaymentId;
  date: TransactionDate;
  principal: Money;
  /** Whether it is an Extra Payment, which uses up no Installment. */
  isExtra: boolean;
};

/** What the user enters for a payment towards a Loan. */
export type CreateDebtPayment = {
  type: 'DebtPayment';
  /** The Loan being paid, or null when none is chosen. */
  loanId: LoanId | null;
  principal: Money;
  /** The interest and charges. */
  interest: Money;
  isExtra: boolean;
  /** The Wallet the money left, or null when none is chosen. */
  walletId: WalletId | null;
  transactionDate: TransactionDate;
  /** The Budget Period or Sub-Period the spending counts against, or null when none is chosen. */
  tag: PeriodTag | null;
};
