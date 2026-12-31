import { z } from 'zod';

import { BudgetPeriodIdSchema, SubPeriodIdSchema } from '@/shared/domain/ids';
import { TransactionDateSchema } from '@/shared/domain/transaction-date';

export const SplitSchema = z.enum(['Whole', 'Weekly', 'Daily', 'EveryFewDays']);
export type Split = z.infer<typeof SplitSchema>;

export const SPLIT_LENGTH_MIN = 2;
export const SPLIT_LENGTH_MAX = 15;

export const CalendarMonthSchema = z.object({
  /** 1 for January to 12 for December. */
  month: z.number().int().min(1).max(12),
  year: z.number().int(),
});
export type CalendarMonth = z.infer<typeof CalendarMonthSchema>;

export const BudgetPeriodSchema = CalendarMonthSchema.extend({
  id: BudgetPeriodIdSchema,
  split: SplitSchema,
  /** Days in each Sub-Period when the split is `EveryFewDays`, and null otherwise. */
  splitLength: z.number().int().min(SPLIT_LENGTH_MIN).max(SPLIT_LENGTH_MAX).nullable(),
  useSplitNextMonth: z.boolean(),
  startDate: TransactionDateSchema,
  endDate: TransactionDateSchema,
  isClosed: z.boolean(),
  /** The UTC timestamp of the closing, or null while the period is open. */
  closedDate: z.iso.datetime().nullable(),
});
export type BudgetPeriod = z.infer<typeof BudgetPeriodSchema>;

/** A period's first and last day. */
export type PeriodDates = Pick<BudgetPeriod, 'startDate' | 'endDate'>;

/** How a Budget Period is divided, with the block length when it is every few days. */
export type SplitChoice = Pick<BudgetPeriod, 'split' | 'splitLength'>;

/** A split and whether "Use this split next month" is ticked. */
export type SplitSettings = SplitChoice & Pick<BudgetPeriod, 'useSplitNextMonth'>;

/** What the user chooses to create a Budget Period. */
export type CreateBudgetPeriod = CalendarMonth & SplitSettings;

/** One block of a split Budget Period. */
export const SubPeriodSchema = z.object({
  id: SubPeriodIdSchema,
  budgetPeriodId: BudgetPeriodIdSchema,
  startDate: TransactionDateSchema,
  endDate: TransactionDateSchema,
});
export type SubPeriod = z.infer<typeof SubPeriodSchema>;
