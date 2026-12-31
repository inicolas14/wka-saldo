import type { BillId } from '@/shared/domain/ids';
import { err, ok, type Result } from '@/shared/lib/result';

import type { Bill, CreateBill } from '../domain/bill.schema';
import { checkBill, type BillError } from './add-bill';
import { requireBill } from './get-bill';
import { billHasPayments } from './list-bill-payments';
import type { Repositories, UnitOfWork } from './ports';

export type BillStopError = 'AlreadyStopped';

export type BillDeleteError = 'HasPayments';

/** Why a Stopped Bill is not started. */
export type BillStartError = 'NameRequired' | 'NameTaken' | 'NotStopped';

/**
 * Replaces every detail of a Bill, leaving it active or stopped as it was. Payments keep their
 * amounts and show the new name. An active Bill is refused the name of another active one,
 * ignoring case.
 */
export function editBill(
  unitOfWork: UnitOfWork,
  id: BillId,
  input: CreateBill,
): Result<Bill, BillError> {
  const checked = checkBill(input);
  if (!checked.ok) return checked;

  return changeBill<BillError>(unitOfWork, id, (bill, { bills }) => {
    const edited = { ...bill, ...checked.value };
    if (edited.isActive && bills.activeNameExists(edited.name, id)) return err('NameTaken');
    return ok(edited);
  });
}

/**
 * Makes an active Bill a Stopped one, which can't be paid. It keeps its details and its
 * payments.
 */
export function stopBill(unitOfWork: UnitOfWork, id: BillId): Result<Bill, BillStopError> {
  return changeBill<BillStopError>(unitOfWork, id, (bill) =>
    bill.isActive ? ok({ ...bill, isActive: false }) : err('AlreadyStopped'),
  );
}

/**
 * Makes a Stopped Bill active again, under `newName` when given. No other active Bill may have
 * the name it returns under, ignoring case.
 */
export function startBill(
  unitOfWork: UnitOfWork,
  id: BillId,
  newName?: string,
): Result<Bill, BillStartError> {
  const trimmed = newName?.trim();
  if (trimmed === '') return err('NameRequired');

  return changeBill<BillStartError>(unitOfWork, id, (bill, { bills }) => {
    if (bill.isActive) return err('NotStopped');
    const started = { ...bill, name: trimmed ?? bill.name, isActive: true };
    return bills.activeNameExists(started.name, id) ? err('NameTaken') : ok(started);
  });
}

/**
 * Deletes a Bill that has no payments, voided ones included, and returns its id. Throws when
 * there is no such Bill.
 */
export function deleteBill(unitOfWork: UnitOfWork, id: BillId): Result<BillId, BillDeleteError> {
  return unitOfWork.run<BillId, BillDeleteError>((repositories) => {
    requireBill(repositories, id);
    if (billHasPayments(repositories, id)) return err('HasPayments');
    repositories.bills.delete(id);
    return ok(id);
  });
}

/**
 * Passes the Bill with this id to `change` and saves the Bill it returns, in one unit of work.
 * Throws when there is no such Bill.
 */
function changeBill<E>(
  unitOfWork: UnitOfWork,
  id: BillId,
  change: (bill: Bill, repositories: Repositories) => Result<Bill, E>,
): Result<Bill, E> {
  return unitOfWork.run<Bill, E>((repositories) => {
    const changed = change(requireBill(repositories, id), repositories);
    if (changed.ok) repositories.bills.update(changed.value);
    return changed;
  });
}
