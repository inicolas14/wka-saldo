# Implementation Plan

> This is a **phased build roadmap** for Saldo, sequenced by data dependency: each phase only relies on entities and logic built in an earlier phase. Where a phase needs something from a later one, the text says so and describes the interim behavior.
>
> This roadmap sets *what to build in what order* and *why*. Expand one phase at a time rather than everything up front (see [Working a Phase](#working-a-phase)) — tech decisions inside a phase (exact component boundaries, test cases) are easier to get right once the previous phase's code actually exists to build against.

**Goal:** Ship Saldo, an offline-first React Native budget tracking app, by building wallets and the ledger first, then transaction capture, corrections, the budgeting engine, notifications, and finally the read-only surfaces (Dashboard, Reports) that depend on everything beneath them.

**Architecture:** Local-only mobile app. `expo-sqlite` + Drizzle ORM is the single source of truth; Zustand holds derived/UI state; `expo-router` drives navigation; all business logic (ledger postings, variance calculation, loan amortization, notification triggers) lives in plain TypeScript modules independent of UI so it can be unit tested with `jest` without rendering a screen.

**Tech Stack:** React Native (Expo), TypeScript, `expo-sqlite`, Drizzle ORM, `expo-router`, Zustand, `tamagui`, `react-hook-form` + `zod`, `@shopify/react-native-skia`, `expo-notifications`, `jest`.

## Status

As of 2026-12-31. Code lives on the `dev` branch; `main` holds the documentation.

| Phase | Scope | Status |
| ----- | ----- | ------ |
| 0 | Repo & Tooling Bootstrap | Done |
| 1 | Wallets & Ledger | Done |
| 2 | Budget Periods & Sub-Periods | Done |
| 3 | Outbound Transactions (incl. Loans) | Not started |
| 4 | Inbound Transactions | Not started |
| 5 | Transaction Corrections | Not started |
| 6 | Allocations, Variance Snapshot, Carry-Over Pool | Not started |
| 7 | Notifications | Not started |
| 8 | Dashboard | Not started |
| 9 | Reports & JSON Export | Not started |
| 10 | Hardening & Release Prep | Not started |

**First usable version:** the end of Phase 6, when a user can open wallets, record and correct transactions, budget them, and close a month.

## Working a Phase

Phase 0 is tooling and can be implemented directly. Every later phase is one feature slice, worked one at a time:

1. `/grill-with-docs` on what the module doc leaves open, including the phase's [Open Spec Questions](#open-spec-questions).
2. `/to-spec` to publish the phase's spec. That issue is the epic.
3. `/to-tickets` to split it into thin vertical tickets, each cutting through table, rules, screen and tests.
4. `/implement` per ticket, clearing context between tickets.

There is no separate schema phase: each phase adds the tables it needs as migrations, in the ticket that first uses them.

## Global Constraints

These apply to every phase below; they come from [`docs/README.md`](README.md) and the module docs.

- Offline-first — no backend, no account/auth system, no network calls for core functionality.
- Android only — iOS and web are not targeted or tested.
- Single-user, single-currency — every table is implicitly scoped to one user; no tenancy or role columns anywhere. The user chooses the currency on first launch; it is stored once in the app settings and never on a record.
- Data must be exportable as JSON; the export is designed and implemented in Phase 9, once every module's tables exist, not bolted on per-module.
- Notifications are in-app only — no `expo-notifications` push registration, no email.
- Reports have fixed layouts — no report builder, no user-defined columns.
- `TransactionDate` and other user-facing dates are stored as local calendar dates (`YYYY-MM-DD`). Only system timestamps such as `CreatedDate` are UTC datetimes. History sorts by date, then Id.
- All monetary fields are stored as **integers in the currency's smallest unit** (cents for most currencies), never as floating point, to avoid rounding drift across amortization and variance calculations. Every schema/task below that touches money must follow this.
- Every event that moves money creates a balanced `LedgerPosting`. The record and its posting are written in **one SQLite transaction**, so neither can exist without the other. Writes are synchronous; see [ADR 0001](adr/0001-synchronous-database-writes.md).
- Wallets other than credit cards can never go below zero, whatever kind of record moves the money.
- Ledger rows are append-only, enforced by database triggers. Inbound, Outbound, Debt Payment and Transfer records are never edited or deleted in place; they are only voided and optionally recreated.
- Every calculation that sums Inbound/Outbound amounts excludes records where `IsVoided = true`.
- Wallet balances, `SpentAmount`, `RemainingAmount`, `SuggestedAmount`, `TotalBudget`, the Carry-Over `TotalBalance` and a Loan's `Balance`, `RemainingTerm` and `IsActive` are computed by query, never stored.
- `DayDue` (1–31) resolution for Loans and Bills always follows the table in [outbound-transactions.md](modules-and-features/outbound-transactions.md#loans) — implement this once as a shared date utility (Phase 3) and reuse it everywhere (Loans, Bills, Notifications, Dashboard).

## Code Layout

Each module is a folder under `src/features/`, split into layers. Paths in the phases below are relative to `src/`.

```
src/
  app/                     # expo-router screens only
  features/<module>/
    domain/                # zod schemas and pure rules, framework-free
    application/           # use cases and repository ports
    infrastructure/        # Drizzle tables and repository implementations
    ui/                    # screens' components, forms, Zustand stores
  shared/
    domain/                # ids, money, shared enums
    infrastructure/db/     # sqlite client and migrations
    lib/                   # result, day-due, date helpers
    ui/                    # shared Tamagui components
  providers/               # app-level providers
  test/                    # test helpers, including the migrated in-memory database
```

`dashboard` and `reports` have no `domain` or `infrastructure` layer because they only read. `transaction-corrections` has no `infrastructure` layer because it writes through the other modules' repositories. Allocations, variance snapshots and the Carry-Over Pool belong to `budgets-and-periods`.

---

## Dependency Rationale (why this order)

```
Phase 0   Repo & Tooling
             │
Phase 1   Wallets & Ledger, Database, App Shell  (every transaction needs a wallet and a posting)
             │
Phase 2   Budget Periods & Sub-Periods  (outbound needs an open period to tag)
             │
Phase 3   Outbound Transactions (incl. Loans)
             │
Phase 4   Inbound Transactions
             │
Phase 5   Transaction Corrections  (needs every voidable record type to exist)
             │
Phase 6   Allocations, Variance Snapshot, Carry-Over Pool
             │
Phase 7   Notifications  (needs period close + Loans/Fixed to exist)
             │
Phase 8   Dashboard  (read-only aggregate of Phases 1–7)
             │
Phase 9   Reports + JSON Export  (read-only aggregate across all closed history)
             │
Phase 10  Hardening & Release Prep
```

- **Wallets & Ledger come before any transaction** because every Inbound, Outbound and Debt Payment record requires a `WalletId` and posts to the Ledger. Adding them later would mean reworking every form and backfilling postings. As the first slice, this phase also sets up the database and app shell that the rest build on.
- **Budget Periods come before Outbound** because [Transaction Tagging](modules-and-features/budgets-and-periods.md#transaction-tagging) requires an open period to exist.
- **Corrections come right after both transaction types.** Void works the same way for all of them, and Phase 6's sums can then be tested against real voided records. The void columns themselves are created with each table, so no later migration is needed.
- **Allocations, Variance and Carry-Over come after transactions** because they read tagged Outbound records and write into Budget Periods.
- **Notifications come after Phase 6** because the due-date types need real Bill and Loan records, and the close-time types fire off the Variance Snapshot.
- **Dashboard and Reports are last** because they are pure read/aggregation layers with no logic of their own.

---

## Open Spec Questions

The module docs leave these undecided. Each one should be answered, and the module doc updated, before the phase listed.

| # | Question | Needed by |
| - | -------- | --------- |
| 1 | **Settled:** yes, with exactly one set. ~~The Outbound and Debt Payment field tables have no period columns, but Transaction Tagging requires a link to exactly one Budget Period or Sub-Period. This plan assumes nullable `BudgetPeriodId` and `SubPeriodId` on both.~~ | Phase 3 |
| 2 | **Settled:** a separate Bill record, and each Fixed Expense is a payment of one. ~~Fixed Expenses are single transactions, yet due-date notifications and Upcoming Obligations treat them as recurring bills, including bills not yet logged this month. Is there a separate recurring-bill record, or is the bill inferred from the latest transaction?~~ | Phase 3 |
| 3 | **Settled:** a card opening records the amount owed. ~~The opening posting debits the Wallet. For a `CreditCard` (credit-normal) that records money in the user's favor, not an amount owed. Should a card's opening balance post the other way round?~~ | Phase 1 |
| 4 | **Settled:** no, for every wallet type. ~~Can a wallet with a non-zero balance be archived? The spec doesn't say; the current code on `dev` refuses, except for a credit card with a negative balance.~~ | Phase 1 |
| 5 | A Financial Outbound withdrawal from the Carry-Over Pool creates a Financial Out record. Is that record tagged to a period, and so counted against its Financial allocation, or exempt from tagging? | Phase 6 |
| 6 | Carry-Over withdrawals are not reversible, but the Financial Out record one creates can be voided. Does voiding it return the money to the pool, or should that void be blocked? | Phase 6 |
| 7 | **Settled:** yes, for both. ~~Transfers and wallet openings cannot be dated in the future, because balances have no date cutoff. Does the same apply to Outbound and Inbound transactions?~~ | Phase 3 |
| 8 | Is `IsActive` needed on a Budget Period, or can the Dashboard show the month containing today? If it goes, what do the required allocations gate? | Phase 6 |
| 9 | `SuggestedAmount` divides a master allocation evenly across Sub-Periods, but the last block can be much shorter, such as the 31st alone after two 15-day blocks. Should the suggestion follow each block's number of days instead? | Phase 6 |
| 10 | Money borrowed in cash really does enter a Wallet, but adding a Loan moves no money and no Inbound type fits, because it is not income. How is it recorded? | Phase 4 |
| 11 | Is 7 days enough notice for a Bill that is due once a year, or should Bills that are not monthly be announced earlier? | Phase 7 |

---

## Phase 0: Repo & Tooling Bootstrap

**Objective:** Get a runnable Expo app with every core library wired and a local quality gate (`lint`, `typecheck`, `test`) working, before more domain code is written.

**Done:**
- Expo app scaffolded with TypeScript and `expo-router`.
- Core libraries installed: Drizzle, `expo-sqlite`, Zustand, Tamagui, `react-hook-form`, `zod`, Skia, `expo-notifications`, `jest` + `jest-expo` + `@testing-library/react-native`.
- Feature module and shared layer folders created.
- `package.json` scripts: `lint`, `typecheck`, `test`, `test:watch`, `db:generate`.
- ESLint, on version 9 because `eslint-plugin-react` does not support 10 yet.
- Jest with the `jest-expo` preset, extended to transform Tamagui's packages.
- Tamagui's default config in `tamagui.config.ts`. It needs no Babel or Metro changes; its optional compiler is left for Phase 10.
- `drizzle-kit`, reading `src/features/*/infrastructure/*.table.ts` and writing to `src/shared/infrastructure/db/migrations/`. Babel and Metro bundle the generated SQL, confirmed with a temporary table on Android, iOS and web.
- Typecheck and lint errors fixed. `domain/ledger.rules` holds only the `LedgerTotals` type for now.
- Bun pinned to 1.4.2 in `package.json`; 1.3.14 cannot read `bun.lock`.
- A smoke test that renders a Tamagui component with app code.

**Checked on 2026-12-30:** a fresh clone installs from the lockfile and passes `lint`, `typecheck` and `test`. The app renders on web and bundles for Android and iOS.

The app was then checked on Android in issue #4.

**Definition of done:** On a fresh clone, `bun install --frozen-lockfile` succeeds, `bunx expo start` renders the app on an Android emulator or device, and `bun run lint`, `bun run typecheck` and `bun run test` all pass.

---

## Phase 1: Wallets & Ledger

**Objective:** Build the system of record for money movement, along with the database and app shell it is the first to need. Phases 3–5 post through it, so its posting logic must be finished and tested first.

**First ticket:** open a wallet with a starting balance and see it in the wallet list. That one path proves the database, ledger, navigation and test setup together.

**Foundations, built by the tickets that first need them:**
- `shared/infrastructure/db/` — a client that opens the `expo-sqlite` database and exports a typed Drizzle instance, plus migrations generated by `drizzle-kit generate`. A provider applies them before the first screen renders; if one fails, an error screen offers a retry and no data is wiped. `android.allowBackup` is set to `false`.
- `shared/domain/money` — extend the existing `Money` type with helpers (parse, format, add, subtract) that respect the chosen currency's symbol and number of decimals. Halves round away from zero. The largest single amount is 1 trillion smallest units.
- First launch: a "Choose your currency" screen with a searchable list, preselecting the phone's currency through `expo-localization` when it reports one. Settings shows the choice, which locks once any wallet exists, archived ones included.
- `better-sqlite3` as a dev dependency, so use-case tests run against an in-memory database with the real migrations. There are no fake repositories, and `src/test/fakes` is removed.
- `expo-router` layout with five tabs — Dashboard (home), Transactions, Budget, Wallets, Reports — plus Notifications and Settings/Export as stack screens, with placeholders for modules not built yet. The tabs stay native; Notifications and Settings open from header icons. The Dashboard placeholder points to Wallets. The Expo starter screens, components and assets are removed, along with the web config and `.web` files.
- Tamagui theme config (light/dark, following the phone's setting) and the shared components `MoneyText`, `EmptyState` and `SectionCard`.
- The `react-hook-form` + `zod` form pattern, established by the create-wallet form. Amounts are typed normally (`1234.56`) on a number keypad, and the field refuses more decimals than the currency allows.
- A small Zustand store that reloads screen data after each successful save. Drizzle's `useLiveQuery` watches only one table, so it would miss new ledger entries.

**Deliverables (`features/wallets-and-ledger/`):**
- Tables: `Wallet`, `Transfer` (with the void fields), `LedgerPosting`, `LedgerEntry`, with check constraints for the enums and for each entry having either a `WalletId` or an `AccountName`. Triggers reject updates and deletes on both ledger tables.
- Wallet create, rename, archive and restore, per the [Wallet rules](modules-and-features/wallets-and-ledger.md#wallet). This changes `archiveWallet`, which currently lets an overpaid card be archived. Creating one with starting funds posts a `WalletOpening` entry against `OpeningBalanceEquity` rather than storing an initial balance.
- `domain/ledger.rules` — balance calculation from debit/credit totals by `NormalBalance`, and the builders that turn each event in the [Posting Rules](modules-and-features/wallets-and-ledger.md#posting-rules) into a balanced posting. Complete the existing posting schema, which lacks `SourceId` and `AccountName` and stores `TransactionDate` as a datetime.
- One shared posting use case that Transfers and Phases 3–5 all call, able to run inside the caller's SQLite transaction. It rejects archived wallets and any posting that would take a non-card wallet below zero.
- Transfers between two different wallets with an optional `Fee`. The destination receives `Amount`, the source is reduced by `Amount + Fee`, and the fee posts to `TransferFee`. Transfers are never tagged to a period and never count toward an allocation.
- Synchronous repository implementations behind a unit of work, replacing the Promise-based `WalletRepository` and `LedgerRepository` ports and the `createWithOpening` callback.
- Screens: wallet list with balances, grouped by type then name; archived wallets; wallet detail with its entries, newest first; create/rename/archive/restore; transfer form with a review step; and a shared wallet picker reused by Phases 3 and 4.

**Testing focus:** Money helpers, fully covered; migrations on an empty database; every posting rule balances (debits equal credits); balances for debit-normal and credit-normal wallets; transfer with and without a fee, including to and from a credit card; archived wallets rejected; going below zero blocked, including by a fee; card openings; restoring a wallet whose name is taken; ledger updates and deletes rejected; currencies with zero, two and three decimals; a failed posting rolls back the record that caused it.

**Definition of done:** On a fresh install the migrations run clean and the app opens into the tab shell in light and dark themes. User can open wallets with starting balances and transfer between them, and every displayed balance is computed from ledger entries and matches hand-computed values.

---

## Phase 2: Budget Periods & Sub-Periods

**Objective:** Build the temporal backbone that Outbound transactions and allocations tag into. This must exist before Phase 3 because outbound entry needs an open period to select.

**First ticket:** create the current month's Budget Period with no Split and see it in the Budget tab.

**Deliverables (`features/budgets-and-periods/`):**
- Tables: `BudgetPeriod`, `SubPeriod`, with unique Month+Year enforced by the database. `IsActive`, its one-active-period rule and `useActivePeriodStore` wait for Phase 6, because nothing can be activated before allocations exist. Tagging only requires a period to be open, so this does not block Phase 3.
- `domain/` rules, as pure functions of a date: the blocks of each Split, a period's label, whether it can be closed by hand, and which periods to close or create today. They follow the [Budget Period](modules-and-features/budgets-and-periods.md#budget-period) and [Sub-Period](modules-and-features/budgets-and-periods.md#sub-period) rules.
- Creating a period by hand for the current or next month, with a Split of None, Weekly, EveryFewDays (2–15 days) or Daily, and the "Use this split next month" tick, off by default.
- Changing the Split and the tick of an open period. A new Split replaces the Sub-Periods at once, with no confirmation. The lock once a transaction is tagged to a Sub-Period arrives in Phase 3.
- Closing by hand during the three Late-Entry Days, after a confirmation. Closing here only sets `IsClosed` and `ClosedDate`; the Variance Snapshot and Carry-Over deposit are wired in during Phase 6.
- Automatic closing and creation in one unit of work, run when the app opens and when it returns to the foreground. It shows no message; Phase 7 adds notifications.
- Screens:
  - Budget tab: a list of periods, open ones first, then closed ones, newest first. Each has one label: Current, Upcoming, "Late entries until Jan 3", or Closed. With no periods it offers "Create your first Budget Period"; after that, "Create next month" appears while next month has no period, and the same action for the current month in the rare case it has none (the user started with next month).
  - Creation form: how the user wants to budget comes first, then the month, then the tick.
  - Period detail: dates, label, Split and tick, and the Sub-Periods with today's marked. A period with no Split shows no blocks. The Close button appears only during Late-Entry Days. Sub-Periods have no screen of their own until Phase 3 gives them something to show.

**Testing focus:** Blocks for every Split in 28-, 29-, 30- and 31-day months; the edges of the Late-Entry Days, including January 3 and 4 and the change of year; a gap of several months closing the old period and creating only the current one; no automatic creation before the user's first period; the Split copied only when ticked, including after a gap; a duplicate month rejected; closing refused before the month ends; a failed close or creation saving nothing; running the automatic check twice changing nothing the second time.

**Definition of done:** User can create a period with any Split, change the Split, and close the period by hand or by date rollover, and sees accurate state throughout — verified with unit tests on the creation, closing and Split rules plus one end-to-end flow test.

---

## Phase 3: Outbound Transactions (incl. Loans)

**Objective:** Implement all payable capture, including the amortization math, since Loan and Bill due dates feed Phase 7 (Notifications) and Phase 8 (Dashboard obligations). The rules are in [outbound-transactions.md](modules-and-features/outbound-transactions.md) and [Transaction Tagging](modules-and-features/budgets-and-periods.md#transaction-tagging).

**First ticket:** record a Variable Expense against a whole month and see it in the Transactions tab. Next come Discretionary and Financial Out; Sub-Period tags with the Split lock and spending totals; Bills with Fixed Expenses; Loans; Debt Payments; and last the Android check.

**Deliverables (`features/outbound-transactions/`):**
- Tables: the base outbound table, `Bill`, `Loan`, `DebtPayment`, `FixedExpense`, `VariableExpense`, `DiscretionaryExpense`, `FinancialOut`. The base table and `DebtPayment` each carry `WalletId`, `BudgetPeriodId`, `SubPeriodId` and the void fields, with a check constraint that exactly one of the two period columns is set. Debt Payment does not inherit the base structure.
- `shared/lib/day-due` — implements the DayDue 29–31 resolution table once.
- Saving any Outbound Transaction writes its record and its Posting in one unit of work that combines the Wallet and Budget Period repositories. It refuses a future date, a closed period, an archived Wallet and going below zero.
- One entry form (`react-hook-form` + `zod`) with the type at the top and nothing preselected. Changing the type keeps the amount, Wallet, date and period. There is no review step: the form shows what the Wallet will have left and warns when the date is outside the period. With no open Budget Period, it offers to create one.
- A "tag to period" picker that preselects from the date and offers both the whole month and its Sub-Periods.
- Bills: add, edit, stop, start again, and delete when never paid. They repeat every 1, 3, 6 or 12 months, and each shows its next due date and whether that one is paid.
- Loans: add (including partway through), edit, and delete when never paid, with both interest calculations (`AddOn`, `ReducingBalance`), a rate per month or per year, and a monthly payment the user can replace. `Balance`, `RemainingTerm`, `MonthlyPayment` and `IsActive` are computed. Settled Loans are listed separately.
- Debt Payments: suggested principal and interest that the user can edit, and an "Extra payment" tick. They post `PrincipalPaid + InterestPaid` to the Ledger as one line.
- The Split lock: once a transaction is tagged to a Sub-Period, its Budget Period's Split can no longer change.
- Screens:
  - Transactions tab: one list, newest first and grouped by date, with a filter by type and an Add button. Transfers are not in it. Bills and Loans open from this tab.
  - A read-only detail screen for each transaction. Correcting them arrives in Phase 5.
  - Bill and Loan lists and details, each with its payments and a button that opens the form with that Bill or Loan chosen. The form offers to add one when there is none.
  - Budget Period detail: total spent, whole-month spending on its own line, and the total for each Sub-Period, each opening its list of transactions.
  - Wallet detail: entries show the transaction's name and open it.

**Testing focus:** `day-due` against every row of its table (Feb non-leap, Feb leap, 30-day months, 31-day months); both interest formulas against hand-computed fixtures, including zero interest, a yearly rate and a Loan added partway; a Loan's balance, remaining payments and installment numbers after Installments, Extra Payments, a late entry and the last payment; the due month a payment covers, for every repeat choice, including ties and the change of year; wallet balance after each type, including spending on a credit card; tagging rules (exactly one of period/sub-period, preselection, closed periods refused, out-of-range warning); the Split lock; a failed posting saving nothing.

**Definition of done:** All five Outbound types plus Bills and Loans are enterable, tagged and listed; each save reduces the chosen wallet (or raises what a credit card owes) by the right amount; loan math is verified against known-good numbers for both interest types.

---

## Phase 4: Inbound Transactions

**Objective:** Mirror Phase 3's entry pattern for income. Comes after Outbound because `Passive`/`Liquidation` reuse the `AssetType` enum and asset conventions established with Financial Out.

**Deliverables (`features/inbound-transactions/`):**
- Tables: the base inbound table (with `WalletId` and the void fields), `Employment`, `Freelance`, `Passive`, `Liquidation`, `Windfall`.
- Employment, Freelance, Passive, Liquidation and Windfall entry forms and list screens, per [inbound-transactions.md](modules-and-features/inbound-transactions.md).
- Every form requires a Wallet, and every save posts to the Ledger through Phase 1.
- Inbound Transactions are **not** tagged to periods (they are grouped by `TransactionDate`), so this phase reuses Phase 3's form/list scaffolding but not its period picker.

**Definition of done:** All five Inbound types are enterable and listed, each save increases the chosen wallet's balance, and the list is filterable by date range (needed by Phase 9's Income Breakdown Report).

---

## Phase 5: Transaction Corrections

**Objective:** Give the user the only supported way to fix a mistake: void a record, then optionally recreate it. One flow covers Outbound, Debt Payment, Inbound and Transfer.

**Deliverables (`features/transaction-corrections/`):**
- Void use case, per [transaction-corrections.md](modules-and-features/transaction-corrections.md): set the void fields and create a reversing `LedgerPosting` with every leg's `Direction` flipped. Its `SourceType` is `Void` and its `SourceId` is the original **LedgerPosting's** Id, not the transaction record's.
- Voiding rules: a record can only be voided once, voiding is permanent, and Outbound or Debt Payment records tagged to a closed period or sub-period cannot be voided. A void is also blocked if it would take a non-card wallet below zero or if it touches an archived wallet.
- Opening balance correction: reverse the opening posting and post a corrected one.
- Voiding a Debt Payment or Fixed Expense needs no extra write: the Loan's figures and the Bill's paid state are computed from non-voided payments.
- Edit flow as Void + Recreate: prefill the original form, void the original, and save the replacement with `RevisionOfId` set. Both steps run in one SQLite transaction.
- Void and Edit actions on every transaction detail screen, with voided records and revision links visible in history.

**Testing focus:** A void returns every affected wallet to its previous balance, including a Transfer with a fee; Debt Payment reversal, including a payment that settled the loan; closed-period and double-void rejection; multi-step revision chains leave only the latest record live.

**Definition of done:** Any voidable record can be voided or corrected from its detail screen; wallet and loan balances match hand-computed values afterward; no code path updates or deletes a ledger row.

---

## Phase 6: Allocations, Variance Snapshot, Carry-Over Pool

**Objective:** Build the budgeting engine that ties periods and transactions together. Every close-time notification and budget figure traces back to it.

**Deliverables (`features/budgets-and-periods/`):**
- Tables: `BudgetAllocation` (exactly one of `BudgetPeriodId`/`SubPeriodId`, by check constraint), `PeriodVarianceSnapshot`, `CarryOverPool` (singleton row), `CarryOverEntry`.
- Budget Allocation CRUD at master and sub-period level, enforcing: one allocation per category per period/sub-period, exactly-one-of-`BudgetPeriodId`/`SubPeriodId`, `SuggestedAmount` calculation, the warning when sub-period allocations exceed the master, and the active-loan `MonthlyPayment` sum as the Debt Payment minimum-suggested warning.
- The "Activate" action, required-category gate, `IsActive` with its one-active-period rule, and `useActivePeriodStore`, all deferred from Phase 2 and subject to Open Spec Question 8.
- Live `SpentAmount`/`RemainingAmount` computation, excluding voided records — this is what Dashboard's Category Allocation Status reads directly.
- Period Variance Snapshot generation on close, wired into Phase 2's close flow: sub-period snapshots first, rolled up into master, immutable once written, categories with no allocation excluded.
- Carry-Over Pool: singleton balance; Deposit entry auto-created on positive master variance at close; Withdrawal flows for Budget Deployment (raises a target allocation's `AllocatedAmount`, creating it if needed, and so `TotalBudget`) and Financial Outbound (creates a Financial Out record through Phase 3, with a Wallet; the Carry-Over entry's own `BudgetPeriodId` is null).
- Deposits and Budget Deployments post nothing to the Ledger. A Financial Outbound withdrawal's Financial Out record posts as a normal outbound transaction.
- Screens: Allocation editor (per period), Carry-Over Pool balance + deploy/withdraw flow.

**Testing focus:** Variance sign classification (`OnBudget`/`Surplus`/`Deficit`), snapshot immutability, voided records excluded from spent amounts, withdrawals never exceeding the pool balance, sub-period roll-up regardless of `ResetsEachCycle`.

**Definition of done:** Closing a period with allocations produces correct, immutable snapshots and — when in surplus — a Carry-Over deposit; deploying carry-over correctly boosts an open period's allocation and `TotalBudget`; wallet balances are unchanged by deposits and deployments.

---

## Phase 7: Notifications

**Objective:** Wire the five notification types now that their triggers (period close + variance from Phase 6, Loan and Bill due dates from Phase 3) exist and produce real data.

**Deliverables (`features/notifications/`):**
- Table: `Notification`.
- Close-time notifications (`PeriodSurplus`, `PeriodDeficit`, `CategoryDeficit`) generated immediately after Phase 6's Variance Snapshot write, in the same transaction/flow.
- Daily due-date evaluation (`UpcomingFixedDue`, `UpcomingLoanPaymentDue`) as an app-boot/foreground check (no push, so this can't run truly in the background — evaluate on app open, using `day-due` from Phase 3) with the `[today+1, today+7]` window. A due date that is already paid is skipped. A notification is suppressed while an unread one exists for the same `(EntityType, EntityId, Month, Year)`.
- Stopped Bills and Settled Loans never trigger a due-date notification, and a voided payment does not count as paid.
- Notification list screen, mark-as-read (one-way), unread badge backed by a `useNotificationBadgeStore` (unread count).

**Testing focus:** Trigger conditions for each of the five types against fixture data; duplicate suppression across month boundaries; DayDue-window edge cases (due today excluded, due in exactly 7 days included, window crossing into next month).

**Definition of done:** Closing a test period produces the correct set of close-time notifications; simulated date advancement produces due-date notifications on the correct day and suppresses duplicates correctly.

---

## Phase 8: Dashboard

**Objective:** Assemble the real-time, read-only view. Every component here is pure composition of Phases 1–7 — no new domain logic, only aggregation queries.

**Deliverables (`features/dashboard/`):**
- All nine components, per [dashboard.md](modules-and-features/dashboard.md): Period Summary, Category Allocation Status, Cash Flow Summary, Sub-Period Progress (conditional), Active Loans Overview, Wallet Balances (with `TotalNetWorth`), Upcoming Obligations, Carry-Over Pool Snapshot, Recent Transactions — including the "no active period → empty state" rule.
- One dashboard query module in `application/` so screens stay presentation-only and the aggregation logic is independently testable.

**Testing focus:** Each component's calculation against fixture data (e.g., `DaysRemaining` floor-to-zero, net worth subtracting credit card balances, Upcoming Obligations across a month's end and excluding paid ones, Recent Transactions merging Inbound+Outbound correctly including Debt Payment's derived Name/Amount, voided records excluded).

**Definition of done:** With seeded fixture data spanning an active period, sub-periods, wallets, loans, voided records and carry-over history, every Dashboard component renders values matching hand-computed expectations.

---

## Phase 9: Reports & JSON Export

**Objective:** Build the last read-only layer — historical, cross-period aggregation — plus the offline-first JSON export, which needs every module's tables to exist before it can serialize them.

**Deliverables (`features/reports/`):**
- All nine reports per [reports.md](modules-and-features/reports.md): Monthly Summary, Category Spending, Income Breakdown, Needs vs Wants, Loan Amortization, Period Variance History, Carry-Over Ledger, Wallet Statement, Net Gain/Loss — each as a filter form + query + result table, matching filters/columns/rules exactly (zero-division guards, ordering, totals rows).
- Skia-rendered infographic export per report — build this after the nine data queries are correct, as a rendering layer on top of already-verified data.
- JSON export/import: serialize the full local database to a single JSON file the user can save/share, and a matching import path that validates and restores it, including ledger rows and void/revision links. It touches every table, so it belongs in its own task.

**Testing focus:** Each report's edge cases (zero-total percentage guards, empty-result states, ordering); voided records excluded from totals; Wallet Statement's final `RunningBalance` matching the live wallet balance, including for archived wallets; round-trip export→import produces an identical database snapshot.

**Definition of done:** All nine reports produce correct output against multi-period fixture data; a full export followed by import on a clean install restores identical state.

---

## Phase 10: Hardening & Release Prep

**Objective:** Cross-cutting quality pass now that all functional surfaces exist.

**Deliverables:**
- Accessibility pass on Tamagui components (labels, contrast, touch targets).
- Tamagui's optimizing compiler, if measurements show it helps.
- Performance check on the heaviest aggregation queries (wallet balances, Dashboard, multi-period Reports) against a large seeded dataset (multi-year of periods/transactions).
- Ledger integrity check over that dataset: every `LedgerPosting` balances, and every money-moving record has its posting.
- Empty-state and error-state audit across every screen (no wallets, no active period, no loans, no notifications, first-run with zero data).
- `expo-notifications` review (in-app only, per constraints — confirm no accidental push registration).
- App icon, splash screen, store metadata.
- Final full regression pass of `bun run lint`, `bun run typecheck` and `bun run test`.

**Definition of done:** App is installable via EAS build, has no console warnings on cold start with an empty database, and passes the full test suite.

---

## Coverage Check

Every module doc maps to at least one phase above:

| Module doc | Phase |
| ---------- | ----- |
| [Wallets & Ledger](modules-and-features/wallets-and-ledger.md) | 1 |
| [Budgets & Periods](modules-and-features/budgets-and-periods.md) | 2 and 6 |
| [Outbound Transactions](modules-and-features/outbound-transactions.md) | 3 |
| [Inbound Transactions](modules-and-features/inbound-transactions.md) | 4 |
| [Transaction Corrections](modules-and-features/transaction-corrections.md) | 5 |
| [Notifications](modules-and-features/notifications.md) | 7 |
| [Dashboard](modules-and-features/dashboard.md) | 8 |
| [Reports](modules-and-features/reports.md) | 9 |

The architecture doc's full tech stack (Expo, Drizzle, expo-router, Zustand, Tamagui, Skia, react-hook-form/zod, expo-notifications, jest) is installed in Phase 0 and put to use from Phase 1 onward.

---
Back to [Saldo](../README.md) · [System Requirements & Design](README.md)
