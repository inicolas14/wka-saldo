import type { WalletId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';

import { NO_TOTALS, walletBalance } from '../domain/ledger.rules';
import { WalletTypeSchema, type WalletType } from '../domain/wallet.schema';
import type { Repositories } from './ports';

export type ListedWallet = { id: WalletId; name: string; balance: Money };

export type WalletGroup = { walletType: WalletType; wallets: ListedWallet[] };

/** The active Wallets with their balances, grouped by type and sorted by name within each. */
export function listWallets({ wallets, ledger }: Repositories): WalletGroup[] {
  const totals = ledger.totalsByWallet();
  const active = wallets
    .listActive()
    .sort((first, second) =>
      first.name.localeCompare(second.name, undefined, { sensitivity: 'base' }),
    );

  return WalletTypeSchema.options
    .map((walletType) => ({
      walletType,
      wallets: active
        .filter((wallet) => wallet.walletType === walletType)
        .map(({ id, name }) => ({
          id,
          name,
          balance: walletBalance(walletType, totals.get(id) ?? NO_TOTALS),
        })),
    }))
    .filter((group) => group.wallets.length > 0);
}
