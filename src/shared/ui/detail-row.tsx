import { Text, XStack } from 'tamagui';

/** A label and its value on one line, read out as a single item. */
export function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <XStack
      testID="detail"
      accessible
      accessibilityLabel={`${label}, ${value}`}
      justify="space-between"
      gap={12}>
      <Text fontSize={16} color="color-8">
        {label}
      </Text>
      <Text shrink={1} text="right" fontSize={16} color="color">
        {value}
      </Text>
    </XStack>
  );
}
