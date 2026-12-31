import type { BillId } from '@/shared/domain/ids';
import type { Money } from '@/shared/domain/money.schema';

/** How many months can lie between a Bill's due dates. */
export const BILL_REPEATS = [1, 3, 6, 12] as const;
export type MonthsBetween = (typeof BILL_REPEATS)[number];

/** What decides when a Bill is due. */
export type BillSchedule = {
  monthsBetween: MonthsBetween;
  /** A month the Bill is due, 1 for January to 12 for December. Null when it is monthly. */
  dueMonth: number | null;
  /** The day of the month the Bill is due, from 1 to 31. */
  dueDay: number;
};

export type Bill = BillSchedule & {
  id: BillId;
  name: string;
  provider: string | null;
  usualAmount: Money;
  isActive: boolean;
};

/** What the user enters for a new Bill. */
export type CreateBill = {
  name: string;
  provider?: string;
  usualAmount: Money;
  monthsBetween: MonthsBetween;
  /** The month the Bill is next due, or null when none is chosen. A monthly Bill has none. */
  dueMonth: number | null;
  /** Null when none is entered. */
  dueDay: number | null;
};
