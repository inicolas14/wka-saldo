import { Button, Text, YStack } from 'tamagui';

type Action = { label: string; onPress: () => void };

type EmptyStateProps = {
  message: string;
  action?: Action;
  secondaryAction?: Action;
};

/** Fills the screen with a centered message and a button for each action given. */
export function EmptyState({ message, action, secondaryAction }: EmptyStateProps) {
  return (
    <YStack flex={1} items="center" justify="center" gap={16} p={24}>
      <Text fontSize={18} text="center" color="color">
        {message}
      </Text>
      {action && <Button onPress={action.onPress}>{action.label}</Button>}
      {secondaryAction && (
        <Button accessible onPress={secondaryAction.onPress}>
          {secondaryAction.label}
        </Button>
      )}
    </YStack>
  );
}
