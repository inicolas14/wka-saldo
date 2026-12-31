import { useDatabase } from '@/providers/database-provider';
import { BillIdSchema } from '@/shared/domain/ids';
import { notifyIfSaved, useSavedData } from '@/shared/ui/saved-data';

import { addBill } from '../application/add-bill';
import { getBill, type DatedBill } from '../application/get-bill';
import { listBills } from '../application/list-bills';
import type { CreateBill } from '../domain/bill.schema';
import { createRepositories, createUnitOfWork } from '../infrastructure/unit-of-work';

/** The active Bills, the soonest due first. Updates after every save. */
export function useBills(): DatedBill[] {
  const database = useDatabase();
  return useSavedData(() => listBills(createRepositories(database)));
}

/** The Bill with this id, or null when there is none. Updates after every save. */
export function useBill(id: number): DatedBill | null {
  const database = useDatabase();
  return useSavedData(() => {
    const billId = BillIdSchema.safeParse(id);
    return billId.success ? getBill(createRepositories(database), billId.data) : null;
  });
}

/** Returns a function that adds a Bill and reloads the screens showing Bills. */
export function useAddBill() {
  const database = useDatabase();

  return (input: CreateBill) => notifyIfSaved(addBill(createUnitOfWork(database), input));
}
