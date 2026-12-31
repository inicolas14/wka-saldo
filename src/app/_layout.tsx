import { Stack } from 'expo-router';

import { catchUpPeriods, useCatchUpPeriodsOnForeground } from '@/features/budgets-and-periods/ui/catch-up';
import { useCurrency } from '@/features/wallets-and-ledger/ui/use-currency';
import { DatabaseProvider } from '@/providers/database-provider';
import { ThemeProvider } from '@/providers/theme-provider';

export default function RootLayout() {
  return (
    <ThemeProvider>
      <DatabaseProvider onReady={catchUpPeriods}>
        <RootStack />
      </DatabaseProvider>
    </ThemeProvider>
  );
}

/**
 * Only the currency screen is reachable until a currency is chosen; then the rest of the app is.
 * The Budget Periods are caught up each time the app returns to the foreground.
 */
function RootStack() {
  const hasCurrency = useCurrency() !== null;
  useCatchUpPeriodsOnForeground();

  return (
    <Stack>
      <Stack.Protected guard={hasCurrency}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="currency" options={{ title: 'Currency' }} />
        <Stack.Screen name="add-wallet" options={{ title: 'Add a Wallet' }} />
        <Stack.Screen name="transfer" options={{ title: 'Transfer money' }} />
        <Stack.Screen name="add-transaction" options={{ title: 'Add a transaction' }} />
        <Stack.Screen name="transaction/[id]" options={{ title: 'Transaction' }} />
        <Stack.Screen name="debt-payment/[id]" options={{ title: 'Debt Payment' }} />
        <Stack.Screen name="bills" options={{ title: 'Bills' }} />
        <Stack.Screen name="add-bill" options={{ title: 'Add a Bill' }} />
        <Stack.Screen name="bill/[id]" options={{ title: 'Bill' }} />
        <Stack.Screen name="edit-bill/[id]" options={{ title: 'Edit Bill' }} />
        <Stack.Screen name="loans" options={{ title: 'Loans' }} />
        <Stack.Screen name="add-loan" options={{ title: 'Add a Loan' }} />
        <Stack.Screen name="loan/[id]" options={{ title: 'Loan' }} />
        <Stack.Screen name="edit-loan/[id]" options={{ title: 'Edit Loan' }} />
        <Stack.Screen name="wallet/[id]" options={{ title: 'Wallet' }} />
        <Stack.Screen name="archived-wallets" options={{ title: 'Archived Wallets' }} />
        <Stack.Screen name="add-budget-period" options={{ title: 'Create a Budget Period' }} />
        <Stack.Screen name="budget-period/[id]" options={{ title: 'Budget Period' }} />
        <Stack.Screen name="period-transactions" options={{ title: 'Spending' }} />
      </Stack.Protected>
      <Stack.Protected guard={!hasCurrency}>
        <Stack.Screen name="choose-currency" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}
