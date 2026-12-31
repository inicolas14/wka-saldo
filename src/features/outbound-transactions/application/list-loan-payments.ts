import type { LoanId } from '@/shared/domain/ids';
import { addMoney } from '@/shared/domain/money';
import type { Money } from '@/shared/domain/money.schema';

import { installmentNumbers } from '../domain/loan.rules';
import type { RecordedDebtPayment, Repositories } from './ports';

export type LoanPayment = RecordedDebtPayment & {
  /** The principal and interest together. */
  amount: Money;
  /** Its number among the Loan's Installments, or null for an Extra Payment. */
  installmentNumber: number | null;
};

/** Whether the Loan has any payment, voided ones included. */
export function loanHasPayments({ debtPayments }: Repositories, loanId: LoanId): boolean {
  return debtPayments.loanHasPayments(loanId);
}

/** The payments of the Loan that are not voided, newest first: by date, then by id. */
export function listLoanPayments(
  { loans, debtPayments }: Repositories,
  loanId: LoanId,
): LoanPayment[] {
  const loan = loans.get(loanId);
  if (!loan) return [];
  const payments = debtPayments.listForLoan(loanId);
  const numbers = installmentNumbers(loan, payments);
  return payments.map((payment) => ({
    ...payment,
    amount: addMoney(payment.principal, payment.interest),
    installmentNumber: numbers.get(payment.id) ?? null,
  }));
}
