import { ScrollView } from 'react-native';
import { Text, XStack, YStack } from 'tamagui';

import type { TransactionDate } from '@/shared/domain/transaction-date';
import { formatTransactionDate } from '@/shared/lib/local-date';

import type { OpenedBudgetPeriod } from '../application/get-budget-period';
import { formatMonth } from './month';

/** A Budget Period's month, label, and first and last day. */
export function BudgetPeriodDetail({ period }: { period: OpenedBudgetPeriod }) {
  return (
    <ScrollView>
      <YStack gap={12} p={16}>
        <YStack gap={4}>
          <Text role="heading" fontSize={22} fontWeight="700" color="color">
            {formatMonth(period)}
          </Text>
          {period.label && (
            <Text fontSize={14} color="color-8">
              {period.label}
            </Text>
          )}
        </YStack>
        <DateRow label="Starts" date={period.startDate} />
        <DateRow label="Ends" date={period.endDate} />
      </YStack>
    </ScrollView>
  );
}

function DateRow({ label, date }: { label: string; date: TransactionDate }) {
  return (
    <XStack accessible justify="space-between" gap={12}>
      <Text fontSize={16} color="color-8">
        {label}
      </Text>
      <Text fontSize={16} color="color">
        {formatTransactionDate(date)}
      </Text>
    </XStack>
  );
}
