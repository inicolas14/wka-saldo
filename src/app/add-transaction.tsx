import { router } from 'expo-router';

import { OutboundForm } from '@/features/outbound-transactions/ui/outbound-form';
import { useOpenPeriods, useRecordOutbound } from '@/features/outbound-transactions/ui/use-outbound';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { useWalletGroups } from '@/features/wallets-and-ledger/ui/use-wallets';
import { FormScreen } from '@/shared/ui/form-screen';

export default function AddTransactionScreen() {
  const currency = useCurrency();
  const groups = useWalletGroups();
  const periods = useOpenPeriods();
  const record = useRecordOutbound();
  if (!currency) return null;

  return (
    <FormScreen>
      <OutboundForm
        currency={currency}
        wallets={groups.flatMap((group) => group.wallets)}
        periods={periods}
        onSubmit={record}
        onCreatePeriod={() => router.push('/add-budget-period')}
        onSaved={() => router.back()}
      />
    </FormScreen>
  );
}
