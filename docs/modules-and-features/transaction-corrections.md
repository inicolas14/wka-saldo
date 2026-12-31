# Modules and Features

## Transaction Corrections
Every record that moves money — Inbound Transactions, Outbound Transactions (including Debt Payment), and Transfers — is immutable once posted, mirroring the Ledger's own append-only design. There is no in-place edit. Instead, every correction is expressed as two explicit steps: **Void** the original, then optionally **Recreate** a corrected replacement. A pure deletion is a Void with no replacement.

### Void Fields
The following fields are added to every transaction type covered by this doc: the shared Outbound base structure, `DebtPayment` (which doesn't inherit that base), the shared Inbound base structure, and `Transfer`.

| Name         | Type     | Description                                                                                            |
| ------------ | -------- | -------------------------------------------------------------------------------------------------------- |
| IsVoided     | bool     | Whether this record has been voided; defaults to `false`                                                    |
| VoidedDate   | datetime | When it was voided; null while `IsVoided = false`                                                              |
| VoidReason   | string   | Optional user-supplied note explaining the correction                                                            |
| RevisionOfId | int      | Set only when this record was created to replace a voided one — the Id of the transaction it revises. Null for an original, unedited entry |

> **Note:** `RevisionOfId` is a soft reference to another record of the *same* transaction type, the same pattern already used by `Notification.EntityType`/`EntityId` and `LedgerPosting.SourceType`/`SourceId`.

---
### Voiding Rules
- Voiding is only allowed while the record is not already voided (`IsVoided = false`).
- An Outbound transaction (including Debt Payment) tagged to a **closed** Budget Period or Sub-Period cannot be voided — this is the existing read-only guarantee from [Transaction Tagging](budgets-and-periods.md#transaction-tagging), applied here rather than a new rule. Outbound transactions tagged to an open period, and all Inbound transactions and Transfers (which are never period-tagged), can be voided subject to the two Wallet rules below.
- A void is blocked if it would take a Wallet that cannot go negative below zero, for example voiding income that has already been spent. The message names the Wallet and the shortfall. See [Wallet](wallets-and-ledger.md#wallet).
- A void is blocked while any Wallet it affects is archived. The message offers to restore the Wallet first.
- Voiding creates a reversing `LedgerPosting` — `SourceType = "Void"`, `SourceId` = the Id of the original `LedgerPosting` being reversed (not the transaction record's own Id, since a single business event may have posted a multi-line entry, e.g. a Transfer with a Fee) — with every leg's `Direction` flipped and the same `Amount`s. This exactly cancels the original posting's effect on every Wallet, Income, and Expense account it touched. See [Ledger](wallets-and-ledger.md#ledger).
- Voiding a Debt Payment needs no extra step on the linked Loan. Its `Balance`, `RemainingTerm` and `IsActive` are computed from non-voided Debt Payments, so what is owed rises again and a Settled Loan becomes active. The same goes for a Fixed Expense: its Bill shows as unpaid again.
- Voided records are never physically deleted, and `IsVoided = true` is permanent — un-voiding is not supported. A mistaken void is corrected by posting a fresh record, not by reversing the reversal.

### Editing = Void + Recreate
- There is no direct "update" operation on a posted transaction. Editing means: void the original (per the rules above), then create a brand-new transaction of the same type with the corrected field values, setting its `RevisionOfId` to the voided original's Id.
- The new record creates its own fresh `LedgerPosting` exactly as any new transaction would, per the [Posting Rules](wallets-and-ledger.md#posting-rules) — it is not a special case.
- A transaction can be revised multiple times; the chain is reconstructed by following `RevisionOfId` links backward. Only the most recent, non-voided record in a chain is "live" — every predecessor in the chain is voided.
- If the original was blocked from voiding (a closed-period Outbound), it also cannot be edited, for the same reason.
- The no-negative rule is checked once, on the combined result of the void and the new record. Lowering a partly spent income from 5,000 to 4,500 is allowed if the Wallet still ends at zero or more.

### Correcting an Opening Balance
A Wallet's opening balance is not a transaction record, so it has no void fields. It is corrected in the Ledger alone: a `Void` Posting reverses the current opening Posting, then a new `WalletOpening` Posting records the right amount, or none if the right amount is zero. The archived-Wallet and no-negative rules above apply.

### Impact on Existing Calculations
- Every existing sum over Inbound/Outbound `Amount` — `BudgetAllocation.SpentAmount`, the Dashboard's Cash Flow Summary, Period Summary, and Recent Transactions, and every Report that totals income or spending — excludes records where `IsVoided = true`. A voided record's reversing `LedgerPosting` already nets its Wallet effect to zero; excluding the voided record itself from these direct-sum calculations keeps categorized/period figures consistent with actual wallet balances.
- Voided records remain queryable in transaction history, Reports, and the [Wallet Statement](reports.md#wallet-statement) for full audit — they are excluded from live totals, not hidden from history.

> **Note:** `Loan` and `Bill` records move no money, so they are edited directly and are outside these rules. Un-voiding and bulk/batch corrections are out of scope — each void or recreate is a single-transaction operation, and the audit trail only ever grows forward.

---
Back to [Saldo](../../README.md) · [System Requirements & Design](../README.md)
