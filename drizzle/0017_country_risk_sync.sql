ALTER TABLE `country_risk_register` MODIFY COLUMN `country_code` varchar(8);--> statement-breakpoint
ALTER TABLE `country_risk_register` MODIFY COLUMN `risk_rating` enum('LOW','MEDIUM','HIGH','CRITICAL','UNASSESSED','Low','Medium','Medium-Low','Medium-High','High','Critical') DEFAULT 'Medium';--> statement-breakpoint
ALTER TABLE `country_risk_register` MODIFY COLUMN `created_by` varchar(255);--> statement-breakpoint
ALTER TABLE `country_risk_register` DROP COLUMN `next_review_due`;