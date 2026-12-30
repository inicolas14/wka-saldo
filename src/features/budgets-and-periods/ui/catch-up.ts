import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useDatabase } from '@/providers/database-provider';
import type { Database } from '@/shared/infrastructure/db/database';
import { notifySaved } from '@/shared/ui/saved-data';

import { catchUpBudgetPeriods } from '../application/catch-up-budget-periods';
import { createUnitOfWork } from '../infrastructure/unit-of-work';

/**
 * Catches the Budget Periods up with the phone's date and reloads the screens showing them. A
 * failure saves nothing and is logged; it isn't thrown.
 */
export function catchUp(database: Database): void {
  try {
    catchUpBudgetPeriods(createUnitOfWork(database));
    notifySaved();
  } catch (error) {
    console.warn('Catching up the Budget Periods failed', error);
  }
}

/** Calls `catchUp` each time the app returns to the foreground. */
export function useCatchUpOnForeground(): void {
  const database = useDatabase();

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') catchUp(database);
    });
    return () => subscription.remove();
  }, [database]);
}
