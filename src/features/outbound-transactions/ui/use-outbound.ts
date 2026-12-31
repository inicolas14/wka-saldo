import type { PeriodSpending } from '@/features/budgets-and-periods/application/ports';
import type { PostingError, WalletEffect } from '@/features/wallets-and-ledger/application/post-to-ledger';
import { useDatabase } from '@/providers/database-provider';
import { BudgetPeriodIdSchema, OutboundIdSchema, type WalletId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';
import type { Result } from '@/shared/lib/result';
import { notifyIfSaved, useSavedData } from '@/shared/ui/saved-data';

import { getOutbound } from '../application/get-outbound';
import { getPeriodSpending } from '../application/get-period-spending';
import { listOpenPeriods } from '../application/list-open-periods';
import { listOutbound, listSpending, type OutboundDay } from '../application/list-outbound';
import type { OutboundDetails } from '../application/ports';
import { previewOutbound } from '../application/preview-outbound';
import { recordOutbound } from '../application/record-outbound';
import type { CreateOutbound, OutboundType } from '../domain/outbound.schema';
import type { SpendingScope, TaggablePeriod } from '../domain/tagging.rules';
import { createRepositories, createUnitOfWork } from '../infrastructure/unit-of-work';

/**
 * The transactions grouped by date, newest first, only those of the type when one is given.
 * Updates after every save.
 */
export function useOutboundDays(type?: OutboundType): OutboundDay[] {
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
 * The transactions of this part of the spending grouped by date, newest first, none without a
 * scope. Updates after every save.
 */
export function useSpendingDays(scope: SpendingScope | undefined): OutboundDay[] {
  const database = useDatabase();
  return useSavedData(() => (scope ? listSpending(createRepositories(database), scope) : []));
}

/** The name of each listed transaction, by id. Updates after every save. */
export function useOutboundNames(): Map<number, string> {
  const database = useDatabase();
  return useSavedData(
    () => new Map(createRepositories(database).outbound.list().map(({ id, name }) => [id, name])),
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

/** The Budget Periods a transaction can be tagged to. Updates after every save. */
export function useOpenPeriods(): TaggablePeriod[] {
  const database = useDatabase();
  return useSavedData(() => listOpenPeriods(createRepositories(database)));
}

/**
 * What saving a transaction of this amount would do to the Wallet, or null when no Wallet is
 * chosen. Updates after every save.
 */
export function useOutboundPreview(
  type: OutboundType,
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
 * Returns a function that saves a transaction and reloads the screens showing transactions and
 * Wallets.
 */
export function useRecordOutbound() {
  const database = useDatabase();

  return (input: CreateOutbound) =>
    notifyIfSaved(recordOutbound(createUnitOfWork(database), input));
}
