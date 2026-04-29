CREATE TABLE `tag_usage_snapshots` (
	`id` int AUTO_INCREMENT NOT NULL,
	`snapshot_date` varchar(10) NOT NULL,
	`tag` varchar(256) NOT NULL,
	`sop_count` int NOT NULL DEFAULT 0,
	`created_at` bigint NOT NULL,
	CONSTRAINT `tag_usage_snapshots_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_tus_date` ON `tag_usage_snapshots` (`snapshot_date`);--> statement-breakpoint
CREATE INDEX `idx_tus_tag` ON `tag_usage_snapshots` (`tag`);