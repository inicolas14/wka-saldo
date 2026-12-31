import type { ReactNode } from 'react';
import { Text, YStack } from 'tamagui';

type FieldProps = { label: string; error?: string; children: ReactNode };

/** A form control under its label, with its error below when there is one. */
export function Field({ label, error, children }: FieldProps) {
  return (
    <YStack gap={8}>
      <Text fontSize={14} color="color-8">
        {label}
      </Text>
      {children}
      {error && <ErrorText message={error} />}
    </YStack>
  );
}

export function ErrorText({ message }: { message?: string }) {
  return (
    <Text role="alert" fontSize={14} color="red-600">
      {message}
    </Text>
  );
}

/** A message about something that looks wrong but can still be saved, read out when it appears. */
export function WarningText({ message }: { message: string }) {
  return (
    <Text role="alert" fontSize={14} color="orange-600">
      {message}
    </Text>
  );
}
