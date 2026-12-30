import { and, eq, ne } from 'drizzle-orm';

import type { Database } from '@/shared/infrastructure/db/database';

import type { WalletRepository } from '../application/ports';
import { wallet } from './wallet.table';

const nameKeyOf = (name: string) => name.normalize('NFC').toLowerCase();

const walletColumns = {
  id: wallet.id,
  name: wallet.name,
  walletType: wallet.walletType,
  isActive: wallet.isActive,
};

export function createWalletRepository(database: Database): WalletRepository {
  const listByState = (isActive: boolean) =>
    database.select(walletColumns).from(wallet).where(eq(wallet.isActive, isActive)).all();

  return {
    insert: ({ name, walletType }) =>
      database
        .insert(wallet)
        .values({ name, nameKey: nameKeyOf(name), walletType })
        .returning({ id: wallet.id })
        .get().id,
    update: ({ id, name, isActive }) => {
      database
        .update(wallet)
        .set({ name, nameKey: nameKeyOf(name), isActive })
        .where(eq(wallet.id, id))
        .run();
    },
    get: (id) =>
      database.select(walletColumns).from(wallet).where(eq(wallet.id, id)).get() ?? null,
    listActive: () => listByState(true),
    listArchived: () => listByState(false),
    activeNameExists: (name, exceptId) =>
      database
        .select({ id: wallet.id })
        .from(wallet)
        .where(
          and(
            eq(wallet.nameKey, nameKeyOf(name)),
            eq(wallet.isActive, true),
            exceptId === undefined ? undefined : ne(wallet.id, exceptId),
          ),
        )
        .get() !== undefined,
    anyExists: () => database.select({ id: wallet.id }).from(wallet).limit(1).get() !== undefined,
  };
}
