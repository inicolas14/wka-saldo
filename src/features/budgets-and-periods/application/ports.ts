import type { UnitOfWork as SharedUnitOfWork } from '@/shared/application/unit-of-work';
import type { BudgetPeriodId, SubPeriodId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';

import type {
  BudgetPeriod,
  CalendarMonth,
  PeriodDates,
  SplitChoice,
  SubPeriod,
} from '../domain/budget-period.schema';

export type NewBudgetPeriod = Omit<BudgetPeriod, 'id' | 'isClosed' | 'closedDate'>;

export interface BudgetPeriodRepository {
  /** Saves a new open period. Throws when the month already has one. */
  insert(period: NewBudgetPeriod): BudgetPeriodId;
  get(id: BudgetPeriodId): BudgetPeriod | null;
  /** Whether this month has a period. */
  monthExists(month: CalendarMonth): boolean;
  /** The period of the latest month before this one, or null when there is none. */
  latestBefore(month: CalendarMonth): BudgetPeriod | null;
  /** Every period, open ones before closed ones, each group with the latest month first. */
  list(): BudgetPeriod[];
  updateSplit(id: BudgetPeriodId, choice: SplitChoice): void;
  updateUseSplitNextMonth(id: BudgetPeriodId, useSplitNextMonth: boolean): void;
  /** Marks the period closed at this UTC timestamp. */
  close(id: BudgetPeriodId, closedDate: string): void;
}

export interface SubPeriodRepository {
  /** Saves these blocks as the period's Sub-Periods. */
  insert(budgetPeriodId: BudgetPeriodId, blocks: PeriodDates[]): void;
  get(id: SubPeriodId): SubPeriod | null;
  /** The period's Sub-Periods, the earliest first. */
  list(budgetPeriodId: BudgetPeriodId): SubPeriod[];
  /** Removes all of the period's Sub-Periods. */
  deleteAll(budgetPeriodId: BudgetPeriodId): void;
}

export type Repositories = {
  budgetPeriods: BudgetPeriodRepository;
  subPeriods: SubPeriodRepository;
};

/** What is recorded against Sub-Periods. */
export interface SubPeriodTagRepository {
  /** Whether any record, voided ones included, is tagged to a Sub-Period of this Budget Period. */
  anyIn(budgetPeriodId: BudgetPeriodId): boolean;
}

/** The repositories needed to tell whether a period's split is locked. */
export type SplitLockRepositories = Repositories & { subPeriodTags: SubPeriodTagRepository };

/** What a Budget Period has spent. */
export type PeriodSpending = {
  /** Everything counted in the Budget Period, its Sub-Periods included. */
  total: Money;
  /** What is tagged to the whole month. */
  wholeMonth: Money;
  /** What is tagged to each Sub-Period of the period, zero when nothing is. */
  subPeriods: ReadonlyMap<SubPeriodId, Money>;
};

export type UnitOfWork = SharedUnitOfWork<Repositories>;

export type SplitLockUnitOfWork = SharedUnitOfWork<SplitLockRepositories>;
