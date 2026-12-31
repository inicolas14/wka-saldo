import { router } from 'expo-router';

import { BillForm } from '@/features/outbound-transactions/ui/bill-form';
import { useAddBill } from '@/features/outbound-transactions/ui/use-bills';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { FormScreen } from '@/shared/ui/form-screen';

export default function AddBillScreen() {
  const currency = useCurrency();
  const addBill = useAddBill();
  if (!currency) return null;

  return (
    <FormScreen>
      <BillForm currency={currency} onSubmit={addBill} onSaved={() => router.back()} />
    </FormScreen>
  );
}
