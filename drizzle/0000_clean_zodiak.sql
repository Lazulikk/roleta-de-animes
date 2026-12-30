CREATE TABLE `records` (
	`path` text PRIMARY KEY NOT NULL,
	`content` text NOT NULL,
	`changed` integer NOT NULL,
	`unique_key` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `records_unique_key_unique` ON `records` (`unique_key`);