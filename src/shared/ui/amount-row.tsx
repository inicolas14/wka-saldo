import { Pressable } from 'react-native';
import { Text, XStack, YStack } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import type { Money } from '@/shared/domain/money.schema';

import { MoneyText } from './money-text';

type AmountRowProps = {
  title: string;
  /** Shown under the title, one line each. */
  details: string[];
  amount: Money;
  currency: Currency;
  /** What a screen reader calls the row. */
  accessibilityLabel: string;
  testID?: string;
  onPress: () => void;
};

/** A pressable list row: a title above its details, with an amount at the end. */
export function AmountRow({
  title,
  details,
  amount,
  currency,
  accessibilityLabel,
  testID,
  onPress,
}: AmountRowProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}>
      <XStack
        minH={48}
        py={12}
        gap={12}
        items="center"
        justify="space-between"
        borderTopWidth={1}
        borderColor="border-color">
        <YStack flex={1} gap={2}>
          <Text fontSize={16} color="color">
            {title}
          </Text>
          {details.map((detail) => (
            <Text key={detail} fontSize={14} color="color-8">
              {detail}
            </Text>
          ))}
        </YStack>
        <MoneyText amount={amount} currency={currency} fontSize={16} />
      </XStack>
    </Pressable>
  );
}
