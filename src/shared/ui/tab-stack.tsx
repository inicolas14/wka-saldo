import { Stack } from 'expo-router';

import { HeaderActions } from './header-actions';

/** The stack inside one tab: its `index` screen under a header with the given title. */
export function TabStack({ title }: { title: string }) {
  return (
    <Stack screenOptions={{ headerRight: () => <HeaderActions /> }}>
      <Stack.Screen name="index" options={{ title }} />
    </Stack>
  );
}
