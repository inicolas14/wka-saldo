import { Input } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import { isAmountInput } from '@/shared/domain/money';

type AmountInputProps = {
  /** The accessible name of the field. */
  label: string;
  currency: Currency;
  value: string;
  onChangeText: (text: string) => void;
  onBlur: () => void;
};

/**
 * A number keypad field for an unsigned amount. A comma is typed as the decimal point, and text
 * the currency can't hold is refused.
 */
export function AmountInput({ label, currency, value, onChangeText, onBlur }: AmountInputProps) {
  return (
    <Input
      aria-label={label}
      placeholder="0"
      keyboardType={currency.decimals === 0 ? 'number-pad' : 'decimal-pad'}
      value={value}
      onChangeText={(text) => {
        const typed = text.replace(',', '.');
        if (isAmountInput(typed, currency.decimals)) onChangeText(typed);
      }}
      onBlur={onBlur}
    />
  );
}
