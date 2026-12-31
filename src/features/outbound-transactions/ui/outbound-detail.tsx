import { ScrollView } from 'react-native';
import { Text, YStack } from 'tamagui';

import { formatDays, formatMonth } from '@/features/budgets-and-periods/ui/month';
import type { Currency } from '@/shared/domain/currency';
import { formatMoney } from '@/shared/domain/money';
import { formatTransactionDate } from '@/shared/lib/local-date';
import { DetailRow } from '@/shared/ui/detail-row';

import type { OutboundDetails } from '../application/ports';
import { OUTBOUND_TYPE_LABELS } from './outbound-type-labels';

type OutboundDetailProps = {
  transaction: OutboundDetails;
  currency: Currency;
};

/** A transaction's name above everything recorded about it. Details left empty are not shown. */
export function OutboundDetail({ transaction, currency }: OutboundDetailProps) {
  const { name, type, amount, date, walletName, budgetPeriod, subPeriod } = transaction;
  const { merchant, isEssential, occasion, assetType } = transaction;

  return (
    <ScrollView>
      <YStack gap={12} p={16}>
        <Text role="heading" fontSize={22} fontWeight="700" color="color">
          {name}
        </Text>
        <DetailRow label="Type" value={OUTBOUND_TYPE_LABELS[type]} />
        <DetailRow label="Amount" value={formatMoney(amount, currency)} />
        <DetailRow label="Date" value={formatTransactionDate(date)} />
        <DetailRow label="Wallet" value={walletName} />
        <DetailRow label="Budget Period" value={formatMonth(budgetPeriod)} />
        {subPeriod !== null && <DetailRow label="Sub-Period" value={formatDays(subPeriod)} />}
        {merchant !== null && <DetailRow label="Merchant" value={merchant} />}
        {isEssential !== null && (
          <DetailRow label="Essential" value={isEssential ? 'Yes' : 'No'} />
        )}
        {occasion !== null && <DetailRow label="Occasion" value={occasion} />}
        {assetType !== null && <DetailRow label="Asset type" value={assetType} />}
      </YStack>
    </ScrollView>
  );
}
