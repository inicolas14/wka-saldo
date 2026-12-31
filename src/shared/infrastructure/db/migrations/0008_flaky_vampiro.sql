CREATE TABLE `bill` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`provider` text,
	`usual_amount` integer NOT NULL,
	`months_between` integer NOT NULL,
	`due_month` integer,
	`due_day` integer NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	CONSTRAINT "bill_usual_amount_positive" CHECK("bill"."usual_amount" > 0),
	CONSTRAINT "bill_months_between_known" CHECK("bill"."months_between" in (1, 3, 6, 12)),
	CONSTRAINT "bill_due_month_unless_monthly" CHECK(("bill"."due_month" is null) = ("bill"."months_between" = 1)),
	CONSTRAINT "bill_due_month_in_year" CHECK("bill"."due_month" between 1 and 12),
	CONSTRAINT "bill_due_day_in_month" CHECK("bill"."due_day" between 1 and 31),
	CONSTRAINT "bill_is_active_boolean" CHECK("bill"."is_active" in (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `bill_active_name` ON `bill` (`name_key`) WHERE is_active = 1;