import { z } from 'zod';

export const WalletIdSchema = z.number().int().positive().brand<"WalletId">();
export type WalletId = z.infer<typeof WalletIdSchema>;
