/**
 * CSV Bulk Import — PEP & Sanctions Lists
 * REST endpoint: POST /api/import/pep  and  POST /api/import/sanctions
 * Uses multer for multipart upload, then parses CSV and bulk-inserts rows.
 *
 * PEP import includes fuzzy deduplication:
 *   - Loads all existing PEP names from DB
 *   - Runs Levenshtein + token-sort similarity against each incoming name
 *   - If similarity >= 85% → flags as duplicate (returned in response, not inserted unless forced)
 *   - If similarity >= 70% and < 85% → flags as potential match (inserted with warning)
 *   - Pass ?force=true to insert all rows regardless of duplicate flags
 */
import multer from "multer";
import { Router } from "express";
import mysql from "mysql2/promise";
import { logger } from "./logger";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

export const csvImportRouter = Router();

// ─── Helpers ────────────────────────────────────────────────────────────────

function parseCSV(buffer: Buffer): Record<string, string>[] {
  const text = buffer.toString("utf-8");
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return [];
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

// ─── Fuzzy deduplication helpers ────────────────────────────────────────────

function normaliseName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = temp;
    }
  }
  return dp[n];
}

// Token-sort ratio: sort tokens alphabetically before comparing (handles name order differences)
function tokenSortSimilarity(a: string, b: string): number {
  const sortTokens = (s: string) => normaliseName(s).split(" ").sort().join(" ");
  const na = sortTokens(a);
  const nb = sortTokens(b);
  const maxLen = Math.max(na.length, nb.length);
  if (maxLen === 0) return 100;
  const dist = levenshtein(na, nb);
  return Math.round((1 - dist / maxLen) * 100);
}

// Combined similarity: max of direct and token-sort
function similarity(a: string, b: string): number {
  const direct = (() => {
    const na = normaliseName(a), nb = normaliseName(b);
    const maxLen = Math.max(na.length, nb.length);
    if (maxLen === 0) return 100;
    return Math.round((1 - levenshtein(na, nb) / maxLen) * 100);
  })();
  const tokenSort = tokenSortSimilarity(a, b);
  return Math.max(direct, tokenSort);
}

interface DuplicateFlag {
  incomingName: string;
  matchedName: string;
  confidence: number; // 0-100
  type: "duplicate" | "potential";
}

// ─── PEP Import ─────────────────────────────────────────────────────────────

csvImportRouter.post("/pep", upload.single("file"), async (req, res) => {
  const force = req.query.force === "true";

  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });
    const rows = parseCSV(req.file.buffer);
    if (rows.length === 0) return res.status(400).json({ error: "CSV is empty or has no data rows" });

    const conn = await mysql.createConnection(process.env.DATABASE_URL!);

    // Load all existing PEP names for deduplication
    const [existingRows] = await conn.execute<mysql.RowDataPacket[]>(
      "SELECT id, name, full_name FROM pep_entities WHERE status != 'deleted'"
    );
    const existingNames: Array<{ id: number; name: string }> = existingRows.map(r => ({
      id: r.id,
      name: (r.full_name || r.name || "") as string,
    }));

    let inserted = 0;
    let skipped = 0;
    let duplicatesBlocked = 0;
    const duplicateFlags: DuplicateFlag[] = [];

    for (const row of rows) {
      const name = pick(row, "name", "full_name", "entity_name", "fullname");
      if (!name) { skipped++; continue; }

      // Fuzzy deduplication check
      let bestMatch: { name: string; score: number } | null = null;
      for (const existing of existingNames) {
        const score = similarity(name, existing.name);
        if (!bestMatch || score > bestMatch.score) {
          bestMatch = { name: existing.name, score };
        }
      }

      const dupType: "duplicate" | "potential" | null =
        bestMatch && bestMatch.score >= 85 ? "duplicate" :
        bestMatch && bestMatch.score >= 70 ? "potential" : null;

      if (dupType) {
        duplicateFlags.push({
          incomingName: name,
          matchedName: bestMatch!.name,
          confidence: bestMatch!.score,
          type: dupType,
        });
        if (dupType === "duplicate" && !force) {
          duplicatesBlocked++;
          continue; // Block confirmed duplicates unless force=true
        }
      }

      const nationality = pick(row, "nationality", "country", "jurisdiction");
      const position = pick(row, "position", "role", "title", "designation");
      const dateOfBirth = pick(row, "date_of_birth", "dob", "birth_date") || null;
      const aliases = pick(row, "aliases", "alias", "also_known_as");
      const notes = pick(row, "notes", "remarks", "comments");
      const status = pick(row, "status") || "active";

      // ── PEP tier auto-classification ──────────────────────────────────────
      // If tier is explicitly provided, use it; otherwise infer from position/title
      const explicitTier = pick(row, "tier", "pep_tier");
      let tierNum: number;
      if (explicitTier && parseInt(explicitTier) >= 1 && parseInt(explicitTier) <= 3) {
        tierNum = parseInt(explicitTier);
      } else {
        const pos = position.toLowerCase();
        // Tier 1 — Heads of State, senior ministers, supreme court, central bank governors
        const tier1Keywords = [
          "president", "prime minister", "chancellor", "king", "queen", "monarch",
          "head of state", "head of government", "minister of finance", "finance minister",
          "foreign minister", "minister of foreign", "defence minister", "minister of defence",
          "attorney general", "chief justice", "supreme court", "central bank governor",
          "governor of the bank", "secretary of state", "senator", "speaker of",
        ];
        // Tier 2 — Senior officials, MPs, ambassadors, directors of state bodies
        const tier2Keywords = [
          "minister", "deputy minister", "ambassador", "high commissioner", "consul general",
          "member of parliament", "mp ", " mp", "congressman", "congresswoman", "senator",
          "mayor", "governor", "director general", "chief executive", "chairman",
          "board member", "commissioner", "general", "admiral", "chief of",
          "deputy director", "assistant secretary", "under-secretary", "undersecretary",
          "permanent secretary", "comptroller", "auditor general",
        ];
        if (tier1Keywords.some(kw => pos.includes(kw))) {
          tierNum = 1;
        } else if (tier2Keywords.some(kw => pos.includes(kw))) {
          tierNum = 2;
        } else {
          tierNum = 3; // Associates, family members, close associates
        }
      }

      const riskScore = tierNum === 1 ? 90 : tierNum === 2 ? 65 : 40;

      // Map to the correct column names used by the pep_entities table
      const fullName = name;
      const riskLevel = riskScore >= 80 ? "high" : riskScore >= 50 ? "medium" : "low";
      const category = position ? "government" : "other";

      await conn.execute(
        `INSERT INTO pep_entities
          (full_name, country, position, category, risk_level, risk_score, aliases, notes, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
         ON DUPLICATE KEY UPDATE updated_at = NOW()`,
        [fullName, nationality, position, category, riskLevel, riskScore, aliases, notes, status]
      );
      inserted++;

      // Add to in-memory list for within-batch dedup
      existingNames.push({ id: 0, name: fullName });
    }

    await conn.end();

    res.json({
      success: true,
      inserted,
      skipped,
      duplicatesBlocked,
      total: rows.length,
      duplicateFlags: duplicateFlags.slice(0, 50), // Return up to 50 flags
    });
  } catch (err: any) {
    logger.error({ err: err }, "[CSV Import PEP]");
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

    await conn.end();
    res.json({ success: true, inserted, skipped, total: rows.length });
  } catch (err: any) {
    logger.error({ err: err }, "[CSV Import Sanctions]");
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
