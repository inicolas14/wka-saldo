import { z } from "zod";
import { WalletIdSchema } from "@/shared/domain/ids";
import { PositiveMoneySchema } from "@/shared/domain/money.schema";

export const DirectionSchema = z.enum(["Debit", "Credit"]);
export const AccountKindSchema = z.enum([
    "Wallet",
    "Income",
    "Expense",
    "Equity",
]);
export const SourceTypeSchema = z.enum([
    "Inbound",
    "Outbound",
    "DebtPayment",
    "Transfer",
    "WalletOpening",
    "Void",
]);

export const NewLedgerEntrySchema = z
    .object({
        direction: DirectionSchema,
        amount: PositiveMoneySchema,
        accountKind: AccountKindSchema,
        walletId: WalletIdSchema.optional(),
    })
    .refine(
        (e) => (e.accountKind === "Wallet") === (e.walletId !== undefined),
        "walletId is requiredx exactly when accountKind is Wallet",
    );

function isBalanced(
    entries: { direction: "Debit" | "Credit"; amount: number }[],
): boolean {
    const sum = (d: "Debit" | "Credit") =>
        entries
            .filter((e) => e.direction === d)
            .reduce((acc, e) => acc + e.amount, 0);
    return sum("Debit") === sum("Credit");
}

export const LedgerPostingSchema = z
    .object({
        transactionDate: z.iso.datetime(),
        createdDate: z.iso.datetime(),
        sourceType: SourceTypeSchema,
        remarks: z.string().max(200).optional(),
        entries: z.array(NewLedgerEntrySchema).min(2),
    })
    .refine((p) => isBalanced(p.entries), "Debits must equal credits");

export type LedgerPosting = z.infer<typeof LedgerPostingSchema>;
