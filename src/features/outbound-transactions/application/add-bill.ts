import type { BillId } from '@/shared/domain/ids';
import { MAX_AMOUNT } from '@/shared/domain/money';
import { isDueDay } from '@/shared/lib/day-due';
import { err, ok, type Result } from '@/shared/lib/result';

import type { CreateBill } from '../domain/bill.schema';
import type { NewBill, UnitOfWork } from './ports';

export type BillError =
  | 'NameRequired'
  | 'NameTaken'
  | 'AmountNotPositive'
  | 'AmountTooLarge'
  | 'DueMonthRequired'
  | 'DueDayInvalid';

/** Whether this is a month of the year: a whole number from 1 to 12. */
function isMonth(month: number | null): month is number {
  return month !== null && Number.isInteger(month) && month >= 1 && month <= 12;
}

/**
 * The Bill to save, with its text trimmed, a blank provider left out and no due month when it is
 * monthly, or why the input is refused whatever is already saved.
 */
export function checkBill(input: CreateBill): Result<NewBill, BillError> {
  const { usualAmount, monthsBetween, dueMonth, dueDay } = input;
  const name = input.name.trim();
  if (!name) return err('NameRequired');
  if (usualAmount <= 0) return err('AmountNotPositive');
  if (usualAmount > MAX_AMOUNT) return err('AmountTooLarge');
  if (monthsBetween !== 1 && !isMonth(dueMonth)) return err('DueMonthRequired');
  if (!isDueDay(dueDay)) return err('DueDayInvalid');

  return ok({
    name,
    provider: input.provider?.trim() || null,
    usualAmount,
    monthsBetween,
    dueMonth: monthsBetween === 1 ? null : dueMonth,
    dueDay,
  });
}

/**
 * Saves a new active Bill and returns its id. No Wallet changes and nothing is posted. Refused
 * when an active Bill has the name, ignoring case.
 */
export function addBill(unitOfWork: UnitOfWork, input: CreateBill): Result<BillId, BillError> {
  const checked = checkBill(input);
  if (!checked.ok) return checked;
  const added = checked.value;

  return unitOfWork.run<BillId, BillError>(({ bills }) =>
    bills.activeNameExists(added.name) ? err('NameTaken') : ok(bills.insert(added)),
  );
}
