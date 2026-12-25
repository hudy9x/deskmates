CREATE TABLE `questions` (
	`id` text PRIMARY KEY NOT NULL,
	`task_id` text NOT NULL,
	`to_bot` text NOT NULL,
	`to_task` text,
	`text` text NOT NULL,
	`answer` text,
	`created_at` integer NOT NULL,
	`closed_at` integer,
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_bot`) REFERENCES `bots`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_task`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `questions_task` ON `questions` (`task_id`);--> statement-breakpoint
ALTER TABLE `tasks` ADD `kind` text DEFAULT 'work' NOT NULL;--> statement-breakpoint
ALTER TABLE `tasks` ADD `after` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `tasks` ADD `goal` text;--> statement-breakpoint
ALTER TABLE `tasks` ADD `plan` text;