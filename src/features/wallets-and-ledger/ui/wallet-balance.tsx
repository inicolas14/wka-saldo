import { Text, type TextProps } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import { absMoney, formatMoney } from '@/shared/domain/money';
import type { Money } from '@/shared/domain/money.schema';
import { MoneyText } from '@/shared/ui/money-text';

import type { WalletType } from '../domain/wallet.schema';

type WalletBalanceProps = Pick<TextProps, 'fontSize' | 'fontWeight'> & {
  walletType: WalletType;
  balance: Money;
  currency: Currency;
};

/** A Wallet's balance. A credit card's also says whether the user or the bank owes it. */
export function WalletBalance({ walletType, balance, currency, ...textProps }: WalletBalanceProps) {
  if (walletType !== 'CreditCard') {
    return <MoneyText amount={balance} currency={currency} {...textProps} />;
  }

  return (
    <Text color="color" {...textProps}>
      {`${balance < 0 ? 'The bank owes you' : 'You owe'} ${formatMoney(absMoney(balance), currency)}`}
    </Text>
  );
}
