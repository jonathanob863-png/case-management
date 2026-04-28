CREATE TABLE `sop_recommendation_feedback` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sopId` int NOT NULL,
	`contextType` varchar(32) NOT NULL,
	`contextId` varchar(128),
	`userId` int NOT NULL,
	`vote` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sop_recommendation_feedback_id` PRIMARY KEY(`id`)
);
