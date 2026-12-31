import { Pressable, ScrollView } from 'react-native';
import { Button, Text, XStack, YStack } from 'tamagui';

import type { BudgetPeriodId } from '@/shared/domain/ids';

import type { ListedBudgetPeriod } from '../application/list-budget-periods';
import type { CreatableMonth } from '../domain/budget-period.rules';
import { formatMonth, monthKey } from './month';
import { formatPeriodLabel } from './period-label';

const CREATE_LABELS: Record<CreatableMonth['when'], string> = {
  Current: 'Create this month',
  Next: 'Create next month',
};

type BudgetPeriodListProps = {
  periods: ListedBudgetPeriod[];
  /** The months a period can still be created for. */
  creatable: CreatableMonth[];
  onOpen: (id: BudgetPeriodId) => void;
  onCreate: (month: CreatableMonth) => void;
};

/**
 * The Budget Periods in the order given, each with its month and label, followed by a button for
 * each creatable month. Pressing a period opens it.
 */
export function BudgetPeriodList({ periods, creatable, onOpen, onCreate }: BudgetPeriodListProps) {
  return (
    <ScrollView>
      <YStack gap={16} p={16}>
        {periods.map((period) => (
          <Pressable
            key={period.id}
            accessibilityRole="button"
            onPress={() => onOpen(period.id)}>
            <XStack
              minH={48}
              p={16}
              rounded={12}
              bg="color-2"
              items="center"
              justify="space-between"
              gap={12}>
              <Text testID="budget-period-month" flex={1} fontSize={16} color="color">
                {formatMonth(period)}
              </Text>
              <Text fontSize={14} color="color-8">
                {formatPeriodLabel(period.label)}
              </Text>
            </XStack>
          </Pressable>
        ))}
        {creatable.map((month) => (
          <Button key={monthKey(month)} accessible onPress={() => onCreate(month)}>
            {CREATE_LABELS[month.when]}
          </Button>
        ))}
      </YStack>
    </ScrollView>
  );
}
