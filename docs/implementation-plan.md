# Implementation Plan

> This is a **phased build roadmap** for Saldo, sequenced by data dependency: each phase only relies on entities and logic built in an earlier phase. The project is currently docs-only (no scaffolding exists yet), so Phase 0 starts from an empty repo.
>
> This roadmap sets *what to build in what order* and *why*. When a phase starts, generate a detailed task-by-task TDD plan for it (see `superpowers:writing-plans`) rather than expanding everything here up front — tech decisions inside a phase (exact component boundaries, test cases) are easier to get right once the previous phase's code actually exists to build against.

**Goal:** Ship Saldo, an offline-first React Native budget tracking app, by building the data layer and domain logic first, then layering transaction capture, the budgeting engine, notifications, and finally the read-only surfaces (Dashboard, Reports) that depend on everything beneath them.

**Architecture:** Local-only mobile app. `expo-sqlite` + Drizzle ORM is the single source of truth; Zustand holds derived/UI state; `expo-router` drives navigation; all business logic (variance calculation, loan amortization, notification triggers) lives in plain TypeScript modules independent of UI so it can be unit tested with `jest` without rendering a screen.

**Tech Stack:** React Native (Expo), TypeScript, `expo-sqlite`, Drizzle ORM, `expo-router`, Zustand, `tamagui`, `react-hook-form` + `zod`, `@shopify/react-native-skia`, `expo-notifications`, `jest`.

## Global Constraints

These apply to every phase below; they come directly from [`docs/README.md`](README.md) and the module docs.

- Offline-first — no backend, no account/auth system, no network calls for core functionality.
- Single-user — every table is implicitly scoped to one user; no tenancy/role columns anywhere.
- Data must be exportable as JSON; the export format should be designed once the schema is stable (Phase 1) and implemented as its own phase (Phase 9), not bolted on per-module.
- Notifications are in-app only — no `expo-notifications` push registration, no email.
- Reports have fixed layouts — no report builder, no user-defined columns.
- All monetary fields are `decimal`-precision — in SQLite this means storing money as **integer cents** (or a fixed-point string) and never as floating point, to avoid rounding drift across amortization and variance calculations. Every schema/task below that touches money must follow this.
- `DayDue` (1–31) resolution for Loans and Fixed Expenses always follows the table in [outbound-transactions.md](modules-and-features/outbound-transactions.md#loans) — implement this once as a shared date utility (Phase 1) and reuse it everywhere (Loans, Fixed Expenses, Notifications, Dashboard).

---

## Dependency Rationale (why this order)

```
Phase 1  Data Layer (schema for everything)
             │
Phase 2  App Shell (navigation, theme, state wiring)
             │
Phase 3  Budget Periods & Sub-Periods  ──────────────┐
             │                                        │  (transactions need an
Phase 4  Outbound Transactions (incl. Loans)          │   open period to tag into,
             │                                        │   and allocations need
Phase 5  Inbound Transactions                         │   outbound categories to
             │                                        │   exist first)
Phase 6  Allocations, Variance Snapshot, Carry-Over ◄─┘
             │
Phase 7  Notifications  (needs periods closing + Loans/Fixed to exist)
             │
Phase 8  Dashboard  (read-only aggregate of Phases 3–7)
             │
Phase 9  Reports + JSON Export  (read-only aggregate across ALL closed history)
             │
Phase 10 Hardening & Release Prep
```

Budget Periods come before Outbound/Inbound Transactions because [Transaction Tagging](modules-and-features/budgets-and-periods.md#transaction-tagging) requires an open period to exist — building transaction entry first would mean building it twice. Allocations/Variance/Carry-Over come after both transaction types because they read from Outbound categories and write into Budget Periods. Notifications come after because `UpcomingFixedDue`/`UpcomingLoanPaymentDue` need real Fixed Expense and Loan records, and `PeriodSurplus`/`PeriodDeficit`/`CategoryDeficit` fire off the Variance Snapshot built in Phase 6. Dashboard and Reports are last because they are pure read/aggregation layers with no logic of their own — they only compose what already exists.

---

## Phase 0: Repo & Tooling Bootstrap

**Objective:** Get an empty, runnable Expo app with every core library wired and a CI-less local quality gate (`lint`, `typecheck`, `test`) working, before any domain code is written.

**Deliverables:**
- `npx create-expo-app` scaffold with TypeScript template; `expo-router` configured with a placeholder tab layout.
- Install and minimally configure: `drizzle-orm`, `drizzle-kit`, `expo-sqlite`, `zustand`, `tamagui` (+ babel/metro config), `react-hook-form`, `zod`, `@shopify/react-native-skia`, `expo-notifications`, `jest` + `jest-expo` + `@testing-library/react-native`.
- `package.json` scripts: `lint`, `typecheck`, `test`, `test:watch`.
- Git repo initialized (this project currently has no `.git` — confirm with the user before running `git init`, since that's a one-way structural change to the working directory).
- Folder skeleton:
  ```
  app/                  # expo-router screens (empty placeholder route only)
  db/
    schema/             # Drizzle table definitions, one file per module
    client.ts           # sqlite + drizzle instance
    migrations/
  modules/              # business logic, framework-free, per domain
    outbound/
    inbound/
    budget-periods/
    allocations/
    carry-over/
    notifications/
    dashboard/
    reports/
  lib/                  # cross-cutting utilities (money, day-due resolution, dates)
  stores/               # zustand stores
  components/           # shared tamagui components
  ```

**Definition of done:** `npx expo start` renders an empty app on a simulator/device; `npm run lint`, `npm run typecheck`, and `npm test` all pass with zero files (or one smoke test).

---

## Phase 1: Data Layer — Full Schema

**Objective:** Encode every entity from every module doc as Drizzle tables in one pass, since later phases assume the full schema is stable and cross-referenceable (e.g., Notifications' soft references to `EntityType`/`EntityId`, Reports joining across almost every table).

**Deliverables (one Drizzle schema file per module, under `db/schema/`):**
- `enums.ts` — all shared enums as TS union types + SQLite check constraints: `OutboundType`, `InboundType`, `InterestType`, `AssetType`, `EmploymentSubType`, `PayPeriod`, `WindfallSource`, `PeriodFrequency`, `VarianceStatus`, `CarryOverEntryType`, `CarryOverSource`, `NotificationType`.
- `outbound.ts` — base outbound transaction table + type-specific tables (`Loan`, `DebtPayment`, `FixedExpense`, `VariableExpense`, `DiscretionaryExpense`, `FinancialOut`) exactly per [outbound-transactions.md](modules-and-features/outbound-transactions.md), including the `Debt Payment` exception (no base-structure inheritance).
- `inbound.ts` — base inbound transaction table + `Employment`, `Freelance`, `Passive`, `Liquidation`, `Windfall`.
- `budget-periods.ts` — `BudgetPeriod`, `SubPeriod`, `BudgetAllocation`, `PeriodVarianceSnapshot`.
- `carry-over.ts` — `CarryOverPool` (singleton row), `CarryOverEntry`.
- `notifications.ts` — `Notification`.
- `db/client.ts` — opens the `expo-sqlite` database and exports a typed Drizzle instance.
- `db/migrations/` — generated via `drizzle-kit generate`, applied on app boot.
- `lib/money.ts` — integer-cents helpers (`toCents`, `fromCents`, `addMoney`, etc.) used by every schema/module from here on.
- `lib/day-due.ts` — implements the DayDue 29–31 resolution table once; unit tested against every row of that table (Feb non-leap, Feb leap, 30-day months, 31-day months).

**Testing focus:** Schema-level tests that insert/read one row per table and verify constraints (e.g., `BudgetAllocation` exactly-one-of-`BudgetPeriodId`/`SubPeriodId`, `IsActive` uniqueness per period). `lib/day-due.ts` and `lib/money.ts` get full unit coverage since everything downstream depends on them.

**Definition of done:** `drizzle-kit generate` + migration runs clean on a fresh app install; every table from the six module docs exists with matching fields/types; `lib/day-due` and `lib/money` are 100%-branch-tested.

---

## Phase 2: App Shell — Navigation, Theme, State Wiring

**Objective:** Stand up the screen skeleton and state plumbing so every later phase drops UI into an existing shell instead of also inventing navigation/theme structure mid-feature.

**Deliverables:**
- `expo-router` tab/stack layout matching the six modules: Dashboard (home), Transactions (Outbound/Inbound entry), Budget (Periods/Allocations/Carry-Over), Notifications, Reports, and a Settings/Export screen.
- Tamagui theme config (light/dark) and a small shared component set: `MoneyText`, `EmptyState`, `SectionCard` — these are reused by Dashboard, Reports, and transaction lists starting in later phases.
- Base Zustand stores: `useActivePeriodStore` (caches the current `IsActive` Budget Period so screens don't each re-query it) and `useNotificationBadgeStore` (unread count).
- `react-hook-form` + `zod` base pattern established with one throwaway example form, deleted once Phase 4 supplies the first real form.

**Definition of done:** App launches into a tab shell with all six placeholder screens reachable; theme switches light/dark; no domain logic yet.

---

## Phase 3: Budget Periods & Sub-Periods

**Objective:** Build the temporal backbone every transaction and allocation tags into. This must exist before Phase 4/5 because transaction entry needs an open period to select.

**Deliverables (`modules/budget-periods/`):**
- Create/activate a Budget Period: enforce "only one `IsActive = true`", "no duplicate Month+Year", and the required-category-allocation gate (Fixed, Variable, Debt Payment must be allocated — this creates a forward dependency on Phase 6's allocation UI, so the create-period flow should allow saving a period as inactive/draft until allocations exist, then a separate "Activate" action once Phase 6 lands).
- Auto-generation of next month's period on close.
- Sub-Period CRUD: frequency must be Weekly or Daily (never Monthly), must fall within parent's date range, no overlap with same-frequency siblings, single frequency per master period.
- Manual close + automatic close (a scheduled/boot-time check comparing `EndDate` to now) — automatic close only sets `IsClosed`/`IsActive`/`ClosedDate` in this phase; the Variance Snapshot and Carry-Over deposit it triggers are stubbed here and wired for real in Phase 6.
- Screens: Period list/detail, Sub-Period list/detail, "Create next period" flow.

**Definition of done:** User can create a period, add sub-periods, close a period (manually or by date rollover), and see accurate `IsActive`/`IsClosed` state — verified with unit tests on the creation/closing rules plus one end-to-end flow test.

---

## Phase 4: Outbound Transactions (incl. Loans)

**Objective:** Implement all payable capture, including the amortization math, since Debt Payment and Fixed Expense DayDue values feed Phase 7 (Notifications) and Phase 8 (Dashboard obligations).

**Deliverables (`modules/outbound/`):**
- Loan CRUD with both interest calculations (`AddOn`, `ReducingBalance`) per the formulas in [outbound-transactions.md](modules-and-features/outbound-transactions.md#loans) — `MonthlyPayment` computed and stored as a derived field, recalculated on edit.
- Debt Payment entry: on save, atomically reduce the linked Loan's `Balance` by `PrincipalPaid`, decrement `RemainingTerm` by 1, and set `IsActive = false` once `RemainingTerm` reaches 0 or `Balance` reaches 0.
- Fixed, Variable, Discretionary, Financial Out entry forms (`react-hook-form` + `zod` schemas per type), each requiring Transaction Tagging to an open period or sub-period (never both) per the tagging rules — including the "TransactionDate outside period range → warn but allow" behavior.
- Transaction list/history screens per type, and a shared "tag to period" picker component reused by Phase 5.

**Testing focus:** Both interest formulas against hand-computed fixtures; Debt Payment's cascading update to Loan; tagging rules (exactly one of period/sub-period, closed periods unselectable, late-entry warning).

**Definition of done:** All five Outbound types plus Loans/Debt Payment are enterable, tagged, and listed; loan amortization math is verified against known-good numbers for both interest types.

---

## Phase 5: Inbound Transactions

**Objective:** Mirror Phase 4's entry pattern for income. Comes after Outbound because `Passive`/`Liquidation` reference the same shared `AssetType` enum and asset-tracking conventions established while building Financial Out in Phase 4.

**Deliverables (`modules/inbound/`):**
- Employment, Freelance, Passive, Liquidation, Windfall entry forms and list screens, per [inbound-transactions.md](modules-and-features/inbound-transactions.md).
- Note Inbound Transactions are **not** tagged to periods (grouped by `TransactionDate` only per the Dashboard/Reports docs) — so this phase does not reuse Phase 4's period-tagging picker, only its form/list scaffolding.

**Definition of done:** All five Inbound types are enterable and listed, filterable by date range (needed directly by Phase 9's Income Breakdown Report).

---

## Phase 6: Allocations, Variance Snapshot, Carry-Over Pool

**Objective:** Build the actual budgeting engine that ties Phases 3–5 together — this is the module every notification and dashboard/report figure ultimately traces back to.

**Deliverables (`modules/allocations/` and `modules/carry-over/`):**
- Budget Allocation CRUD at master and sub-period level, enforcing: one allocation per category per period/sub-period, exactly-one-of-`BudgetPeriodId`/`SubPeriodId`, required-category gate now wired back into Phase 3's period activation flow, `SuggestedAmount` calculation, active-loan `MonthlyPayment` sum as the Debt Payment minimum-suggested warning.
- Live `SpentAmount`/`RemainingAmount` computation (queried, never stored) — this is what Dashboard's Category Allocation Status reads directly.
- Period Variance Snapshot generation on close: sub-period snapshots first, rolled up into master, immutable once written, categories with no allocation excluded — wire this into Phase 3's close flow (replacing the stub from Phase 3).
- Carry-Over Pool: singleton balance, Deposit entry auto-created on positive master variance at close, Withdrawal flows for Budget Deployment (bumps a target allocation's `AllocatedAmount`, recalculates `TotalBudget`) and Financial Outbound (creates a Financial Out record via Phase 4's form, `BudgetPeriodId` null).
- Screens: Allocation editor (per period), Carry-Over Pool balance + deploy/withdraw flow.

**Testing focus:** Variance sign classification (`OnBudget`/`Surplus`/`Deficit`), snapshot immutability, carry-over balance math (deposits minus withdrawals never negative), sub-period roll-up regardless of `ResetsEachCycle`.

**Definition of done:** Closing a period with allocations produces correct, immutable snapshots and — when in surplus — a Carry-Over deposit; deploying carry-over correctly boosts a future period's allocation and `TotalBudget`.

---

## Phase 7: Notifications

**Objective:** Wire the five notification types now that their triggers (period close + variance from Phase 6, Loan/Fixed Expense DayDue from Phase 4) actually exist and produce real data.

**Deliverables (`modules/notifications/`):**
- Close-time notifications (`PeriodSurplus`, `PeriodDeficit`, `CategoryDeficit`) generated immediately after Phase 6's Variance Snapshot write, in the same transaction/flow.
- Daily due-date evaluation (`UpcomingFixedDue`, `UpcomingLoanPaymentDue`) as an app-boot/foreground check (no push, so this can't run truly in the background — evaluate on app open, using `lib/day-due.ts` from Phase 1) with the `[today+1, today+7]` window and duplicate-suppression keyed on `(EntityType, EntityId, Month, Year)` reset monthly.
- Notification list screen, mark-as-read (one-way), unread badge wired to Phase 2's `useNotificationBadgeStore`.

**Testing focus:** Trigger conditions for each of the five types against fixture data; duplicate suppression logic across month boundaries; DayDue-window edge cases (due today excluded, due in exactly 7 days included).

**Definition of done:** Closing a test period produces the correct set of close-time notifications; simulated date advancement produces due-date notifications on the correct day and suppresses duplicates correctly.

---

## Phase 8: Dashboard

**Objective:** Assemble the real-time, read-only view. Every component here is pure composition of Phases 3–7 — no new domain logic, only aggregation queries — which is why it comes after all of them.

**Deliverables (`modules/dashboard/`):**
- Period Summary, Category Allocation Status, Cash Flow Summary, Sub-Period Progress (conditional), Active Loans Overview, Upcoming Obligations, Carry-Over Pool Snapshot, Recent Transactions — each implemented exactly per [dashboard.md](modules-and-features/dashboard.md), including the "no active period → empty state" rule applied per-component.
- One dashboard query module (`modules/dashboard/queries.ts`) so screens stay presentation-only and the aggregation logic is independently testable.

**Testing focus:** Each component's calculation against fixture data (e.g., `DaysRemaining` floor-to-zero, Upcoming Obligations excluding already-passed DayDue, Recent Transactions merging Inbound+Outbound correctly including Debt Payment's derived Name/Amount).

**Definition of done:** With seeded fixture data spanning an active period, sub-periods, loans, and carry-over history, every Dashboard component renders values matching hand-computed expectations.

---

## Phase 9: Reports & JSON Export

**Objective:** Build the last read-only layer — historical, cross-period aggregation — plus the offline-first JSON export, which needs the full stable schema from Phase 1 to serialize.

**Deliverables (`modules/reports/`):**
- All eight reports per [reports.md](modules-and-features/reports.md): Monthly Summary, Category Spending, Income Breakdown, Needs vs Wants, Loan Amortization, Period Variance History, Carry-Over Ledger, Net Gain/Loss — each as a filter form + query + result table, matching filters/columns/rules exactly (zero-division guards, ordering, totals rows).
- Skia-rendered infographic export per report (the "beautiful shareable" requirement from the architecture doc) — build this after the eight data queries are correct, as a rendering layer on top of already-verified data.
- JSON export/import: serialize the full local database to a single JSON file the user can save/share, and a matching import path that validates and restores it — this is the offline-first data-ownership guarantee from the top-level README and belongs in its own task since it touches every table from Phase 1.

**Testing focus:** Each report's edge cases (zero-total percentage guards, empty-result states, ordering); round-trip export→import produces an identical database snapshot.

**Definition of done:** All eight reports produce correct output against multi-period fixture data; a full export followed by import on a clean install restores identical state.

---

## Phase 10: Hardening & Release Prep

**Objective:** Cross-cutting quality pass now that all functional surfaces exist.

**Deliverables:**
- Accessibility pass on Tamagui components (labels, contrast, touch targets).
- Performance check on the heaviest aggregation queries (Dashboard, multi-period Reports) against a large seeded dataset (multi-year of periods/transactions).
- Empty-state and error-state audit across every screen (no active period, no loans, no notifications, first-run with zero data).
- `expo-notifications` local scheduling review (in-app only, per constraints — confirm no accidental push registration).
- App icon, splash screen, store metadata.
- Final full regression pass of `npm run lint && npm run typecheck && npm test`.

**Definition of done:** App is installable via EAS build, has no console warnings on cold start with an empty database, and passes the full test suite.

---

## Coverage Check

Every module doc maps to at least one phase above:
[Outbound Transactions](modules-and-features/outbound-transactions.md) → Phase 4 · [Inbound Transactions](modules-and-features/inbound-transactions.md) → Phase 5 · [Budgets & Periods](modules-and-features/budgets-and-periods.md) → Phases 3 & 6 · [Notifications](modules-and-features/notifications.md) → Phase 7 · [Dashboard](modules-and-features/dashboard.md) → Phase 8 · [Reports](modules-and-features/reports.md) → Phase 9. The architecture doc's full tech stack (Expo, Drizzle, expo-router, Zustand, Tamagui, Skia, react-hook-form/zod, expo-notifications, jest) is introduced across Phases 0–2 and exercised in every phase after.

---
Back to [Saldo](../README.md) · [System Requirements & Design](README.md)
