import { useState } from 'react';
import { Alert } from 'react-native';
import { Button, Text, XStack, YStack } from 'tamagui';

import type { Result } from '@/shared/lib/result';
import { ErrorText } from '@/shared/ui/form-field';
import { NameForm } from '@/shared/ui/name-form';

import type {
  BillDeleteError,
  BillStartError,
  BillStopError,
} from '../application/change-bill';
import type { Bill } from '../domain/bill.schema';
import { billNameSchema, NAME_TAKEN } from './bill-name';

const NOT_STARTED = "The Bill couldn't be started again.";

type BillActionsProps = {
  bill: Bill;
  /** Whether the Bill has any payment, voided ones included. */
  hasPayments: boolean;
  onEdit: () => void;
  onStop: () => Result<unknown, BillStopError>;
  /** Starts a Stopped Bill under `name` when given, otherwise under its own name. */
  onStart: (name?: string) => Result<unknown, BillStartError>;
  onDelete: () => Result<unknown, BillDeleteError>;
};

/**
 * Edit, Delete, and Stop for an active Bill or Start again for a Stopped one. Deleting asks for
 * confirmation before calling `onDelete`, and a Bill with payments is refused it. Starting a Bill
 * whose name is taken asks for a new one.
 */
export function BillActions({
  bill,
  hasPayments,
  onEdit,
  onStop,
  onStart,
  onDelete,
}: BillActionsProps) {
  const [needsName, setNeedsName] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (needsName) {
    return (
      <YStack gap={12}>
        <Text fontSize={14} color="color">
          {`An active Bill is already named ${bill.name}. Enter a new name to start this one again.`}
        </Text>
        <NameForm
          defaultName={bill.name}
          nameSchema={billNameSchema}
          submitLabel="Start again"
          onSubmit={(name) => {
            const result = onStart(name);
            if (result.ok) return null;
            if (result.error === 'NameTaken') return { message: NAME_TAKEN, isAboutName: true };
            return { message: NOT_STARTED, isAboutName: false };
          }}
          onClose={() => setNeedsName(false)}
        />
      </YStack>
    );
  }

  const stop = () => {
    setError(onStop().ok ? null : "The Bill couldn't be stopped.");
  };

  const start = () => {
    const result = onStart();
    if (!result.ok && result.error === 'NameTaken') setNeedsName(true);
    setError(result.ok || result.error === 'NameTaken' ? null : NOT_STARTED);
  };

  const remove = () => {
    if (hasPayments) {
      const refusal = "A Bill with payments can't be deleted.";
      setError(bill.isActive ? `${refusal} Stop it instead.` : refusal);
      return;
    }
    setError(null);
    Alert.alert(
      `Delete ${bill.name}?`,
      "You can't undo this.",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            if (!onDelete().ok) setError("The Bill couldn't be deleted.");
          },
        },
      ],
      { cancelable: true },
    );
  };

  return (
    <YStack gap={8}>
      <XStack gap={8}>
        <Button accessible flex={1} onPress={onEdit}>
          Edit
        </Button>
        <Button accessible flex={1} onPress={bill.isActive ? stop : start}>
          {bill.isActive ? 'Stop' : 'Start again'}
        </Button>
        <Button accessible flex={1} onPress={remove}>
          Delete
        </Button>
      </XStack>
      {error && <ErrorText message={error} />}
    </YStack>
  );
}
