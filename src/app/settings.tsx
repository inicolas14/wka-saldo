import { router } from 'expo-router';
import { Button, Text, YStack } from 'tamagui';

import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';

export default function SettingsScreen() {
  const currency = useCurrency();
  if (!currency) return null;

  return (
    <YStack flex={1} gap={12} p={24}>
      <Text fontSize={14} color="color-8">
        Currency
      </Text>
      <Text fontSize={18} color="color">
        {`${currency.name} (${currency.code}) · ${currency.symbol}`}
      </Text>
      <Button onPress={() => router.push('/currency')}>Change currency</Button>
    </YStack>
  );
}
