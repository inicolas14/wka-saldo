import type { SplitLockRepositories } from '@/features/budgets-and-periods/application/ports';
import type {
  CalendarMonth,
  PeriodDates,
} from '@/features/budgets-and-periods/domain/budget-period.schema';
import type { Repositories as WalletRepositories } from '@/features/wallets-and-ledger/application/ports';
import type { UnitOfWork as SharedUnitOfWork } from '@/shared/application/unit-of-work';
import type {
  BillId,
  BudgetPeriodId,
  LoanId,
  OutboundId,
  SubPeriodId,
  WalletId,
} from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';

import type { Bill } from '../domain/bill.schema';
import type { Loan } from '../domain/loan.schema';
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
  | { type: 'Fixed'; billId: BillId }
  | { type: 'Variable'; name: string; merchant: string | null; isEssential: boolean }
  | { type: 'Discretionary'; name: string; occasion: string | null }
  | { type: 'Financial'; targetAsset: string; assetType: AssetType };

/** A transaction to save. */
export type NewOutbound = NewSharedFields & NewTypeDetails;

export type ListedOutbound = {
  id: OutboundId;
  type: OutboundType;
  /** The name entered, a Fixed Expense's Bill, or a Financial Out's target asset. */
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
  /** The payments of this Bill that are not voided, ordered as `list` is. */
  listForBill(billId: BillId): ListedOutbound[];
  /** Whether any payment of this Bill is saved, voided ones included. */
  billHasPayments(billId: BillId): boolean;
  /**
   * The totals of the transactions counted in this Budget Period that are not voided, one for each
   * tag that has any.
   */
  totalsByTag(budgetPeriodId: BudgetPeriodId): TagTotal[];
  get(id: OutboundId): OutboundDetails | null;
}

/** A Bill to save. It starts active. */
export type NewBill = Omit<Bill, 'id' | 'isActive'>;

export interface BillRepository {
  /** Saves a new active Bill. Throws when an active Bill has the name, ignoring case. */
  insert(bill: NewBill): BillId;
  /** Saves every field of the Bill. Throws when another active Bill has its active name. */
  update(bill: Bill): void;
  /** Deletes the Bill. Throws when it has payments. */
  delete(id: BillId): void;
  /** Whether an active Bill, other than `except` when given, has this name, ignoring case. */
  activeNameExists(name: string, except?: BillId): boolean;
  listActive(): Bill[];
  /** The Bills that are not active. */
  listStopped(): Bill[];
  get(id: BillId): Bill | null;
}

/** A Loan to save. */
export type NewLoan = Omit<Loan, 'id'>;

export interface LoanRepository {
  insert(loan: NewLoan): LoanId;
  /** The Loans with this name, ignoring case. */
  listNamed(name: string): Loan[];
  /** Every Loan. */
  list(): Loan[];
  get(id: LoanId): Loan | null;
}

export type Repositories = WalletRepositories &
  SplitLockRepositories & {
    outbound: OutboundRepository;
    bills: BillRepository;
    loans: LoanRepository;
  };

export type UnitOfWork = SharedUnitOfWork<Repositories>;
