import { Pressable } from 'react-native';
import { Text, XStack } from 'tamagui';

type CheckboxProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

/** A box beside its label, ticked when `checked`. Pressing either one calls `onChange`. */
export function Checkbox({ label, checked, onChange }: CheckboxProps) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}>
      <XStack minH={48} items="center" gap={12}>
        <XStack
          w={24}
          h={24}
          rounded={6}
          borderWidth={2}
          borderColor={checked ? 'color' : 'color-8'}
          items="center"
          justify="center">
          {checked && (
            <Text fontSize={14} fontWeight="700" color="color">
              ✓
            </Text>
          )}
        </XStack>
        <Text flex={1} fontSize={16} color="color">
          {label}
        </Text>
      </XStack>
    </Pressable>
  );
}
