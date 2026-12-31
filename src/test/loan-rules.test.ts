import {
  loanStanding,
  calculatedMonthlyPayment,
  installmentNumbers,
  principalOwedAfter,
  suggestedSplit,
} from '@/features/outbound-transactions/domain/loan.rules';
import type {
  LoanPaymentFigures,
  LoanTerms,
} from '@/features/outbound-transactions/domain/loan.schema';
import { findCurrency } from '@/shared/domain/currency';
import { parseMoney } from '@/shared/domain/money';
import { DebtPaymentIdSchema } from '@/shared/domain/ids';
import { MoneySchema, type Money } from '@/shared/domain/money.schema';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

const money = (units: number) => MoneySchema.parse(units);
const date = (text: string) => TransactionDateSchema.parse(text);

/** The text as an amount in the currency's smallest unit. */
const amountIn = (code: string, text: string) => {
  const amount = parseMoney(text, findCurrency(code)!.decimals);
  if (amount === null) throw new Error(`${text} is not an amount`);
  return amount;
};

const terms = (
  principal: number,
  interestRate: string,
  rateUnit: LoanTerms['rateUnit'],
  term: number,
  interestType: LoanTerms['interestType'],
): LoanTerms => ({ principal: money(principal), interestRate, rateUnit, term, interestType });

test.each<[string, LoanTerms, string, string]>([
  [
    '100,000 at 1.5% a month, reducing balance',
    terms(10000000, '1.5', 'Month', 12, 'ReducingBalance'),
    '9168.00',
    '60492.42',
  ],
  [
    '100,000 at 18% a year, reducing balance',
    terms(10000000, '18', 'Year', 12, 'ReducingBalance'),
    '9168.00',
    '60492.42',
  ],
  [
    '50,000 at 1% a month, add-on',
    terms(5000000, '1', 'Month', 12, 'AddOn'),
    '4666.67',
    '29166.67',
  ],
])('%s has its monthly payment and principal owed after 5', (_, loan, payment, owed) => {
  expect(calculatedMonthlyPayment(loan)).toBe(amountIn('PHP', payment));
  expect(principalOwedAfter(loan, 5)).toBe(amountIn('PHP', owed));
});

test.each<[LoanTerms['interestType']]>([['ReducingBalance'], ['AddOn']])(
  '10,000 at no interest over 3 months is paid in thirds (%s)',
  (interestType) => {
    const loan = terms(1000000, '0', 'Month', 3, interestType);

    expect(calculatedMonthlyPayment(loan)).toBe(amountIn('PHP', '3333.33'));
    expect(principalOwedAfter(loan, 1)).toBe(amountIn('PHP', '6666.67'));
  },
);

test.each<[string, LoanTerms, number, number]>([
  ['reducing balance', terms(100000, '1.5', 'Month', 12, 'ReducingBalance'), 9168, 60492],
  ['add-on', terms(50000, '1', 'Month', 12, 'AddOn'), 4667, 29167],
  ['no interest', terms(10000, '0', 'Month', 3, 'AddOn'), 3333, 0],
])('in a currency with no decimals, %s rounds to whole units', (_, loan, payment, owed) => {
  expect(calculatedMonthlyPayment(loan)).toBe(payment);
  expect(principalOwedAfter(loan, Math.min(5, loan.term))).toBe(owed);
});

test.each<[string, LoanTerms, number]>([
  ['a payment of 2.5', terms(5, '0', 'Month', 2, 'AddOn'), 3],
  // 100 + 100 x 0.5% = 100.5
  ['add-on interest of half a unit', terms(100, '0.5', 'Month', 1, 'AddOn'), 101],
  // 300 x 1.015 = 304.5
  ['a reducing balance payment of 304.5', terms(300, '1.5', 'Month', 1, 'ReducingBalance'), 305],
])('%s rounds away from zero', (_, loan, expected) => {
  expect(calculatedMonthlyPayment(loan)).toBe(expected);
});

test('nothing is owed once every payment of the term is made', () => {
  const loan = terms(10000000, '1.5', 'Month', 12, 'ReducingBalance');

  expect(principalOwedAfter(loan, 0)).toBe(10000000);
  expect(principalOwedAfter(loan, 12)).toBe(0);
});

const loan = {
  ...terms(10000000, '1.5', 'Month', 12, 'ReducingBalance'),
  replacedPayment: null,
  startDate: date('2026-01-10'),
  dueDay: 20,
  paymentsMade: 5,
  owedWhenAdded: money(6049242),
};

test('a Loan stands with what is owed, the payments left and the next due date', () => {
  expect(loanStanding(loan, [], date('2026-06-21'))).toEqual({
    balance: 6049242,
    remainingPayments: 7,
    calculatedPayment: 916800,
    monthlyPayment: 916800,
    isSettled: false,
    currentMonth: { month: 6, year: 2026 },
    isMonthPaid: false,
    nextDueDate: '2026-07-20',
  });
});

test('a replaced payment is the monthly payment, beside the calculated one', () => {
  expect(
    loanStanding({ ...loan, replacedPayment: money(917500) }, [], date('2026-06-01')),
  ).toMatchObject({ calculatedPayment: 916800, monthlyPayment: 917500 });
});

test('a Loan with nothing owed is settled and has no due date', () => {
  expect(loanStanding({ ...loan, owedWhenAdded: money(0) }, [], date('2026-06-01'))).toMatchObject({
    balance: 0,
    remainingPayments: 7,
    isSettled: true,
    nextDueDate: null,
  });
});

test.each([
  ['on the due day', '2026-01-10', 20, '2026-06-20', '2026-06-20'],
  ['the day after it', '2026-01-10', 20, '2026-06-21', '2026-07-20'],
  ['before the month of the start', '2026-03-05', 20, '2026-03-05', '2026-03-20'],
  ['on the start date itself', '2026-03-20', 20, '2026-03-20', '2026-04-20'],
  ['with the start past the due day', '2026-03-25', 20, '2026-03-25', '2026-04-20'],
  ['in a shorter month', '2026-01-31', 31, '2026-02-01', '2026-02-28'],
  ['across a year', '2026-01-10', 5, '2026-12-06', '2027-01-05'],
])('the next due date %s is after the start', (_, startDate, dueDay, today, expected) => {
  expect(
    loanStanding({ ...loan, startDate: date(startDate), dueDay }, [], date(today)),
  ).toMatchObject({
    nextDueDate: expected,
  });
});

/** A payment towards a Loan. */
const payment = (
  id: number,
  on: string,
  principal: number,
  isExtra = false,
): LoanPaymentFigures => ({
  id: DebtPaymentIdSchema.parse(id),
  date: date(on),
  principal: money(principal),
  isExtra,
});

test('each payment lowers what is owed, and an Extra Payment leaves the payments left alone', () => {
  const payments = [payment(1, '2026-05-20', 100000), payment(2, '2026-05-21', 200000, true)];

  expect(loanStanding(loan, payments, date('2026-06-01'))).toMatchObject({
    balance: 5749242,
    remainingPayments: 6,
    isMonthPaid: false,
    nextDueDate: '2026-06-20',
  });
});

test("once this month's Installment is paid, the next one is due the month after", () => {
  expect(
    loanStanding(loan, [payment(1, '2026-06-02', 100000)], date('2026-06-15')),
  ).toMatchObject({ isMonthPaid: true, nextDueDate: '2026-07-20' });
});

test("an Extra Payment doesn't count as the month's Installment", () => {
  expect(
    loanStanding(loan, [payment(1, '2026-06-02', 100000, true)], date('2026-06-15')),
  ).toMatchObject({ isMonthPaid: false, nextDueDate: '2026-06-20' });
});

test('a Loan with nothing owed is settled, even with payments left', () => {
  expect(
    loanStanding(loan, [payment(1, '2026-06-02', 6049242)], date('2026-06-15')),
  ).toMatchObject({ balance: 0, remainingPayments: 6, isSettled: true, nextDueDate: null });
});

test('the payments left never go below zero', () => {
  const payments = Array.from({ length: 8 }, (_, index) => payment(index + 1, '2026-06-02', 1));

  expect(loanStanding(loan, payments, date('2026-06-15'))).toMatchObject({ remainingPayments: 0 });
});

test('Installments are numbered by date, then by id, after the payments already made', () => {
  const payments = [
    payment(1, '2026-06-20', 1),
    payment(2, '2026-05-20', 1),
    payment(3, '2026-05-25', 1, true),
    payment(4, '2026-05-20', 1),
  ];

  expect([...installmentNumbers(loan, payments)]).toEqual([
    [2, 6],
    [4, 7],
    [1, 8],
  ]);
});

/** The suggested parts of each payment of a new Loan, paid as suggested until nothing is owed. */
function paidAsSuggested(figures: LoanTerms) {
  const added = { ...loan, ...figures, paymentsMade: 0, owedWhenAdded: figures.principal };
  const splits: { principal: Money; interest: Money }[] = [];
  const payments: LoanPaymentFigures[] = [];
  let standing = loanStanding(added, payments, date('2026-06-01'));
  while (!standing.isSettled && splits.length < figures.term) {
    const split = suggestedSplit(added, standing);
    splits.push(split);
    payments.push(payment(splits.length, '2026-06-01', split.principal));
    standing = loanStanding(added, payments, date('2026-06-01'));
  }
  return { splits, balance: standing.balance };
}

test('100,000 at 1.5% a month over 12 months is suggested in parts that clear it', () => {
  const { splits, balance } = paidAsSuggested(
    terms(10000000, '1.5', 'Month', 12, 'ReducingBalance'),
  );

  expect(splits).toHaveLength(12);
  expect(splits[0]).toEqual({ principal: 766800, interest: 150000 });
  expect(splits[11]).toEqual({ principal: 903250, interest: 13549 });
  expect(balance).toBe(0);
});

test('50,000 at 1% add-on is always suggested 500.00 of interest', () => {
  const { splits, balance } = paidAsSuggested(terms(5000000, '1', 'Month', 12, 'AddOn'));

  expect(splits.map((split) => split.interest)).toEqual(Array(12).fill(50000));
  expect(balance).toBe(0);
});

test('10,000 at no interest over 3 months ends with 3,333.34', () => {
  const { splits } = paidAsSuggested(terms(1000000, '0', 'Month', 3, 'AddOn'));

  expect(splits.map((split) => split.principal)).toEqual([333333, 333333, 333334]);
});

test("the lender's figure is what gets split", () => {
  expect(
    suggestedSplit(
      { ...loan, replacedPayment: money(1000000) },
      { balance: money(6049242), remainingPayments: 7 },
    ),
  ).toEqual({ principal: 909261, interest: 90739 });
});

test('the suggested principal stays between zero and what is owed', () => {
  expect(
    suggestedSplit(
      { ...loan, replacedPayment: money(50000) },
      { balance: money(6049242), remainingPayments: 7 },
    ),
  ).toEqual({ principal: 0, interest: 90739 });
  expect(suggestedSplit(loan, { balance: money(100000), remainingPayments: 7 })).toEqual({
    principal: 100000,
    interest: 1500,
  });
});

test('with no payments left, everything still owed is suggested', () => {
  expect(suggestedSplit(loan, { balance: money(2000000), remainingPayments: 0 })).toMatchObject({
    principal: 2000000,
  });
});
