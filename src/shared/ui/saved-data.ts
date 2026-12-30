import { create } from 'zustand';

import type { Result } from '@/shared/lib/result';

const useSaveCount = create(() => ({ saves: 0 }));

/** Makes every mounted `useSavedData` read again. Call it after a successful save. */
export function notifySaved(): void {
  useSaveCount.setState(({ saves }) => ({ saves: saves + 1 }));
}

/** Calls `notifySaved` when the save succeeded, and returns its result. */
export function notifyIfSaved<T, E>(result: Result<T, E>): Result<T, E> {
  if (result.ok) notifySaved();
  return result;
}

/** Returns what `read` returns, reading again on each render and after every save. */
export function useSavedData<T>(read: () => T): T {
  'use no memo';
  useSaveCount((state) => state.saves);
  return read();
}
