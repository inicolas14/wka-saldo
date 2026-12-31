import { Text, YStack } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import type { OutboundId } from '@/shared/domain/ids';

import type { OutboundDay } from '../application/list-outbound';
import { OutboundDayList } from './outbound-list';

type SpendingListProps = {
  /** The month the spending is counted in. */
  month: string;
  /** Names the part of the month's spending that is listed. */
  heading: string;
  days: OutboundDay[];
  currency: Currency;
  onOpen: (id: OutboundId) => void;
};

/**
 * The transactions of each day under the month and the heading, or a
 * message when there are none. Pressing a transaction opens it.
 */
export function SpendingList({ month, heading, days, currency, onOpen }: SpendingListProps) {
  return (
    <OutboundDayList
      days={days}
      currency={currency}
      header={
        <YStack gap={4}>
          <Text fontSize={14} color="color-8">
            {month}
          </Text>
          <Text role="heading" fontSize={22} fontWeight="700" color="color">
            {heading}
          </Text>
        </YStack>
      }
      emptyMessage="No transactions."
      onOpen={onOpen}
    />
  );
}
