CREATE TABLE `outbound_transaction` (
	`id` integer PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`name` text,
	`amount` integer NOT NULL,
	`transaction_date` text NOT NULL,
	`wallet_id` integer NOT NULL,
	`budget_period_id` integer,
	`sub_period_id` integer,
	`is_voided` integer DEFAULT false NOT NULL,
	`voided_date` text,
	`void_reason` text,
	`revision_of_id` integer,
	FOREIGN KEY (`wallet_id`) REFERENCES `wallet`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`budget_period_id`) REFERENCES `budget_period`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`sub_period_id`) REFERENCES `sub_period`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`revision_of_id`) REFERENCES `outbound_transaction`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "outbound_transaction_type_known" CHECK("outbound_transaction"."type" in ('Fixed', 'Variable', 'Discretionary', 'Financial')),
	CONSTRAINT "outbound_transaction_amount_positive" CHECK("outbound_transaction"."amount" > 0),
	CONSTRAINT "outbound_transaction_one_period" CHECK(("outbound_transaction"."budget_period_id" is null) <> ("outbound_transaction"."sub_period_id" is null)),
	CONSTRAINT "outbound_transaction_is_voided_boolean" CHECK("outbound_transaction"."is_voided" in (0, 1))
);
--> statement-breakpoint
CREATE TABLE `variable_expense` (
	`outbound_id` integer PRIMARY KEY NOT NULL,
	`merchant` text,
	`is_essential` integer NOT NULL,
	FOREIGN KEY (`outbound_id`) REFERENCES `outbound_transaction`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "variable_expense_is_essential_boolean" CHECK("variable_expense"."is_essential" in (0, 1))
);
