import { router } from 'expo-router';

import { LoanList } from '@/features/outbound-transactions/ui/loan-list';
import { useLoans } from '@/features/outbound-transactions/ui/use-loans';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { EmptyState } from '@/shared/ui/empty-state';

export default function LoansScreen() {
  const currency = useCurrency();
  const loans = useLoans();
  if (!currency) return null;

  const addLoan = () => router.push('/add-loan');

  if (loans.length === 0) {
    return (
      <EmptyState
        message="A Loan is money you pay back every month, such as a car or personal loan. Add one to see what you owe and when the next payment is due."
        action={{ label: 'Add a Loan', onPress: addLoan }}
      />
    );
  }

  return (
    <LoanList
      loans={loans}
      currency={currency}
      onAdd={addLoan}
      onOpen={(id) => router.push({ pathname: '/loan/[id]', params: { id } })}
    />
  );
}
