# Modules and Features

## Budget & Periods
Budget & Period Management covers how the user organizes their finances into structured time windows. A master monthly period serves as the financial container, with optional finer sub-periods for more granular tracking. Allocations define spending caps per category, and a Carry-Over Pool allows surplus from closed periods to be saved and redeployed.

> **Note:** Every calculation in this doc that sums tagged Outbound transactions (`BudgetAllocation.SpentAmount`, `PeriodVarianceSnapshot.SpentAmount`) excludes records where `IsVoided = true`, per [Transaction Corrections](transaction-corrections.md).

#### Period Split
A Budget Period is always one calendar month. Its Split is how the user wants to budget that month: as a whole, or divided into blocks called Sub-Periods.

| PeriodSplit  | Sub-Periods created                                                               |
| ------------ | --------------------------------------------------------------------------------- |
| None         | None — the month is budgeted as a whole                                           |
| Weekly       | Blocks of 7 days: 1–7, 8–14, 15–21, 22–28, and a short last block for what is left |
| EveryFewDays | Blocks of `SplitDays` days, from 2 to 15, with a shorter last block if needed     |
| Daily        | One block per calendar day                                                        |

Blocks are always counted from the 1st, never from a weekday. A block of 15 days therefore leaves the 31st on its own in a 31-day month.

---
#### Budget Period
A Budget Period is the master financial container for a given month. It serves as the ceiling for all sub-period allocations and transaction groupings within it.

| Name              | Type        | Description                                                                                                          |
| ----------------- | ----------- | -------------------------------------------------------------------------------------------------------------------- |
| Id                | int         | Unique Identifier                                                                                                    |
| Month             | int         | Calendar month (1–12)                                                                                                |
| Year              | int         | Calendar year (e.g., 2025)                                                                                           |
| Split             | PeriodSplit | How the month is divided into Sub-Periods                                                                            |
| SplitDays         | int         | Length of each block, 2–15. Null unless `Split` is `EveryFewDays`                                                    |
| UseSplitNextMonth | bool        | Whether the next month created starts with this Split. Off unless the user ticks it                                  |
| TotalBudget       | decimal     | Calculated — sum of all master AllocatedAmount values, including any amounts boosted by Carry-Over BudgetDeployments |
| StartDate         | date        | First day of the month                                                                                               |
| EndDate           | date        | Last day of the month                                                                                                |
| IsActive          | bool        | Whether this is the period the Dashboard shows. Not built until allocations exist; see the note below                |
| IsClosed          | bool        | True when the period is no longer accepting transactions                                                             |
| ClosedDate        | datetime    | When the period was closed (manual or automatic)                                                                     |

> **Note:** *Open* means `IsClosed = false`: transactions can be tagged to the period. More than one period can be open at once. Whether `IsActive` is needed at all, or the Dashboard can simply show the month containing today, is decided before the allocations phase of the [Implementation Plan](../implementation-plan.md#open-spec-questions).

**Creation Rules**
- Two periods cannot share the same Month and Year.
- The user can create a period by hand only for the current month or the next one.
- When the current month has no period but an earlier month does, the system creates the current month's period. It never creates one before the user's first, and never fills in months that were skipped.
- A new period, whoever creates it, starts from the most recent earlier period: if that one has `UseSplitNextMonth` ticked, its `Split`, `SplitDays` and tick are copied. Otherwise it starts with no Split and no tick. The user can change these in the creation form.
- A period cannot be deleted.
- Required category allocations (Fixed, Variable, Debt Payment) must be defined before a period can be set to `IsActive = true`, and only one period may be active at a time.

**Closing Rules**
- A period stays open for three Late-Entry Days after its `EndDate`, so December accepts transactions through January 3. During those days the next month's period is open too.
- The user may close a period by hand only during its Late-Entry Days, after confirming.
- Otherwise it closes automatically the first time the app is used after its Late-Entry Days.
- Upon closing, `IsClosed` is set to `true`, `IsActive` to `false`, and `ClosedDate` is stamped with the actual moment of closing.
- Closing is permanent. A closed period is view-only, including its Split and `UseSplitNextMonth`, and no new transactions can be tagged to it or any of its Sub-Periods.
- At close time, the system computes the Period Variance Snapshot and processes any surplus into the Carry-Over Pool.

**When the rules run**
- Automatic closing and creation run together whenever the app is opened or returned to, using the phone's local date. If any part fails, nothing is saved and it is tried again next time.

#### Sub-Period
A Sub-Period is one block of a Budget Period's Split, letting the user break their monthly budget down into finer spending windows.

| Name           | Type | Description                                  |
| -------------- | ---- | -------------------------------------------- |
| Id             | int  | Unique Identifier                            |
| BudgetPeriodId | int  | The master period this Sub-Period belongs to |
| StartDate      | date | When this Sub-Period begins                  |
| EndDate        | date | When this Sub-Period ends                    |

**Rules**
- The system creates the full set of Sub-Periods from the Split. The user never adds one, removes one or edits its dates, so they always cover the whole month without gaps or overlaps.
- The Split of an open period can be changed until a transaction is tagged to one of its Sub-Periods. Changing it replaces all of its Sub-Periods.
- A Sub-Period has no open or closed state of its own: it is open exactly while its Budget Period is.
- The current Sub-Period is the one containing today's date.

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
| Fixed        | Bills that must always be accounted for         |
| Variable     | Regular spending that always occurs                         |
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
Transaction Tagging is the mechanism by which a logged transaction is associated to a Budget Period or Sub-Period. The form suggests a period from the transaction's date, and the user can choose another.

**Tagging Rules**
- A transaction must be tagged to exactly one period — either a master Budget Period or a Sub-Period, never both. In a split month both are allowed, so rent can count against the whole month instead of its first week.
- Only open (`IsClosed = false`) Budget Periods, and the Sub-Periods of open Budget Periods, are selectable at the time of logging.
- The form preselects the open period containing `TransactionDate`: the Sub-Period when the month is split, otherwise the Budget Period. It follows the date until the user picks a period, then stays put. If no open period contains the date, nothing is preselected and the user must choose.
- With no open Budget Period, no Outbound Transaction can be recorded until the user creates one.
- The first transaction tagged to a Sub-Period locks the Split of its Budget Period, and still does after it is voided. Transactions tagged to the whole month do not lock it.
- If a transaction's `TransactionDate` falls outside the selected period's date range, the system warns the user but still allows it, to accommodate late entries or corrections.
- Once a period is closed, transactions already tagged to it become read-only and cannot be re-tagged.

#### Period Variance Snapshot
A Period Variance Snapshot is an immutable record generated when a Budget Period closes, for the period itself and for each of its Sub-Periods. It evaluates each allocation and classifies the result as a surplus, deficit, or on-budget outcome.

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
