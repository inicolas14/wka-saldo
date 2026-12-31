import { z } from 'zod';

export const WalletIdSchema = z.number().int().positive().brand<"WalletId">();
export type WalletId = z.infer<typeof WalletIdSchema>;

export const TransferIdSchema = z.number().int().positive().brand<"TransferId">();
export type TransferId = z.infer<typeof TransferIdSchema>;

export const BudgetPeriodIdSchema = z.number().int().positive().brand<"BudgetPeriodId">();
export type BudgetPeriodId = z.infer<typeof BudgetPeriodIdSchema>;

export const SubPeriodIdSchema = z.number().int().positive().brand<"SubPeriodId">();
export type SubPeriodId = z.infer<typeof SubPeriodIdSchema>;

export const OutboundIdSchema = z.number().int().positive().brand<"OutboundId">();
export type OutboundId = z.infer<typeof OutboundIdSchema>;

export const BillIdSchema = z.number().int().positive().brand<"BillId">();
export type BillId = z.infer<typeof BillIdSchema>;

export const LoanIdSchema = z.number().int().positive().brand<"LoanId">();
export type LoanId = z.infer<typeof LoanIdSchema>;

export const DebtPaymentIdSchema = z.number().int().positive().brand<"DebtPaymentId">();
export type DebtPaymentId = z.infer<typeof DebtPaymentIdSchema>;
