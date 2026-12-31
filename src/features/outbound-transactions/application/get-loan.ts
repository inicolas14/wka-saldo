import type { LoanId } from '@/shared/domain/ids';
import { toTransactionDate } from '@/shared/lib/local-date';

import { loanStanding, type LoanStanding } from '../domain/loan.rules';
import type { Loan } from '../domain/loan.schema';
import type { Repositories } from './ports';

/** A Loan with what is owed on it, its payments left and when the next one is due. */
export type StandingLoan = Loan & LoanStanding;

/** The Loan with where it stands as of `now`. */
export function standingLoan(loan: Loan, now: Date): StandingLoan {
  return { ...loan, ...loanStanding(loan, toTransactionDate(now)) };
}

/** The Loan with this id as of `now`, or null when there is none. */
export function getLoan(
  { loans }: Repositories,
  id: LoanId,
  now: Date = new Date(),
): StandingLoan | null {
  const loan = loans.get(id);
  return loan && standingLoan(loan, now);
}
