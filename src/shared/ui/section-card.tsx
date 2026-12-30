import type { ReactNode } from 'react';
import { Text, YStack } from 'tamagui';

/** A titled card that groups related rows. */
export function SectionCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <YStack gap={12} p={16} rounded={12} bg="color-2">
      <Text role="heading" fontSize={14} fontWeight="700" color="color-8">
        {title}
      </Text>
      {children}
    </YStack>
  );
}
