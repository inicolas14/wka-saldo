import { useDatabase } from '@/providers/database-provider';
import { LoanIdSchema } from '@/shared/domain/ids';
import { notifyIfSaved, useSavedData } from '@/shared/ui/saved-data';

import { addLoan } from '../application/add-loan';
import { getLoan, type StandingLoan } from '../application/get-loan';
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

/** Returns a function that adds a Loan and reloads the screens showing Loans. */
export function useAddLoan() {
  const database = useDatabase();

  return (input: CreateLoan) => notifyIfSaved(addLoan(createUnitOfWork(database), input));
}
