-- Rename legacy ccnGsoc/ccnGsii columns to caseRef/secondaryRef
-- The runtime migration (renameIrColumns.ts) already handles the actual ALTER TABLE,
-- so this migration is a no-op to keep drizzle-kit's snapshot in sync.
-- If the columns were already renamed by the runtime migration, these statements will be skipped.
SELECT 1;
