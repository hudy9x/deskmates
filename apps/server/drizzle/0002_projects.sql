CREATE TABLE `project_bots` (
	`project_id` text NOT NULL,
	`bot_id` text NOT NULL,
	`added_at` integer NOT NULL,
	PRIMARY KEY(`project_id`, `bot_id`),
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`bot_id`) REFERENCES `bots`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `projects` ADD `description` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `projects` ADD `workflow` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `projects` ADD `template` text DEFAULT 'studio' NOT NULL;--> statement-breakpoint
ALTER TABLE `projects` ADD `created_at` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `tasks` ADD `project_id` text DEFAULT 'main' NOT NULL;--> statement-breakpoint
INSERT INTO `project_bots` SELECT 'main', `id`, `added_at` FROM `bots` WHERE `added_at` IS NOT NULL AND EXISTS (SELECT 1 FROM `projects` WHERE `id` = 'main');--> statement-breakpoint
ALTER TABLE `bots` DROP COLUMN `added_at`;