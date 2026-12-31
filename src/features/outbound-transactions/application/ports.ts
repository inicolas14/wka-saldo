import type { SplitLockRepositories } from '@/features/budgets-and-periods/application/ports';
import type {
  CalendarMonth,
  PeriodDates,
} from '@/features/budgets-and-periods/domain/budget-period.schema';
import type { Repositories as WalletRepositories } from '@/features/wallets-and-ledger/application/ports';
import type { UnitOfWork as SharedUnitOfWork } from '@/shared/application/unit-of-work';
import type { BudgetPeriodId, OutboundId, SubPeriodId, WalletId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';

import type { AssetType, OutboundType } from '../domain/outbound.schema';
import type { PeriodTag, SpendingScope } from '../domain/tagging.rules';

type NewSharedFields = {
  amount: Money;
  walletId: WalletId;
  transactionDate: TransactionDate;
  tag: PeriodTag;
};

/** The type of a transaction to save and the details that type has. */
export type NewTypeDetails =
  | { type: 'Variable'; name: string; merchant: string | null; isEssential: boolean }
  | { type: 'Discretionary'; name: string; occasion: string | null }
  | { type: 'Financial'; targetAsset: string; assetType: AssetType };

/** A transaction to save. */
export type NewOutbound = NewSharedFields & NewTypeDetails;

export type ListedOutbound = {
  id: OutboundId;
  type: OutboundType;
  /** The name entered, or a Financial Out's target asset. */
  name: string;
  walletName: string;
  amount: Money;
  date: TransactionDate;
};

/** Everything recorded about a transaction. */
export type OutboundDetails = ListedOutbound & {
  /** The month of the Budget Period the spending counts against. */
  budgetPeriod: CalendarMonth;
  /** The days of the Sub-Period it is tagged to, or null when tagged to the whole month. */
  subPeriod: PeriodDates | null;
  /** Null when none was entered, and on types that have no merchant. */
  merchant: string | null;
  /** Null on types that aren't marked essential or not. */
  isEssential: boolean | null;
  /** Null when none was entered, and on types that have no occasion. */
  occasion: string | null;
  /** Null on types other than Financial Out. */
  assetType: AssetType | null;
};

/**
 * What was spent under one tag of a Budget Period: a Sub-Period, or the whole month when
 * `subPeriodId` is null.
 */
export type TagTotal = { subPeriodId: SubPeriodId | null; total: Money };

export interface OutboundRepository {
  /** Saves a transaction that is not voided, with the details of its type. */
  insert(outbound: NewOutbound): OutboundId;
  /**
   * The transactions that are not voided, newest first: by date, then by id. With a type, only
   * the transactions of that type.
   */
  list(type?: OutboundType): ListedOutbound[];
  /** The transactions of this part of the spending that are not voided, ordered as `list` is. */
  listWithin(scope: SpendingScope): ListedOutbound[];
  /**
   * The totals of the transactions counted in this Budget Period that are not voided, one for each
   * tag that has any.
   */
  totalsByTag(budgetPeriodId: BudgetPeriodId): TagTotal[];
  get(id: OutboundId): OutboundDetails | null;
}

export type Repositories = WalletRepositories &
  SplitLockRepositories & {
    outbound: OutboundRepository;
  };

export type UnitOfWork = SharedUnitOfWork<Repositories>;
