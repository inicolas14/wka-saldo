import { z } from "zod";
import { WalletIdSchema } from "@/shared/domain/ids";
import { MoneySchema } from "@/shared/domain/money.schema";

export const WalletTypeSchema = z.enum([
    "Cash",
    "BankAccount",
    "EWallet",
    "Other",
    "CreditCard",
]);
export type WalletType = z.infer<typeof WalletTypeSchema>;

export const WalletSchema = z.object({
    id: WalletIdSchema,
    name: z.string().trim().min(1).max(50),
    walletType: WalletTypeSchema,
    isActive: z.boolean().default(true),
});
export type Wallet = z.infer<typeof WalletSchema>;

export const CreateWalletSchema = WalletSchema.pick({
    name: true,
    walletType: true,
}).extend({ openingBalance: MoneySchema.optional() });

export type CreateWallet = z.infer<typeof CreateWalletSchema>;

export const RenameWalletSchema = WalletSchema.pick({ name: true }).strict();
export type RenameWallet = z.infer<typeof RenameWalletSchema>;
