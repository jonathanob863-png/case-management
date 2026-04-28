CREATE TABLE `sop_views` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sopId` int NOT NULL,
	`userId` int NOT NULL,
	`source` varchar(32) NOT NULL DEFAULT 'direct',
	`contextType` varchar(32),
	`contextId` varchar(128),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sop_views_id` PRIMARY KEY(`id`)
);
