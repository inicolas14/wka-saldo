import { fireEvent } from '@testing-library/react-native';
import { getLocales, type Locale } from 'expo-localization';
import { renderRouter, screen } from 'expo-router/testing-library';

import { openDatabase } from '@/shared/infrastructure/db/client';

import { createTestDatabase } from './database';

jest.mock('@/shared/infrastructure/db/client', () => ({ openDatabase: jest.fn() }));
jest.mock('expo-localization', () => ({ getLocales: jest.fn() }));

const phoneCurrencyIs = (currencyCode: string | null) =>
  jest.mocked(getLocales).mockReturnValue([{ currencyCode } as Locale]);

beforeEach(async () => {
  jest.mocked(openDatabase).mockReturnValue(await createTestDatabase());
});

test('a fresh install asks for the currency, and later launches go to the tabs', async () => {
  phoneCurrencyIs('PHP');
  const firstLaunch = await renderRouter('./src/app');

  expect(await screen.findByText('Choose your currency')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Go to Wallets' })).not.toBeOnTheScreen();
  // The preselected currency is listed first, so it is on screen without scrolling.
  expect(screen.getByRole('button', { name: 'PHP, Philippine Peso' })).toBeSelected();

  await fireEvent.press(screen.getByRole('button', { name: 'Use PHP' }));

  expect(screen).toHavePathname('/');
  expect(screen.getByRole('button', { name: 'Go to Wallets' })).toBeOnTheScreen();

  await firstLaunch.unmount();
  await renderRouter('./src/app');

  expect(await screen.findByRole('button', { name: 'Go to Wallets' })).toBeOnTheScreen();
  expect(screen.queryByText('Choose your currency')).not.toBeOnTheScreen();
});

test.each([
  ['no currency', null],
  ['an unknown currency', 'XXX'],
])('when the phone reports %s, the user searches and picks one', async (_, currencyCode) => {
  phoneCurrencyIs(currencyCode);
  await renderRouter('./src/app');

  expect(await screen.findByRole('button', { name: 'Choose a currency' })).toBeDisabled();
  expect(screen.queryByRole('button', { selected: true })).not.toBeOnTheScreen();

  await fireEvent.changeText(screen.getByLabelText('Search currencies'), 'yen');
  await fireEvent.press(screen.getByRole('button', { name: 'JPY, Japanese Yen' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Use JPY' }));

  expect(screen).toHavePathname('/');
});

test('Settings shows the currency and changes it', async () => {
  phoneCurrencyIs('PHP');
  await renderRouter('./src/app');
  await fireEvent.press(await screen.findByRole('button', { name: 'Use PHP' }));

  await fireEvent.press(screen.getAllByRole('button', { name: 'Settings' })[0]);

  expect(screen.getByText('Philippine Peso (PHP) · ₱')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Change currency' }));
  await fireEvent.changeText(screen.getByLabelText('Search currencies'), 'euro');
  await fireEvent.press(screen.getByRole('button', { name: 'EUR, Euro' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Use EUR' }));

  expect(screen).toHavePathname('/settings');
  expect(screen.getByText('Euro (EUR) · €')).toBeOnTheScreen();
});
