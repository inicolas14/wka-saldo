CREATE TABLE `app_settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`currency_code` text NOT NULL,
	CONSTRAINT "app_settings_single_row" CHECK("app_settings"."id" = 1)
);
