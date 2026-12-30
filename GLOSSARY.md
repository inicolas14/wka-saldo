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
