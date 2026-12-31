import { ScrollView } from 'react-native';
import { Text, YStack } from 'tamagui';

import { monthName } from '@/features/budgets-and-periods/ui/month';
import type { Currency } from '@/shared/domain/currency';
import { formatMoney } from '@/shared/domain/money';
import { formatTransactionDate } from '@/shared/lib/local-date';
import { DetailRow } from '@/shared/ui/detail-row';

import type { DatedBill } from '../application/get-bill';
import { dueMonthsOfYear } from '../domain/bill.rules';
import { BILL_REPEAT_LABELS } from './bill-repeat-labels';

type BillDetailProps = {
  bill: DatedBill;
  currency: Currency;
};

/**
 * A Bill's name above its details. A provider left empty is not shown, and the months it is due
 * in are shown only when it isn't monthly.
 */
export function BillDetail({ bill, currency }: BillDetailProps) {
  const { name, provider, usualAmount, monthsBetween, dueDay, nextDueDate } = bill;
  const dueMonths = dueMonthsOfYear(bill);

  return (
    <ScrollView>
      <YStack gap={12} p={16}>
        <Text role="heading" fontSize={22} fontWeight="700" color="color">
          {name}
        </Text>
        {provider !== null && <DetailRow label="Provider" value={provider} />}
        <DetailRow label="Usual amount" value={formatMoney(usualAmount, currency)} />
        <DetailRow label="Repeats" value={BILL_REPEAT_LABELS[monthsBetween]} />
        <DetailRow label="Due day" value={String(dueDay)} />
        {dueMonths.length > 0 && (
          <DetailRow label="Due in" value={dueMonths.map(monthName).join(', ')} />
        )}
        <DetailRow label="Next due" value={formatTransactionDate(nextDueDate)} />
      </YStack>
    </ScrollView>
  );
}
