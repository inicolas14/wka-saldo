import { router } from 'expo-router';

import { CurrencyPicker } from '@/features/wallets-and-ledger/ui/currency-picker';
import { useChooseCurrency, useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';

export default function CurrencyScreen() {
  const currency = useCurrency();
  const chooseCurrency = useChooseCurrency();

  const change = (code: string) => {
    chooseCurrency(code);
    router.back();
  };

  return <CurrencyPicker initialCode={currency?.code ?? null} onConfirm={change} />;
}
