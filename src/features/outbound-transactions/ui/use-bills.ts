import type { CalendarMonth } from '@/features/budgets-and-periods/domain/budget-period.schema';
import { useDatabase } from '@/providers/database-provider';
import { BillIdSchema, type BillId } from '@/shared/domain/ids';
import type { TransactionDate } from '@/shared/domain/transaction-date';
import { notifyIfSaved, useSavedData } from '@/shared/ui/saved-data';

import { addBill } from '../application/add-bill';
import { deleteBill, editBill, startBill, stopBill } from '../application/change-bill';
import { findPaidDueMonth } from '../application/find-paid-due-month';
import { getBill, type DatedBill, type StoppedBill } from '../application/get-bill';
import { billHasPayments, listBillPayments } from '../application/list-bill-payments';
import { listBills, listStoppedBills } from '../application/list-bills';
import type { ListedOutbound } from '../application/ports';
import type { CreateBill } from '../domain/bill.schema';
import { createRepositories, createUnitOfWork } from '../infrastructure/unit-of-work';

/** The active Bills, the soonest due first. Updates after every save. */
export function useBills(): DatedBill[] {
  const database = useDatabase();
  return useSavedData(() => listBills(createRepositories(database)));
}

/** The Stopped Bills, by name. Updates after every save. */
export function useStoppedBills(): StoppedBill[] {
  const database = useDatabase();
  return useSavedData(() => listStoppedBills(createRepositories(database)));
}

/** The Bill with this id, or null when there is none. Updates after every save. */
export function useBill(id: number): DatedBill | StoppedBill | null {
  const database = useDatabase();
  return useSavedData(() => {
    const billId = BillIdSchema.safeParse(id);
    return billId.success ? getBill(createRepositories(database), billId.data) : null;
  });
}

/** The payments of the Bill with this id, newest first. Updates after every save. */
export function useBillPayments(id: number): ListedOutbound[] {
  const database = useDatabase();
  return useSavedData(() => {
    const billId = BillIdSchema.safeParse(id);
    return billId.success ? listBillPayments(createRepositories(database), billId.data) : [];
  });
}

/** Whether the Bill with this id has any payment, voided ones included. Updates after every save. */
export function useBillHasPayments(id: number): boolean {
  const database = useDatabase();
  return useSavedData(() => {
    const billId = BillIdSchema.safeParse(id);
    return billId.success && billHasPayments(createRepositories(database), billId.data);
  });
}

/**
 * The due month that a payment of the Bill made on `paidOn` would cover, when it is already paid,
 * or null. Updates after every save.
 */
export function usePaidDueMonth(billId: BillId, paidOn: TransactionDate): CalendarMonth | null {
  const database = useDatabase();
  return useSavedData(() => findPaidDueMonth(createRepositories(database), billId, paidOn));
}

/** Returns a function that adds a Bill and reloads the screens showing Bills. */
export function useAddBill() {
  const database = useDatabase();

  return (input: CreateBill) => notifyIfSaved(addBill(createUnitOfWork(database), input));
}

/** Returns a function that edits a Bill and reloads the screens showing Bills. */
export function useEditBill() {
  const database = useDatabase();

  return (id: BillId, input: CreateBill) =>
    notifyIfSaved(editBill(createUnitOfWork(database), id, input));
}

/** Functions that stop, start and delete a Bill and reload the screens showing Bills. */
export function useBillChanges() {
  const database = useDatabase();

  return {
    stop: (id: BillId) => notifyIfSaved(stopBill(createUnitOfWork(database), id)),
    start: (id: BillId, newName?: string) =>
      notifyIfSaved(startBill(createUnitOfWork(database), id, newName)),
    remove: (id: BillId) => notifyIfSaved(deleteBill(createUnitOfWork(database), id)),
  };
}
