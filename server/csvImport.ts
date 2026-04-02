/**
 * CSV Bulk Import — PEP & Sanctions Lists
 * REST endpoint: POST /api/import/pep  and  POST /api/import/sanctions
 * Uses multer for multipart upload, then parses CSV and bulk-inserts rows.
 */
import multer from "multer";
import { Router } from "express";
import mysql from "mysql2/promise";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

export const csvImportRouter = Router();

// ─── Helpers ────────────────────────────────────────────────────────────────

function parseCSV(buffer: Buffer): Record<string, string>[] {
  const text = buffer.toString("utf-8");
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return [];
  // Detect delimiter (comma or tab)
  const delim = lines[0].includes("\t") ? "\t" : ",";
  const headers = lines[0].split(delim).map(h => h.trim().replace(/^"|"$/g, "").toLowerCase());
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = lines[i].split(delim).map(v => v.trim().replace(/^"|"$/g, ""));
    if (vals.length < 2) continue;
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => { row[h] = vals[idx] ?? ""; });
    rows.push(row);
  }
  return rows;
}

function pick(row: Record<string, string>, ...keys: string[]): string {
  for (const k of keys) {
    if (row[k] && row[k].trim()) return row[k].trim();
  }
  return "";
}

// ─── PEP Import ─────────────────────────────────────────────────────────────

csvImportRouter.post("/pep", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });
    const rows = parseCSV(req.file.buffer);
    if (rows.length === 0) return res.status(400).json({ error: "CSV is empty or has no data rows" });

    const conn = await mysql.createConnection(process.env.DATABASE_URL!);
    let inserted = 0;
    let skipped = 0;

    for (const row of rows) {
      const name = pick(row, "name", "full_name", "entity_name", "fullname");
      if (!name) { skipped++; continue; }

      const nationality = pick(row, "nationality", "country", "jurisdiction");
      const position = pick(row, "position", "role", "title", "designation");
      const tier = pick(row, "tier", "pep_tier", "category");
      const tierNum = parseInt(tier) || 1;
      const dateOfBirth = pick(row, "date_of_birth", "dob", "birth_date") || null;
      const aliases = pick(row, "aliases", "alias", "also_known_as");
      const notes = pick(row, "notes", "remarks", "comments");
      const status = pick(row, "status") || "active";

      // Calculate risk score based on tier
      const riskScore = tierNum === 1 ? 90 : tierNum === 2 ? 65 : 40;

      await conn.execute(
        `INSERT INTO pep_entities
          (name, nationality, position, tier, date_of_birth, aliases, notes, status, risk_score, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
         ON DUPLICATE KEY UPDATE updated_at = NOW()`,
        [name, nationality, position, tierNum, dateOfBirth, aliases, notes, status, riskScore]
      );
      inserted++;
    }

    res.json({ success: true, inserted, skipped, total: rows.length });
  } catch (err: any) {
    console.error("[CSV Import PEP]", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── Sanctions Import ────────────────────────────────────────────────────────

csvImportRouter.post("/sanctions", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });
    const rows = parseCSV(req.file.buffer);
    if (rows.length === 0) return res.status(400).json({ error: "CSV is empty or has no data rows" });

    const conn = await mysql.createConnection(process.env.DATABASE_URL!);
    let inserted = 0;
    let skipped = 0;

    for (const row of rows) {
      const name = pick(row, "name", "full_name", "entity_name", "listed_name");
      if (!name) { skipped++; continue; }

      const listName = pick(row, "list", "list_name", "sanctions_list", "source") || "UNKNOWN";
      const entityType = pick(row, "entity_type", "type", "category") || "individual";
      const nationality = pick(row, "nationality", "country", "jurisdiction");
      const aliases = pick(row, "aliases", "alias", "also_known_as");
      const reason = pick(row, "reason", "designation_reason", "basis", "grounds");
      const listedDate = pick(row, "listed_date", "date_listed", "designation_date") || null;
      const status = pick(row, "status") || "active";
      const referenceNumber = pick(row, "reference", "ref", "reference_number", "id");

      await conn.execute(
        `INSERT INTO sanctions_entries
          (name, list_name, entity_type, nationality, aliases, reason, listed_date, status, reference_number, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
         ON DUPLICATE KEY UPDATE updated_at = NOW()`,
        [name, listName, entityType, nationality, aliases, reason, listedDate || null, status, referenceNumber]
      );
      inserted++;
    }

    res.json({ success: true, inserted, skipped, total: rows.length });
  } catch (err: any) {
    console.error("[CSV Import Sanctions]", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── Preview endpoint (no DB write) ─────────────────────────────────────────

csvImportRouter.post("/preview", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });
    const rows = parseCSV(req.file.buffer);
    const preview = rows.slice(0, 10);
    const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
    res.json({ headers, preview, total: rows.length });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
