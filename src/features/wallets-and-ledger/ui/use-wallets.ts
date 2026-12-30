import { useDatabase } from '@/providers/database-provider';
import { notifySaved, useSavedData } from '@/shared/ui/saved-data';

import { listWallets, type WalletGroup } from '../application/list-wallets';
import { openWallet } from '../application/open-wallet';
import type { CreateWallet } from '../domain/wallet.schema';
import { createRepositories, createUnitOfWork } from '../infrastructure/unit-of-work';

/** The active Wallets grouped by type. Updates after every save. */
export function useWalletGroups(): WalletGroup[] {
  const database = useDatabase();
  return useSavedData(() => listWallets(createRepositories(database)));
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
