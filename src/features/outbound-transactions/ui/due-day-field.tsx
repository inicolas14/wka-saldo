import { DigitsInput } from '@/shared/ui/digits-input';
import { Field } from '@/shared/ui/form-field';

export const DUE_DAY_INVALID = 'Enter a day from 1 to 31.';

type DueDayFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  onBlur: () => void;
  error?: string;
};

/** The day of the month something is due, under its label, with its error below when there is one. */
export function DueDayField({ value, onChangeText, onBlur, error }: DueDayFieldProps) {
  return (
    <Field label="Due day of the month" error={error}>
      <DigitsInput
        label="Due day"
        placeholder="1 to 31"
        maxDigits={2}
        value={value}
        onChangeText={onChangeText}
        onBlur={onBlur}
      />
    </Field>
  );
}
