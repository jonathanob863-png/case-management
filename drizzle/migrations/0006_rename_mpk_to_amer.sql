-- Migration: Rename region enum value MPK -> AMER
-- This updates existing data and alters enum column definitions

-- Step 1: Update existing data in all tables that use the MPK region value
UPDATE `team_members` SET `region` = 'AMER' WHERE `region` = 'MPK';
UPDATE `cases` SET `region` = 'AMER' WHERE `region` = 'MPK';
UPDATE `case_archive` SET `region` = 'AMER' WHERE `region` = 'MPK';
UPDATE `pto_requests` SET `region` = 'AMER' WHERE `region` = 'MPK';
UPDATE `som_passdowns` SET `region` = 'AMER' WHERE `region` = 'MPK';

-- Step 2: Alter enum column definitions to replace MPK with AMER
ALTER TABLE `team_members` MODIFY COLUMN `region` ENUM('EMEA', 'APAC', 'AMER') NOT NULL;
ALTER TABLE `cases` MODIFY COLUMN `region` ENUM('EMEA', 'APAC', 'AMER') NOT NULL;
ALTER TABLE `case_archive` MODIFY COLUMN `region` ENUM('EMEA', 'APAC', 'AMER') NOT NULL;
ALTER TABLE `pto_requests` MODIFY COLUMN `region` ENUM('EMEA', 'APAC', 'AMER');
ALTER TABLE `som_passdowns` MODIFY COLUMN `region` ENUM('EMEA', 'APAC', 'AMER') NOT NULL;
