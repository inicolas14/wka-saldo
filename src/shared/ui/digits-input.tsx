import { Input } from 'tamagui';

type DigitsInputProps = {
  /** The accessible name of the field. */
  label: string;
  maxDigits: number;
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  onBlur: () => void;
};

/** A number keypad field for a whole number. Anything but digits, up to `maxDigits`, is refused. */
export function DigitsInput({
  label,
  maxDigits,
  placeholder,
  value,
  onChangeText,
  onBlur,
}: DigitsInputProps) {
  return (
    <Input
      aria-label={label}
      placeholder={placeholder}
      keyboardType="number-pad"
      value={value}
      onChangeText={(text) => {
        if (/^\d*$/.test(text) && text.length <= maxDigits) onChangeText(text);
      }}
      onBlur={onBlur}
    />
  );
}

/** The whole number typed, or null when nothing is. */
export const toWholeNumber = (text: string): number | null => (text === '' ? null : Number(text));
