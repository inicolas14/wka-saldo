import { Text } from 'tamagui';

import type { Currency } from '@/shared/domain/currency';
import type { WalletId } from '@/shared/domain/ids';
import { absMoney, formatMoney } from '@/shared/domain/money';
import type { Money } from '@/shared/domain/money.schema';
import { WarningText } from '@/shared/ui/form-field';

import type { OutboundType } from '../domain/outbound.schema';
import { useOutboundPreview } from './use-outbound';

type SpendingPreviewProps = {
  type: OutboundType;
  walletId: WalletId | null;
  amount: Money;
  currency: Currency;
};

/**
 * What the chosen Wallet will have left after the amount, what will be owed on a credit card, or
 * how much the Wallet is short. Empty while no active Wallet is chosen.
 */
export function SpendingPreview({ type, walletId, amount, currency }: SpendingPreviewProps) {
  const preview = useOutboundPreview(type, walletId, amount);
  if (!preview) return null;

  if (!preview.ok) {
    if (preview.error.type !== 'InsufficientFunds') return null;
    const shortfall = formatMoney(preview.error.shortfall, currency);
    return <WarningText message={`${preview.error.walletName} would be short by ${shortfall}.`} />;
  }

  const { walletName, walletType, balance } = preview.value;
  const shown = formatMoney(absMoney(balance), currency);
  let message: string;
  if (walletType !== 'CreditCard') message = `${walletName} will have ${shown} left.`;
  else if (balance < 0) message = `The bank will owe you ${shown} on ${walletName}.`;
  else message = `You will owe ${shown} on ${walletName}.`;

  return (
    <Text fontSize={14} color="color">
      {message}
    </Text>
  );
}
