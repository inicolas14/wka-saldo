import { Button, Text, YStack } from 'tamagui';

import { Choice } from '@/shared/ui/choice';
import { Field } from '@/shared/ui/form-field';

type RecordFieldProps<Row> = {
  /** Names the field and leads what a screen reader calls each choice. */
  label: string;
  /** The records that can be chosen. */
  records: Row[];
  /** The id of the chosen record, or null when none is. */
  chosenId: number | null;
  error?: string;
  /** Shown when there is no record to choose. */
  emptyMessage: string;
  addLabel: string;
  onChange: (record: Row) => void;
  onAdd: () => void;
};

/** A choice among named records. With none to choose, `onAdd` is offered instead. */
export function RecordField<Row extends { id: number; name: string }>({
  label,
  records,
  chosenId,
  error,
  emptyMessage,
  addLabel,
  onChange,
  onAdd,
}: RecordFieldProps<Row>) {
  return (
    <Field label={label} error={error}>
      {records.length === 0 ? (
        <YStack gap={8}>
          <Text fontSize={16} color="color">
            {emptyMessage}
          </Text>
          <Button accessible onPress={onAdd}>
            {addLabel}
          </Button>
        </YStack>
      ) : (
        <Choice
          options={records.map((record) => ({
            value: record.id,
            label: record.name,
            accessibilityLabel: `${label} ${record.name}`,
          }))}
          value={chosenId}
          onChange={(id) => {
            const chosen = records.find((record) => record.id === id);
            if (chosen) onChange(chosen);
          }}
        />
      )}
    </Field>
  );
}
