import { router, useLocalSearchParams } from 'expo-router';

import { LoanForm } from '@/features/outbound-transactions/ui/loan-form';
import { useEditLoan, useLoan } from '@/features/outbound-transactions/ui/use-loans';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { EmptyState } from '@/shared/ui/empty-state';
import { FormScreen } from '@/shared/ui/form-screen';

export default function EditLoanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const currency = useCurrency();
  const loan = useLoan(Number(id));
  const editLoan = useEditLoan();
  if (!currency) return null;

  if (!loan) return <EmptyState message="This Loan couldn't be found." />;

  return (
    <FormScreen>
      <LoanForm
        currency={currency}
        loan={loan}
        onSubmit={(input) => editLoan(loan.id, input)}
        onSaved={() => router.back()}
      />
    </FormScreen>
  );
}
