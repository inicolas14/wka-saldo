# Modules and Features

## Reports
Reports are read-only, historical views computed on demand. They perform no mutations and do not alter any stored records. All reports accept filter inputs and return structured output as defined below. Reports may span multiple closed periods and are not restricted to the active period.

> **Note:** Every report that totals Inbound/Outbound `Amount` excludes records where `IsVoided = true`, per [Transaction Corrections](transaction-corrections.md).

| Report Name               | Short Description                                                 |
| -------------------------- | ------------------------------------------------------------------------ |
| Monthly Summary Report     | Period-by-period income, spending, and budget adherence overview          |
| Category Spending Report   | Breaks down spending by category over a date range                         |
| Income Breakdown Report    | Summarizes income received by type over a range                            |
| Needs vs Wants Report      | Splits Variable spending into essential vs discretionary                    |
| Loan Amortization Report   | Full payment history reconstructed for a single loan                        |
| Period Variance History    | Historical per-category budget variance across closed periods               |
| Carry-Over Ledger          | Chronological audit trail of Carry-Over Pool activity                       |
| Wallet Statement           | Chronological ledger history for a single Wallet with a running balance       |
| Net Gain/Loss Report       | Realized gain or loss for each asset liquidation                            |

---
#### Monthly Summary Report
Provides a period-by-period overview of income, spending, and budget adherence across a specified date range — a high-level financial history comparing what was budgeted against what was actually earned and spent.

**Filters**

| Filter     | Type | Required | Description                                    |
| ---------- | ---- | -------- | ------------------------------------------------------ |
| StartMonth | int  | Yes      | Beginning calendar month (1–12) of the range             |
| StartYear  | int  | Yes      | Beginning calendar year of the range                      |
| EndMonth   | int  | Yes      | Ending calendar month (1–12) of the range                  |
| EndYear    | int  | Yes      | Ending calendar year of the range                            |

**Output Columns**

| Column         | Source / Calculation                                                                          |
| -------------- | ------------------------------------------------------------------------------------------------------ |
| PeriodLabel    | `"YYYY-MM"` derived from `BudgetPeriod.Year` and `BudgetPeriod.Month`                                     |
| TotalBudget    | `BudgetPeriod.TotalBudget`                                                                                  |
| TotalInbound   | Sum of `Amount` for Inbound Transactions with `TransactionDate` within the period's range                  |
| TotalOutbound  | Sum of `Amount` for Outbound Transactions tagged to the period or any of its sub-periods                      |
| NetFlow        | `TotalInbound - TotalOutbound`                                                                                  |
| TotalVariance  | Sum of all `Variance` values from the master-level Period Variance Snapshot for that period                      |
| VarianceStatus | `Surplus` if TotalVariance > 0, `Deficit` if < 0, `OnBudget` if = 0                                                |

**Rules**
- Only closed periods are included — the currently active period is excluded.
- If no Period Variance Snapshot exists for a period, `TotalVariance` and `VarianceStatus` are returned as null for that row.
- Results are ordered by Year, then Month, ascending.

#### Category Spending Report
Breaks down total spending by Outbound Type category over a specified date range, showing how spending is distributed and what proportion each category represents.

**Filters**

| Filter    | Type         | Required | Description                                          |
| --------- | ------------ | -------- | -------------------------------------------------------- |
| StartDate | datetime     | Yes      | Beginning of the date range                                |
| EndDate   | datetime     | Yes      | End of the date range                                        |
| Category  | OutboundType | No       | If provided, filters results to a single category             |

**Output Columns**

| Column            | Source / Calculation                                                    |
| ----------------- | -------------------------------------------------------------------------------- |
| Category          | OutboundType value                                                                  |
| TotalSpent        | Sum of `Amount` for Outbound Transactions of this type within the range              |
| PercentOfOutbound | `(TotalSpent / GrandTotalOutbound) × 100`                                              |
| TransactionCount  | Count of Outbound Transaction records in this category within the range                 |

**Rules**
- Debt Payment `Amount` for each record is `PrincipalPaid + InterestPaid`.
- If `GrandTotalOutbound = 0`, `PercentOfOutbound` returns 0 for all rows.
- Results are ordered by `TotalSpent` descending, with a totals row appended (GrandTotalOutbound, 100%, grand total TransactionCount).

#### Income Breakdown Report
Summarizes total income received by Inbound Type over a specified date range, showing which income streams contribute most to total inbound.

**Filters**

| Filter    | Type     | Required | Description                 |
| --------- | -------- | -------- | ------------------------------- |
| StartDate | datetime | Yes      | Beginning of the date range        |
| EndDate   | datetime | Yes      | End of the date range                 |

**Output Columns**

| Column           | Source / Calculation                                             |
| ---------------- | ------------------------------------------------------------------------ |
| InboundType      | InboundType enum value                                                      |
| TotalReceived    | Sum of `Amount` for Inbound Transactions of this type within the range       |
| PercentOfInbound | `(TotalReceived / GrandTotalInbound) × 100`                                    |
| TransactionCount | Count of Inbound Transaction records of this type within the range              |

**Rules**
- Types with zero transactions in the range are omitted.
- If `GrandTotalInbound = 0`, `PercentOfInbound` returns 0 for all rows.
- Results are ordered by `TotalReceived` descending, with a totals row appended.

#### Needs vs Wants Report
Analyzes Variable transactions only, segmented by whether they represent essential spending (`IsEssential = true`) or discretionary wants (`IsEssential = false`).

**Filters**

| Filter    | Type     | Required | Description                 |
| --------- | -------- | -------- | ------------------------------- |
| StartDate | datetime | Yes      | Beginning of the date range        |
| EndDate   | datetime | Yes      | End of the date range                 |

**Summary Output**

| Metric            | Source / Calculation                                              |
| ------------------ | -------------------------------------------------------------------------- |
| NeedsTotal         | Sum of `Amount` for Variable transactions where `IsEssential = true`         |
| WantsTotal         | Sum of `Amount` for Variable transactions where `IsEssential = false`         |
| TotalVariable      | `NeedsTotal + WantsTotal`                                                       |
| NeedsPercent       | `(NeedsTotal / TotalVariable) × 100`                                              |
| WantsPercent       | `(WantsTotal / TotalVariable) × 100`                                              |
| NeedsToWantsRatio  | `NeedsTotal : WantsTotal` as a simplified ratio (e.g., `3.2 : 1`)                  |

**Transaction Detail Output**

| Column          | Source                                  |
| --------------- | ---------------------------------------------- |
| TransactionDate | `OutboundTransaction.TransactionDate`             |
| Name            | `OutboundTransaction.Name`                          |
| Merchant        | `VariableExpense.Merchant`                            |
| Amount          | `OutboundTransaction.Amount`                            |
| IsEssential     | `VariableExpense.IsEssential`                             |

**Rules**
- Only Variable transactions are included. If `TotalVariable = 0`, percentage and ratio fields return null.
- The Summary and Transaction Detail outputs are two distinct result sets within the same report; details are ordered by `TransactionDate` descending.

#### Loan Amortization Report
Provides a full payment history for a single loan, reconstructed from its recorded Debt Payments — letting the user audit the repayment history, the principal/interest breakdown per installment, and the balance reduction over time.

**Filters**

| Filter | Type | Required | Description                    |
| ------ | ---- | -------- | ------------------------------------ |
| LoanId | int  | Yes      | The specific Loan to report on          |

**Installment Table**

| Column              | Source / Calculation                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| InstallmentNo       | `DebtPayment.InstallmentNo`                                                                                |
| TransactionDate     | `DebtPayment.TransactionDate`                                                                                |
| PrincipalPaid       | `DebtPayment.PrincipalPaid`                                                                                    |
| InterestPaid        | `DebtPayment.InterestPaid`                                                                                        |
| TotalPayment        | `PrincipalPaid + InterestPaid`                                                                                       |
| BalanceAfterPayment | Calculated — running balance: `Loan.Principal` minus the cumulative `PrincipalPaid` up to and including this row |

**Totals Row**

| Column             | Calculation                                          |
| ------------------- | ------------------------------------------------------- |
| TotalPrincipalPaid | Sum of all `PrincipalPaid` values in the table              |
| TotalInterestPaid  | Sum of all `InterestPaid` values in the table                  |
| TotalAmountPaid    | `TotalPrincipalPaid + TotalInterestPaid`                          |
| CurrentBalance     | `Loan.Balance` (live)                                               |
| RemainingTerm      | `Loan.RemainingTerm`                                                  |

**Rules**
- Results are ordered by `InstallmentNo` ascending. `BalanceAfterPayment` is computed at report-time, not read from a stored field.
- If the loan has no recorded Debt Payments, the installment table returns empty and only the Loan header fields are shown.

#### Period Variance History
Displays historical variance snapshots across multiple closed Budget Periods, tracking how well each spending category has been managed over a range of months.

**Filters**

| Filter     | Type         | Required | Description                                    |
| ---------- | ------------ | -------- | -------------------------------------------------- |
| StartMonth | int          | Yes      | Beginning calendar month (1–12) of the range          |
| StartYear  | int          | Yes      | Beginning calendar year                                 |
| EndMonth   | int          | Yes      | Ending calendar month (1–12) of the range                 |
| EndYear    | int          | Yes      | Ending calendar year                                         |
| Category   | OutboundType | No       | If provided, filters rows to a single category                |

**Output Columns**

| Column          | Source / Calculation                                            |
| --------------- | -------------------------------------------------------------------- |
| PeriodLabel     | `"YYYY-MM"` derived from the parent Budget Period's Month and Year       |
| Category        | `PeriodVarianceSnapshot.Category`                                           |
| AllocatedAmount | `PeriodVarianceSnapshot.AllocatedAmount`                                      |
| SpentAmount     | `PeriodVarianceSnapshot.SpentAmount`                                             |
| Variance        | `PeriodVarianceSnapshot.Variance`                                                  |
| VarianceStatus  | `PeriodVarianceSnapshot.Status`                                                      |

**Rules**
- Only master-level snapshots are included — sub-period variance is available on the Dashboard during the active period only and isn't retained as historical report data.
- Only closed periods within the range are included, ordered by Year, then Month, then Category, ascending. Periods with no snapshot records are omitted.

#### Carry-Over Ledger
Provides a complete chronological audit trail of Carry-Over Pool activity with a running balance column, so the user can trace every deposit and withdrawal against the current `TotalBalance`.

**Filters**

| Filter    | Type     | Required | Description                                       |
| --------- | -------- | -------- | -------------------------------------------------------- |
| StartDate | datetime | No       | If provided, limits entries from this date onward             |
| EndDate   | datetime | No       | If provided, limits entries up to this date                      |

**Output Columns**

| Column         | Source / Calculation                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------- |
| CreatedDate    | `CarryOverEntry.CreatedDate`                                                                                |
| EntryType      | `CarryOverEntry.EntryType` (`Deposit` or `Withdrawal`)                                                        |
| Source         | `CarryOverEntry.Source`                                                                                          |
| Amount         | `CarryOverEntry.Amount`                                                                                             |
| PeriodLabel    | `"YYYY-MM"` derived from linked Budget Period; shown as `—` when `BudgetPeriodId` is null                             |
| Remarks        | `CarryOverEntry.Remarks`                                                                                                  |
| RunningBalance | Calculated — cumulative total at each row: Deposits minus Withdrawals up to and including this entry                       |

**Rules**
- Results are ordered by `CreatedDate` ascending. Deposits add to `RunningBalance`; withdrawals subtract.
- A summary footer row shows the current `CarryOverPool.TotalBalance` for confirmation against the final `RunningBalance`.

#### Wallet Statement
Provides a chronological ledger history for a single Wallet over an optional date range, letting the user audit every entry that moved money in or out of that Wallet, with a running balance.

**Filters**

| Filter    | Type     | Required | Description                                       |
| --------- | -------- | -------- | -------------------------------------------------------- |
| WalletId  | int      | Yes      | The Wallet to report on                                    |
| StartDate | datetime | No       | If provided, limits entries from this date onward             |
| EndDate   | datetime | No       | If provided, limits entries up to this date                      |

**Output Columns**

| Column         | Source / Calculation                                                                                                                                                                        |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TransactionDate | `LedgerTransaction.TransactionDate`                                                                                                                                                                 |
| Description    | Derived from the `LedgerTransaction`'s `SourceType`/`SourceId` — the linked Inbound/Outbound `Name`, the linked Loan's `LoanName` for a Debt Payment, `"Transfer to/from <Wallet Name>"` for a Transfer, `"Opening Balance"` for a Wallet Opening, or a reference back to the original for a Void |
| Direction      | `LedgerEntry.Direction` for this Wallet's leg (`Debit` or `Credit`)                                                                                                                                    |
| Amount         | `LedgerEntry.Amount`, signed positive if it increased the Wallet's Balance per its `NormalBalance`, negative if it decreased                                                                            |
| RunningBalance | Calculated — cumulative Balance at each row, using the same `NormalBalance` formula as [Wallet Balance](wallets-and-ledger.md#wallet-balance)                                                              |

**Rules**
- Only `LedgerEntry` rows where `AccountKind = Wallet` and `WalletId` matches the filter are included — the Income/Expense/Equity leg of each `LedgerTransaction` is never shown in this report.
- Results are ordered by `TransactionDate`, then `Id`, ascending.
- A summary footer shows the Wallet's current live `Balance` for reconciliation against the final `RunningBalance`.
- Archived (`IsActive = false`) Wallets can still be reported on for historical audit.

#### Net Gain/Loss Report
Computes the realized gain or loss for each Liquidation transaction — comparing sale proceeds against the original cost basis of the asset sold.

**Filters**

| Filter        | Type      | Required | Description                                           |
| -------------- | --------- | -------- | ------------------------------------------------------------ |
| StartDate     | datetime  | Yes      | Beginning of the date range                                     |
| EndDate       | datetime  | Yes      | End of the date range                                              |
| AssetCategory | AssetType | No       | If provided, filters results to a specific asset type                |

**Output Columns**

| Column          | Source / Calculation                                                            |
| --------------- | ------------------------------------------------------------------------------------- |
| TransactionDate | `InboundTransaction.TransactionDate`                                                    |
| AssetSold       | `LiquidationTransaction.AssetSold`                                                        |
| AssetCategory   | `LiquidationTransaction.AssetCategory`                                                      |
| Proceeds        | `InboundTransaction.Amount`                                                                   |
| CostBasis       | `LiquidationTransaction.CostBasis`                                                              |
| GainOrLoss      | `Proceeds - CostBasis` — positive is a gain, negative is a loss                                   |
| OutcomeStatus   | `Gain` if GainOrLoss > 0; `Loss` if < 0; `BreakEven` if = 0                                          |

**Totals Row**

| Column           | Calculation                                          |
| ----------------- | -------------------------------------------------------- |
| TotalProceeds    | Sum of all `Proceeds` values in the filtered range           |
| TotalCostBasis   | Sum of all `CostBasis` values in the filtered range              |
| TotalNetGainLoss | `TotalProceeds - TotalCostBasis`                                    |

**Rules**
- Only Liquidation transactions are included, ordered by `TransactionDate` descending.
- If `CostBasis = 0` on a record (e.g., an inherited asset with no acquisition cost), `GainOrLoss` equals the full `Proceeds` amount and is classified as `Gain`.

---
Back to [Saldo](../../README.md) · [System Requirements & Design](../README.md)
