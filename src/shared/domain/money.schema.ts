import { z } from 'zod';

export const MoneySchema = z.number().int().brand<"Money">();
export type Money = z.infer<typeof MoneySchema>;

export const PositiveMoneySchema = MoneySchema.refine((v) => v > 0, "Amount must be positive");

export const ZERO_MONEY = MoneySchema.parse(0);
