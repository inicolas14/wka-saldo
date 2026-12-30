import { router } from 'expo-router';

import { EmptyState } from '@/shared/ui/empty-state';

export default function DashboardScreen() {
  return (
    <EmptyState
      message="The Dashboard isn't available yet. Start with your Wallets."
      action={{ label: 'Go to Wallets', onPress: () => router.navigate('/wallets') }}
    />
  );
}
