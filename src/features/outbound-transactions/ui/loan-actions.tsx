import { useState } from 'react';
import { Button, XStack, YStack } from 'tamagui';

import type { Result } from '@/shared/lib/result';
import { confirmDelete } from '@/shared/ui/confirm-delete';
import { ErrorText } from '@/shared/ui/form-field';

import type { LoanDeleteError } from '../application/change-loan';
import type { Loan } from '../domain/loan.schema';

type LoanActionsProps = {
  loan: Loan;
  /** Whether the Loan has any payment, voided ones included. */
  hasPayments: boolean;
  onEdit: () => void;
  onDelete: () => Result<unknown, LoanDeleteError>;
};

/**
 * Edit and Delete for a Loan. Deleting asks for confirmation before calling `onDelete`, and a Loan
 * with payments is refused it.
 */
export function LoanActions({ loan, hasPayments, onEdit, onDelete }: LoanActionsProps) {
  const [error, setError] = useState<string | null>(null);

  const remove = () => {
    if (hasPayments) {
      setError("A Loan with any payment, even a voided one, can't be deleted.");
      return;
    }
    setError(null);
    confirmDelete(loan.name, () => {
      if (!onDelete().ok) setError("The Loan couldn't be deleted.");
    });
  };

  return (
    <YStack gap={8}>
      <XStack gap={8}>
        <Button accessible flex={1} onPress={onEdit}>
          Edit
        </Button>
        <Button accessible flex={1} onPress={remove}>
          Delete
        </Button>
      </XStack>
      {error && <ErrorText message={error} />}
    </YStack>
  );
}
