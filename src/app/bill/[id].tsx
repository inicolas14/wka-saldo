import { router, useLocalSearchParams } from 'expo-router';

import { BillDetail } from '@/features/outbound-transactions/ui/bill-detail';
import { useBill, useBillPayments } from '@/features/outbound-transactions/ui/use-bills';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { EmptyState } from '@/shared/ui/empty-state';

export default function BillScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const currency = useCurrency();
  const bill = useBill(Number(id));
  const payments = useBillPayments(Number(id));
  if (!currency) return null;

  if (!bill) return <EmptyState message="This Bill couldn't be found." />;

  return (
    <BillDetail
      bill={bill}
      payments={payments}
      currency={currency}
      onPay={() => router.push({ pathname: '/add-transaction', params: { billId: bill.id } })}
      onOpenPayment={(paymentId) =>
        router.push({ pathname: '/transaction/[id]', params: { id: paymentId } })
      }
    />
  );
}
