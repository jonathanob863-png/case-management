-- The columns were already added via ALTER TABLE in the add-review-dates.mjs script.
-- This migration file exists to keep drizzle's migration journal in sync.
-- No-op: columns nextReviewDate and reviewCycle already exist on sops table.
SELECT 1;
