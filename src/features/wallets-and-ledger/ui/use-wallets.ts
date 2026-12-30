import { useDatabase } from '@/providers/database-provider';
import { WalletIdSchema } from '@/shared/domain/ids';
import { notifySaved, useSavedData } from '@/shared/ui/saved-data';

import { getWallet, type WalletWithEntries } from '../application/get-wallet';
import { listWallets, type WalletGroup } from '../application/list-wallets';
import { openWallet } from '../application/open-wallet';
import type { CreateWallet } from '../domain/wallet.schema';
import { createRepositories, createUnitOfWork } from '../infrastructure/unit-of-work';

/** The active Wallets grouped by type. Updates after every save. */
export function useWalletGroups(): WalletGroup[] {
  const database = useDatabase();
  return useSavedData(() => listWallets(createRepositories(database)));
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

  return (input: CreateWallet) => {
    const result = openWallet(createUnitOfWork(database), input);
    if (result.ok) notifySaved();
    return result;
  };
}
