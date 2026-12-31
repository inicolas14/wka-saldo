import type { DebtPaymentId } from '@/shared/domain/ids';
import { addMoney } from '@/shared/domain/money';
import type { Money } from '@/shared/domain/money.schema';

import { listLoanPayments } from './list-loan-payments';
import type { Repositories, StoredDebtPayment } from './ports';

/** Everything recorded about a Debt Payment, under its Loan's name. */
export type DebtPaymentDetails = Omit<StoredDebtPayment, 'loanName'> & {
  type: 'DebtPayment';
  name: string;
  /** The principal and interest together. */
  amount: Money;
  /** Its number among the Loan's Installments. Null for an Extra or a voided payment. */
  installmentNumber: number | null;
  /** The Loan's number of monthly payments. */
  term: number;
};

/** Everything recorded about the Debt Payment with this id, or null when there is none. */
export function getDebtPayment(
  repositories: Repositories,
  id: DebtPaymentId,
): DebtPaymentDetails | null {
  const stored = repositories.debtPayments.get(id);
  if (!stored) return null;
  const { loanName, ...payment } = stored;
  const loan = repositories.loans.get(payment.loanId);
  if (!loan) throw new Error(`Loan ${payment.loanId} does not exist`);
  const listed = listLoanPayments(repositories, payment.loanId).find((one) => one.id === id);
  return {
    ...payment,
    type: 'DebtPayment',
    name: loanName,
    amount: addMoney(payment.principal, payment.interest),
    installmentNumber: listed?.installmentNumber ?? null,
    term: loan.term,
  };
}
