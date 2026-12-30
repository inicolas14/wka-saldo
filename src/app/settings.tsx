import { router } from 'expo-router';
import { Button, Text, YStack } from 'tamagui';

import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { useHasWallets } from '@/features/wallets-and-ledger/ui/use-wallets';

export default function SettingsScreen() {
  const currency = useCurrency();
  const isCurrencyLocked = useHasWallets();
  if (!currency) return null;

  return (
    <YStack flex={1} gap={12} p={24}>
      <Text fontSize={14} color="color-8">
        Currency
      </Text>
      <Text fontSize={18} color="color">
        {`${currency.name} (${currency.code}) · ${currency.symbol}`}
      </Text>
      {isCurrencyLocked ? (
        <Text fontSize={14} color="color-8">
          The currency can&apos;t be changed because you have a Wallet. Your amounts would be
          relabeled without being converted.
        </Text>
      ) : (
        <Button onPress={() => router.push('/currency')}>Change currency</Button>
      )}
    </YStack>
  );
}
