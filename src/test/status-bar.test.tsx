import { render } from '@testing-library/react-native';
import { StatusBar } from 'expo-status-bar';

import { ThemeProvider } from '@/providers/theme-provider';

let mockScheme: 'light' | 'dark';

jest.mock('expo-status-bar', () => ({ StatusBar: jest.fn(() => null) }));
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => mockScheme,
}));

test.each([
  ['light', 'dark'],
  ['dark', 'light'],
] as const)('in the %s theme the status bar content is %s', async (scheme, content) => {
  mockScheme = scheme;

  await render(<ThemeProvider>{null}</ThemeProvider>);

  expect(jest.mocked(StatusBar).mock.lastCall?.[0].style).toBe(content);
});
