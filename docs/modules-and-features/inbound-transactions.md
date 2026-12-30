# Modules and Features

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

All Inbound Transactions share this base structure:

| Name            | Type        | Description                        |
| --------------- | ----------- | ---------------------------------- |
| Id              | int         | Unique Identifier                  |
| Name            | string      | Display Name                       |
| Amount          | decimal     | Total cash received                |
| TransactionDate | datetime    | When the money entered the account |
| Type            | InboundType | Category for reporting             |
| WalletId        | int         | The Wallet the money entered       |
| IsVoided        | bool        | Whether this record has been voided; defaults to false |
| VoidedDate      | datetime    | When it was voided; null while IsVoided = false |
| VoidReason      | string      | Optional user-supplied note explaining the correction |
| RevisionOfId    | int         | Id of the voided transaction this one revises; null for an original entry |

---
#### Employment
Employment covers all income streams tied to formal employer-employee relationships. This includes regular pay, bonuses, 13th month pay, and allowances.

Employment could have different income `sub-types` and are defined as follows:

| Employment Sub-type | Description                                                 |
| ------------------- | ----------------------------------------------------------- |
| Regular Pay         | Standard periodic salary or wage                            |
| Bonus               | Performance-based or discretionary additional pay           |
| Thirteenth Month    | Mandatory annual benefit (1/2 of basic salary)              |
| Allowance           | Non-wage benefits such as transportation or meal allowances |

Employment wages or salaries are paid at different timeframes. The supported timeframes are defined as follows as `Pay Periods`:

| Pay Period  | Description                              |
| ----------- | ---------------------------------------- |
| Weekly      | Paid every week                          |
| SemiMonthly | Paid twice a month (e.g., 15th and 30th) |
| Monthly     | Paid once a month                        |
Employment Income Transactions are defined by the following class structure:

| Name      | Type              | Description                                               |
| --------- | ----------------- | --------------------------------------------------------- |
| Employer  | string            | Name of Company or Employer                               |
| PayPeriod | PayPeriod         | Frequency of the pay cycle                                |
| SubType   | EmploymentSubType | Specific classification of the employment income          |
| IsGross   | bool              | Whether the amount is before tax and mandatory deductions |

#### Freelance
Freelance covers project-based or contract work paid by a client outside of formal employment. Amounts are typically variable and not tied to a fixed schedule.

Freelance Income Transactions are defined by the following class structure:

| Name        | Type   | Description                                                           |
| ----------- | ------ | --------------------------------------------------------------------- |
| Client      | string | Name of the individual or company who paid                            |
| ProjectName | string | Label for the work performed (e.g., "Logo Design", "API Integration") |
| IsRetainer  | bool   | Whether this is a recurring fixed arrangement with the client         |

#### Passive
Passive Income covers money earned from assets that the user already owns, requiring no active effort. This is the inbound counterpart of Financial Out.

Passive Income Transactions are defined by the following class structure:

| Name          | Type      | Description                                                                    |
| ------------- | --------- | ------------------------------------------------------------------------------ |
| SourceAsset   | string    | The specific asset that generated the income (e.g., "FMETF", "Rental Unit A") |
| AssetCategory | AssetType | Type of asset using the shared AssetType enum                                  |

> **Note:** `SourceAsset` is a free-text field. The system does not validate that the referenced asset was previously funded via a Financial outbound transaction.

#### Liquidation
Liquidation covers income from selling or withdrawing a previously owned asset. Unlike Passive, this reduces the user's asset holdings.

Liquidation Income Transactions are defined by the following class structure:

| Name          | Type      | Description                                                          |
| ------------- | --------- | -------------------------------------------------------------------- |
| AssetSold     | string    | Name or label of the asset that was sold or withdrawn                |
| AssetCategory | AssetType | Type of asset using the shared AssetType enum                        |
| CostBasis     | decimal   | The original amount paid for the asset, used to compute gain or loss |

#### Windfall
Windfall covers one-time, unplanned income that does not fit any recurring income category.

Various Windfall Income Transactions could have come from different sources. The transaction sources are defined as follows:

| Windfall Source | Description                                              |
| --------------- | -------------------------------------------------------- |
| Gift            | Money received as a personal gift                        |
| Refund          | Tax refund, merchant refund, or government reimbursement |
| Prize           | Winnings from a raffle, contest, or game                 |
| Inheritance     | Money or assets received from an estate                  |
| Other           | Any windfall income that does not fit the above          |

Windfall Income Transactions are defined by the following class structure:

| Name    | Type           | Description                                                              |
| ------- | -------------- | ------------------------------------------------------------------------ |
| Source  | WindfallSource | Classification of where the windfall came from                           |
| Remarks | string         | Optional free-text note for additional context (e.g., "BIR 2024 refund") |

---
Back to [Saldo](../../README.md) · [System Requirements & Design](../README.md)