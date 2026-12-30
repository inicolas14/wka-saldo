import type { TransferId, WalletId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';
import type { Result } from '@/shared/lib/result';

import type { LedgerTotals, TransferLegs } from '../domain/ledger.rules';
import type { Direction, LedgerPosting, SourceType } from '../domain/ledger.schema';
import type { Wallet } from '../domain/wallet.schema';

export type NewWallet = Pick<Wallet, 'name' | 'walletType'>;

export interface WalletRepository {
  /** Saves a new active Wallet. Throws when an active Wallet has the name, ignoring case. */
  insert(wallet: NewWallet): WalletId;
  /** Saves the name and active flag of an existing Wallet. */
  update(wallet: Wallet): void;
  get(id: WalletId): Wallet | null;
  listActive(): Wallet[];
  listArchived(): Wallet[];
  /** Whether an active Wallet other than `exceptId` has this name, ignoring case. */
  activeNameExists(name: string, exceptId?: WalletId): boolean;
  /** Whether there is any Wallet, active or archived. */
  anyExists(): boolean;
}

/** One Ledger Entry against a Wallet, with the date and source of its Posting. */
export type RecordedEntry = {
  id: number;
  date: TransactionDate;
  sourceType: SourceType;
  direction: Direction;
  amount: Money;
  /** The name of the other Wallet in the same Posting, or null when there is none. */
  otherWalletName: string | null;
};

export interface LedgerRepository {
  /** Saves the Posting and its entries. */
  insert(posting: LedgerPosting): number;
  totalsFor(walletId: WalletId): LedgerTotals;
  totalsByWallet(): Map<WalletId, LedgerTotals>;
  /** The Wallet's entries, newest first: by date, then by id. */
  entriesFor(walletId: WalletId): RecordedEntry[];
}

export type NewTransfer = TransferLegs & {
  transactionDate: TransactionDate;
  remarks?: string;
};

export interface TransferRepository {
  /** Saves a Transfer that is not voided. */
  insert(transfer: NewTransfer): TransferId;
}

export interface SettingsRepository {
  getCurrencyCode(): string | null;
  saveCurrencyCode(code: string): void;
}

export type Repositories = {
  wallets: WalletRepository;
  ledger: LedgerRepository;
  transfers: TransferRepository;
  settings: SettingsRepository;
};

/**
 * Runs synchronous work in one database transaction, passing it the repositories.
 * Everything it wrote is rolled back when it returns a failed result or throws.
 */
export interface UnitOfWork {
  run<T, E>(work: (repositories: Repositories) => Result<T, E>): Result<T, E>;
}
