# Modules and Features

## Budget & Periods
Budget & Period Management covers how the user organizes their finances into structured time windows. A master monthly period serves as the financial container, with optional finer sub-periods for more granular tracking. Allocations define spending caps per category, and a Carry-Over Pool allows surplus from closed periods to be saved and redeployed.

> **Note:** Every calculation in this doc that sums tagged Outbound transactions (`BudgetAllocation.SpentAmount`, `PeriodVarianceSnapshot.SpentAmount`) excludes records where `IsVoided = true`, per [Transaction Corrections](transaction-corrections.md).

#### Period Frequency
Period Frequency defines the supported time granularities used across Budget Periods and Sub-Periods.

| PeriodFrequency | Description                  |
| ---------------- | ----------------------------- |
| Daily            | Resets every calendar day     |
| Weekly           | Resets every 7 days           |
| Monthly          | Resets every calendar month   |

---
#### Budget Period
A Budget Period is the master financial container for a given month. It is always Monthly and serves as the ceiling for all sub-period allocations and transaction groupings within it.

| Name        | Type     | Description                                                                                                            |
| ----------- | -------- | -------------------------------------------------------------------------------------------------------------------------- |
| Id          | int      | Unique Identifier                                                                                                           |
| Month       | int      | Calendar month (1–12)                                                                                                      |
| Year        | int      | Calendar year (e.g., 2025)                                                                                                  |
| TotalBudget | decimal  | Calculated — sum of all master AllocatedAmount values, including any amounts boosted by Carry-Over BudgetDeployments      |
| StartDate   | datetime | First day of the month                                                                                                      |
| EndDate     | datetime | Last day of the month                                                                                                       |
| IsActive    | bool     | Whether this is the currently open period                                                                                   |
| IsClosed    | bool     | True when the period is no longer accepting transactions                                                                    |
| ClosedDate  | datetime | When the period was closed (manual or automatic)                                                                            |

> **Note:** A period can be created manually by the user or auto-generated when the previous period closes. Only one period may have `IsActive = true` at a time, and two periods cannot share the same Month and Year.

**Creation Rules**
- A Budget Period is always Monthly and cannot be set to any other frequency.
- Auto-generation creates the next calendar month's period using the 1st to the last day of that month.
- Creating or activating a new period deactivates the previous one.
- Required category allocations (Fixed, Variable, Debt Payment) must be defined before a period can be set to `IsActive = true`.

**Closing Rules**
- A period automatically closes when the current date passes its EndDate, or the user may close it manually at any time.
- Upon closing, `IsClosed` is set to `true`, `IsActive` to `false`, and `ClosedDate` is stamped.
- Once closed, no new transactions can be tagged to that period or any of its sub-periods, and all open sub-periods close with it.
- At close time, the system computes the Period Variance Snapshot and processes any surplus into the Carry-Over Pool.

#### Sub-Period
A Sub-Period is an optional finer time window nested inside a Budget Period, letting the user break their monthly budget down into weekly or daily spending windows.

| Name           | Type            | Description                                                    |
| -------------- | --------------- | -------------------------------------------------------------------- |
| Id             | int             | Unique Identifier                                                     |
| BudgetPeriodId | int             | The master period this sub-period belongs to                          |
| Frequency      | PeriodFrequency | Must be Weekly or Daily — always finer than Monthly                  |
| StartDate      | datetime        | When this sub-period begins                                           |
| EndDate        | datetime        | When this sub-period ends                                             |
| IsActive       | bool            | Whether this is the currently active sub-period                       |
| IsClosed       | bool            | True when the sub-period is no longer accepting transactions          |

**Creation Rules**
- Sub-periods must fall entirely within their parent Budget Period's date range, and sub-periods of the same frequency cannot overlap.
- A master period may contain sub-periods of only one frequency — mixing Weekly and Daily within the same month is not allowed.
- Weekly sub-periods divide the month into roughly 4 windows; the last window may be shorter to align with the master EndDate. Daily sub-periods each span exactly one calendar day.

**Closing Rules**
- Sub-periods follow the same closing rules as the master period, and close together if the master period closes early.
- A Sub-Period Variance Snapshot is generated on close, before the surplus is rolled up to the master period.

> **Note:** Sub-period allocations are fully optional. If no allocation is set for a category in a sub-period, transactions in that category are still tracked but measured only against the master period allocation.

#### Budget Allocation
A Budget Allocation defines the spending cap for a single Outbound Type category within a given period. Allocations exist at both the master period level and optionally at the sub-period level.

| Name            | Type         | Description                                                                            |
| --------------- | ------------ | -------------------------------------------------------------------------------------------- |
| Id              | int          | Unique Identifier                                                                              |
| BudgetPeriodId  | int          | The master period this allocation belongs to. Null if this is a sub-period allocation.        |
| SubPeriodId     | int          | The sub-period this allocation belongs to. Null if this is a master period allocation.        |
| Category        | OutboundType | The outbound category being capped                                                             |
| AllocatedAmount | decimal      | The spending limit set by the user for this category                                           |
| SuggestedAmount | decimal      | Calculated — master allocation evenly divided across the number of sub-periods                |
| SpentAmount     | decimal      | Calculated — sum of all tagged outbound transactions in this category for the period          |
| RemainingAmount | decimal      | Calculated — AllocatedAmount minus SpentAmount                                                 |
| IsRequired      | bool         | Whether this category must be allocated before the period can be activated                     |
| ResetsEachCycle | bool         | Whether this allocation independently resets each sub-period cycle                             |

> **Constraint:** Exactly one of `BudgetPeriodId` or `SubPeriodId` must be non-null per allocation record — never both, never neither. `SuggestedAmount`, `SpentAmount`, and `RemainingAmount` are computed fields and are never stored directly.

**Required Categories**

The following categories must have a master-level allocation before a Budget Period can be activated:

| Category     | Reason                                              |
| ------------ | ---------------------------------------------------------- |
| Fixed        | Predictable bills that must always be accounted for         |
| Variable     | Essential spending that always occurs                       |
| Debt Payment | Active loans generate mandatory monthly obligations          |

Discretionary and Financial are optional and may be allocated at the user's discretion.

**Allocation Rules**
- Each Outbound Type may have only one allocation per period or sub-period.
- `SuggestedAmount` is a UI hint only — it has no enforcement role. If zero sub-periods exist, it equals the full master `AllocatedAmount`.
- `TotalBudget` on the master Budget Period recalculates automatically whenever a master-level allocation is added, updated, removed, or boosted by a Carry-Over deployment.
- If the sum of sub-period `AllocatedAmount` values for a category exceeds the master `AllocatedAmount`, the user is warned but the system still allows it.
- For active loans, the sum of all `MonthlyPayment` values across active loans is used as the minimum suggested value for the Debt Payment master allocation — allocating below this triggers a warning.
- If `ResetsEachCycle = true`, the sub-period allocation tracks independently and going over in one sub-period does not affect the next. If `false`, `SpentAmount` is cumulative across all sub-periods and measured against the master allocation only.

#### Transaction Tagging
Transaction Tagging is the mechanism by which a logged transaction is associated to a Budget Period or Sub-Period. The user manually selects the period at the time of logging — the system does not auto-assign based on date.

**Tagging Rules**
- A transaction must be tagged to exactly one period — either a master Budget Period or a Sub-Period, never both.
- Only open (`IsClosed = false`) periods are selectable at the time of logging.
- If a transaction's `TransactionDate` falls outside the selected period's date range, the system warns the user but still allows it, to accommodate late entries or corrections.
- Once a period is closed, transactions already tagged to it become read-only and cannot be re-tagged.

#### Period Variance Snapshot
A Period Variance Snapshot is an immutable record generated at the close of every Budget Period and Sub-Period. It evaluates each allocation and classifies the result as a surplus, deficit, or on-budget outcome.

| VarianceStatus | Condition    | User Signal                                             |
| -------------- | ------------ | ------------------------------------------------------------- |
| OnBudget       | Variance = 0 | Neutral — spent exactly as planned                            |
| Surplus        | Variance > 0 | Positive notification — the user stayed under budget          |
| Deficit        | Variance < 0 | Warning notification — the user overspent                     |

> **Note:** A Deficit does not block the user from continuing to log transactions. It is a notification only.

| Name            | Type           | Description                                              |
| --------------- | -------------- | ---------------------------------------------------------------- |
| Id              | int            | Unique Identifier                                                  |
| BudgetPeriodId  | int            | The closed master period this snapshot belongs to                 |
| SubPeriodId     | int            | The closed sub-period, if applicable (null for master-level)      |
| Category        | OutboundType   | The category being evaluated                                       |
| AllocatedAmount | decimal        | The original cap set for the period                                |
| SpentAmount     | decimal        | Total tagged outbound transactions in this category                |
| Variance        | decimal        | Calculated — AllocatedAmount minus SpentAmount                     |
| Status          | VarianceStatus | Classification of the result                                        |

**Snapshot Rules**
- Sub-period snapshots are generated first, then rolled up into the master period snapshot. Master `SpentAmount` is always the sum of all transactions tagged to the master period and all its sub-periods, regardless of each sub-period's `ResetsEachCycle` setting.
- A master-level total Variance is computed as the sum of all category variances, giving a single overall budget health figure for the month.
- Snapshots are immutable once generated — they do not update after the period closes.
- Unspent allocation (surplus) is not carried forward automatically into the next period's allocations. It is deposited into the Carry-Over Pool for the user to deploy at their discretion.
- Categories with no allocation defined are excluded from the snapshot entirely — transactions in those categories are still recorded in transaction history but omitted from the snapshot.

#### Carry-Over Pool
The Carry-Over Pool is a persistent, user-owned balance that accumulates surplus from closed Budget Periods. It exists independently of any period, does not expire, and can be deployed to future periods or routed to Financial Out transactions at the user's discretion.

| Name         | Type     | Description                                                       |
| ------------ | -------- | ----------------------------------------------------------------------- |
| Id           | int      | Unique Identifier                                                          |
| TotalBalance | decimal  | Calculated — sum of all undeployed deposits minus all withdrawals         |
| LastUpdated  | datetime | Timestamp of the most recent deposit or withdrawal                        |

> **Note:** There is only one Carry-Over Pool per user. `TotalBalance` is a computed field and is never stored directly.

##### Carry-Over Entry
Each deposit into or withdrawal from the Carry-Over Pool is recorded as an individual Carry-Over Entry, providing a full audit trail of how surplus was accumulated and deployed.

| CarryOverEntryType | Description                                |
| ------------------- | ---------------------------------------------- |
| Deposit             | Surplus added to the pool at period close       |
| Withdrawal          | Balance consumed by a deployment                |

| CarryOverSource   | Description                                                     |
| ------------------ | --------------------------------------------------------------------- |
| PeriodSurplus      | Auto-deposited from a closed period's master-level surplus            |
| BudgetDeployment   | Withdrawn to boost a future period's allocation                        |
| FinancialOutbound  | Withdrawn and routed to a Financial outbound transaction               |

| Name           | Type               | Description                                                                                |
| -------------- | ------------------ | ------------------------------------------------------------------------------------------------ |
| Id             | int                | Unique Identifier                                                                                  |
| BudgetPeriodId | int                | The period that generated or consumed this entry. Null when Source is FinancialOutbound.          |
| EntryType      | CarryOverEntryType | Whether this is a deposit or withdrawal                                                            |
| Amount         | decimal            | The amount deposited or withdrawn                                                                   |
| Source         | CarryOverSource    | What triggered this entry                                                                           |
| Remarks        | string             | Optional note (e.g., "Deployed to March grocery allocation")                                        |
| CreatedDate    | datetime           | When this entry was recorded                                                                        |

**Deposit Rules**
- When a Budget Period closes, the system evaluates the master-level total Variance. If it's positive, a Deposit entry of source PeriodSurplus is automatically created for the full surplus — partial deposits at close time are not supported.
- Sub-period surpluses are rolled up into the master period surplus before the deposit is computed; they do not create separate pool entries.

**Withdrawal Rules**
- Withdrawals are always partial — the user specifies the amount — and cannot exceed the pool's current `TotalBalance`. Withdrawals are not reversible.
- **Budget Deployment** — the user selects an open Budget Period, a target Outbound Type category, and an amount. This increases the target allocation's `AllocatedAmount` (creating a new allocation automatically if none exists) and recalculates `TotalBudget`.
- **Financial Outbound** — the user routes carry-over balance directly into a Financial Out transaction (e.g., topping up savings). This creates the Financial Out record with the required `TargetAsset` and `AssetCategory`; `BudgetPeriodId` on the entry is null for this type.

---
Back to [Saldo](../../README.md) · [System Requirements & Design](../README.md)
