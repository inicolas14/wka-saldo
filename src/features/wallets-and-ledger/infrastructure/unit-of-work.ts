import type { Database } from '@/shared/infrastructure/db/database';

import type { Repositories, UnitOfWork } from '../application/ports';
import { createSettingsRepository } from './settings.repository';

export function createRepositories(database: Database): Repositories {
  return { settings: createSettingsRepository(database) };
}

export function createUnitOfWork(database: Database): UnitOfWork {
  return {
    run: (work) => database.transaction((tx) => work(createRepositories(tx))),
  };
}
