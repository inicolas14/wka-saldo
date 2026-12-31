import type { Currency } from '@/shared/domain/currency';
import { DetailRow } from '@/shared/ui/detail-row';

import type { OutboundDetails } from '../application/ports';
import { SpendingDetail } from './spending-detail';

type OutboundDetailProps = {
  transaction: OutboundDetails;
  currency: Currency;
};

/** A transaction's name above everything recorded about it. Details left empty are not shown. */
export function OutboundDetail({ transaction, currency }: OutboundDetailProps) {
  const { merchant, isEssential, occasion, assetType } = transaction;

  return (
    <SpendingDetail {...transaction} currency={currency}>
      {merchant !== null && <DetailRow label="Merchant" value={merchant} />}
      {isEssential !== null && <DetailRow label="Essential" value={isEssential ? 'Yes' : 'No'} />}
      {occasion !== null && <DetailRow label="Occasion" value={occasion} />}
      {assetType !== null && <DetailRow label="Asset type" value={assetType} />}
    </SpendingDetail>
  );
}
