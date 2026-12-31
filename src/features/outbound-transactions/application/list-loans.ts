import { standingLoan, type StandingLoan } from './get-loan';
import type { Repositories } from './ports';

/** Sorts after every date, for a Loan with no next due date. */
const NEVER_DUE = '9999-99-99';

/**
 * The Loans as of `now`, the soonest next due date first and those due the same day by name, with
 * Settled ones last.
 */
export function listLoans(repositories: Repositories, now: Date = new Date()): StandingLoan[] {
  return repositories.loans
    .list()
    .map((loan) => standingLoan(repositories, loan, now))
    .sort(
      (first, second) =>
        (first.nextDueDate ?? NEVER_DUE).localeCompare(second.nextDueDate ?? NEVER_DUE) ||
        first.name.localeCompare(second.name),
    );
}
