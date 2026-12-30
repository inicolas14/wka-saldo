import type { Database } from '@/shared/infrastructure/db/database';
import { createDatabaseUnitOfWork } from '@/shared/infrastructure/db/unit-of-work';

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

export function createUnitOfWork(database: Database): UnitOfWork {
  return createDatabaseUnitOfWork(database, createRepositories);
}
