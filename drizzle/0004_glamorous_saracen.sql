CREATE TABLE `monitoring_alerts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`category_key` varchar(64) NOT NULL,
	`title` text NOT NULL,
	`summary` text,
	`severity` enum('low','medium','high','critical') NOT NULL DEFAULT 'medium',
	`status` enum('pending','reviewed','escalated','closed') NOT NULL DEFAULT 'pending',
	`source_url` text,
	`source_label` varchar(128),
	`region` varchar(64),
	`assigned_to` varchar(128),
	`escalation_ref` varchar(64),
	`created_by` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `monitoring_alerts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `monitoring_categories` (
	`id` int AUTO_INCREMENT NOT NULL,
	`key` varchar(64) NOT NULL,
	`name` varchar(128) NOT NULL,
	`description` text,
	`icon` varchar(8),
	`color` varchar(32),
	`sort_order` int DEFAULT 0,
	`is_active` boolean DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `monitoring_categories_id` PRIMARY KEY(`id`),
	CONSTRAINT `monitoring_categories_key_unique` UNIQUE(`key`)
);
