import { err, ok, type Result } from "@/shared/lib/result";
import { ZERO_MONEY, type Money } from "@/shared/domain/money.schema";
import type { RenameWallet, Wallet, WalletType } from "./wallet.schema";

export type NormalBalance = "Debit" | "Credit";
export type WalletError = "AlreadyArchived" | "HasBalance" | "NotArchived";

export function normalBalanceFor(type: WalletType): NormalBalance {
    return type === "CreditCard" ? "Credit" : "Debit";
}

export function canGoBelowZero(type: WalletType): boolean {
    return type === "CreditCard";
}

export function renameWallet(
    wallet: Wallet,
    input: RenameWallet,
): Result<Wallet, WalletError> {
    if (!wallet.isActive) return err("AlreadyArchived");
    return ok({ ...wallet, name: input.name });
}

export function archiveWallet(
    wallet: Wallet,
    balance: Money,
): Result<Wallet, WalletError> {
    if (!wallet.isActive) return err("AlreadyArchived");
    if (balance !== ZERO_MONEY) return err("HasBalance");
    return ok({ ...wallet, isActive: false });
}

export function restoreWallet(
    wallet: Wallet,
    name: string = wallet.name,
): Result<Wallet, WalletError> {
    if (wallet.isActive) return err("NotArchived");
    return ok({ ...wallet, name, isActive: true });
}

export function canReceiveTransactions(wallet: Wallet): boolean {
    return wallet.isActive;
}
