import { getLocales } from 'expo-localization';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, YStack } from 'tamagui';

import { CurrencyPicker } from '@/features/wallets-and-ledger/ui/currency-picker';
import { useChooseCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { findCurrency } from '@/shared/domain/currency';

export default function ChooseCurrencyScreen() {
  const chooseCurrency = useChooseCurrency();
  const insets = useSafeAreaInsets();
  const phoneCurrency = findCurrency(getLocales()[0]?.currencyCode);

  return (
    <YStack flex={1} bg="background" pt={insets.top}>
      <Text role="heading" fontSize={24} fontWeight="700" color="color" px={16} pt={16}>
        Choose your currency
      </Text>
      <CurrencyPicker initialCode={phoneCurrency?.code ?? null} onConfirm={chooseCurrency} />
    </YStack>
  );
}
