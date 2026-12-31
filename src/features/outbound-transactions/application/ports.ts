import type { Repositories as PeriodRepositories } from '@/features/budgets-and-periods/application/ports';
import type { CalendarMonth } from '@/features/budgets-and-periods/domain/budget-period.schema';
import type { Repositories as WalletRepositories } from '@/features/wallets-and-ledger/application/ports';
import type { UnitOfWork as SharedUnitOfWork } from '@/shared/application/unit-of-work';
import type { BudgetPeriodId, OutboundId, WalletId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';

import type { OutboundType } from '../domain/outbound.schema';

/** A Variable Expense to save, tagged to a whole Budget Period. */
export type NewOutbound = {
  type: 'Variable';
  name: string;
  merchant: string | null;
  isEssential: boolean;
  amount: Money;
  walletId: WalletId;
  transactionDate: TransactionDate;
  budgetPeriodId: BudgetPeriodId;
};

export type ListedOutbound = {
  id: OutboundId;
  type: OutboundType;
  name: string;
  walletName: string;
  amount: Money;
  date: TransactionDate;
};

/** Everything recorded about a transaction. */
export type OutboundDetails = ListedOutbound & {
  /** The month of the Budget Period the spending counts against. */
  budgetPeriod: CalendarMonth;
  /** Null when none was entered, and on types that have no merchant. */
  merchant: string | null;
  /** Null on types that aren't marked essential or not. */
  isEssential: boolean | null;
};

export interface OutboundRepository {
  /** Saves a transaction that is not voided, with the details of its type. */
  insert(outbound: NewOutbound): OutboundId;
  /** The transactions that are not voided, newest first: by date, then by id. */
  list(): ListedOutbound[];
  get(id: OutboundId): OutboundDetails | null;
}

export type Repositories = WalletRepositories &
  PeriodRepositories & {
    outbound: OutboundRepository;
  };

export type UnitOfWork = SharedUnitOfWork<Repositories>;
