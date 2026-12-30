# Modules and Features

## Wallets & Ledger
Wallets are the various places the user's money actually lives — cash on hand, bank accounts, e-wallets, credit cards. The Ledger is the system of record for every movement of money between those Wallets and the outside world, implemented as a true double-entry bookkeeping system: every Inbound, Outbound, Debt Payment, and Transfer creates one balanced Posting of two or more Debit/Credit entries.

Terms used here are defined in the [Glossary](../../GLOSSARY.md). "Debit" and "Credit" are internal terms: the app itself shows plain + and − amounts, and "You owe" on a credit card.

### Wallet
A Wallet is a user-managed store of money. Every Inbound Transaction, Outbound Transaction, and Debt Payment is now linked to exactly one Wallet — the storage the money entered or left.

| Name       | Type       | Description                                                                                     |
| ---------- | ---------- | ------------------------------------------------------------------------------------------------------ |
| Id         | int        | Unique Identifier                                                                                         |
| Name       | string     | User-given label (e.g., "BPI Payroll", "GCash", "Cash on Hand")                                            |
| WalletType | WalletType | Classification — drives icon/grouping and normal-balance behavior                                            |
| IsActive   | bool       | Whether the wallet is still in use; set to `false` to archive without deleting                                 |

> **Note:** `Balance` is not a stored field. It is always computed from the Ledger — see [Wallet Balance](#wallet-balance) below. This mirrors how `BudgetAllocation.RemainingAmount`, `BudgetPeriod.TotalBudget`, and `CarryOverPool.TotalBalance` are already computed rather than stored.

#### Wallet Type
`WalletType` classifies what kind of storage a Wallet represents, and determines which side of the ledger increases its balance (`NormalBalance`).

| WalletType | NormalBalance | Description                                        |
| ---------- | -------------- | --------------------------------------------------------- |
| Cash       | Debit          | Physical cash on hand                                        |
| BankAccount| Debit          | Savings or checking accounts                                    |
| EWallet    | Debit          | GCash, Maya, and similar digital wallets                          |
| Other      | Debit          | Any other asset storage that doesn't fit the above                  |
| CreditCard | Credit         | A liability, not an asset — the balance represents money owed, not money held |

> **Note:** `NormalBalance` is a fixed lookup by `WalletType`, never supplied directly — the same "derived, not caller-set" treatment as `Loan.MonthlyPayment` or an Outbound subtype's `Type`.

**Rules**
- **Names:** no two active Wallets can share a name, ignoring case. An archived Wallet's name can be reused.
- **Type:** `WalletType` cannot change after creation. To fix a wrong type, correct the opening balance to zero, archive the Wallet, and create a new one.
- **Opening balance:** creating a Wallet with a starting amount creates an opening Posting (see [Posting Rules](#posting-rules)) rather than storing an `InitialBalance` field, so the Ledger remains the single source of truth from the very first cent. A zero opening creates no Posting.
  - On a `CreditCard` the user enters the amount owed, so entering 5,000 shows "You owe 5,000" and lowers net worth. It can be negative for an overpaid card. On every other type the user enters the amount held, which cannot be negative.
  - The opening date defaults to today and can be set to any past date.
  - A wrong opening balance is fixed as described in [Transaction Corrections](transaction-corrections.md#correcting-an-opening-balance).
- **No negative balances:** a `Cash`, `BankAccount`, `EWallet` or `Other` Wallet can never go below zero. Anything that would take it below zero is blocked, including a Transfer's Fee. The check uses the Wallet's current balance, not its balance on the entry's date, so late entries are allowed. A `CreditCard` can owe any amount and can be overpaid; no credit limit is tracked.
- **Archiving:** only a Wallet with a balance of exactly zero can be archived, whatever its type. Archiving therefore never changes net worth.
- **Archived Wallets** are never deleted. They keep their full history, can be viewed at any time, and cannot be renamed or selected for new money movements.
- **Restoring:** an archived Wallet can be restored at any time. If an active Wallet has taken its name, the user enters a new name first.

---
### Transfer
A Transfer moves money between two of the user's own Wallets. It is not spending and not income, and sits outside the Outbound/Inbound Transaction hierarchy entirely.

| Name            | Type     | Description                                                              |
| --------------- | -------- | -------------------------------------------------------------------------------- |
| Id              | int      | Unique Identifier                                                                   |
| FromWalletId    | int      | Source wallet                                                                         |
| ToWalletId      | int      | Destination wallet                                                                       |
| Amount          | decimal  | Amount the destination wallet receives                                                     |
| Fee             | decimal  | Optional, defaults to 0 — cost charged on top of the transfer, paid by the sender             |
| TransactionDate | date     | When the transfer happened                                                                       |
| Remarks         | string   | Optional note                                                                                       |
| IsVoided        | bool     | Whether this record has been voided; defaults to false                                                |
| VoidedDate      | datetime | When it was voided; null while IsVoided = false                                                          |
| VoidReason      | string   | Optional user-supplied note explaining the correction                                                       |
| RevisionOfId    | int      | Id of the voided transfer this one revises; null for an original entry                                        |

**Rules**
- `FromWalletId` must not equal `ToWalletId`.
- Both Wallets must be active.
- `TransactionDate` cannot be in the future.
- `Fee` is nonnegative and defaults to 0 when not provided.
- The user reviews the effect on both Wallets and the Fee before saving, because a saved Transfer cannot be edited.
- A Transfer (including its Fee) is never tagged to a Budget Period or Sub-Period, and never counts toward any `BudgetAllocation.SpentAmount` — no money leaves the user's total holdings, it only changes storage. The Fee is the one exception: it is real money leaving the system, but it is still excluded from budget allocations, consistent with Transfers sitting outside the allocation system entirely.
- The sender absorbs the Fee: the destination wallet always receives exactly `Amount`; the source wallet is debited `Amount + Fee`.

---
### Ledger
The Ledger is a double-entry journal: every event that moves money is recorded as a `LedgerPosting` made up of two or more `LedgerEntry` rows (the individual Debit/Credit legs), which must always balance.

#### LedgerPosting
| Name            | Type     | Description                                                                    |
| --------------- | -------- | -------------------------------------------------------------------------------------- |
| Id              | int      | Unique Identifier                                                                         |
| TransactionDate | date     | When the underlying event happened                                                          |
| SourceType      | string   | Soft reference to what caused this posting: `Inbound`, `Outbound`, `DebtPayment`, `Transfer`, `WalletOpening`, or `Void` |
| SourceId        | int      | The Id of the record that caused this Posting: the Wallet for `WalletOpening`, the reversed Posting for `Void`   |
| Remarks         | string   | Optional note                                                                                        |
| CreatedDate     | datetime | When this Posting was created                                                                          |

> **Note:** `SourceType`/`SourceId` are a soft reference, not an enforced foreign key — the same pattern already used by `Notification.EntityType`/`EntityId`.

#### LedgerEntry
Each `LedgerEntry` is one leg of a `LedgerPosting`.

| Name               | Type                            | Description                                                                          |
| ------------------ | -------------------------------- | -------------------------------------------------------------------------------------------- |
| Id                  | int                              | Unique Identifier                                                                               |
| LedgerPostingId     | int                              | The Posting this leg belongs to                                                                    |
| Direction           | Debit \| Credit                  | Which side of the entry this leg posts to                                                            |
| Amount              | decimal                          | Always positive — `Direction` carries the sign                                                          |
| AccountKind         | Wallet \| Income \| Expense \| Equity | What kind of account this leg posts against                                                        |
| WalletId            | int                               | Set only when `AccountKind = Wallet`                                                                   |
| AccountName         | OutboundType \| InboundType \| `TransferFee` \| `OpeningBalanceEquity` | Set exactly when `AccountKind` is not `Wallet`; names the account this leg posts against |

> **Note:** `AccountName` reuses the existing `OutboundType`/`InboundType` values — there is no separate chart of accounts to keep in sync. `TransferFee` (an Expense) and `OpeningBalanceEquity` (Equity) are the only two System Accounts, and neither is tied to a budget category. A check constraint ensures every entry has either a `WalletId` or an `AccountName`, never both.

**Invariant:** for every `LedgerPostingId`, the sum of `Debit` amounts equals the sum of `Credit` amounts. This is guaranteed by construction — every event type below always posts a balanced set of legs — not something a user can violate.

`LedgerPosting` and `LedgerEntry` records are append-only: no update, no delete. Database triggers reject both. Correcting a mistake means creating a new reversing Posting, never editing history — the same immutability already applied to `PeriodVarianceSnapshot` and `CarryOverEntry`.

#### Posting Rules
| Event                                            | Debit                                                    | Credit                                     |
| ------------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------- |
| Wallet opened with money held (or an overpaid card) | Wallet                                                       | Equity (`OpeningBalanceEquity`)                    |
| Credit card opened with an amount owed             | Equity (`OpeningBalanceEquity`)                              | Wallet                                             |
| Inbound Transaction                                | Wallet (`WalletId`)                                          | Income (`InboundType`)                               |
| Outbound Transaction (Fixed/Variable/Discretionary/Financial) | Expense (`OutboundType`)                          | Wallet (`WalletId`)                                    |
| Debt Payment                                       | Expense (`OutboundType.DebtPayment`, amount = `PrincipalPaid + InterestPaid`) | Wallet (`WalletId`)               |
| Transfer                                           | Wallet (`ToWalletId`, `Amount`) + Expense (`TransferFee`, `Fee`, only if `Fee > 0`) | Wallet (`FromWalletId`, `Amount + Fee`) |

> **Note:** Debt Payment posts as a single combined line rather than splitting `PrincipalPaid` from `InterestPaid` — `Loan.Balance` already tracks the principal reduction outside the Ledger, and every existing Report/Dashboard figure already treats `PrincipalPaid + InterestPaid` as one `Amount`. Modeling `Loan` itself as a Liability account is a possible future extension, not part of this design.

#### Wallet Balance
Computed per Wallet from its `NormalBalance` (see [Wallet Type](#wallet-type)):

| NormalBalance | Formula                                              |
| -------------- | ------------------------------------------------------------ |
| Debit          | `Σ Debit LedgerEntry.Amount − Σ Credit LedgerEntry.Amount`      |
| Credit         | `Σ Credit LedgerEntry.Amount − Σ Debit LedgerEntry.Amount` (a positive result represents the amount owed) |

---
### Interaction with Existing Modules
- **Outbound & Inbound Transactions** — every base transaction (Fixed, Variable, Discretionary, Financial, Debt Payment, and all five Inbound types) now carries a `WalletId`. See the updated base structure tables in [Outbound Transactions](outbound-transactions.md) and [Inbound Transactions](inbound-transactions.md).
- **Budget & Periods** — unaffected. Period/Sub-Period tagging (which budget cycle a transaction counts against) and Wallet (which storage the money moved through) are independent — an Outbound Transaction now carries both.
- **Carry-Over Pool** — deliberately **not** wired into the Ledger. A Carry-Over Deposit or a Budget Deployment Withdrawal only moves a number between allocations; no wallet gains or loses money. The one exception is a Financial Outbound Withdrawal, which creates a real `FinancialOut` record — that record posts its own normal Outbound ledger entry as above, but the Carry-Over withdrawal itself still posts nothing to the Ledger.
- **Transaction Corrections** — Inbound, Outbound, Debt Payment, and Transfer records are never edited or deleted in place. Voiding one creates a reversing `LedgerPosting` (`SourceType = "Void"`) rather than mutating or removing the original posting. See [Transaction Corrections](transaction-corrections.md).

> **Note:** The whole app uses one currency, which the user chooses on first launch. No Wallet, Transfer or Ledger record has a currency field. See [System Scope and Limitations](../README.md#system-scope-and-limitations).

---
Back to [Saldo](../../README.md) · [System Requirements & Design](../README.md)
