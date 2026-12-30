import { router } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { KeyboardAvoidingView, StyleSheet } from 'react-native';

import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { useOpenWallet } from '@/features/wallets-and-ledger/ui/use-wallets';
import { WalletForm } from '@/features/wallets-and-ledger/ui/wallet-form';

export default function AddWalletScreen() {
  const currency = useCurrency();
  const openWallet = useOpenWallet();
  const headerHeight = useHeaderHeight();
  if (!currency) return null;

  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
      style={styles.screen}>
      <WalletForm currency={currency} onSubmit={openWallet} onSaved={() => router.back()} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
