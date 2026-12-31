import { postToLedger } from '@/features/wallets-and-ledger/application/post-to-ledger';
import type { DebtPaymentId } from '@/shared/domain/ids';
import { addMoney } from '@/shared/domain/money';
import { err, ok, type Result } from '@/shared/lib/result';

import type { CreateDebtPayment } from '../domain/loan.schema';
import { outboundEntries } from '../domain/outbound.rules';
import { checkSpending, taggedPeriod, type SpendingError } from './check-spending';
import { standingLoan } from './get-loan';
import type { UnitOfWork } from './ports';

export type DebtPaymentError =
  | 'LoanRequired'
  | 'LoanSettled'
  | 'DateBeforeLoan'
  | 'PrincipalAboveOwed'
  | SpendingError;

/**
 * Saves a payment towards a Loan and its Posting, both or neither, and returns the payment's id.
 * The Wallet loses the principal and interest as one amount, or a credit card owes that much more.
 * `now` decides which dates are in the future and when the Posting was created.
 */
export function recordDebtPayment(
  unitOfWork: UnitOfWork,
  input: CreateDebtPayment,
  now: Date = new Date(),
): Result<DebtPaymentId, DebtPaymentError> {
  const { loanId, principal, interest, isExtra } = input;
  if (loanId === null) return err('LoanRequired');
  if (principal < 0 || interest < 0) return err('AmountNotPositive');
  const checked = checkSpending({ ...input, amount: addMoney(principal, interest) }, now);
  if (!checked.ok) return checked;
  const { amount, walletId, transactionDate, tag } = checked.value;

  return unitOfWork.run<DebtPaymentId, DebtPaymentError>((repositories) => {
    const loan = repositories.loans.get(loanId);
    if (!loan) throw new Error(`Loan ${loanId} does not exist`);
    const { isSettled, balance } = standingLoan(repositories, loan, now);
    if (isSettled) return err('LoanSettled');
    if (transactionDate < loan.startDate) return err('DateBeforeLoan');
    if (principal > balance) return err('PrincipalAboveOwed');
    if (taggedPeriod(repositories, tag).isClosed) return err('PeriodClosed');

    const id = repositories.debtPayments.insert({
      loanId,
      principal,
      interest,
      isExtra,
      walletId,
      transactionDate,
      tag,
    });
    const posted = postToLedger(repositories, {
      transactionDate,
      createdDate: now.toISOString(),
      sourceType: 'DebtPayment',
      sourceId: id,
      entries: outboundEntries({ type: 'DebtPayment', walletId, amount }),
    });
    return posted.ok ? ok(id) : posted;
  });
}
