import { and, desc, eq, sql, type SQL } from 'drizzle-orm';

import { budgetPeriod } from '@/features/budgets-and-periods/infrastructure/budget-period.table';
import { subPeriod } from '@/features/budgets-and-periods/infrastructure/sub-period.table';
import { ledgerPosting } from '@/features/wallets-and-ledger/infrastructure/ledger.table';
import { wallet } from '@/features/wallets-and-ledger/infrastructure/wallet.table';
import type { Money } from '@/shared/domain/money.schema';
import type { Database } from '@/shared/infrastructure/db/database';

import type { DebtPaymentRepository } from '../application/ports';
import { debtPayment } from './debt-payment.table';
import { loan } from './loan.table';
import { postingOf } from './spending-rows';

export const amountColumn = sql<Money>`${debtPayment.principal} + ${debtPayment.interest}`;

/**
 * The payments that are not voided and meet the condition, as listed spending under their Loan's
 * name, each with the id of its Posting.
 */
export function listPaymentSpending(database: Database, condition: SQL | undefined) {
  return database
    .select({
      id: debtPayment.id,
      type: sql<'DebtPayment'>`'DebtPayment'`,
      name: loan.name,
      walletName: wallet.name,
      amount: amountColumn,
      date: debtPayment.transactionDate,
      postingId: ledgerPosting.id,
    })
    .from(debtPayment)
    .innerJoin(loan, eq(loan.id, debtPayment.loanId))
    .innerJoin(wallet, eq(wallet.id, debtPayment.walletId))
    .innerJoin(ledgerPosting, postingOf('DebtPayment', debtPayment.id))
    .where(and(eq(debtPayment.isVoided, false), condition))
    .all();
}

/** The columns a payment's standing and row are read from. */
const recordedColumns = {
  id: debtPayment.id,
  date: debtPayment.transactionDate,
  principal: debtPayment.principal,
  interest: debtPayment.interest,
  isExtra: debtPayment.isExtra,
  walletName: wallet.name,
};

export function createDebtPaymentRepository(database: Database): DebtPaymentRepository {
  return {
    insert: ({ tag, ...payment }) =>
      database
        .insert(debtPayment)
        .values({ ...payment, ...tag })
        .returning({ id: debtPayment.id })
        .get().id,
    listForLoan: (loanId) =>
      database
        .select(recordedColumns)
        .from(debtPayment)
        .innerJoin(wallet, eq(wallet.id, debtPayment.walletId))
        .where(and(eq(debtPayment.loanId, loanId), eq(debtPayment.isVoided, false)))
        .orderBy(desc(debtPayment.transactionDate), desc(debtPayment.id))
        .all(),
    loanHasPayments: (loanId) =>
      database
        .select({ id: debtPayment.id })
        .from(debtPayment)
        .where(eq(debtPayment.loanId, loanId))
        .limit(1)
        .get() !== undefined,
    get: (id) =>
      database
        .select({
          ...recordedColumns,
          loanId: debtPayment.loanId,
          loanName: loan.name,
          budgetPeriod: { month: budgetPeriod.month, year: budgetPeriod.year },
          subPeriod: { startDate: subPeriod.startDate, endDate: subPeriod.endDate },
        })
        .from(debtPayment)
        .innerJoin(loan, eq(loan.id, debtPayment.loanId))
        .innerJoin(wallet, eq(wallet.id, debtPayment.walletId))
        .leftJoin(subPeriod, eq(subPeriod.id, debtPayment.subPeriodId))
        .innerJoin(
          budgetPeriod,
          eq(
            budgetPeriod.id,
            sql`coalesce(${debtPayment.budgetPeriodId}, ${subPeriod.budgetPeriodId})`,
          ),
        )
        .where(eq(debtPayment.id, id))
        .get() ?? null,
  };
}
