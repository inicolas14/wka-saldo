import { router } from 'expo-router';

import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { useOpenWallet } from '@/features/wallets-and-ledger/ui/use-wallets';
import { WalletForm } from '@/features/wallets-and-ledger/ui/wallet-form';
import { FormScreen } from '@/shared/ui/form-screen';

export default function AddWalletScreen() {
  const currency = useCurrency();
  const openWallet = useOpenWallet();
  if (!currency) return null;

  return (
    <FormScreen>
      <WalletForm currency={currency} onSubmit={openWallet} onSaved={() => router.back()} />
    </FormScreen>
  );
}
