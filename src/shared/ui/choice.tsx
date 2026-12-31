import { Pressable } from 'react-native';
import { Text, XStack, YStack } from 'tamagui';

export type ChoiceOption<T> = {
  value: T;
  label: string;
  /** What a screen reader calls the option, when that is more than its label. */
  accessibilityLabel?: string;
  /** Shown under the label, and read out after it. */
  description?: string;
  disabled?: boolean;
};

type ChoiceProps<T> = {
  options: ChoiceOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
};

/**
 * Radio buttons, of which the one holding `value` is checked. They sit in a row, or in a column
 * when any of them has a description.
 */
export function Choice<T extends string | number | boolean>({
  options,
  value,
  onChange,
}: ChoiceProps<T>) {
  const stacked = options.some((option) => option.description !== undefined);

  return (
    <XStack
      role="radiogroup"
      flexDirection={stacked ? 'column' : 'row'}
      flexWrap={stacked ? 'nowrap' : 'wrap'}
      gap={8}>
      {options.map((option) => {
        const checked = option.value === value;
        const disabled = option.disabled ?? false;
        return (
          <Pressable
            key={String(option.value)}
            accessibilityRole="radio"
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            accessibilityHint={option.description}
            accessibilityState={{ checked, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}>
            <YStack
              px={14}
              py={10}
              gap={2}
              rounded={20}
              borderWidth={1}
              borderColor={checked ? 'color' : 'border-color'}
              bg={checked ? 'color-2' : 'background'}
              opacity={disabled ? 0.4 : 1}>
              <Text fontWeight={checked ? '700' : '400'} color="color">
                {option.label}
              </Text>
              {option.description !== undefined && (
                <Text fontSize={14} color="color-8">
                  {option.description}
                </Text>
              )}
            </YStack>
          </Pressable>
        );
      })}
    </XStack>
  );
}
