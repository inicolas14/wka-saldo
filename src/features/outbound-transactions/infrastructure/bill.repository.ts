import { and, eq, ne } from 'drizzle-orm';

import type { Database } from '@/shared/infrastructure/db/database';
import { nameKeyOf } from '@/shared/infrastructure/db/name-key';

import type { BillRepository } from '../application/ports';
import { bill } from './bill.table';

const billColumns = {
  id: bill.id,
  name: bill.name,
  provider: bill.provider,
  usualAmount: bill.usualAmount,
  monthsBetween: bill.monthsBetween,
  dueMonth: bill.dueMonth,
  dueDay: bill.dueDay,
  isActive: bill.isActive,
};

export function createBillRepository(database: Database): BillRepository {
  return {
    insert: (added) =>
      database
        .insert(bill)
        .values({ ...added, nameKey: nameKeyOf(added.name) })
        .returning({ id: bill.id })
        .get().id,
    update: ({ id, ...fields }) => {
      database
        .update(bill)
        .set({ ...fields, nameKey: nameKeyOf(fields.name) })
        .where(eq(bill.id, id))
        .run();
    },
    delete: (id) => {
      database.delete(bill).where(eq(bill.id, id)).run();
    },
    activeNameExists: (name, except) =>
      database
        .select({ id: bill.id })
        .from(bill)
        .where(
          and(
            eq(bill.nameKey, nameKeyOf(name)),
            eq(bill.isActive, true),
            except === undefined ? undefined : ne(bill.id, except),
          ),
        )
        .get() !== undefined,
    listActive: () => database.select(billColumns).from(bill).where(eq(bill.isActive, true)).all(),
    listStopped: () =>
      database.select(billColumns).from(bill).where(eq(bill.isActive, false)).all(),
    get: (id) => database.select(billColumns).from(bill).where(eq(bill.id, id)).get() ?? null,
  };
}
