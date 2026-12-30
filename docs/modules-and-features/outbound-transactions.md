# Modules and Features

## Outbound Transactions
Outbound Transactions will cover all possible payables the user may have. These are outgoing transactions that the user has.

### Outbound Transaction Types
These are different templates for Outbound Transactions a user can have. These are not configurable by users and are system-managed. Users can only add data of these types but not manage the structure of these types.

Outbound Transactions are defined by the following types:

| Outbound Type | Description               |
| ------------- | ------------------------- |
| Fixed         | Predictable Monthly Bills |
| Variable      | Essential but fluctuating |
| Discretionary | Lifestyle/Wants           |
| Financial     | Assets/Investments        |
| Debt Payment  | Loan Payments             |

All Outbound Transactions (except Debt Payment) share this base structure:

| Name             | Type          | Description                      |
| ---------------- | ------------- | -------------------------------- |
| Id               | int           | Unique Identifier                |
| Name             | string        | Display Name                     |
| Amount           | decimal       | Total Cash out                   |
| TransactionDate  | date          | When the money left the account  |
| Type             | OutboundType  | Category for Reporting           |
| WalletId         | int           | The Wallet the money left        |
| IsVoided        | bool          | Whether this record has been voided; defaults to false |
| VoidedDate      | datetime      | When it was voided; null while IsVoided = false |
| VoidReason      | string        | Optional user-supplied note explaining the correction |
| RevisionOfId    | int           | Id of the voided transaction this one revises; null for an original entry |

> **Note:** `Debt Payment` does not inherit this base structure. It is a specialized transaction linked directly to a Loan record. Its display name and amount are derived from the associated Loan.

---
#### Loans
Loans will be a configurable Outbound Transaction that will automatically deduct from the user's Total Budget at a given timeframe.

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
// r = MonthlyRate -> the periodic (monthly) interest rate, e.g. annual rate / 12 // n = TotalTerm -> the total number of monthly payments (loan term in months)
```

`Loans` will have the following class structure:

| Name           | Type         | Description                                                                                                                                   |
| -------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Id             | int          | Unique Identifier                                                                                                                             |
| LoanName       | string       | Name (e.g. "BPI Personal Loan")                                                                                                               |
| Lender         | string       | Financial Institution (e.g. "BPI")                                                                                                            |
| Principal      | decimal      | Original amount borrowed                                                                                                                      |
| Balance        | decimal      | Current remaining debt — reduced by PrincipalPaid on each recorded DebtPayment                                                                |
| MonthlyRate    | decimal      | Interest rate per month (e.g., 0.0359m)                                                                                                       |
| TotalTerm      | int          | Original duration in months                                                                                                                   |
| Type           | InterestType | Type of interest                                                                                                                              |
| MonthlyPayment | decimal      | Calculated Field                                                                                                                              |
| StartDate      | date         | Date the loan was released/disbursed                                                                                                          |
| RemainingTerm  | int          | Number of monthly payments still outstanding — decremented by 1 after each recorded DebtPayment                                               |
| DayDue         | int          | Recurring day of the month the payment is due (1–28 for universal compatibility; 29–31 mapped to last day of month when the month is shorter) |
| IsActive       | bool         | Indicates whether the loan is still being paid; set to false when fully settled                                                               |

When `DayDue` is set to 29, 30, or 31, the effective due date for a given month is resolved as follows:

| DayDue | Feb (non-leap) | Feb (leap) | Apr / Jun / Sep / Nov | All other months |
| ------ | -------------- | ---------- | --------------------- | ---------------- |
| 29     | 28             | 29         | 29                    | 29               |
| 30     | 28             | 29         | 30                    | 30               |
| 31     | 28             | 29         | 30 (last day)         | 31               |

#### Debt Payment
Debt Payment is a single payment event linked to one of your ongoing loans. It does not inherit the standard outbound base fields. Its display identity is derived from the associated Loan (via the Loan's Id), and its Amount for budget tracking purposes equals `PrincipalPaid + InterestPaid`.

Debt Payment will have the following class structure:

| Name            | Type     | Description                                  |
| --------------- | -------- | -------------------------------------------- |
| Id              | int      | Unique Identifier                            |
| TransactionDate | date     | When the payment was made                    |
| LoanId          | int      | Which Loan this payment is for               |
| PrincipalPaid   | decimal  | Amount reducing the loan Balance             |
| InterestPaid    | decimal  | Amount paid as interest to the lender        |
| InstallmentNo   | int      | Which month this represents (e.g., "3 of 9") |
| WalletId        | int      | The Wallet the payment left                  |
| IsVoided        | bool     | Whether this record has been voided; defaults to false |
| VoidedDate      | datetime | When it was voided; null while IsVoided = false |
| VoidReason      | string   | Optional user-supplied note explaining the correction |
| RevisionOfId    | int      | Id of the voided transaction this one revises; null for an original entry |
> **Notes:** Upon saving a `Debt Payment` the following events will happen:
>- The linked Loan's `Balance` is reduced by `PrincipalPaid`. 
>- The linked Loan's `RemainingTerm` is decremented by 1. 
>- The linked Loan's `RemainingTerm` is decremented by 1.

#### Fixed Expenses
Fixed Expenses are **Bills, Rent, and/or Subscriptions** that occur every month.

Fixed Expenses will have the following class structure:

| Name     | Type   | Description                                                                                                                |
| -------- | ------ | -------------------------------------------------------------------------------------------------------------------------- |
| Provider | string | Service Name (e.g., "Meralco", "PLDT")                                                                                     |
| DayDue   | int    | Recurring day of the month (1–28 for universal compatibility; 29–31 mapped to last day of month when the month is shorter) |

> **Note:** The DayDue 29–31 resolution table defined in the Loans section applies equally to Fixed Expenses.

#### Variable Expenses
Variable Expenses are transactions that occur regularly but the amount changes every time, such as **Groceries, Transportation, and/or Dining/Food Delivery**.

Variable Expenses will have the following class structure:

| Name        | Type   | Description                                          |
| ----------- | ------ | ---------------------------------------------------- |
| Merchant    | string | Where the user bought it (e.g., "SM", "Supermarket") |
| IsEssential | bool   | Used for "Needs vs Wants" analysis                   |

#### Discretionary Expenses
Discretionary transactions are spending that satisfies the user's **wants**, such as **Shopping, Leisure, Entertainment, and Personal Care**.

Discretionary Expenses will have the following class structure:

| Name     | Type   | Description                             |
| -------- | ------ | --------------------------------------- |
| Occasion | string | Optional tag (e.g., "Holiday", "Treat") |

#### Financial Out
Financial Out are transactions out from the budget that are not technically spending because they build the user's net worth. They include **Savings, Emergency Fund, and Investments**.

Financial Out could have the following asset types:

| AssetType |
| --------- |
| Savings   |
| Stocks    |
| Crypto    |
| REITs     |
| Insurance |
Financial Out will have the following class structure:

| Name          | Type      | Description                            |
| ------------- | --------- | -------------------------------------- |
| TargetAsset   | string    | Where it went (e.g., "Emergency Fund") |
| AssetCategory | AssetType | Specific type of investment/saving     |


---
Back to [Saldo](../../README.md) · [System Requirements & Design](../README.md)
