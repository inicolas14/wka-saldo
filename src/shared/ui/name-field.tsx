import { Input } from 'tamagui';

import { Field } from './form-field';

type NameFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  onBlur: () => void;
  error?: string;
};

/** A name under its label, with its error below when there is one. */
export function NameField({ value, onChangeText, onBlur, error }: NameFieldProps) {
  return (
    <Field label="Name" error={error}>
      <Input aria-label="Name" value={value} onChangeText={onChangeText} onBlur={onBlur} />
    </Field>
  );
}
