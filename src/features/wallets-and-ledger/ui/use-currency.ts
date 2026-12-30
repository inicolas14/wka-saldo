import { useDatabase } from '@/providers/database-provider';
import type { Currency } from '@/shared/domain/currency';
import { notifySaved, useSavedData } from '@/shared/ui/saved-data';

import { chooseCurrency } from '../application/choose-currency';
import { getCurrency } from '../application/get-currency';
import { createRepositories, createUnitOfWork } from '../infrastructure/unit-of-work';

/** The chosen currency, or null when none has been chosen. Updates when a new one is saved. */
export function useCurrency(): Currency | null {
  const database = useDatabase();
  return useSavedData(() => getCurrency(createRepositories(database).settings));
}

/** Returns a function that saves a currency choice and reloads the screens showing it. */
export function useChooseCurrency() {
  const database = useDatabase();

  return (code: string) => {
    const result = chooseCurrency(createUnitOfWork(database), code);
    if (result.ok) notifySaved();
    return result;
  };
}
