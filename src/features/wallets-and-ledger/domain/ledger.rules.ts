import type { Money } from "@/shared/domain/money.schema";

export type LedgerTotals = {
    debit: Money;
    credit: Money;
};
