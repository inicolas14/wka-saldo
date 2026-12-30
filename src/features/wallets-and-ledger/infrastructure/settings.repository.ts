import type { Database } from '@/shared/infrastructure/db/database';

import type { SettingsRepository } from '../application/ports';
import { appSettings } from './app-settings.table';

const SETTINGS_ID = 1;

export function createSettingsRepository(database: Database): SettingsRepository {
  return {
    getCurrencyCode: () => database.select().from(appSettings).get()?.currencyCode ?? null,
    saveCurrencyCode: (currencyCode) => {
      database
        .insert(appSettings)
        .values({ id: SETTINGS_ID, currencyCode })
        .onConflictDoUpdate({ target: appSettings.id, set: { currencyCode } })
        .run();
    },
  };
}
