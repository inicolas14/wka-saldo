import { router, useLocalSearchParams } from 'expo-router';

import { BillForm } from '@/features/outbound-transactions/ui/bill-form';
import { useBill, useEditBill } from '@/features/outbound-transactions/ui/use-bills';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { EmptyState } from '@/shared/ui/empty-state';
import { FormScreen } from '@/shared/ui/form-screen';

export default function EditBillScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const currency = useCurrency();
  const bill = useBill(Number(id));
  const editBill = useEditBill();
  if (!currency) return null;

  if (!bill) return <EmptyState message="This Bill couldn't be found." />;

  return (
    <FormScreen>
      <BillForm
        currency={currency}
        bill={bill}
        onSubmit={(input) => editBill(bill.id, input)}
        onSaved={() => router.back()}
      />
    </FormScreen>
  );
}
