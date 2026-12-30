CREATE TRIGGER `ledger_posting_no_update` BEFORE UPDATE ON `ledger_posting`
BEGIN
	SELECT RAISE(ABORT, 'ledger_posting is append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `ledger_posting_no_delete` BEFORE DELETE ON `ledger_posting`
BEGIN
	SELECT RAISE(ABORT, 'ledger_posting is append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `ledger_entry_no_update` BEFORE UPDATE ON `ledger_entry`
BEGIN
	SELECT RAISE(ABORT, 'ledger_entry is append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `ledger_entry_no_delete` BEFORE DELETE ON `ledger_entry`
BEGIN
	SELECT RAISE(ABORT, 'ledger_entry is append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `ledger_posting_no_replace` BEFORE INSERT ON `ledger_posting`
WHEN EXISTS (SELECT 1 FROM `ledger_posting` WHERE `id` = NEW.`id`)
BEGIN
	SELECT RAISE(ABORT, 'ledger_posting is append-only');
END;
--> statement-breakpoint
CREATE TRIGGER `ledger_entry_no_replace` BEFORE INSERT ON `ledger_entry`
WHEN EXISTS (SELECT 1 FROM `ledger_entry` WHERE `id` = NEW.`id`)
BEGIN
	SELECT RAISE(ABORT, 'ledger_entry is append-only');
END;
