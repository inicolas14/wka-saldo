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

> **Note:** `RevisionOfId` is a soft reference to another record of the *same* transaction type, the same pattern already used by `Notification.EntityType`/`EntityId` and `LedgerTransaction.SourceType`/`SourceId`.

---
### Voiding Rules
- Voiding is only allowed while the record is not already voided (`IsVoided = false`).
- An Outbound transaction (including Debt Payment) tagged to a **closed** Budget Period or Sub-Period cannot be voided — this is the existing read-only guarantee from [Transaction Tagging](budgets-and-periods.md#transaction-tagging), applied here rather than a new rule. Outbound transactions tagged to an open period, and all Inbound transactions and Transfers (which are never period-tagged), can be voided freely.
- Voiding posts a reversing `LedgerTransaction` — `SourceType = "Void"`, `SourceId` = the Id of the original `LedgerTransaction` being reversed (not the transaction record's own Id, since a single business event may have posted a multi-line entry, e.g. a Transfer with a Fee) — with every leg's `Direction` flipped and the same `Amount`s. This exactly cancels the original posting's effect on every Wallet, Income, and Expense account it touched. See [Ledger](wallets-and-ledger.md#ledger).
- Voiding a Debt Payment additionally reverses its cascade onto the linked Loan: `Balance` is increased by the voided `PrincipalPaid`, `RemainingTerm` is increased by 1, and if the Loan's `IsActive` had been set to `false` as a result of this payment, it is restored to `true`.
- Voided records are never physically deleted, and `IsVoided = true` is permanent — un-voiding is not supported. A mistaken void is corrected by posting a fresh record, not by reversing the reversal.

### Editing = Void + Recreate
- There is no direct "update" operation on a posted transaction. Editing means: void the original (per the rules above), then create a brand-new transaction of the same type with the corrected field values, setting its `RevisionOfId` to the voided original's Id.
- The new record posts its own fresh `LedgerTransaction` exactly as any new transaction would, per the [Posting Rules](wallets-and-ledger.md#posting-rules) — it is not a special case.
- A transaction can be revised multiple times; the chain is reconstructed by following `RevisionOfId` links backward. Only the most recent, non-voided record in a chain is "live" — every predecessor in the chain is voided.
- If the original was blocked from voiding (a closed-period Outbound), it also cannot be edited, for the same reason.

### Impact on Existing Calculations
- Every existing sum over Inbound/Outbound `Amount` — `BudgetAllocation.SpentAmount`, the Dashboard's Cash Flow Summary, Period Summary, and Recent Transactions, and every Report that totals income or spending — excludes records where `IsVoided = true`. A voided record's reversing `LedgerTransaction` already nets its Wallet effect to zero; excluding the voided record itself from these direct-sum calculations keeps categorized/period figures consistent with actual wallet balances.
- Voided records remain queryable in transaction history, Reports, and the [Wallet Statement](reports.md#wallet-statement) for full audit — they are excluded from live totals, not hidden from history.

> **Note:** Un-voiding, editing a `Loan` record itself (as opposed to a `DebtPayment`), and bulk/batch corrections are all out of scope — each void or recreate is a single-transaction operation, and the audit trail only ever grows forward.

---
Back to [Saldo](../../README.md) · [System Requirements & Design](../README.md)
