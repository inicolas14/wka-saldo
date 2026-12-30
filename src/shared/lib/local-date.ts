import { TransactionDateSchema, type TransactionDate } from '@/shared/domain/transaction-date';

/** The calendar date at this instant on the phone's clock. */
export function toTransactionDate(instant: Date): TransactionDate {
  const year = String(instant.getFullYear()).padStart(4, '0');
  const month = String(instant.getMonth() + 1).padStart(2, '0');
  const day = String(instant.getDate()).padStart(2, '0');
  return TransactionDateSchema.parse(`${year}-${month}-${day}`);
}

/** The date as shown to the user, such as "Sat Jan 31 2026". */
export function formatTransactionDate(date: TransactionDate): string {
  return toLocalMidnight(date).toDateString();
}

/** Midnight at the start of this date on the phone's clock. */
export function toLocalMidnight(date: TransactionDate): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day);
}
