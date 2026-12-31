# Architecture & Technologies
The project will use React native with Expo to develop and ship the mobile application.
#### Infrastructure
The data infrastructure for the system will be `expo-sqlite` for the on-device storage. `Drizzle ORM` will be the one managing the schema and queries in `typescript`.
#### Navigation & State
`expo-router` will be used for the screens for the modules and features. `Zustand` for the state management.
#### UI Styling
`tamagui` powers themeable, cross-platform UI components and styling.
#### Report Infographics
2D render graphics using `skia`.
#### Forms & Validation
`react-hook-form` partnered with `zod` validation schemes.
#### Notifications
`expo-notifications` for the local reminders.
#### Testing & Tooling
`jest` handles unit and component-level testing.

---

# Modules and Features

## Outbound Transactions
Outbound Transactions will cover all possible payables the user may have. These are outgoing transactions that the user has.
#### Outbound Transaction Types
These are different templates for Outbound Transactions a user can have. These are not configurable by users and are system-managed. Users can only add data of these types but not manage the structure of these types.

Outbound Transactions are defined by the following types:

| Outbound Type | Description               |
| ------------- | ------------------------- |
| Fixed         | Payments of a Bill        |
| Variable      | Regular but fluctuating   |
| Discretionary | Occasional wants          |
| Financial     | Assets/Investments        |
| Debt Payment  | Loan Payments             |
>More information at [Outbound Transactions](modules-and-features/outbound-transactions.md).
## Inbound Transactions
Inbound Transactions will cover all possible income the user may have. In contrast to Outbound Transactions, Inbound Transactions represent the income of the user.
#### Inbound Transaction Types
These are different templates for In bound Transactions a user can have. These are not configurable by users and are system-managed. Users can only add data of these types but not manage the structure of these types.

Inbound Transactions are defined by the following types:

| InboundType | Description                                  |
| ----------- | -------------------------------------------- |
| Employment  | Regular Income                               |
| Freelance   | Project-based or gig Income                  |
| Passive     | Recurring Income generated from owned assets |
| Liquidation | Income from selling owned assets             |
| Windfall    | One-time unexpected income                   |
>More information at [Inbound Transactions](modules-and-features/inbound-transactions.md).
## Budget & Periods
Budget & Period Management covers how the user organizes their finances into structured time windows. A master monthly period serves as the financial container, with optional finer sub-periods for more granular tracking. Allocations define spending caps per category, and a Carry-Over Pool allows surplus from closed periods to be saved and redeployed.
#### Period Split
A Budget Period is always one calendar month. Its Split defines how that month is divided into Sub-Periods.

| PeriodSplit  | Description                                         |
| ------------ | --------------------------------------------------- |
| None         | The whole month, with no Sub-Periods                |
| Weekly       | Blocks of 7 days                                    |
| EveryFewDays | Blocks of 2 to 15 days, in a length the user picks  |
| Daily        | One block per calendar day                          |
>More information at [Budgets & Periods](modules-and-features/budgets-and-periods.md).
## Wallets & Ledger
Wallets are the various places the user's money actually lives — cash on hand, bank accounts, e-wallets, credit cards — and money can be moved between them with a `Transfer`. The Ledger is the system of record for every movement of money, implemented as a true double-entry bookkeeping system: every Inbound, Outbound, Debt Payment, and Transfer creates a balanced Posting of Debit/Credit entries.
#### Wallet Type
`WalletType` classifies what kind of storage a Wallet represents and determines which side of the ledger increases its balance.

| WalletType  | NormalBalance | Description                                                            |
| ----------- | -------------- | ------------------------------------------------------------------------------ |
| Cash        | Debit          | Physical cash on hand                                                             |
| BankAccount | Debit          | Savings or checking accounts                                                        |
| EWallet     | Debit          | GCash, Maya, and similar digital wallets                                              |
| Other       | Debit          | Any other asset storage that doesn't fit the above                                      |
| CreditCard  | Credit         | A liability, not an asset — balance represents money owed, not money held                 |
>More information at [Wallets & Ledger](modules-and-features/wallets-and-ledger.md).
## Transaction Corrections
Inbound Transactions, Outbound Transactions (including Debt Payment), and Transfers are never edited or deleted in place — every correction is a **Void**, optionally followed by a **Recreate** of a corrected replacement, each posting its own Ledger entries so the audit trail only ever grows forward.

>More information at [Transaction Corrections](modules-and-features/transaction-corrections.md).
## Notifications
Notifications communicate time-sensitive financial events to the user. They are generated automatically by the system in response to period lifecycle events and approaching payment obligations.
#### Notification Types
The system has a set of defined notification type alongside the condition that results to a notification to the user. Each Notification type and their corresponding trigger is listed as follows:

| Notification Type      | Trigger Condition                                                            |
| ---------------------- | ---------------------------------------------------------------------------- |
| PeriodSurplus          | A Budget Period closes with a master-level total Variance > 0                |
| PeriodDeficit          | A Budget Period closes with a master-level total Variance < 0                |
| CategoryDeficit        | A Budget Period closes and one or more individual category Variances are < 0 |
| UpcomingFixedDue       | An unpaid Bill is due within the next 7 calendar days                        |
| UpcomingLoanPaymentDue | An unpaid Installment of an active Loan is due within the next 7 calendar days |
>More information at [Notifications](modules-and-features/notifications.md).
## Dashboard
The Dashboard provides a real-time snapshot of the user's financial health for the currently active Budget Period. All data views on the Dashboard are read-only and derived from live computed values — no mutations are performed through Dashboard queries.

> **Note:** All Dashboard components resolve against the single `Active Budget Period`. If no such period exists, each component returns an empty/no-period state and no data is displayed.

>More information at [Dashboard](modules-and-features/dashboard.md).
## Reports
Reports are read-only, historical views computed on demand. They perform no mutations and do not alter any stored records. All reports accept filter inputs and return structured output as defined below. Reports may span multiple closed periods and are not restricted to the active period.

The system reports aims to export infographics that allows user to share their financial achievements or state to other people at a beautiful and informative design.

| Report Name              | Short Description                                                |
| ------------------------ | ---------------------------------------------------------------- |
| Monthly Summary Report   | Period-by-period income, spending, and budget adherence overview |
| Category Spending Report | Breaks down spending by category over a date range               |
| Income Breakdown Report  | Summarizes income received by type over a range                  |
| Needs vs Wants Report    | Splits Variable spending into essential vs discretionary         |
| Loan Amortization Report | Full payment history reconstructed for a single loan             |
| Period Variance History  | Historical per-category budget variance across closed periods    |
| Carry-Over Ledger        | Chronological audit trail of Carry-Over Pool activity            |
| Wallet Statement         | Chronological ledger history for a single Wallet with a running balance |
| Net Gain/Loss Report     | Realized gain or loss for each asset liquidation                 |
>More information at [Reports](modules-and-features/reports.md).

---

# System Scope and Limitations
This system is designed as a **single-user application**. All entities and all related records — belong implicitly to one user. Multi-user tenancy, role management, and shared access are out of scope for this specification. 

The app uses **one currency**, which the user chooses on first launch and can change only until the first Wallet exists. Amounts are stored in that currency's smallest unit, and currencies without decimals are supported. Currency conversion and per-Wallet currencies are out of scope.

**Android** is the only supported platform. iOS and web are not targeted or tested.

A date such as `TransactionDate` is a plain **calendar date** in the user's local time, with no time of day. Only system timestamps such as `CreatedDate` record a moment in time.

Data stays on the phone. Android's automatic cloud backup is turned off, so a JSON export is the only backup.

The system is also design to work **offline**, the data recorded and archived by the system must be stored in a or series of JSON files.

The system notifications are in-app only — no push or email delivery is supported.

The system reports do not support customized layout or designs.

---
Back to [Saldo](../README.md)