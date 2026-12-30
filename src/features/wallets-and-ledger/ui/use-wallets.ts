import { useDatabase } from '@/providers/database-provider';
import { WalletIdSchema, type WalletId } from '@/shared/domain/ids';
import { notifyIfSaved, useSavedData } from '@/shared/ui/saved-data';

import { archiveWallet, renameWallet, restoreWallet } from '../application/change-wallet';
import { getWallet, type WalletWithEntries } from '../application/get-wallet';
import { listArchivedWallets, listWallets, type WalletGroup } from '../application/list-wallets';
import { openWallet } from '../application/open-wallet';
import type { CreateWallet } from '../domain/wallet.schema';
import { createRepositories, createUnitOfWork } from '../infrastructure/unit-of-work';

/** The active Wallets grouped by type. Updates after every save. */
export function useWalletGroups(): WalletGroup[] {
  const database = useDatabase();
  return useSavedData(() => listWallets(createRepositories(database)));
}

/** The Archived Wallets grouped by type. Updates after every save. */
export function useArchivedWalletGroups(): WalletGroup[] {
  const database = useDatabase();
  return useSavedData(() => listArchivedWallets(createRepositories(database)));
}

/** The Wallet with this id and its entries, or null when there is none. Updates after every save. */
export function useWallet(id: number): WalletWithEntries | null {
  const database = useDatabase();
  return useSavedData(() => {
    const walletId = WalletIdSchema.safeParse(id);
    return walletId.success ? getWallet(createRepositories(database), walletId.data) : null;
  });
}

/** Whether there is any Wallet, active or archived. Updates after every save. */
export function useHasWallets(): boolean {
  const database = useDatabase();
  return useSavedData(() => createRepositories(database).wallets.anyExists());
}

/** Returns a function that adds a Wallet and reloads the screens showing Wallets. */
export function useOpenWallet() {
  const database = useDatabase();

  return (input: CreateWallet) => notifyIfSaved(openWallet(createUnitOfWork(database), input));
}

/**
 * Returns functions that rename, archive and restore a Wallet, each reloading the screens showing
 * Wallets when it succeeds.
 */
export function useWalletChanges() {
  const database = useDatabase();

  return {
    rename: (id: WalletId, name: string) =>
      notifyIfSaved(renameWallet(createUnitOfWork(database), id, { name })),
    archive: (id: WalletId) => notifyIfSaved(archiveWallet(createUnitOfWork(database), id)),
    restore: (id: WalletId, name?: string) =>
      notifyIfSaved(
        restoreWallet(
          createUnitOfWork(database),
          id,
          name === undefined ? undefined : { name },
        ),
      ),
  };
}
