import type { InterestType, RateUnit } from '../domain/loan.schema';

export const INTEREST_TYPE_LABELS: Record<InterestType, string> = {
  ReducingBalance: 'Reducing balance',
  AddOn: 'Add-on',
};

export const INTEREST_TYPE_DESCRIPTIONS: Record<InterestType, string> = {
  ReducingBalance: 'Interest is charged on what you still owe, so it shrinks as you pay.',
  AddOn: 'Interest is charged on the amount borrowed, so it is the same every month.',
};

const RATE_UNIT_LABELS: Record<RateUnit, string> = {
  Month: 'a month',
  Year: 'a year',
};

/** A rate and the time it is for, such as "0.5% a month" for a rate typed ".5". */
export const interestRateLabel = (rate: string, unit: RateUnit) =>
  `${rate.replace(/^\./, '0.').replace(/\.$/, '')}% ${RATE_UNIT_LABELS[unit]}`;

/** A count of payments left, such as "1 payment left". */
export const paymentsLeftLabel = (count: number) =>
  `${count} ${count === 1 ? 'payment' : 'payments'} left`;

/** Which Installment a payment is, such as "10 of 24". */
export function installmentOfTerm(installmentNumber: number, term: number): string {
  return `${installmentNumber} of ${term}`;
}
