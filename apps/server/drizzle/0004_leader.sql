ALTER TABLE `projects` ADD `leader` text;--> statement-breakpoint
ALTER TABLE `tasks` ADD `target` text;--> statement-breakpoint
ALTER TABLE `tasks` ADD `fixes` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `tasks` ADD `held` text;