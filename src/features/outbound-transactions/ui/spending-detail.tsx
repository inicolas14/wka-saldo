import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { Text, YStack } from 'tamagui';

import type {
  CalendarMonth,
  PeriodDates,
} from '@/features/budgets-and-periods/domain/budget-period.schema';
import { formatDays, formatMonth } from '@/features/budgets-and-periods/ui/month';
import type { Currency } from '@/shared/domain/currency';
import { formatMoney } from '@/shared/domain/money';
import type { Money } from '@/shared/domain/money.schema';
import type { TransactionDate } from '@/shared/domain/transaction-date';
import { formatTransactionDate } from '@/shared/lib/local-date';
import { DetailRow } from '@/shared/ui/detail-row';

import type { SpendingType } from '../domain/outbound.schema';
import { OUTBOUND_TYPE_LABELS } from './outbound-type-labels';

type SpendingDetailProps = {
  name: string;
  type: SpendingType;
  amount: Money;
  date: TransactionDate;
  walletName: string;
  budgetPeriod: CalendarMonth;
  subPeriod: PeriodDates | null;
  currency: Currency;
  /** The rows that only this type has. */
  children?: ReactNode;
};

/**
 * A name above the type, amount, date, Wallet and Budget Period, the Sub-Period when there is one,
 * and then `children`.
 */
export function SpendingDetail({
  name,
  type,
  amount,
  date,
  walletName,
  budgetPeriod,
  subPeriod,
  currency,
  children,
}: SpendingDetailProps) {
  return (
    <ScrollView>
      <YStack gap={12} p={16}>
        <Text role="heading" fontSize={22} fontWeight="700" color="color">
          {name}
        </Text>
        <DetailRow label="Type" value={OUTBOUND_TYPE_LABELS[type]} />
        <DetailRow label="Amount" value={formatMoney(amount, currency)} />
        <DetailRow label="Date" value={formatTransactionDate(date)} />
        <DetailRow label="Wallet" value={walletName} />
        <DetailRow label="Budget Period" value={formatMonth(budgetPeriod)} />
        {subPeriod !== null && <DetailRow label="Sub-Period" value={formatDays(subPeriod)} />}
        {children}
      </YStack>
    </ScrollView>
  );
}
