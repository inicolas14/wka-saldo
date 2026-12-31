import { postToLedger } from '@/features/wallets-and-ledger/application/post-to-ledger';
import type { OutboundId } from '@/shared/domain/ids';
import { err, ok, type Result } from '@/shared/lib/result';

import { outboundEntries } from '../domain/outbound.rules';
import type { CreateOutbound } from '../domain/outbound.schema';
import { checkSpending, taggedPeriod, type SpendingError } from './check-spending';
import { requireBill } from './get-bill';
import type { NewOutbound, NewTypeDetails, UnitOfWork } from './ports';

export type OutboundError =
  | 'BillRequired'
  | 'BillStopped'
  | 'NameRequired'
  | 'TargetAssetRequired'
  | 'AssetTypeRequired'
  | SpendingError;

/**
 * Saves an outbound transaction and its Posting, both or neither, and returns the transaction's
 * id. The Wallet loses the amount, or a credit card owes that much more. `now` decides which
 * dates are in the future and when the Posting was created.
 */
export function recordOutbound(
  unitOfWork: UnitOfWork,
  input: CreateOutbound,
  now: Date = new Date(),
): Result<OutboundId, OutboundError> {
  const checked = checkOutbound(input, now);
  if (!checked.ok) return checked;
  const outbound = checked.value;

  return unitOfWork.run<OutboundId, OutboundError>((repositories) => {
    if (outbound.type === 'Fixed' && !requireBill(repositories, outbound.billId).isActive) {
      return err('BillStopped');
    }
    if (taggedPeriod(repositories, outbound.tag).isClosed) return err('PeriodClosed');

    const id = repositories.outbound.insert(outbound);
    const posted = postToLedger(repositories, {
      transactionDate: outbound.transactionDate,
      createdDate: now.toISOString(),
      sourceType: 'Outbound',
      sourceId: id,
      entries: outboundEntries(outbound),
    });
    return posted.ok ? ok(id) : posted;
  });
}

/** The details of the input's type with their text trimmed, or the missing required one. */
function checkDetails(input: CreateOutbound): Result<NewTypeDetails, OutboundError> {
  switch (input.type) {
    case 'Fixed': {
      const { type, billId } = input;
      if (billId === null) return err('BillRequired');
      return ok({ type, billId });
    }
    case 'Variable': {
      const { type, isEssential } = input;
      const name = input.name.trim();
      if (!name) return err('NameRequired');
      return ok({ type, name, merchant: input.merchant?.trim() || null, isEssential });
    }
    case 'Discretionary': {
      const { type } = input;
      const name = input.name.trim();
      if (!name) return err('NameRequired');
      return ok({ type, name, occasion: input.occasion?.trim() || null });
    }
    case 'Financial': {
      const { type, assetType } = input;
      const targetAsset = input.targetAsset.trim();
      if (!targetAsset) return err('TargetAssetRequired');
      if (assetType === null) return err('AssetTypeRequired');
      return ok({ type, targetAsset, assetType });
    }
  }
}

/**
 * The transaction to save, with its text trimmed and blank optional details left out, or why the
 * input is refused whatever the Wallet and Budget Period hold.
 */
function checkOutbound(input: CreateOutbound, now: Date): Result<NewOutbound, OutboundError> {
  const details = checkDetails(input);
  if (!details.ok) return details;
  const spending = checkSpending(input, now);
  if (!spending.ok) return spending;

  return ok({ ...details.value, ...spending.value });
}
