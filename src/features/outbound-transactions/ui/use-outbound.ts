import type { PeriodSpending } from '@/features/budgets-and-periods/application/ports';
import type { PostingError, WalletEffect } from '@/features/wallets-and-ledger/application/post-to-ledger';
import type { SourceType } from '@/features/wallets-and-ledger/domain/ledger.schema';
import { useDatabase } from '@/providers/database-provider';
import {
  BudgetPeriodIdSchema,
  DebtPaymentIdSchema,
  OutboundIdSchema,
  type WalletId,
} from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';
import type { Result } from '@/shared/lib/result';
import { notifyIfSaved, useSavedData } from '@/shared/ui/saved-data';

import { getDebtPayment, type DebtPaymentDetails } from '../application/get-debt-payment';
import { getOutbound } from '../application/get-outbound';
import { getPeriodSpending } from '../application/get-period-spending';
import { listOpenPeriods } from '../application/list-open-periods';
import { listOutbound, listSpending, type OutboundDay } from '../application/list-outbound';
import type { ListedOutbound, OutboundDetails } from '../application/ports';
import { previewOutbound } from '../application/preview-outbound';
import { recordDebtPayment, type DebtPaymentError } from '../application/record-debt-payment';
import { recordOutbound, type OutboundError } from '../application/record-outbound';
import type { CreateDebtPayment } from '../domain/loan.schema';
import type { CreateOutbound, SpendingType } from '../domain/outbound.schema';
import type { SpendingScope, TaggablePeriod } from '../domain/tagging.rules';
import { createRepositories, createUnitOfWork } from '../infrastructure/unit-of-work';

/**
 * The transactions and Debt Payments grouped by date, newest first, only those of the type when one
 * is given.
 * Updates after every save.
 */
export function useOutboundDays(type?: SpendingType): OutboundDay[] {
  const database = useDatabase();
  return useSavedData(() => listOutbound(createRepositories(database), type));
}

/**
 * What the Budget Period with this id has spent, or null when it is not a valid id. Updates after
 * every save.
 */
export function usePeriodSpending(id: number): PeriodSpending | null {
  const database = useDatabase();
  return useSavedData(() => {
    const periodId = BudgetPeriodIdSchema.safeParse(id);
    return periodId.success
      ? getPeriodSpending(createRepositories(database), periodId.data)
      : null;
  });
}

/**
 * The transactions and Debt Payments of this part of the spending grouped by date, newest first,
 * none without a scope. Updates after every save.
 */
export function useSpendingDays(scope: SpendingScope | undefined): OutboundDay[] {
  const database = useDatabase();
  return useSavedData(() => (scope ? listSpending(createRepositories(database), scope) : []));
}

/**
 * Returns a function that finds the listed transaction or Debt Payment behind a Ledger source, or
 * undefined when there is none. Updates after every save.
 */
export function useFindSpending(): (
  sourceType: SourceType,
  sourceId: number,
) => ListedOutbound | undefined {
  const database = useDatabase();
  const listed = useSavedData(() => createRepositories(database).outbound.list());

  return (sourceType, sourceId) =>
    listed.find(
      ({ type, id }) =>
        id === sourceId && sourceType === (type === 'DebtPayment' ? 'DebtPayment' : 'Outbound'),
    );
}

/** Everything recorded about the transaction with this id, or null when there is none. */
export function useOutbound(id: number): OutboundDetails | null {
  const database = useDatabase();
  return useSavedData(() => {
    const outboundId = OutboundIdSchema.safeParse(id);
    return outboundId.success
      ? getOutbound(createRepositories(database), outboundId.data)
      : null;
  });
}

/** Everything recorded about the Debt Payment with this id, or null when there is none. */
export function useDebtPayment(id: number): DebtPaymentDetails | null {
  const database = useDatabase();
  return useSavedData(() => {
    const paymentId = DebtPaymentIdSchema.safeParse(id);
    return paymentId.success
      ? getDebtPayment(createRepositories(database), paymentId.data)
      : null;
  });
}

/** The Budget Periods a transaction can be tagged to. Updates after every save. */
export function useOpenPeriods(): TaggablePeriod[] {
  const database = useDatabase();
  return useSavedData(() => listOpenPeriods(createRepositories(database)));
}

/**
 * What saving a transaction or a Debt Payment of this amount would do to the Wallet, or null when
 * no Wallet is chosen. Updates after every save.
 */
export function useOutboundPreview(
  type: SpendingType,
  walletId: WalletId | null,
  amount: Money,
): Result<WalletEffect, PostingError> | null {
  const database = useDatabase();
  return useSavedData(() =>
    walletId === null
      ? null
      : previewOutbound(createRepositories(database), { type, walletId, amount }),
  );
}

/**
 * Returns a function that saves a transaction or a Debt Payment and reloads the screens showing
 * transactions, Loans and Wallets.
 */
export function useRecordOutbound() {
  const database = useDatabase();

  return (input: CreateOutbound | CreateDebtPayment) => {
    const unitOfWork = createUnitOfWork(database);
    return notifyIfSaved<unknown, OutboundError | DebtPaymentError>(
      input.type === 'DebtPayment'
        ? recordDebtPayment(unitOfWork, input)
        : recordOutbound(unitOfWork, input),
    );
  };
}
