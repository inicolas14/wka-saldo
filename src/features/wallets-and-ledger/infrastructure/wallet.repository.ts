import { and, eq } from 'drizzle-orm';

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
  return {
    insert: ({ name, walletType }) =>
      database
        .insert(wallet)
        .values({ name, nameKey: nameKeyOf(name), walletType })
        .returning({ id: wallet.id })
        .get().id,
    get: (id) =>
      database.select(walletColumns).from(wallet).where(eq(wallet.id, id)).get() ?? null,
    listActive: () =>
      database.select(walletColumns).from(wallet).where(eq(wallet.isActive, true)).all(),
    activeNameExists: (name) =>
      database
        .select({ id: wallet.id })
        .from(wallet)
        .where(and(eq(wallet.nameKey, nameKeyOf(name)), eq(wallet.isActive, true)))
        .get() !== undefined,
    anyExists: () => database.select({ id: wallet.id }).from(wallet).limit(1).get() !== undefined,
  };
}
