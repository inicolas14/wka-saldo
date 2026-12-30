import { fireEvent } from '@testing-library/react-native';
import { sql } from 'drizzle-orm';
import { renderRouter, screen } from 'expo-router/testing-library';

import { openDatabase } from '@/shared/infrastructure/db/client';

import { createEmptyDatabase } from './database';

jest.mock('@/shared/infrastructure/db/client', () => ({ openDatabase: jest.fn() }));

test('a failed migration shows an error, keeps the data, and can be retried', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const database = createEmptyDatabase();
  // A table in the way of the first migration makes it fail.
  database.run(sql`CREATE TABLE app_settings (note text)`);
  database.run(sql`INSERT INTO app_settings VALUES ('kept')`);
  jest.mocked(openDatabase).mockReturnValue(database);

  await renderRouter('./src/app');

  expect(await screen.findByText(/couldn't be prepared/)).toBeOnTheScreen();
  expect(screen.queryByText('Choose your currency')).not.toBeOnTheScreen();
  expect(database.all(sql`SELECT note FROM app_settings`)).toEqual([{ note: 'kept' }]);

  database.run(sql`DROP TABLE app_settings`);
  await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

  expect(await screen.findByText('Choose your currency')).toBeOnTheScreen();
});
