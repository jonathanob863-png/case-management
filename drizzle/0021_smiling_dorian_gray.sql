CREATE TABLE `sop_versions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sop_id` int NOT NULL,
	`version` varchar(32),
	`title` varchar(512) NOT NULL,
	`content` text,
	`tags` varchar(512),
	`drive_url` varchar(1024),
	`owner` varchar(256),
	`edited_by_id` int,
	`edited_by_name` varchar(256),
	`change_note` varchar(512),
	`created_at` bigint NOT NULL,
	`category` varchar(128),
	`sopType` varchar(128),
	`changeType` varchar(128),
	CONSTRAINT `sop_versions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_sv_sop_id` ON `sop_versions` (`sop_id`);