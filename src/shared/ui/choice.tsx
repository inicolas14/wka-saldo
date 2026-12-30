import { Pressable } from 'react-native';
import { Text, XStack } from 'tamagui';

export type ChoiceOption<T> = {
  value: T;
  label: string;
  /** What a screen reader calls the option, when that is more than its label. */
  accessibilityLabel?: string;
  disabled?: boolean;
};

type ChoiceProps<T> = {
  options: ChoiceOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
};

/** A row of radio buttons, of which the one holding `value` is checked. */
export function Choice<T extends string | number | boolean>({
  options,
  value,
  onChange,
}: ChoiceProps<T>) {
  return (
    <XStack role="radiogroup" flexWrap="wrap" gap={8}>
      {options.map((option) => {
        const checked = option.value === value;
        const disabled = option.disabled ?? false;
        return (
          <Pressable
            key={String(option.value)}
            accessibilityRole="radio"
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            accessibilityState={{ checked, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}>
            <Text
              px={14}
              py={10}
              rounded={20}
              borderWidth={1}
              borderColor={checked ? 'color' : 'border-color'}
              bg={checked ? 'color-2' : 'background'}
              fontWeight={checked ? '700' : '400'}
              opacity={disabled ? 0.4 : 1}
              color="color">
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </XStack>
  );
}
