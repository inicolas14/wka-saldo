import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import type { ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { TamaguiProvider, useTheme } from 'tamagui';

import { tamaguiConfig } from '../../tamagui.config';

/** Provides the Tamagui and navigation themes matching the phone's light or dark setting. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';

  return (
    <TamaguiProvider config={tamaguiConfig} defaultTheme={scheme}>
      <NavigationColors base={scheme === 'dark' ? DarkTheme : DefaultTheme}>
        {children}
      </NavigationColors>
    </TamaguiProvider>
  );
}

function NavigationColors({ base, children }: { base: typeof DefaultTheme; children: ReactNode }) {
  const theme = useTheme();
  const colors = {
    ...base.colors,
    primary: theme.color.val,
    background: theme.background.val,
    card: theme.background.val,
    text: theme.color.val,
    border: theme['border-color'].val,
  };

  return <NavigationThemeProvider value={{ ...base, colors }}>{children}</NavigationThemeProvider>;
}
