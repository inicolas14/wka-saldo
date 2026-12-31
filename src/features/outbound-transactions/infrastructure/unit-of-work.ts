import { createRepositories as createPeriodRepositories } from '@/features/budgets-and-periods/infrastructure/unit-of-work';
import { createRepositories as createWalletRepositories } from '@/features/wallets-and-ledger/infrastructure/unit-of-work';
import type { Database } from '@/shared/infrastructure/db/database';
import { createDatabaseUnitOfWork } from '@/shared/infrastructure/db/unit-of-work';

import type { Repositories, UnitOfWork } from '../application/ports';
import { createBillRepository } from './bill.repository';
import { createDebtPaymentRepository } from './debt-payment.repository';
import { createLoanRepository } from './loan.repository';
import { createOutboundRepository } from './outbound.repository';
import { createSubPeriodTagRepository } from './sub-period-tag.repository';

export function createRepositories(database: Database): Repositories {
  return {
    ...createWalletRepositories(database),
    ...createPeriodRepositories(database),
    outbound: createOutboundRepository(database),
    bills: createBillRepository(database),
    loans: createLoanRepository(database),
    debtPayments: createDebtPaymentRepository(database),
    subPeriodTags: createSubPeriodTagRepository(database),
  };
}

export function createUnitOfWork(database: Database): UnitOfWork {
  return createDatabaseUnitOfWork(database, createRepositories);
}
