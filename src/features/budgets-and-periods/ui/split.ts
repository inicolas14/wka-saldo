import type { Split, SplitChoice } from '../domain/budget-period.schema';

/** What each split is called when it is being chosen. */
export const SPLIT_LABELS: Record<Split, string> = {
  Whole: 'Whole month',
  Weekly: 'Weekly',
  Daily: 'Daily',
  EveryFewDays: 'Every few days',
};

/** The split as shown on a Budget Period, such as "Every 10 days". */
export function formatSplit({ split, splitLength }: SplitChoice): string {
  return split === 'EveryFewDays' ? `Every ${splitLength} days` : SPLIT_LABELS[split];
}
