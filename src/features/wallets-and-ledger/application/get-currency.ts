import { findCurrency, type Currency } from '@/shared/domain/currency';

import type { SettingsRepository } from './ports';

/** The chosen currency, or null when none has been chosen. */
export function getCurrency(settings: SettingsRepository): Currency | null {
  const code = settings.getCurrencyCode();
  return code === null ? null : (findCurrency(code) ?? null);
}
