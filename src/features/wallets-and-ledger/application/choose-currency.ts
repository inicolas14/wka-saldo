import { findCurrency, type Currency } from '@/shared/domain/currency';
import { err, ok, type Result } from '@/shared/lib/result';

import type { UnitOfWork } from './ports';

export type ChooseCurrencyError = 'UnknownCurrency';

/** Saves the currency with this code as the app's one currency, replacing any earlier choice. */
export function chooseCurrency(
  unitOfWork: UnitOfWork,
  code: string,
): Result<Currency, ChooseCurrencyError> {
  const currency = findCurrency(code);
  if (!currency) return err('UnknownCurrency');

  unitOfWork.run(({ settings }) => settings.saveCurrencyCode(currency.code));
  return ok(currency);
}
