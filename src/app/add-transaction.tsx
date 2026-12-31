import { router, useLocalSearchParams } from 'expo-router';

import { OutboundForm } from '@/features/outbound-transactions/ui/outbound-form';
import { useBills } from '@/features/outbound-transactions/ui/use-bills';
import { useLoans } from '@/features/outbound-transactions/ui/use-loans';
import { useOpenPeriods, useRecordOutbound } from '@/features/outbound-transactions/ui/use-outbound';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { useWalletGroups } from '@/features/wallets-and-ledger/ui/use-wallets';
import { FormScreen } from '@/shared/ui/form-screen';

export default function AddTransactionScreen() {
  const { billId, loanId } = useLocalSearchParams<{ billId?: string; loanId?: string }>();
  const currency = useCurrency();
  const groups = useWalletGroups();
  const periods = useOpenPeriods();
  const bills = useBills();
  const loans = useLoans();
  const record = useRecordOutbound();
  if (!currency) return null;

  return (
    <FormScreen>
      <OutboundForm
        currency={currency}
        wallets={groups.flatMap((group) => group.wallets)}
        periods={periods}
        bills={bills}
        initialBill={bills.find((bill) => bill.id === Number(billId))}
        loans={loans}
        initialLoan={loans.find((loan) => loan.id === Number(loanId) && !loan.isSettled)}
        onSubmit={record}
        onCreatePeriod={() => router.push('/add-budget-period')}
        onAddBill={() => router.push('/add-bill')}
        onAddLoan={() => router.push('/add-loan')}
        onSaved={() => router.back()}
      />
    </FormScreen>
  );
}
