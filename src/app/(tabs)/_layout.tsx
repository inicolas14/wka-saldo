import { NativeTabs } from 'expo-router/native-tabs';
import { useTheme } from 'tamagui';

const TABS = [
  { name: '(dashboard)', label: 'Dashboard', icon: 'home' },
  { name: 'transactions', label: 'Transactions', icon: 'receipt_long' },
  { name: 'budget', label: 'Budget', icon: 'pie_chart' },
  { name: 'wallets', label: 'Wallets', icon: 'account_balance_wallet' },
  { name: 'reports', label: 'Reports', icon: 'bar_chart' },
] as const;

export default function TabsLayout() {
  const theme = useTheme();

  return (
    <NativeTabs
      backgroundColor={theme.background.val}
      indicatorColor={theme['color-2'].val}
      rippleColor={theme['color-2'].val}
      iconColor={{ default: theme['color-8'].val, selected: theme.color.val }}
      labelStyle={{
        default: { color: theme['color-8'].val },
        selected: { color: theme.color.val },
      }}>
      {TABS.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Label>{tab.label}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon md={tab.icon} />
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
