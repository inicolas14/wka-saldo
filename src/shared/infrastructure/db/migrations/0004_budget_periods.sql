CREATE TABLE `budget_period` (
	`id` integer PRIMARY KEY NOT NULL,
	`month` integer NOT NULL,
	`year` integer NOT NULL,
	`split` text NOT NULL,
	`split_length` integer,
	`use_split_next_month` integer DEFAULT false NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	`is_closed` integer DEFAULT false NOT NULL,
	`closed_date` text,
	CONSTRAINT "budget_period_month_in_year" CHECK("budget_period"."month" between 1 and 12),
	CONSTRAINT "budget_period_split_known" CHECK("budget_period"."split" in ('Whole', 'Weekly', 'Daily', 'EveryFewDays')),
	CONSTRAINT "budget_period_split_length" CHECK(case when "budget_period"."split" = 'EveryFewDays'
        then "budget_period"."split_length" is not null and "budget_period"."split_length" between 2 and 15
        else "budget_period"."split_length" is null end),
	CONSTRAINT "budget_period_use_split_boolean" CHECK("budget_period"."use_split_next_month" in (0, 1)),
	CONSTRAINT "budget_period_is_closed_boolean" CHECK("budget_period"."is_closed" in (0, 1)),
	CONSTRAINT "budget_period_closed_date" CHECK(("budget_period"."is_closed" = 1) = ("budget_period"."closed_date" is not null))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `budget_period_month_year` ON `budget_period` (`year`,`month`);