# Saldo

An offline-first, single-user budget tracking app for mobile, built with React Native and Expo.

Saldo tracks what comes in, what goes out and where the money lives. Monthly budgets cap spending by category, and whatever is left over can be carried forward.

> **Status:** early development. The project tooling is in place and Wallets & Ledger is next; none of the features below work yet. See the [implementation plan](docs/implementation-plan.md#status) for progress. Code lives on the `dev` branch; `main` holds the documentation.

## Features (planned)

| Module | What it does |
| --- | --- |
| [Outbound Transactions](docs/modules-and-features/outbound-transactions.md) | Fixed, variable, discretionary, financial and debt payments, including loans with add-on or reducing-balance interest |
| [Inbound Transactions](docs/modules-and-features/inbound-transactions.md) | Employment, freelance, passive, liquidation and windfall income |
| [Budgets & Periods](docs/modules-and-features/budgets-and-periods.md) | Monthly budgets with optional weekly or daily sub-periods, category caps, variance snapshots and a carry-over pool |
| [Wallets & Ledger](docs/modules-and-features/wallets-and-ledger.md) | Cash, bank, e-wallet and credit card balances, transfers, and a double-entry ledger |
| [Transaction Corrections](docs/modules-and-features/transaction-corrections.md) | Void and recreate instead of edit or delete, so the audit trail is preserved |
| [Notifications](docs/modules-and-features/notifications.md) | In-app alerts for period surplus or deficit and upcoming bill and loan due dates |
| [Dashboard](docs/modules-and-features/dashboard.md) | Live view of the active period, wallet balances, loans, obligations and recent activity |
| [Reports](docs/modules-and-features/reports.md) | Nine read-only reports, from monthly summaries to loan amortization, with shareable infographics |

## Scope

- **Android only:** iOS and web are not supported.
- **Offline-first:** data stays on the device, with no backend, account or cloud backup.
- **Single user, single currency:** you choose the currency on first launch; no sharing, roles or currency conversion.
- **In-app notifications only:** no push or email.
- **Fixed report layouts:** no custom report builder.

## Tech stack

| Area | Choice |
| --- | --- |
| App | Expo SDK 58, React Native, TypeScript |
| Navigation | Expo Router |
| Storage | `expo-sqlite` with Drizzle ORM |
| State | Zustand |
| UI | Tamagui |
| Forms and validation | React Hook Form, Zod |
| Graphics | React Native Skia |
| Notifications | `expo-notifications` |
| Testing | Jest, React Native Testing Library |

## Getting started

You need [Bun](https://bun.sh) 1.4.2 or later. Older versions may not be able to read the lockfile.

```bash
git switch dev
bun install
bunx expo start
```

Then open the app in a [development build](https://docs.expo.dev/develop/development-builds/introduction/) or an [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/).

## Development

| Command | What it does |
| --- | --- |
| `bun run lint` | Lint with ESLint |
| `bun run typecheck` | Check types with TypeScript |
| `bun run test` | Run the Jest tests; `bun run test:watch` reruns them on change |
| `bun run db:generate` | Generate SQL migrations from the Drizzle tables, once a module defines some |

Use `bun run test`, not `bun test`, which starts Bun's own test runner instead of Jest.

## Project structure

```
src/
  app/         Expo Router screens
  features/    One folder per module, layered as domain, application, infrastructure and ui
  shared/      Code used across modules
  providers/   App-level providers
  test/        Test helpers
docs/          Specification and implementation plan
```

## Documentation

- [System requirements and design](docs/README.md)
- [Module specifications](docs/modules-and-features/)
- [Implementation plan](docs/implementation-plan.md)
