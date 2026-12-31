import { isSameMonth, monthOf } from '@/features/budgets-and-periods/domain/budget-period.rules';
import type { CalendarMonth } from '@/features/budgets-and-periods/domain/budget-period.schema';
import type { DebtPaymentId } from '@/shared/domain/ids';
import { addMoney, subtractMoney } from '@/shared/domain/money';
import { MoneySchema, ZERO_MONEY, type Money } from '@/shared/domain/money.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';
import { addMonths, dueDateIn } from '@/shared/lib/day-due';

import type { LoanFigures, LoanPaymentFigures, LoanTerms, RateUnit } from './loan.schema';

/** The longest term, in months. */
export const MAX_TERM = 1200;

/** Unsigned digits: up to three before the decimal point and six after it. */
const RATE_PATTERN = /^(\d{0,3})(?:\.(\d{0,6}))?$/;

/** A whole number over another. */
type Fraction = { numerator: bigint; denominator: bigint };

/** The rate a month as a part of one, or null when the text is not a rate. */
function monthlyRateOf(interestRate: string, rateUnit: RateUnit): Fraction | null {
  const match = RATE_PATTERN.exec(interestRate);
  if (!match) return null;
  const [, whole, decimals = ''] = match;
  if (whole === '' && decimals === '') return null;

  const percentAMonth = rateUnit === 'Year' ? 100 * 12 : 100;
  return {
    numerator: BigInt(whole + decimals),
    denominator: BigInt(`1${'0'.repeat(decimals.length)}`) * BigInt(percentAMonth),
  };
}

/** Whether the text is an interest rate: unsigned, with at most six decimals and below 1,000. */
export function isInterestRate(text: string): boolean {
  return monthlyRateOf(text, 'Month') !== null;
}

/** Whether this is a term a Loan can have: a whole number of months from 1 to `MAX_TERM`. */
export function isTerm(term: number | null): term is number {
  return term !== null && Number.isInteger(term) && term >= 1 && term <= MAX_TERM;
}

/** The base multiplied by itself `exponent` times. */
function power(base: bigint, exponent: number): bigint {
  let result = BigInt(1);
  for (let square = base, left = exponent; left > 0; left = Math.floor(left / 2)) {
    if (left % 2 === 1) result *= square;
    square *= square;
  }
  return result;
}

/** The quotient as an amount, rounded to a whole unit with halves away from zero. */
function roundedAmount(numerator: bigint, denominator: bigint): Money {
  const two = BigInt(2);
  return MoneySchema.parse(Number((numerator * two + denominator) / (denominator * two)));
}

function requireMonthlyRate({ interestRate, rateUnit }: LoanTerms): Fraction {
  const rate = monthlyRateOf(interestRate, rateUnit);
  if (!rate) throw new Error(`"${interestRate}" is not an interest rate`);
  return rate;
}

/** The monthly payment that the terms work out to. */
export function calculatedMonthlyPayment(terms: LoanTerms): Money {
  const { numerator: rate, denominator: whole } = requireMonthlyRate(terms);
  const principal = BigInt(terms.principal);
  const term = BigInt(terms.term);

  if (rate === BigInt(0)) return roundedAmount(principal, term);
  if (terms.interestType === 'AddOn') {
    return roundedAmount(principal * (whole + rate * term), term * whole);
  }
  const grown = power(whole + rate, terms.term);
  return roundedAmount(principal * rate * grown, whole * (grown - power(whole, terms.term)));
}

/** The principal still owed once that many monthly payments are made. */
export function principalOwedAfter(terms: LoanTerms, payments: number): Money {
  const { term, interestType } = terms;
  if (payments >= term) return ZERO_MONEY;

  const { numerator: rate, denominator: whole } = requireMonthlyRate(terms);
  const principal = BigInt(terms.principal);

  if (rate === BigInt(0) || interestType === 'AddOn') {
    return roundedAmount(principal * BigInt(term - payments), BigInt(term));
  }
  const grown = power(whole + rate, term);
  const paidOff = power(whole + rate, payments) * power(whole, term - payments);
  return roundedAmount(principal * (grown - paidOff), grown - power(whole, term));
}

/**
 * The first date, on or after `today` and after the start date, that a payment is due. With this
 * month's Installment paid, it is in a later month.
 */
function nextDueDate(
  startDate: TransactionDate,
  dueDay: number,
  today: TransactionDate,
  isMonthPaid: boolean,
): TransactionDate {
  const month = monthOf(today > startDate ? today : startDate);
  const date = dueDateIn(month, dueDay);
  const isAhead = !isMonthPaid && date >= today && date > startDate;
  return isAhead ? date : dueDateIn(addMonths(month, 1), dueDay);
}

/**
 * The monthly payments made on the Loan: those made before it was added, plus the Installments
 * among these payments.
 */
export function totalPaymentsMade(
  { paymentsMade }: Pick<LoanFigures, 'paymentsMade'>,
  payments: LoanPaymentFigures[],
): number {
  return paymentsMade + installmentsAmong(payments).length;
}

/** Where a Loan stands on a day. */
export type LoanStanding = {
  /** The principal still owed. */
  balance: Money;
  remainingPayments: number;
  calculatedPayment: Money;
  /** The replaced payment, or the calculated one when it isn't replaced. */
  monthlyPayment: Money;
  /** Whether nothing is owed. */
  isSettled: boolean;
  /** The month of the day. */
  currentMonth: CalendarMonth;
  /** Whether an Installment is dated in the current month. An Extra Payment is not one. */
  isMonthPaid: boolean;
  /** The next date a payment is due. Null once the Loan is settled. */
  nextDueDate: TransactionDate | null;
};

/** The payments that are Installments: all but the Extra Payments. */
const installmentsAmong = (payments: LoanPaymentFigures[]) =>
  payments.filter((payment) => !payment.isExtra);

/**
 * Where the Loan stands on `today`. `payments` are the payments towards it that are not voided, in
 * any order.
 */
export function loanStanding(
  loan: LoanFigures,
  payments: LoanPaymentFigures[],
  today: TransactionDate,
): LoanStanding {
  const paid = payments.reduce((total, payment) => addMoney(total, payment.principal), ZERO_MONEY);
  const balance = subtractMoney(loan.owedWhenAdded, paid);
  const installments = installmentsAmong(payments);
  const calculatedPayment = calculatedMonthlyPayment(loan);
  const isSettled = balance <= ZERO_MONEY;
  const currentMonth = monthOf(today);
  const isMonthPaid = installments.some(({ date }) => isSameMonth(monthOf(date), currentMonth));
  return {
    balance,
    remainingPayments: Math.max(loan.term - totalPaymentsMade(loan, payments), 0),
    calculatedPayment,
    monthlyPayment: loan.replacedPayment ?? calculatedPayment,
    isSettled,
    currentMonth,
    isMonthPaid,
    nextDueDate: isSettled ? null : nextDueDate(loan.startDate, loan.dueDay, today, isMonthPaid),
  };
}

/**
 * The number of each Installment among these payments, by id: the payments made before the Loan was
 * added, plus its place among the Installments by date, then by id.
 */
export function installmentNumbers(
  { paymentsMade }: Pick<LoanFigures, 'paymentsMade'>,
  payments: LoanPaymentFigures[],
): Map<DebtPaymentId, number> {
  const ordered = installmentsAmong(payments).sort(
    (first, second) => first.date.localeCompare(second.date) || first.id - second.id,
  );
  return new Map(ordered.map(({ id }, index) => [id, paymentsMade + index + 1]));
}

/** The parts of a payment towards a Loan. */
export type PaymentSplit = {
  principal: Money;
  /** The interest and charges. */
  interest: Money;
};

/**
 * The suggested parts of the next payment. Interest is a month's rate on the balance for a reducing
 * balance, and on the original principal for add-on. Principal is the rest of the monthly payment,
 * between zero and the balance, or the whole balance with one payment or none left.
 */
export function suggestedSplit(
  loan: LoanFigures,
  { balance, remainingPayments }: Pick<LoanStanding, 'balance' | 'remainingPayments'>,
): PaymentSplit {
  const rate = requireMonthlyRate(loan);
  const charged = loan.interestType === 'AddOn' ? loan.principal : balance;
  const interest = roundedAmount(BigInt(charged) * rate.numerator, rate.denominator);
  if (remainingPayments <= 1) return { principal: balance, interest };

  const monthly = loan.replacedPayment ?? calculatedMonthlyPayment(loan);
  const rest = subtractMoney(monthly, interest);
  return { principal: MoneySchema.parse(Math.min(Math.max(rest, 0), balance)), interest };
}
