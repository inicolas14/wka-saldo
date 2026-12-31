CREATE TABLE `sub_period` (
	`id` integer PRIMARY KEY NOT NULL,
	`budget_period_id` integer NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	FOREIGN KEY (`budget_period_id`) REFERENCES `budget_period`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sub_period_dates_in_order" CHECK("sub_period"."start_date" <= "sub_period"."end_date")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sub_period_budget_period_start` ON `sub_period` (`budget_period_id`,`start_date`);