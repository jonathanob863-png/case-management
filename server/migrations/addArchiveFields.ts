import { logger } from "../logger";
import { rawExecute } from "../rawDb";

export async function addArchiveFields() {
  const cols = [
    { name: "serviceType", def: "VARCHAR(128) DEFAULT NULL" },
    { name: "workflowStage", def: "VARCHAR(128) DEFAULT NULL" },
    { name: "startedAt", def: "TIMESTAMP NULL DEFAULT NULL" },
    { name: "dueDate", def: "TIMESTAMP NULL DEFAULT NULL" },
  ];
  for (const col of cols) {
    try {
      await rawExecute(`ALTER TABLE case_archive ADD COLUMN ${col.name} ${col.def}`, []);
    } catch (e: any) {
      if (e?.code === "ER_DUP_FIELDNAME" || e?.message?.includes("Duplicate column")) continue;
      logger.warn(`[Migration] addArchiveFields: ${col.name} — ${e?.message}`);
    }
  }
  logger.info("[Migration] addArchiveFields complete");
}
