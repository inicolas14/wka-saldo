# Saldo

An offline, single-user app that records where the user's money lives, how it moves, and how it compares to a budget.

## Language

### Money storage

**Wallet**:
A place the user's money lives or a card they owe money on, such as cash on hand, a bank account, an e-wallet or a credit card.
_Avoid_: Account, fund

**Archived Wallet**:
A Wallet with a zero balance that the user has put away. It takes no new money movements, keeps its full history, and can be viewed or restored at any time.
_Avoid_: Deleted, closed or inactive wallet

**Opening Balance**:
What a Wallet already held, or what was already owed on it, when the user added it to Saldo.
_Avoid_: Initial balance, starting funds

### Money movement

**Transaction**:
A record of money entering or leaving the user's holdings, either Inbound or Outbound.
_Avoid_: Using it for a Transfer, a Posting or a database transaction

**Transfer**:
A movement of money between two of the user's own Wallets. It is neither income nor spending, so it is not a Transaction.

**Transfer Fee**:
The cost of making a Transfer, paid by the source Wallet on top of the amount sent.

### Ledger

**Ledger**:
The append-only record of every movement of money, from which all Wallet balances are computed.
_Avoid_: History, log

**Posting**:
One balanced journal record in the Ledger, made of two or more Ledger Entries whose debits equal their credits.
_Avoid_: Ledger transaction, journal entry

**Ledger Entry**:
A single debit or credit leg of a Posting, made against one Wallet or one named account.
_Avoid_: Using it for the whole Posting

**System Account**:
A named account that is neither a Wallet nor a budget or income category. There are two: Transfer Fee and Opening Balance Equity.

### Spending

**Fixed Expense**:
One payment of a Bill.
_Avoid_: Using it for the Bill itself

**Bill**:
A regular commitment the user pays again and again, such as rent, electricity or a subscription.
_Avoid_: Recurring expense, Fixed Expense

**Stopped Bill**:
A Bill the user no longer pays. It takes no new payments, keeps its history, and can be started again at any time.
_Avoid_: Cancelled, archived or inactive bill

**Variable Expense**:
Spending that is a regular part of life but changes in amount, such as groceries, transport or usual meals out. Each one is either essential or not.

**Discretionary Expense**:
Spending on an occasional want, such as shopping, a concert or a treat.
_Avoid_: Non-essential Variable Expense

**Financial Out**:
Money put into savings, investments or another asset that is not one of the user's Wallets. When the destination is a Wallet, it is a Transfer.
_Avoid_: Savings transfer

**Loan**:
Money the user borrowed and pays back in monthly payments. It is not a Wallet, and what is owed on a credit card is not a Loan.

**Debt Payment**:
One payment toward a Loan, made of principal and interest.
_Avoid_: Paying off a credit card, which is a Transfer

**Installment**:
A Debt Payment that counts as one of the Loan's agreed monthly payments.

**Extra Payment**:
A Debt Payment made on top of the Installments. It lowers what is owed but not the number of payments left.
_Avoid_: Advance payment, overpayment

**Settled Loan**:
A Loan with nothing left to pay.
_Avoid_: Closed, inactive or archived loan

### Budgeting time

**Budget Period**:
One calendar month that the user budgets, and that spending is counted against.
_Avoid_: Budget, cycle, master period

**Split**:
How a Budget Period is divided: not at all, into weeks, into days, or into blocks of a few days whose length the user picks.
_Avoid_: Frequency

**Sub-Period**:
One block of a split Budget Period: a week, a day, or a few days. Blocks are counted from the 1st, so the last one can be shorter.
_Avoid_: Calendar week, child period

**Closed Budget Period**:
A Budget Period that permanently takes no more spending. Until then it is open, and more than one can be open at once.
_Avoid_: Locked, archived or inactive period

**Late-Entry Days**:
The first three days after a Budget Period's month ends, while it is still open for spending the user has not recorded yet.
_Avoid_: Grace period

**Tag**:
The link from an Outbound Transaction to the one Budget Period or Sub-Period it is counted against, whatever its date.
_Avoid_: Category, label
