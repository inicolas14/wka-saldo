import { Button, Text, YStack } from 'tamagui';

import type { BillId } from '@/shared/domain/ids';
import { Choice } from '@/shared/ui/choice';
import { Field } from '@/shared/ui/form-field';

import type { Bill } from '../domain/bill.schema';

type BillFieldProps = {
  /** The Bills that can be paid. */
  bills: Bill[];
  /** The chosen Bill, or null when none is. */
  billId: BillId | null;
  error?: string;
  onChange: (bill: Bill) => void;
  onAddBill: () => void;
};

/** A choice of the Bill being paid. With no Bill to choose, `onAddBill` is offered instead. */
export function BillField({ bills, billId, error, onChange, onAddBill }: BillFieldProps) {
  return (
    <Field label="Bill" error={error}>
      {bills.length === 0 ? (
        <YStack gap={8}>
          <Text fontSize={16} color="color">
            You have no Bills to pay. Add one to record paying it.
          </Text>
          <Button accessible onPress={onAddBill}>
            Add a Bill
          </Button>
        </YStack>
      ) : (
        <Choice
          options={bills.map((bill) => ({
            value: bill.id,
            label: bill.name,
            accessibilityLabel: `Bill ${bill.name}`,
          }))}
          value={billId}
          onChange={(id) => {
            const chosen = bills.find((bill) => bill.id === id);
            if (chosen) onChange(chosen);
          }}
        />
      )}
    </Field>
  );
}
