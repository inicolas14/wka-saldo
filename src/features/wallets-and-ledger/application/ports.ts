import type { WalletId } from '@/shared/domain/ids';
import type { Result } from '@/shared/lib/result';

import type { LedgerTotals } from '../domain/ledger.rules';
import type { LedgerPosting } from '../domain/ledger.schema';
import type { Wallet } from '../domain/wallet.schema';

export type NewWallet = Pick<Wallet, 'name' | 'walletType'>;

export interface WalletRepository {
  /** Saves a new active Wallet. Throws when an active Wallet has the name, ignoring case. */
  insert(wallet: NewWallet): WalletId;
  get(id: WalletId): Wallet | null;
  listActive(): Wallet[];
  /** Whether an active Wallet has this name, ignoring case. */
  activeNameExists(name: string): boolean;
  /** Whether there is any Wallet, active or archived. */
  anyExists(): boolean;
}

export interface LedgerRepository {
  /** Saves the Posting and its entries. */
  insert(posting: LedgerPosting): number;
  totalsFor(walletId: WalletId): LedgerTotals;
  totalsByWallet(): Map<WalletId, LedgerTotals>;
}

export interface SettingsRepository {
  getCurrencyCode(): string | null;
  saveCurrencyCode(code: string): void;
}

export type Repositories = {
  wallets: WalletRepository;
  ledger: LedgerRepository;
  settings: SettingsRepository;
};

/**
 * Runs synchronous work in one database transaction, passing it the repositories.
 * Everything it wrote is rolled back when it returns a failed result or throws.
 */
export interface UnitOfWork {
  run<T, E>(work: (repositories: Repositories) => Result<T, E>): Result<T, E>;
}
