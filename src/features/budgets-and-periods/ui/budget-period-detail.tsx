import { ScrollView } from 'react-native';
import { Text, XStack, YStack } from 'tamagui';

import { formatTransactionDate } from '@/shared/lib/local-date';

import type { OpenedBudgetPeriod, OpenedSubPeriod } from '../application/get-budget-period';
import { formatMonth } from './month';
import { formatSplit } from './split';

/** A Budget Period's month, label, first and last day, split and Sub-Periods. */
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
        <DetailRow label="Starts" value={formatTransactionDate(period.startDate)} />
        <DetailRow label="Ends" value={formatTransactionDate(period.endDate)} />
        <DetailRow label="Split" value={formatSplit(period)} />
        {period.subPeriods.length > 0 && <SubPeriodList subPeriods={period.subPeriods} />}
      </YStack>
    </ScrollView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <XStack accessible justify="space-between" gap={12}>
      <Text fontSize={16} color="color-8">
        {label}
      </Text>
      <Text fontSize={16} color="color">
        {value}
      </Text>
    </XStack>
  );
}

/** The Sub-Periods in the order given, with today's outlined and marked "Today". */
function SubPeriodList({ subPeriods }: { subPeriods: OpenedSubPeriod[] }) {
  return (
    <YStack gap={8} mt={8}>
      <Text role="heading" fontSize={14} fontWeight="700" color="color-8">
        Sub-Periods
      </Text>
      {subPeriods.map((subPeriod) => (
        <SubPeriodRow key={subPeriod.id} subPeriod={subPeriod} />
      ))}
    </YStack>
  );
}

/** One Sub-Period's days, read out as a single item. */
function SubPeriodRow({ subPeriod }: { subPeriod: OpenedSubPeriod }) {
  const { startDate, endDate, isToday } = subPeriod;
  const start = formatTransactionDate(startDate);
  const days = startDate === endDate ? start : `${start} to ${formatTransactionDate(endDate)}`;

  return (
    <XStack
      testID="sub-period"
      accessible
      accessibilityLabel={isToday ? `${days}, today` : days}
      p={12}
      rounded={12}
      bg="color-2"
      borderWidth={1}
      borderColor={isToday ? 'color' : 'color-2'}
      items="center"
      justify="space-between"
      gap={12}>
      <Text flex={1} fontSize={16} fontWeight={isToday ? '700' : '400'} color="color">
        {days}
      </Text>
      {isToday && (
        <Text fontSize={14} fontWeight="700" color="color">
          Today
        </Text>
      )}
    </XStack>
  );
}
