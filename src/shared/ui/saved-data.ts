import { create } from 'zustand';

const useSaveCount = create(() => ({ saves: 0 }));

/** Makes every mounted `useSavedData` read again. Call it after a successful save. */
export function notifySaved(): void {
  useSaveCount.setState(({ saves }) => ({ saves: saves + 1 }));
}

/** Returns what `read` returns, reading again on each render and after every save. */
export function useSavedData<T>(read: () => T): T {
  'use no memo';
  useSaveCount((state) => state.saves);
  return read();
}
