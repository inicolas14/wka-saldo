CREATE TABLE `fixed_expense` (
	`outbound_id` integer PRIMARY KEY NOT NULL,
	`bill_id` integer NOT NULL,
	FOREIGN KEY (`outbound_id`) REFERENCES `outbound_transaction`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`bill_id`) REFERENCES `bill`(`id`) ON UPDATE no action ON DELETE no action
);
