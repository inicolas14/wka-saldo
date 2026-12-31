import { useDatabase } from '@/providers/database-provider';
import { LoanIdSchema, type LoanId } from '@/shared/domain/ids';
import { notifyIfSaved, useSavedData } from '@/shared/ui/saved-data';

import { addLoan } from '../application/add-loan';
import { deleteLoan, editLoan } from '../application/change-loan';
import { getLoan, type StandingLoan } from '../application/get-loan';
import { listLoanPayments, loanHasPayments, type LoanPayment } from '../application/list-loan-payments';
import { listLoans } from '../application/list-loans';
import type { CreateLoan } from '../domain/loan.schema';
import { createRepositories, createUnitOfWork } from '../infrastructure/unit-of-work';

/** The Loans, the soonest due first and Settled ones last. Updates after every save. */
export function useLoans(): StandingLoan[] {
  const database = useDatabase();
  return useSavedData(() => listLoans(createRepositories(database)));
}

/** The Loan with this id, or null when there is none. Updates after every save. */
export function useLoan(id: number): StandingLoan | null {
  const database = useDatabase();
  return useSavedData(() => {
    const loanId = LoanIdSchema.safeParse(id);
    return loanId.success ? getLoan(createRepositories(database), loanId.data) : null;
  });
}

/** The payments of the Loan with this id, newest first. Updates after every save. */
export function useLoanPayments(id: number): LoanPayment[] {
  const database = useDatabase();
  return useSavedData(() => {
    const loanId = LoanIdSchema.safeParse(id);
    return loanId.success ? listLoanPayments(createRepositories(database), loanId.data) : [];
  });
}

/** Whether the Loan with this id has any payment, voided ones included. Updates after every save. */
export function useLoanHasPayments(id: number): boolean {
  const database = useDatabase();
  return useSavedData(() => {
    const loanId = LoanIdSchema.safeParse(id);
    return loanId.success && loanHasPayments(createRepositories(database), loanId.data);
  });
}

/** Returns a function that adds a Loan and reloads the screens showing Loans. */
export function useAddLoan() {
  const database = useDatabase();

  return (input: CreateLoan) => notifyIfSaved(addLoan(createUnitOfWork(database), input));
}

/** Returns a function that edits a Loan and reloads the screens showing Loans. */
export function useEditLoan() {
  const database = useDatabase();

  return (id: LoanId, input: CreateLoan) =>
    notifyIfSaved(editLoan(createUnitOfWork(database), id, input));
}

/** Returns a function that deletes a Loan and reloads the screens showing Loans. */
export function useDeleteLoan() {
  const database = useDatabase();

  return (id: LoanId) => notifyIfSaved(deleteLoan(createUnitOfWork(database), id));
}
