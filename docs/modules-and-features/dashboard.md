# Modules and Features

## Dashboard
The Dashboard provides a real-time snapshot of the user's financial health for the currently active Budget Period. All data views on the Dashboard are read-only and derived from live computed values — no mutations are performed through Dashboard queries.

> **Note:** All Dashboard components resolve against the single Budget Period where `IsActive = true`. If no such period exists, each component returns an empty/no-period state and no data is displayed.

> **Note:** Every component that sums Inbound/Outbound `Amount` (Period Summary, Category Allocation Status, Cash Flow Summary, Sub-Period Progress, Recent Transactions) excludes records where `IsVoided = true`, per [Transaction Corrections](transaction-corrections.md).

#### Period Summary
Displays the top-level financial position of the active period.

| Metric         | Source / Calculation                                                                              |
| -------------- | -------------------------------------------------------------------------------------------------------- |
| TotalBudget    | `BudgetPeriod.TotalBudget` — sum of all master AllocatedAmounts including any BudgetDeployments          |
| TotalSpent     | Sum of `SpentAmount` across all BudgetAllocations for the active master period                            |
| TotalRemaining | `TotalBudget - TotalSpent`                                                                                 |
| PeriodStart    | `BudgetPeriod.StartDate`                                                                                    |
| PeriodEnd      | `BudgetPeriod.EndDate`                                                                                      |
| DaysRemaining  | Calculated — `EndDate` minus the current date in whole days; minimum value is 0                            |

> **Note:** `TotalSpent` includes only transactions tagged to the active master period or any of its sub-periods.

#### Category Allocation Status
Displays per-category spending progress for all Outbound Types that have a master-level allocation defined for the active period.

| Column          | Source / Calculation                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------ |
| Category        | `BudgetAllocation.Category`                                                                        |
| AllocatedAmount | `BudgetAllocation.AllocatedAmount`                                                                  |
| SpentAmount     | `BudgetAllocation.SpentAmount`                                                                      |
| RemainingAmount | `BudgetAllocation.RemainingAmount` (`AllocatedAmount - SpentAmount`)                                |
| VarianceStatus  | Derived — `Surplus` if Remaining > 0, `Deficit` if Remaining < 0, `OnBudget` if Remaining = 0       |

> **Note:** Only allocated categories are shown; unallocated optional categories (Discretionary, Financial) are omitted. This VarianceStatus is a live indicator, distinct from the immutable Period Variance Snapshot which is only created at close time.

#### Cash Flow Summary
Displays the aggregate flow of money in and out during the active period.

| Metric        | Source / Calculation                                                                            |
| ------------- | -------------------------------------------------------------------------------------------------------- |
| TotalInbound  | Sum of `Amount` across all Inbound Transactions whose `TransactionDate` falls within the period            |
| TotalOutbound | Sum of `Amount` across all Outbound Transactions tagged to the active period or any of its sub-periods      |
| NetFlow       | `TotalInbound - TotalOutbound`                                                                                |

> **Note:** Inbound is grouped by `TransactionDate` because Inbound Transactions aren't tagged to periods. Outbound uses period tagging, not date-range filtering.

#### Sub-Period Progress
Conditional — only present when the active Budget Period contains at least one Sub-Period. Displays the allocation status for the current Sub-Period, the one containing today's date.

| Column          | Source / Calculation                                       |
| --------------- | ------------------------------------------------------------------ |
| SubPeriodStart  | `SubPeriod.StartDate`                                                |
| SubPeriodEnd    | `SubPeriod.EndDate`                                                   |
| Split           | `BudgetPeriod.Split`, with `SplitDays` when it is `EveryFewDays`      |
| Category        | `BudgetAllocation.Category` for sub-period allocations               |
| AllocatedAmount | `BudgetAllocation.AllocatedAmount` (sub-period level)                 |
| SpentAmount     | `BudgetAllocation.SpentAmount` (sub-period level)                     |
| RemainingAmount | `BudgetAllocation.RemainingAmount` (sub-period level)                 |

> **Note:** If the current sub-period has no allocations, only its dates and the Split are shown.

#### Active Loans Overview
Displays all active Loans, meaning those with money still owed.

| Column         | Source                  |
| -------------- | --------------------------- |
| LoanName       | `Loan.LoanName`               |
| Lender         | `Loan.Lender`                  |
| Balance        | `Loan.Balance`                  |
| RemainingTerm  | `Loan.RemainingTerm`             |
| MonthlyPayment | `Loan.MonthlyPayment`             |
| DayDue         | `Loan.DayDue`                       |

> **Note:** This component is not filtered by the active period — it reflects the global state of all active loans regardless of whether a Debt Payment has been tagged in the current period.

#### Wallet Balances
Displays the current balance of every active Wallet, plus a combined net worth figure.

| Column     | Source / Calculation                                                    |
| ---------- | -------------------------------------------------------------------------- |
| WalletName | `Wallet.Name`                                                                 |
| WalletType | `Wallet.WalletType`                                                             |
| Balance    | Computed per [Wallet Balance](wallets-and-ledger.md#wallet-balance)              |

| Metric        | Source / Calculation                                                                        |
| ------------- | ---------------------------------------------------------------------------------------------- |
| TotalNetWorth | Sum of `Balance` across Debit-normal wallets minus sum of `Balance` across Credit-normal wallets |

**Display Rules**
- Only Wallets with `IsActive = true` are included.
- Ordered by `WalletType`, then `Name` ascending.

> **Note:** Like Active Loans Overview, this component is not filtered by the active period — Wallets and their balances exist independently of any budgeting cycle.

#### Upcoming Obligations
Displays active Bills and active Loans whose next due date falls within the next 7 calendar days.

| Column         | Source / Derivation                                                              |
| -------------- | ---------------------------------------------------------------------------------------- |
| Name           | `Bill.Name` for Bills; `Loan.LoanName` for Loans                                           |
| ObligationType | `Bill` or `Loan`                                                                             |
| Amount         | `Bill.UsualAmount` for Bills; `Loan.MonthlyPayment` for Loans                                |
| DueDate        | The next due date, from the `DayDue` of the Bill or Loan and the Bill's due months           |
| DaysUntilDue   | Calculated — `DueDate` minus today in whole days, across a month's end; 0 if due today       |

**Display Rules**
- A Bill or Loan already paid for that due date is excluded, by the same rule as [Notifications](notifications.md).
- Stopped Bills and Settled Loans are excluded. Results are ordered by `DaysUntilDue` ascending (soonest first).
- If the due date in the current month has already passed, the next one is used.

#### Carry-Over Pool Snapshot
Displays the current state of the user's Carry-Over Pool.

| Metric            | Source / Calculation                                                     |
| ----------------- | -------------------------------------------------------------------------------- |
| TotalBalance      | `CarryOverPool.TotalBalance`                                                        |
| LastDepositAmount | Amount from the most recent Carry-Over Entry where `EntryType = Deposit`            |
| LastDepositDate   | `CreatedDate` of that same entry                                                     |

> **Note:** If no Deposit entries exist, `LastDepositAmount` and `LastDepositDate` are shown as empty.

#### Recent Transactions
Displays the 10 most recent transactions across both Inbound and Outbound types, sorted by `TransactionDate` descending.

| Column          | Source / Derivation                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------ |
| TransactionDate | `InboundTransaction.TransactionDate` or `OutboundTransaction.TransactionDate`                       |
| Name            | `InboundTransaction.Name` or `OutboundTransaction.Name` (Fixed: `Bill.Name`; Debt Payment: `Loan.LoanName`)             |
| Direction       | `Inbound` or `Outbound`                                                                              |
| Type            | `InboundType` or `OutboundType` enum value                                                            |
| Amount          | `InboundTransaction.Amount` or `OutboundTransaction.Amount`                                            |

**Display Rules**
- The list is a merged, cross-entity view — not filtered by the active period.
- Exactly 10 records are shown; fewer only if fewer exist.
- Debt Payment records display the associated `Loan.LoanName` as the Name and `PrincipalPaid + InterestPaid` as the Amount.

---
Back to [Saldo](../../README.md) · [System Requirements & Design](../README.md)
