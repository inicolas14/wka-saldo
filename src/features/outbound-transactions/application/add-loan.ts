import type { LoanId } from '@/shared/domain/ids';
import { MAX_AMOUNT } from '@/shared/domain/money';
import { isDueDay } from '@/shared/lib/day-due';
import { toTransactionDate } from '@/shared/lib/local-date';
import { err, ok, type Result } from '@/shared/lib/result';

import { isInterestRate, isTerm, principalOwedAfter } from '../domain/loan.rules';
import type { CreateLoan } from '../domain/loan.schema';
import { standingLoan } from './get-loan';
import type { NewLoan, UnitOfWork } from './ports';

export type LoanError =
  | 'NameRequired'
  | 'NameTaken'
  | 'PrincipalNotPositive'
  | 'PrincipalTooLarge'
  | 'RateNegative'
  | 'RateInvalid'
  | 'InterestTypeRequired'
  | 'TermInvalid'
  | 'StartDateInFuture'
  | 'DueDayInvalid'
  | 'PaymentsMadeInvalid'
  | 'PaymentsMadeAboveTerm'
  | 'OwedNegative'
  | 'OwedAbovePrincipal'
  | 'PaymentNotPositive'
  | 'PaymentTooLarge';

/**
 * The Loan to save, with its text trimmed, a blank lender left out and the principal owed worked
 * out when none is entered, or why the input is refused whatever is already saved.
 */
function checkLoan(input: CreateLoan, now: Date): Result<NewLoan, LoanError> {
  const { principal, rateUnit, term, interestType, replacedPayment } = input;
  const { startDate, dueDay, paymentsMade } = input;
  const name = input.name.trim();
  const interestRate = input.interestRate.trim();

  if (!name) return err('NameRequired');
  if (principal <= 0) return err('PrincipalNotPositive');
  if (principal > MAX_AMOUNT) return err('PrincipalTooLarge');
  if (interestRate.startsWith('-')) return err('RateNegative');
  if (!isInterestRate(interestRate)) return err('RateInvalid');
  if (interestType === null) return err('InterestTypeRequired');
  if (!isTerm(term)) return err('TermInvalid');
  if (startDate > toTransactionDate(now)) return err('StartDateInFuture');
  if (!isDueDay(dueDay)) return err('DueDayInvalid');
  if (!Number.isInteger(paymentsMade) || paymentsMade < 0) return err('PaymentsMadeInvalid');
  if (paymentsMade > term) return err('PaymentsMadeAboveTerm');

  const terms = { principal, interestRate, rateUnit, term, interestType };
  const owedWhenAdded = input.owedWhenAdded ?? principalOwedAfter(terms, paymentsMade);
  if (owedWhenAdded < 0) return err('OwedNegative');
  if (owedWhenAdded > principal) return err('OwedAbovePrincipal');
  if (replacedPayment !== null && replacedPayment <= 0) return err('PaymentNotPositive');
  if (replacedPayment !== null && replacedPayment > MAX_AMOUNT) return err('PaymentTooLarge');

  return ok({
    ...terms,
    name,
    lender: input.lender?.trim() || null,
    replacedPayment,
    startDate,
    dueDay,
    paymentsMade,
    owedWhenAdded,
  });
}

/**
 * Saves a new Loan and returns its id. No Wallet changes and nothing is posted. Refused when an
 * unsettled Loan has the name, ignoring case.
 */
export function addLoan(
  unitOfWork: UnitOfWork,
  input: CreateLoan,
  now: Date = new Date(),
): Result<LoanId, LoanError> {
  const checked = checkLoan(input, now);
  if (!checked.ok) return checked;
  const added = checked.value;

  return unitOfWork.run<LoanId, LoanError>((repositories) => {
    const isTaken = repositories.loans
      .listNamed(added.name)
      .some((named) => !standingLoan(repositories, named, now).isSettled);
    return isTaken ? err('NameTaken') : ok(repositories.loans.insert(added));
  });
}
