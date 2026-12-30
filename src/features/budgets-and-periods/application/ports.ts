import type { UnitOfWork as SharedUnitOfWork } from '@/shared/application/unit-of-work';
import type { BudgetPeriodId } from '@/shared/domain/ids';

import type { BudgetPeriod, CalendarMonth } from '../domain/budget-period.schema';

export type NewBudgetPeriod = Omit<BudgetPeriod, 'id' | 'isClosed' | 'closedDate'>;

export interface BudgetPeriodRepository {
  /** Saves a new open period. Throws when the month already has one. */
  insert(period: NewBudgetPeriod): BudgetPeriodId;
  get(id: BudgetPeriodId): BudgetPeriod | null;
  /** Whether this month has a period. */
  monthExists(month: CalendarMonth): boolean;
  /** Every period, the latest month first. */
  list(): BudgetPeriod[];
}

export type Repositories = {
  budgetPeriods: BudgetPeriodRepository;
};

export type UnitOfWork = SharedUnitOfWork<Repositories>;
