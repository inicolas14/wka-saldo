import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';

test('the Dashboard points to Wallets and takes the user there', async () => {
  await renderRouter('./src/app');

  await fireEvent.press(screen.getByRole('button', { name: 'Go to Wallets' }));

  expect(screen).toHavePathname('/wallets');
  expect(screen.getByText("Wallets aren't available yet.")).toBeOnTheScreen();
});

test.each([
  ['Notifications', '/notifications'],
  ['Settings', '/settings'],
])('the %s header icon opens its screen and going back returns', async (label, path) => {
  await renderRouter('./src/app');

  // Every mounted tab has its own header; the first belongs to the Dashboard.
  await fireEvent.press(screen.getAllByRole('button', { name: label })[0]);

  expect(screen).toHavePathname(path);
  expect(screen.getByText(`${label} aren't available yet.`)).toBeOnTheScreen();

  await act(() => router.back());

  expect(screen).toHavePathname('/');
});
