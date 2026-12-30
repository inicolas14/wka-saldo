import type { WalletId } from "@/shared/domain/ids";
import type { Wallet } from "../domain/wallet.schema";
import type { LedgerPosting } from "../domain/ledger.schema";
import type { LedgerTotals } from "../domain/ledger.rules";

export type NewWallet = Pick<Wallet, "name" | "walletType">;

export interface WalletRepository {
  list(): Promise<Wallet[]>;
  get(id: WalletId): Promise<Wallet | null>;
 
  createWithOpening(
    draft: NewWallet,
    openingFor: (id: WalletId) => LedgerPosting | null,
  ): Promise<Wallet>;
 
  save(wallet: Wallet): Promise<void>;
}

export interface LedgerRepository {
  totalsFor(walletId: WalletId): Promise<LedgerTotals>;
  totalsByWallet(): Promise<Map<WalletId, LedgerTotals>>;
}

export interface SettingsRepository {
  getCurrencyCode(): string | null;
  saveCurrencyCode(code: string): void;
}

export type Repositories = {
  settings: SettingsRepository;
};

/**
 * Runs synchronous work in one database transaction, passing it the repositories.
 * Everything it wrote is rolled back when it throws.
 */
export interface UnitOfWork {
  run<T>(work: (repositories: Repositories) => T): T;
}
