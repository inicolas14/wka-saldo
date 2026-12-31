import type { LoanId } from '@/shared/domain/ids';
import { toTransactionDate } from '@/shared/lib/local-date';
import { err, ok, type Result } from '@/shared/lib/result';

import { loanStanding, totalPaymentsMade } from '../domain/loan.rules';
import type { CreateLoan, Loan } from '../domain/loan.schema';
import { checkLoan, type LoanError } from './add-loan';
import { isAnyUnsettled, requireLoan } from './get-loan';
import { loanHasPayments } from './list-loan-payments';
import type { UnitOfWork } from './ports';

export type LoanEditError = LoanError | 'OwedBelowPaid' | 'TermBelowPaymentsMade';

/**
 * Replaces every detail of a Loan. Its payments keep their amounts, no Wallet changes and nothing
 * is posted. Refused when the principal owed when added is less than the principal paid since, or
 * the term less than the payments made; voided payments count towards neither. Also refused when
 * another unsettled Loan has the name, ignoring case, unless this one keeps its name and stays
 * Settled. Throws when there is no such Loan.
 */
export function editLoan(
  unitOfWork: UnitOfWork,
  id: LoanId,
  input: CreateLoan,
  now: Date = new Date(),
): Result<Loan, LoanEditError> {
  const checked = checkLoan(input, now);
  if (!checked.ok) return checked;

  return unitOfWork.run<Loan, LoanEditError>((repositories) => {
    const edited = { ...requireLoan(repositories, id), ...checked.value };
    const payments = repositories.debtPayments.listForLoan(id);
    const { balance, isSettled } = loanStanding(edited, payments, toTransactionDate(now));
    if (totalPaymentsMade(edited, payments) > edited.term) return err('TermBelowPaymentsMade');
    if (balance < 0) return err('OwedBelowPaid');

    // The Loans saved under the new name, this one among them when its name is unchanged.
    const named = repositories.loans.listNamed(edited.name);
    const isRenamed = !named.some((other) => other.id === id);
    const others = named.filter((other) => other.id !== id);
    const isTaken = isAnyUnsettled(repositories, others, now);
    if (isTaken && (isRenamed || !isSettled)) return err('NameTaken');
    repositories.loans.update(edited);
    return ok(edited);
  });
}

export type LoanDeleteError = 'HasPayments';

/**
 * Deletes a Loan that has no payments, voided ones included, and returns its id. No Wallet changes
 * and nothing is posted. Throws when there is no such Loan.
 */
export function deleteLoan(unitOfWork: UnitOfWork, id: LoanId): Result<LoanId, LoanDeleteError> {
  return unitOfWork.run<LoanId, LoanDeleteError>((repositories) => {
    requireLoan(repositories, id);
    if (loanHasPayments(repositories, id)) return err('HasPayments');
    repositories.loans.delete(id);
    return ok(id);
  });
}
