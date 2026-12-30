import { Text, type TextProps } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import { formatMoney, formatSignedMoney } from '@/shared/domain/money';
import type { Money } from '@/shared/domain/money.schema';

type MoneyTextProps = Omit<TextProps, 'children'> & {
  amount: Money;
  currency: Currency;
  /** Whether to lead the amount with + or −. */
  signed?: boolean;
};

/** An amount written with the currency's symbol and decimals. */
export function MoneyText({ amount, currency, signed = false, ...textProps }: MoneyTextProps) {
  const format = signed ? formatSignedMoney : formatMoney;
  return (
    <Text color="color" {...textProps}>
      {format(amount, currency)}
    </Text>
  );
}
