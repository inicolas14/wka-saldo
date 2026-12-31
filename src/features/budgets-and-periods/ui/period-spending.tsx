import { Pressable } from 'react-native';
import { Text, XStack, YStack } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import type { SubPeriodId } from '@/shared/domain/ids';
import { formatMoney } from '@/shared/domain/money';
import type { Money } from '@/shared/domain/money.schema';
import { MoneyText } from '@/shared/ui/money-text';

import type { OpenedSubPeriod } from '../application/get-budget-period';
import type { PeriodSpending } from '../application/ports';
import { formatDays } from './month';

/** The name of the whole month's total, as shown to the user. */
export const WHOLE_MONTH_SPENDING_LABEL = 'Tagged to the whole month';

/** One of a period's totals: all of it, the whole month's, or a Sub-Period's. */
export type SpendingPart = 'Total' | 'WholeMonth' | SubPeriodId;

type PeriodSpendingSectionProps = {
  subPeriods: OpenedSubPeriod[];
  spending: PeriodSpending;
  currency: Currency;
  onOpen: (part: SpendingPart) => void;
};

/**
 * The period's total spent and, when it has Sub-Periods, what was tagged to the whole month and
 * each Sub-Period with its total, in the order given and with today's outlined and marked "Today".
 * Pressing a total calls `onOpen` with it.
 */
export function PeriodSpendingSection({
  subPeriods,
  spending,
  currency,
  onOpen,
}: PeriodSpendingSectionProps) {
  const spent = (amount: Money) => `${formatMoney(amount, currency)} spent`;

  return (
    <YStack gap={8} mt={8}>
      <Text role="heading" fontSize={14} fontWeight="700" color="color-8">
        Spending
      </Text>
      <SpendingRow
        label="Total spent"
        accessibilityLabel={`Total spent, ${formatMoney(spending.total, currency)}`}
        amount={spending.total}
        currency={currency}
        onPress={() => onOpen('Total')}
      />
      {subPeriods.length > 0 && (
        <>
          <SpendingRow
            label={WHOLE_MONTH_SPENDING_LABEL}
            accessibilityLabel={`${WHOLE_MONTH_SPENDING_LABEL}, ${spent(spending.wholeMonth)}`}
            amount={spending.wholeMonth}
            currency={currency}
            onPress={() => onOpen('WholeMonth')}
          />
          <Text role="heading" mt={8} fontSize={14} fontWeight="700" color="color-8">
            Sub-Periods
          </Text>
          {subPeriods.map((subPeriod) => {
            const { id, isToday } = subPeriod;
            const days = formatDays(subPeriod);
            const amount = spending.subPeriods.get(id)!;
            return (
              <SpendingRow
                key={id}
                testID="sub-period"
                label={days}
                accessibilityLabel={[days, ...(isToday ? ['today'] : []), spent(amount)].join(', ')}
                isToday={isToday}
                amount={amount}
                currency={currency}
                onPress={() => onOpen(id)}
              />
            );
          })}
        </>
      )}
    </YStack>
  );
}

/** A label and its amount as one button, outlined and marked "Today" when it holds today. */
function SpendingRow({
  testID,
  label,
  accessibilityLabel,
  isToday = false,
  amount,
  currency,
  onPress,
}: {
  testID?: string;
  label: string;
  accessibilityLabel: string;
  isToday?: boolean;
  amount: Money;
  currency: Currency;
  onPress: () => void;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}>
      <XStack
        minH={48}
        p={12}
        rounded={12}
        bg="color-2"
        borderWidth={1}
        borderColor={isToday ? 'color' : 'color-2'}
        items="center"
        justify="space-between"
        gap={12}>
        <YStack flex={1} gap={2}>
          <Text fontSize={16} fontWeight={isToday ? '700' : '400'} color="color">
            {label}
          </Text>
          {isToday && (
            <Text fontSize={14} fontWeight="700" color="color">
              Today
            </Text>
          )}
        </YStack>
        <MoneyText amount={amount} currency={currency} fontSize={16} />
      </XStack>
    </Pressable>
  );
}
