CREATE TABLE `discretionary_expense` (
	`outbound_id` integer PRIMARY KEY NOT NULL,
	`occasion` text,
	FOREIGN KEY (`outbound_id`) REFERENCES `outbound_transaction`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `financial_out` (
	`outbound_id` integer PRIMARY KEY NOT NULL,
	`target_asset` text NOT NULL,
	`asset_type` text NOT NULL,
	FOREIGN KEY (`outbound_id`) REFERENCES `outbound_transaction`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "financial_out_asset_type_known" CHECK("financial_out"."asset_type" in ('Savings', 'Stocks', 'Crypto', 'REITs', 'Insurance', 'Other'))
);
