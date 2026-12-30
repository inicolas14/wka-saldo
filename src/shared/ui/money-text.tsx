import { Text, type TextProps } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import { formatMoney } from '@/shared/domain/money';
import type { Money } from '@/shared/domain/money.schema';

type MoneyTextProps = Omit<TextProps, 'children'> & { amount: Money; currency: Currency };

/** An amount written with the currency's symbol and decimals. */
export function MoneyText({ amount, currency, ...textProps }: MoneyTextProps) {
  return (
    <Text color="color" {...textProps}>
      {formatMoney(amount, currency)}
    </Text>
  );
}
