import type { BudgetPeriod } from '@/features/budgets-and-periods/domain/budget-period.schema';
import type { PostingError, WalletEffect } from '@/features/wallets-and-ledger/application/post-to-ledger';
import { useDatabase } from '@/providers/database-provider';
import type { WalletId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';
import type { Result } from '@/shared/lib/result';
import { notifyIfSaved, useSavedData } from '@/shared/ui/saved-data';

import { listOpenPeriods } from '../application/list-open-periods';
import { listOutbound, type OutboundDay } from '../application/list-outbound';
import { previewOutbound } from '../application/preview-outbound';
import { recordOutbound } from '../application/record-outbound';
import type { CreateOutbound, OutboundType } from '../domain/outbound.schema';
import { createRepositories, createUnitOfWork } from '../infrastructure/unit-of-work';

/** The transactions grouped by date, newest first. Updates after every save. */
export function useOutboundDays(): OutboundDay[] {
  const database = useDatabase();
  return useSavedData(() => listOutbound(createRepositories(database)));
}

/** The Budget Periods a transaction can be tagged to. Updates after every save. */
export function useOpenPeriods(): BudgetPeriod[] {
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
