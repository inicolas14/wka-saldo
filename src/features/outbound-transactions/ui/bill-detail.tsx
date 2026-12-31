import type { ReactNode } from 'react';
import { FlatList, StyleSheet } from 'react-native';
import { Button, Text, YStack } from 'tamagui';

import { formatMonth, monthName } from '@/features/budgets-and-periods/ui/month';
import type { Currency } from '@/shared/domain/currency';
import { formatMoney } from '@/shared/domain/money';
import { formatTransactionDate } from '@/shared/lib/local-date';
import { AmountRow } from '@/shared/ui/amount-row';
import { DetailRow } from '@/shared/ui/detail-row';

import type { DatedBill, StoppedBill } from '../application/get-bill';
import type { ListedOutbound } from '../application/ports';
import { dueMonthsOfYear } from '../domain/bill.rules';
import type { SpendingRef } from '../domain/outbound.schema';
import { BILL_REPEAT_LABELS } from './bill-repeat-labels';

type BillDetailProps = {
  bill: DatedBill | StoppedBill;
  /** The Bill's payments, newest first. */
  payments: ListedOutbound[];
  currency: Currency;
  onPay: () => void;
  onOpenPayment: (payment: SpendingRef) => void;
  /** Shown under the details. */
  actions?: ReactNode;
};

/**
 * A Bill's name above its details and `actions`, followed by its payments in the order
 * given. An active Bill also shows whether its current due month is paid, its next due date and a
 * button to pay it; a Stopped one is marked as such. A provider left empty is not shown, and the
 * months it is due in are shown only when it isn't monthly. Pressing a payment opens it.
 */
export function BillDetail({
  bill,
  payments,
  currency,
  onPay,
  onOpenPayment,
  actions,
}: BillDetailProps) {
  const { name, provider, usualAmount, monthsBetween, dueDay } = bill;
  const dueMonths = dueMonthsOfYear(bill);

  return (
    <FlatList
      data={payments}
      keyExtractor={(payment) => String(payment.id)}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <YStack gap={12} pb={12}>
          <Text role="heading" fontSize={22} fontWeight="700" color="color">
            {name}
          </Text>
          {!bill.isActive && (
            <Text fontSize={14} fontWeight="700" color="color-8">
              Stopped
            </Text>
          )}
          {provider !== null && <DetailRow label="Provider" value={provider} />}
          <DetailRow label="Usual amount" value={formatMoney(usualAmount, currency)} />
          <DetailRow label="Repeats" value={BILL_REPEAT_LABELS[monthsBetween]} />
          <DetailRow label="Due day" value={String(dueDay)} />
          {dueMonths.length > 0 && (
            <DetailRow label="Due in" value={dueMonths.map(monthName).join(', ')} />
          )}
          {bill.isActive && (
            <>
              <DetailRow
                label={formatMonth(bill.currentDueMonth)}
                value={bill.isPaid ? 'Paid' : 'Not paid'}
              />
              <DetailRow label="Next due" value={formatTransactionDate(bill.nextDueDate)} />
              <Button accessible onPress={onPay}>
                Pay this Bill
              </Button>
            </>
          )}
          {actions}
          <Text role="heading" pt={8} fontSize={18} fontWeight="700" color="color">
            Payments
          </Text>
        </YStack>
      }
      ListEmptyComponent={
        <Text fontSize={16} color="color">
          No payments yet.
        </Text>
      }
      renderItem={({ item }) => (
        <PaymentRow payment={item} currency={currency} onPress={() => onOpenPayment(item)} />
      )}
    />
  );
}

function PaymentRow({
  payment,
  currency,
  onPress,
}: {
  payment: ListedOutbound;
  currency: Currency;
  onPress: () => void;
}) {
  const { walletName, amount } = payment;
  const date = formatTransactionDate(payment.date);

  return (
    <AmountRow
      title={date}
      details={[walletName]}
      amount={amount}
      currency={currency}
      accessibilityLabel={`Payment, ${date}, ${walletName}, ${formatMoney(amount, currency)}`}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
});
