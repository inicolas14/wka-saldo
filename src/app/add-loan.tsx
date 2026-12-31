import { router } from 'expo-router';

import { LoanForm } from '@/features/outbound-transactions/ui/loan-form';
import { useAddLoan } from '@/features/outbound-transactions/ui/use-loans';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { FormScreen } from '@/shared/ui/form-screen';

export default function AddLoanScreen() {
  const currency = useCurrency();
  const addLoan = useAddLoan();
  if (!currency) return null;

  return (
    <FormScreen>
      <LoanForm currency={currency} onSubmit={addLoan} onSaved={() => router.back()} />
    </FormScreen>
  );
}
