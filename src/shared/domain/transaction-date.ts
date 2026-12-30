import { z } from 'zod';

/** A calendar date as `YYYY-MM-DD`, with no time or time zone. */
export const TransactionDateSchema = z.iso.date().brand<'TransactionDate'>();
export type TransactionDate = z.infer<typeof TransactionDateSchema>;
