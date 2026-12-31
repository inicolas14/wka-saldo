import type { LoanId } from '@/shared/domain/ids';
import { toTransactionDate } from '@/shared/lib/local-date';

import { loanStanding, type LoanStanding } from '../domain/loan.rules';
import type { Loan } from '../domain/loan.schema';
import type { Repositories } from './ports';

/** A Loan with what is owed on it, its payments left and when the next one is due. */
export type StandingLoan = Loan & LoanStanding;

/** The Loan with where its payments leave it as of `now`. */
export function standingLoan(
  { debtPayments }: Repositories,
  loan: Loan,
  now: Date,
): StandingLoan {
  const payments = debtPayments.listForLoan(loan.id);
  return { ...loan, ...loanStanding(loan, payments, toTransactionDate(now)) };
}

/** The Loan with this id as of `now`, or null when there is none. */
export function getLoan(
  repositories: Repositories,
  id: LoanId,
  now: Date = new Date(),
): StandingLoan | null {
  const loan = repositories.loans.get(id);
  return loan && standingLoan(repositories, loan, now);
}
