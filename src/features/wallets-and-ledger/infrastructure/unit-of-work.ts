import type { Database } from '@/shared/infrastructure/db/database';
import type { Result } from '@/shared/lib/result';

import type { Repositories, UnitOfWork } from '../application/ports';
import { createLedgerRepository } from './ledger.repository';
import { createSettingsRepository } from './settings.repository';
import { createTransferRepository } from './transfer.repository';
import { createWalletRepository } from './wallet.repository';

export function createRepositories(database: Database): Repositories {
  return {
    wallets: createWalletRepository(database),
    ledger: createLedgerRepository(database),
    transfers: createTransferRepository(database),
    settings: createSettingsRepository(database),
  };
}

/** Thrown inside a transaction to roll it back while keeping the failed result. */
class Rollback {
  constructor(readonly result: Result<never, unknown>) {}
}

export function createUnitOfWork(database: Database): UnitOfWork {
  return {
    run: <T, E>(work: (repositories: Repositories) => Result<T, E>): Result<T, E> => {
      try {
        return database.transaction((tx) => {
          const result = work(createRepositories(tx));
          if (!result.ok) throw new Rollback(result);
          return result;
        });
      } catch (error) {
        if (error instanceof Rollback) return error.result as Result<never, E>;
        throw error;
      }
    },
  };
}
