import { router } from 'expo-router';

import { TransferForm } from '@/features/wallets-and-ledger/ui/transfer-form';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { useTransfer } from '@/features/wallets-and-ledger/ui/use-transfer';
import { useWalletGroups } from '@/features/wallets-and-ledger/ui/use-wallets';
import { FormScreen } from '@/shared/ui/form-screen';

export default function TransferScreen() {
  const currency = useCurrency();
  const groups = useWalletGroups();
  const { review, save } = useTransfer();
  if (!currency) return null;

  return (
    <FormScreen>
      <TransferForm
        currency={currency}
        wallets={groups.flatMap((group) => group.wallets)}
        onReview={review}
        onSave={save}
        onSaved={() => router.back()}
      />
    </FormScreen>
  );
}
