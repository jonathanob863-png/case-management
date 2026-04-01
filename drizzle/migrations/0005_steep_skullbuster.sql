CREATE TABLE `report_exports` (
`id` int AUTO_INCREMENT NOT NULL,
`reportType` varchar(64) NOT NULL,
`title` varchar(512) NOT NULL,
`docsUrl` varchar(1024) NOT NULL,
`exportedBy` varchar(256),
`exportedByEmail` varchar(320),
`fileCount` int DEFAULT 1,
`createdAt` timestamp NOT NULL DEFAULT (now()),
CONSTRAINT `report_exports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `in_app_notifications` (
`id` int AUTO_INCREMENT NOT NULL,
`type` varchar(64) NOT NULL,
`title` varchar(256) NOT NULL,
`message` text NOT NULL,
`severity` varchar(16) DEFAULT 'info',
`read` boolean NOT NULL DEFAULT false,
`link` varchar(512),
`createdAt` timestamp NOT NULL DEFAULT (now()),
CONSTRAINT `in_app_notifications_id` PRIMARY KEY(`id`)
);
