import { Button, Text, YStack } from 'tamagui';

type EmptyStateProps = {
  message: string;
  action?: { label: string; onPress: () => void };
};

/** Fills the screen with a centered message and, when given an action, a button that runs it. */
export function EmptyState({ message, action }: EmptyStateProps) {
  return (
    <YStack flex={1} items="center" justify="center" gap={16} p={24}>
      <Text fontSize={18} text="center" color="color">
        {message}
      </Text>
      {action && <Button onPress={action.onPress}>{action.label}</Button>}
    </YStack>
  );
}
