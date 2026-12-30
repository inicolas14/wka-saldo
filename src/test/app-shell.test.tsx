import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';

import { chooseCurrency } from '@/features/wallets-and-ledger/application/choose-currency';
import { createUnitOfWork } from '@/features/wallets-and-ledger/infrastructure/unit-of-work';
import { openDatabase } from '@/shared/infrastructure/db/client';

import { createTestDatabase } from './database';

jest.mock('@/shared/infrastructure/db/client', () => ({ openDatabase: jest.fn() }));

beforeEach(async () => {
  const database = await createTestDatabase();
  chooseCurrency(createUnitOfWork(database), 'PHP');
  jest.mocked(openDatabase).mockReturnValue(database);
});

test('the Dashboard points to Wallets and takes the user there', async () => {
  await renderRouter('./src/app');

  await fireEvent.press(await screen.findByRole('button', { name: 'Go to Wallets' }));

  expect(screen).toHavePathname('/wallets');
  expect(screen.getByRole('button', { name: 'Add a Wallet' })).toBeOnTheScreen();
});

test.each([
  ['Notifications', '/notifications', "Notifications aren't available yet."],
  ['Settings', '/settings', 'Philippine Peso (PHP) · ₱'],
])('the %s header icon opens its screen and going back returns', async (label, path, content) => {
  await renderRouter('./src/app');

  // Every mounted tab has its own header; the first belongs to the Dashboard.
  await fireEvent.press((await screen.findAllByRole('button', { name: label }))[0]);

  expect(screen).toHavePathname(path);
  expect(screen.getByText(content)).toBeOnTheScreen();

  await act(() => router.back());

  expect(screen).toHavePathname('/');
});
