CREATE TABLE `team` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL
);
--> statement-breakpoint
DROP INDEX `members_invite_code_unique`;--> statement-breakpoint
ALTER TABLE `members` DROP COLUMN `invite_code`;--> statement-breakpoint
ALTER TABLE `members` DROP COLUMN `invite_expires`;--> statement-breakpoint
ALTER TABLE `bots` ADD `added_at` integer;--> statement-breakpoint
UPDATE `bots` SET `added_at` = `created_at`;--> statement-breakpoint
UPDATE `members` SET `removed_at` = `created_at` WHERE `token_hash` IS NULL AND `removed_at` IS NULL;
