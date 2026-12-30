CREATE TABLE `ledger_entry` (
	`id` integer PRIMARY KEY NOT NULL,
	`posting_id` integer NOT NULL,
	`direction` text NOT NULL,
	`amount` integer NOT NULL,
	`account_kind` text NOT NULL,
	`wallet_id` integer,
	`account_name` text,
	FOREIGN KEY (`posting_id`) REFERENCES `ledger_posting`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`wallet_id`) REFERENCES `wallet`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "ledger_entry_direction_known" CHECK("ledger_entry"."direction" in ('Debit', 'Credit')),
	CONSTRAINT "ledger_entry_amount_positive" CHECK("ledger_entry"."amount" > 0),
	CONSTRAINT "ledger_entry_account_kind_known" CHECK("ledger_entry"."account_kind" in ('Wallet', 'Income', 'Expense', 'Equity')),
	CONSTRAINT "ledger_entry_account_name_known" CHECK("ledger_entry"."account_name" in ('Fixed', 'Variable', 'Discretionary', 'Financial', 'DebtPayment', 'Employment', 'Freelance', 'Passive', 'Liquidation', 'Windfall', 'TransferFee', 'OpeningBalanceEquity')),
	CONSTRAINT "ledger_entry_wallet_or_account_name" CHECK(("ledger_entry"."wallet_id" is null) <> ("ledger_entry"."account_name" is null)),
	CONSTRAINT "ledger_entry_wallet_kind" CHECK(("ledger_entry"."account_kind" = 'Wallet') = ("ledger_entry"."wallet_id" is not null))
);
--> statement-breakpoint
CREATE INDEX `ledger_entry_wallet` ON `ledger_entry` (`wallet_id`);--> statement-breakpoint
CREATE TABLE `ledger_posting` (
	`id` integer PRIMARY KEY NOT NULL,
	`transaction_date` text NOT NULL,
	`source_type` text NOT NULL,
	`source_id` integer NOT NULL,
	`remarks` text,
	`created_date` text NOT NULL,
	CONSTRAINT "ledger_posting_source_type_known" CHECK("ledger_posting"."source_type" in ('Inbound', 'Outbound', 'DebtPayment', 'Transfer', 'WalletOpening', 'Void'))
);
--> statement-breakpoint
CREATE TABLE `wallet` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`wallet_type` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	CONSTRAINT "wallet_type_known" CHECK("wallet"."wallet_type" in ('Cash', 'BankAccount', 'EWallet', 'Other', 'CreditCard')),
	CONSTRAINT "wallet_is_active_boolean" CHECK("wallet"."is_active" in (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `wallet_active_name` ON `wallet` (`name_key`) WHERE is_active = 1;