import { containsDate } from '@/features/budgets-and-periods/domain/budget-period.rules';
import type {
  BudgetPeriod,
  PeriodDates,
  SubPeriod,
} from '@/features/budgets-and-periods/domain/budget-period.schema';
import type { BudgetPeriodId, SubPeriodId } from '@/shared/domain/ids';
import type { TransactionDate } from '@/shared/domain/transaction-date';

/** What a transaction is tagged to: a whole Budget Period or one Sub-Period. */
export type PeriodTag =
  | { budgetPeriodId: BudgetPeriodId; subPeriodId?: never }
  | { subPeriodId: SubPeriodId; budgetPeriodId?: never };

/** A Budget Period with its Sub-Periods, of which a whole month has none. */
export type TaggablePeriod = BudgetPeriod & { subPeriods: SubPeriod[] };

/** The period's Sub-Period containing `date`, or the whole period when none does. */
export function tagWithin(period: TaggablePeriod, date: TransactionDate): PeriodTag {
  const block = period.subPeriods.find((candidate) => containsDate(candidate, date));
  return block ? { subPeriodId: block.id } : { budgetPeriodId: period.id };
}

/**
 * The tag within the first of these periods whose dates contain `date`, or null when none does.
 */
export function suggestedTag(periods: TaggablePeriod[], date: TransactionDate): PeriodTag | null {
  const period = periods.find((candidate) => containsDate(candidate, date));
  return period ? tagWithin(period, date) : null;
}

/** The period a tag belongs to and, for a Sub-Period tag, that Sub-Period. */
export type TaggedPeriod = { period: TaggablePeriod; subPeriod: SubPeriod | null };

/** Where the tag points among these periods, or null when none of them holds it. */
export function findTag(periods: TaggablePeriod[], tag: PeriodTag): TaggedPeriod | null {
  for (const period of periods) {
    if (tag.budgetPeriodId === period.id) return { period, subPeriod: null };
    const subPeriod = period.subPeriods.find((candidate) => candidate.id === tag.subPeriodId);
    if (subPeriod) return { period, subPeriod };
  }
  return null;
}

/** The first and last day of what is tagged: the Sub-Period's, or the whole period's. */
export function taggedDates({ period, subPeriod }: TaggedPeriod): PeriodDates {
  return subPeriod ?? period;
}

/**
 * A part of the spending: everything counted in a Budget Period, its Sub-Periods included, or
 * only what has exactly this tag.
 */
export type SpendingScope =
  | { totalOf: BudgetPeriodId; tag?: never }
  | { tag: PeriodTag; totalOf?: never };
