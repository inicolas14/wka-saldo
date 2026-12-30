import type { Database } from '@/shared/infrastructure/db/database';
import { createDatabaseUnitOfWork } from '@/shared/infrastructure/db/unit-of-work';

import type { Repositories, UnitOfWork } from '../application/ports';
import { createBudgetPeriodRepository } from './budget-period.repository';
import { createSubPeriodRepository } from './sub-period.repository';

export function createRepositories(database: Database): Repositories {
  return {
    budgetPeriods: createBudgetPeriodRepository(database),
    subPeriods: createSubPeriodRepository(database),
  };
}

export function createUnitOfWork(database: Database): UnitOfWork {
  return createDatabaseUnitOfWork(database, createRepositories);
}
