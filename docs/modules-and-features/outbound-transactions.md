# Modules and Features

## Outbound Transactions
Outbound Transactions will cover all possible payables the user may have. These are outgoing transactions that the user has.

Terms used here are defined in the [Glossary](../../GLOSSARY.md).

### Outbound Transaction Types
These are different templates for Outbound Transactions a user can have. These are not configurable by users and are system-managed. Users can only add data of these types but not manage the structure of these types.

Outbound Transactions are defined by the following types:

| Outbound Type | Description               |
| ------------- | ------------------------- |
| Fixed         | Payments of a Bill        |
| Variable      | Regular but fluctuating   |
| Discretionary | Occasional wants          |
| Financial     | Assets/Investments        |
| Debt Payment  | Loan Payments             |

All Outbound Transactions (except Debt Payment) share this base structure:

| Name             | Type          | Description                      |
| ---------------- | ------------- | -------------------------------- |
| Id               | int           | Unique Identifier                |
| Name             | string        | Display Name. Entered by the user for Variable and Discretionary. A Fixed Expense shows its Bill's name and a Financial Out shows its `TargetAsset` |
| Amount           | decimal       | Total Cash out                   |
| TransactionDate  | date          | When the money left the account  |
| Type             | OutboundType  | Category for Reporting           |
| WalletId         | int           | The Wallet the money left        |
| BudgetPeriodId   | int           | The Budget Period it is tagged to. Null when it is tagged to a Sub-Period |
| SubPeriodId      | int           | The Sub-Period it is tagged to. Null when it is tagged to a whole Budget Period |
| IsVoided        | bool          | Whether this record has been voided; defaults to false |
| VoidedDate      | datetime      | When it was voided; null while IsVoided = false |
| VoidReason      | string        | Optional user-supplied note explaining the correction |
| RevisionOfId    | int           | Id of the voided transaction this one revises; null for an original entry |

> **Constraint:** Exactly one of `BudgetPeriodId` and `SubPeriodId` is set, on these transactions and on Debt Payments. See [Transaction Tagging](budgets-and-periods.md#transaction-tagging).

> **Note:** `Debt Payment` does not inherit this base structure. It is a specialized transaction linked directly to a Loan record. Its display name and amount are derived from the associated Loan.

### Recording Rules
These apply to every Outbound Transaction, including Debt Payments.

- **Date:** `TransactionDate` cannot be in the future. Bills and Loans show what is coming up.
- **Wallet:** any active Wallet can be used, including a credit card. The rule that other Wallets never go below zero applies. See [Wallet](wallets-and-ledger.md#wallet).
- **Budget Period:** at least one open Budget Period is needed. Without one, the form explains this and offers to create it. If the chosen period closes while the form is open, saving is refused and the user picks another.
- **Saving:** there is no review step. The form shows what the Wallet will have left, and warns when the date is outside the chosen period. A saved transaction is read-only and can only be corrected as described in [Transaction Corrections](transaction-corrections.md).

### Choosing the Type
- **Variable or Discretionary:** the difference is how regular the spending is, not how necessary. Variable is a regular part of life whose amount changes, and `IsEssential` separates needs from wants within it. Discretionary is an occasional want. A usual lunch out is Variable; a birthday dinner is Discretionary.
- **Financial Out or Transfer:** money sent to one of the user's own Wallets is always a [Transfer](wallets-and-ledger.md#transfer). It is a Financial Out only when the destination is not tracked as a Wallet. Recording it as a Financial Out would remove the money from the user's net worth. Money moved between Wallets therefore never counts toward the Financial allocation.
- **Fixed or Variable:** a Fixed Expense always belongs to a Bill, which has a schedule. An irregular cost with no schedule is a Variable Expense.

---
#### Loans
A Loan is money the user borrowed and pays back in monthly payments. Adding or changing a Loan moves no money and posts nothing to the Ledger; only its Debt Payments do.

Loans have two interest types to cover how different lending institutions calculate their monthly bills:

| InterestType    |
| --------------- |
| AddOn           |
| ReducingBalance |

``` csharp
// Calculation for Add-On Interest
MonthlyPayment = (Principal / TotalTerm) + (Principal × MonthlyRate);

// Calculation for Reducing Balance Interest
decimal factor = (decimal)Math.Pow((double)(1 + r), n);
MonthlyPayment = Principal * (r * factor) / (factor - 1);
// r = MonthlyRate -> the periodic (monthly) interest rate, e.g. annual rate / 12
// n = TotalTerm -> the total number of monthly payments (loan term in months)

// With no interest, both types use
MonthlyPayment = Principal / TotalTerm;
```

`Loans` will have the following class structure:

| Name               | Type         | Description |
| ------------------ | ------------ | ----------- |
| Id                 | int          | Unique Identifier |
| LoanName           | string       | Name (e.g. "BPI Personal Loan") |
| Lender             | string       | Optional financial institution (e.g. "BPI") |
| Principal          | decimal      | Original amount borrowed |
| InterestRate       | decimal      | The rate exactly as the user typed it, such as 1.5 or 18 percent. Zero is allowed |
| RateUnit           | RateUnit     | Whether `InterestRate` is per `Month` or per `Year` |
| TotalTerm          | int          | Original duration in months |
| Type               | InterestType | Type of interest |
| CustomPayment      | decimal      | The lender's monthly payment, when the user replaced the calculated one. Null otherwise |
| StartDate          | date         | Date the loan was released/disbursed. Cannot be in the future |
| DayDue             | int          | Recurring day of the month the payment is due, 1–31 |
| StartingInstallments | int        | How many monthly payments were already made when the Loan was added. Defaults to 0 |
| StartingBalance    | decimal      | The principal still owed when the Loan was added. Defaults to `Principal` |
| MonthlyRate        | decimal      | Calculated — `InterestRate`, divided by 12 when it is per year |
| MonthlyPayment     | decimal      | Calculated — `CustomPayment` when set, otherwise the formula above |
| Balance            | decimal      | Calculated — `StartingBalance` minus the `PrincipalPaid` of all its non-voided Debt Payments |
| RemainingTerm      | int          | Calculated — `TotalTerm` minus `StartingInstallments` minus its non-voided Installments; never below 0 |
| IsActive           | bool         | Calculated — true while `Balance` is above zero. A Loan with nothing left to pay is a Settled Loan |

> **Note:** Calculated fields are never stored, so voiding a Debt Payment corrects the Loan with no extra step.

**Rules**
- **Added partway:** a Loan the user is already paying needs no past payments entered. The user gives the number of payments already made, and the principal still owed is filled in from it. The user can correct that figure. The form says it excludes future interest, because some lenders include it in their balance.

``` csharp
// Principal still owed after k payments
AddOn, or no interest:  Principal - (Principal / TotalTerm) * k;
ReducingBalance:        Principal * (Pow(1 + r, n) - Pow(1 + r, k)) / (Pow(1 + r, n) - 1);
```

- **Monthly payment:** the calculated amount can be replaced with the lender's own figure. The replacement stays, even when other details change, until the user goes back to the calculated amount.
- **Names:** no two unsettled Loans can share a name, ignoring case. This is checked when a Loan is added or edited.
- **Editing:** every field can be edited at any time, unless the change contradicts recorded payments: `StartingBalance` cannot be lower than the principal already paid through Debt Payments, and `TotalTerm` cannot be lower than the payments already made. Past Debt Payments keep their amounts. This also covers a restructured or forgiven Loan.
- **Settled Loans** take no more payments and are listed separately. A Loan becomes active again when an edit or a voided payment leaves money owed.
- **Deleting:** only a Loan that never had a Debt Payment can be deleted. A voided payment counts.

When `DayDue` is set to 29, 30, or 31, the effective due date for a given month is resolved as follows. The same table applies to Bills:

| DayDue | Feb (non-leap) | Feb (leap) | Apr / Jun / Sep / Nov | All other months |
| ------ | -------------- | ---------- | --------------------- | ---------------- |
| 29     | 28             | 29         | 29                    | 29               |
| 30     | 28             | 29         | 30                    | 30               |
| 31     | 28             | 29         | 30 (last day)         | 31               |

#### Debt Payment
A Debt Payment is a single payment toward one of the user's Loans. It does not inherit the standard outbound base fields. It shows its Loan's name, and its Amount for budget tracking purposes equals `PrincipalPaid + InterestPaid`.

Debt Payment will have the following class structure:

| Name            | Type     | Description                                  |
| --------------- | -------- | -------------------------------------------- |
| Id              | int      | Unique Identifier                            |
| TransactionDate | date     | When the payment was made                    |
| LoanId          | int      | Which Loan this payment is for               |
| PrincipalPaid   | decimal  | Amount reducing the loan Balance             |
| InterestPaid    | decimal  | Interest and charges paid to the lender, including late fees |
| IsExtra         | bool     | Whether this is an Extra Payment rather than an Installment; defaults to false |
| InstallmentNo   | int      | Calculated — which monthly payment this is (e.g., "3 of 9"). Null for an Extra Payment |
| WalletId        | int      | The Wallet the payment left                  |
| BudgetPeriodId  | int      | The Budget Period it is tagged to. Null when it is tagged to a Sub-Period |
| SubPeriodId     | int      | The Sub-Period it is tagged to. Null when it is tagged to a whole Budget Period |
| IsVoided        | bool     | Whether this record has been voided; defaults to false |
| VoidedDate      | datetime | When it was voided; null while IsVoided = false |
| VoidReason      | string   | Optional user-supplied note explaining the correction |
| RevisionOfId    | int      | Id of the voided transaction this one revises; null for an original entry |

**Rules**
- **Suggested amounts:** the form fills in both parts, and the user can edit either.
  - `InterestPaid` is `Balance × MonthlyRate` for `ReducingBalance`, and `Principal × MonthlyRate` for `AddOn`.
  - `PrincipalPaid` is the rest of `MonthlyPayment`, but never more than `Balance`. When one payment remains it is the whole `Balance`, so that rounding never leaves a few cents owed.
- **Limits:** `PrincipalPaid` cannot be more than `Balance`. Either part can be zero, but not both.
- **Date:** it cannot be before the Loan's `StartDate`.
- **Installments:** `InstallmentNo` is `StartingInstallments` plus the payment's position among the Loan's non-voided Installments, by date and then Id. A late entry can therefore renumber later ones.
- **Extra Payments** lower `Balance` but not `RemainingTerm`, and do not count as paying that month's Installment.
- **Paid month:** an Installment counts for the month of its `TransactionDate`.

#### Bills
A Bill is a regular commitment the user pays again and again, such as **Rent, Electricity, or a Subscription**. It is the source of due-date reminders. Adding or changing a Bill moves no money.

| Name        | Type   | Description |
| ----------- | ------ | ----------- |
| Id          | int    | Unique Identifier |
| Name        | string | Display Name (e.g., "Electricity") |
| Provider    | string | Optional Service Name (e.g., "Meralco", "PLDT") |
| UsualAmount | decimal | What the user normally pays; above zero |
| RepeatEvery | int    | Months between due dates: 1, 3, 6 or 12 |
| DueMonth    | int    | A calendar month (1–12) it is due in. Null when `RepeatEvery` is 1 |
| DayDue      | int    | Day of the month it is due, 1–31, resolved with the table under [Loans](#loans) |
| IsActive    | bool   | False for a Stopped Bill |

**Rules**
- **Due months:** a monthly Bill is due every month. Any other Bill is due in `DueMonth` and every `RepeatEvery` months from it.
- **Usual amount:** it fills in the payment form. Paying a different amount does not change it.
- **Names:** no two active Bills can share a name, ignoring case. A rename also shows on past payments.
- **Stopping:** a Stopped Bill has no reminders and takes no new payments, but keeps its history. It can be started again at any time. If an active Bill has taken its name, the user enters a new name first.
- **Deleting:** only a Bill that never had a payment can be deleted. A voided payment counts.

**Which due month a payment covers**
- A payment covers the due month closest to the month of its `TransactionDate`. When two are equally close, it covers the earlier one, so an upcoming reminder is never silenced by mistake.
- For a monthly Bill this is always the month it was paid in. Rent due January 2 but paid on December 30 counts for December.
- For a Bill due every March 15, payments on February 25 and April 2 both count for March.
- A Bill can be paid more than once for the same due month. The form notes that it is already paid.

#### Fixed Expenses
A Fixed Expense is one payment of a Bill.

Fixed Expenses will have the following class structure:

| Name   | Type | Description                      |
| ------ | ---- | -------------------------------- |
| BillId | int  | The Bill this payment is for     |

#### Variable Expenses
Variable Expenses are transactions that occur regularly but the amount changes every time, such as **Groceries, Transportation, and/or usual meals out**.

Variable Expenses will have the following class structure:

| Name        | Type   | Description                                          |
| ----------- | ------ | ---------------------------------------------------- |
| Merchant    | string | Optional; where the user bought it (e.g., "SM", "Supermarket") |
| IsEssential | bool   | Used for "Needs vs Wants" analysis; defaults to true |

#### Discretionary Expenses
Discretionary transactions are spending on the user's occasional **wants**, such as **Shopping, Leisure, Entertainment, and Personal Care**.

Discretionary Expenses will have the following class structure:

| Name     | Type   | Description                             |
| -------- | ------ | --------------------------------------- |
| Occasion | string | Optional tag (e.g., "Holiday", "Treat") |

#### Financial Out
Financial Out are transactions out from the budget that are not technically spending because they build the user's net worth. They include **Savings, Emergency Fund, and Investments** held outside the user's Wallets.

Financial Out could have the following asset types:

| AssetType |
| --------- |
| Savings   |
| Stocks    |
| Crypto    |
| REITs     |
| Insurance |
| Other     |

Financial Out will have the following class structure:

| Name          | Type      | Description                            |
| ------------- | --------- | -------------------------------------- |
| TargetAsset   | string    | Where it went (e.g., "Emergency Fund"). Required, and used as the transaction's name |
| AssetCategory | AssetType | Specific type of investment/saving. Required |


---
Back to [Saldo](../../README.md) · [System Requirements & Design](../README.md)
