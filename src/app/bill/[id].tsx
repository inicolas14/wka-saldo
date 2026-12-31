import { router, useLocalSearchParams } from 'expo-router';

import { BillActions } from '@/features/outbound-transactions/ui/bill-actions';
import { BillDetail } from '@/features/outbound-transactions/ui/bill-detail';
import { spendingHref } from '@/features/outbound-transactions/ui/spending-href';
import {
  useBill,
  useBillChanges,
  useBillHasPayments,
  useBillPayments,
} from '@/features/outbound-transactions/ui/use-bills';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { EmptyState } from '@/shared/ui/empty-state';

export default function BillScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const currency = useCurrency();
  const bill = useBill(Number(id));
  const payments = useBillPayments(Number(id));
  const hasPayments = useBillHasPayments(Number(id));
  const { stop, start, remove } = useBillChanges();
  if (!currency) return null;

  if (!bill) return <EmptyState message="This Bill couldn't be found." />;

  return (
    <BillDetail
      bill={bill}
      payments={payments}
      currency={currency}
      onPay={() => router.push({ pathname: '/add-transaction', params: { billId: bill.id } })}
      onOpenPayment={(payment) => router.push(spendingHref(payment))}
      actions={
        <BillActions
          bill={bill}
          hasPayments={hasPayments}
          onEdit={() => router.push({ pathname: '/edit-bill/[id]', params: { id: bill.id } })}
          onStop={() => stop(bill.id)}
          onStart={(name) => start(bill.id, name)}
          onDelete={() => {
            const result = remove(bill.id);
            if (result.ok) router.back();
            return result;
          }}
        />
      }
    />
  );
}
