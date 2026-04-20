/**
 * Watchlist Scanner Router
 * NLP-powered entity extraction and automatic watchlist matching.
 * Scans case notes, OSINT feed entries, and RSS content against
 * both the monitoring watchlist and RAZOR watchlist.
 */
import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { rawQuery, rawExecute } from "../rawDb";
import { TRPCError } from "@trpc/server";
import { logger } from "../logger";

// ─── DB Init ─────────────────────────────────────────────────────────────────
export async function ensureWatchlistScannerTables() {
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS watchlist_scan_results (
      id INT AUTO_INCREMENT PRIMARY KEY,
      tenantId INT NOT NULL DEFAULT 1,
      scan_type VARCHAR(32) NOT NULL,
      source_id VARCHAR(64),
      source_title VARCHAR(512),
      source_text TEXT,
      matched_watchlist_id INT,
      matched_watchlist_type VARCHAR(32) NOT NULL,
      matched_name VARCHAR(256) NOT NULL,
      match_confidence FLOAT DEFAULT 0,
      match_context TEXT,
      extracted_entities JSON,
      status ENUM('new','reviewed','dismissed','escalated') DEFAULT 'new',
      reviewed_by VARCHAR(256),
      reviewed_at BIGINT,
      created_at BIGINT NOT NULL
    )
  `);
  logger.info("[WatchlistScanner] Tables ready");
}

// ─── Router ──────────────────────────────────────────────────────────────────
export const watchlistScannerRouter = router({

  // ─── Scan text for entities using LLM ──────────────────────────────────────
  extractEntities: protectedProcedure
    .input(z.object({ text: z.string().min(1).max(50000) }))
    .mutation(async ({ input }) => {
      const response = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are an intelligence analyst NLP extraction engine. Extract all named entities from the text. Return JSON with this schema:
{
  "entities": [
    { "name": "string", "type": "person|organisation|location|phone|email|vehicle|vessel|keyword", "context": "brief context sentence" }
  ]
}
Only return entities that are clearly identifiable. Do not fabricate entities.`
          },
          { role: "user", content: input.text }
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "entity_extraction",
            strict: true,
            schema: {
              type: "object",
              properties: {
                entities: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      name: { type: "string" },
                      type: { type: "string", enum: ["person", "organisation", "location", "phone", "email", "vehicle", "vessel", "keyword"] },
                      context: { type: "string" }
                    },
                    required: ["name", "type", "context"],
                    additionalProperties: false
                  }
                }
              },
              required: ["entities"],
              additionalProperties: false
            }
          }
        }
      });
      const rawContent = response.choices?.[0]?.message?.content;
      if (!rawContent) return { entities: [] };
      const content = typeof rawContent === 'string' ? rawContent : JSON.stringify(rawContent);
      try {
        return JSON.parse(content);
      } catch {
        return { entities: [] };
      }
    }),

  // ─── Scan a batch of OSINT entries against watchlists ──────────────────────
  scanOsintEntries: protectedProcedure
    .input(z.object({
      limit: z.number().min(1).max(100).default(20),
      hoursBack: z.number().min(1).max(168).default(24),
    }).optional())
    .mutation(async ({ input, ctx }) => {
      const limit = input?.limit ?? 20;
      const hoursBack = input?.hoursBack ?? 24;
      const cutoff = Date.now() - hoursBack * 3600000;

      // Get recent OSINT entries
      const entries = await rawQuery(
        `SELECT id, title, summary, source, region, category FROM razor_osint_entries WHERE created_at > ? ORDER BY created_at DESC LIMIT ?`,
        [cutoff, limit]
      ) as any[];

      // Get all active watchlist items (both tables)
      const tid = ctx.user?.tenantId ?? 1;
      const monWatchlist = await rawQuery(
        `SELECT id, name, company, reason FROM watchlist WHERE tenantId = ? AND deletedAt IS NULL`,
        [tid]
      ) as any[];
      const razorWatchlist = await rawQuery(
        `SELECT id, subject, category, aliases, region FROM razor_watchlist WHERE status = 'active'`
      ) as any[];

      // Build search terms from watchlists
      const searchTerms: Array<{ id: number; name: string; type: string; aliases: string[] }> = [];
      for (const w of monWatchlist) {
        searchTerms.push({ id: w.id, name: w.name, type: 'monitoring', aliases: [] });
      }
      for (const w of razorWatchlist) {
        const aliases = w.aliases ? w.aliases.split(',').map((a: string) => a.trim()).filter(Boolean) : [];
        searchTerms.push({ id: w.id, name: w.subject, type: 'razor', aliases });
      }

      if (searchTerms.length === 0 || entries.length === 0) {
        return { scanned: entries.length, matches: 0, results: [] };
      }

      const now = Date.now();
      let matchCount = 0;
      const results: any[] = [];

      for (const entry of entries) {
        const textToSearch = `${entry.title || ''} ${entry.summary || ''}`.toLowerCase();
        for (const term of searchTerms) {
          const allNames = [term.name, ...term.aliases];
          for (const name of allNames) {
            if (name.length < 3) continue;
            if (textToSearch.includes(name.toLowerCase())) {
              // Check if this match already exists
              const existing = await rawQuery(
                `SELECT id FROM watchlist_scan_results WHERE source_id = ? AND matched_watchlist_id = ? AND matched_watchlist_type = ? LIMIT 1`,
                [String(entry.id), term.id, term.type]
              ) as any[];
              if (existing.length > 0) continue;

              await rawExecute(
                `INSERT INTO watchlist_scan_results (tenantId, scan_type, source_id, source_title, source_text, matched_watchlist_id, matched_watchlist_type, matched_name, match_confidence, match_context, created_at)
                 VALUES (?, 'osint_scan', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [tid, String(entry.id), entry.title, entry.summary?.substring(0, 500), term.id, term.type, name, 0.8, `Found "${name}" in OSINT entry from ${entry.source}`, now]
              );
              matchCount++;
              results.push({ entryTitle: entry.title, matchedName: name, watchlistType: term.type, confidence: 0.8 });
            }
          }
        }
      }

      return { scanned: entries.length, matches: matchCount, results };
    }),

  // ─── Scan case notes against watchlists ────────────────────────────────────
  scanCaseNotes: protectedProcedure
    .input(z.object({
      limit: z.number().min(1).max(50).default(10),
      daysBack: z.number().min(1).max(90).default(7),
    }).optional())
    .mutation(async ({ input, ctx }) => {
      const limit = input?.limit ?? 10;
      const daysBack = input?.daysBack ?? 7;
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - daysBack);

      // Get recent case notes
      const notes = await rawQuery(
        `SELECT cn.id, cn.caseId, cn.content, cn.createdAt, c.caseRef, c.title as caseTitle
         FROM case_notes cn
         JOIN cases c ON c.id = cn.caseId
         WHERE cn.createdAt > ? AND c.tenantId = ?
         ORDER BY cn.createdAt DESC LIMIT ?`,
        [cutoff, ctx.user?.tenantId ?? 1, limit]
      ) as any[];

      const tid = ctx.user?.tenantId ?? 1;
      // Get watchlist items
      const monWatchlist = await rawQuery(
        `SELECT id, name FROM watchlist WHERE tenantId = ? AND deletedAt IS NULL`,
        [tid]
      ) as any[];
      const razorWatchlist = await rawQuery(
        `SELECT id, subject, aliases FROM razor_watchlist WHERE status = 'active'`
      ) as any[];

      const searchTerms: Array<{ id: number; name: string; type: string; aliases: string[] }> = [];
      for (const w of monWatchlist) {
        searchTerms.push({ id: w.id, name: w.name, type: 'monitoring', aliases: [] });
      }
      for (const w of razorWatchlist) {
        const aliases = w.aliases ? w.aliases.split(',').map((a: string) => a.trim()).filter(Boolean) : [];
        searchTerms.push({ id: w.id, name: w.subject, type: 'razor', aliases });
      }

      const now = Date.now();
      let matchCount = 0;
      const results: any[] = [];

      for (const note of notes) {
        const text = (note.content || '').toLowerCase();
        for (const term of searchTerms) {
          const allNames = [term.name, ...term.aliases];
          for (const name of allNames) {
            if (name.length < 3) continue;
            if (text.includes(name.toLowerCase())) {
              const existing = await rawQuery(
                `SELECT id FROM watchlist_scan_results WHERE source_id = ? AND matched_watchlist_id = ? AND matched_watchlist_type = ? AND scan_type = 'case_note_scan' LIMIT 1`,
                [String(note.id), term.id, term.type]
              ) as any[];
              if (existing.length > 0) continue;

              await rawExecute(
                `INSERT INTO watchlist_scan_results (tenantId, scan_type, source_id, source_title, source_text, matched_watchlist_id, matched_watchlist_type, matched_name, match_confidence, match_context, created_at)
                 VALUES (?, 'case_note_scan', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [tid, String(note.id), `Case ${note.caseRef}: ${note.caseTitle}`, note.content?.substring(0, 500), term.id, term.type, name, 0.85, `Found "${name}" in case note for ${note.caseRef}`, now]
              );
              matchCount++;
              results.push({ caseRef: note.caseRef, matchedName: name, watchlistType: term.type, confidence: 0.85 });
            }
          }
        }
      }

      return { scanned: notes.length, matches: matchCount, results };
    }),

  // ─── Get scan results (alert dashboard) ────────────────────────────────────
  listResults: protectedProcedure
    .input(z.object({
      status: z.enum(['new', 'reviewed', 'dismissed', 'escalated']).optional(),
      scanType: z.string().optional(),
      limit: z.number().min(1).max(200).default(50),
    }).optional())
    .query(async ({ input, ctx }) => {
      const tid = ctx.user?.tenantId ?? 1;
      let sql = `SELECT * FROM watchlist_scan_results WHERE tenantId = ?`;
      const params: any[] = [tid];
      if (input?.status) { sql += ` AND status = ?`; params.push(input.status); }
      if (input?.scanType) { sql += ` AND scan_type = ?`; params.push(input.scanType); }
      sql += ` ORDER BY created_at DESC LIMIT ?`;
      params.push(input?.limit ?? 50);
      return rawQuery(sql, params);
    }),

  // ─── Update scan result status ─────────────────────────────────────────────
  updateResultStatus: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(['reviewed', 'dismissed', 'escalated']),
    }))
    .mutation(async ({ input, ctx }) => {
      const tid = ctx.user?.tenantId ?? 1;
      await rawExecute(
        `UPDATE watchlist_scan_results SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ? AND tenantId = ?`,
        [input.status, ctx.user.name ?? ctx.user.email, Date.now(), input.id, tid]
      );
      return { ok: true };
    }),

  // ─── Get scan stats ────────────────────────────────────────────────────────
  stats: protectedProcedure.query(async ({ ctx }) => {
    const tid = ctx.user?.tenantId ?? 1;
    const results = await rawQuery(
      `SELECT status, COUNT(*) as cnt FROM watchlist_scan_results WHERE tenantId = ? GROUP BY status`,
      [tid]
    ) as any[];
    const stats: Record<string, number> = { new: 0, reviewed: 0, dismissed: 0, escalated: 0, total: 0 };
    for (const r of results) {
      stats[r.status] = r.cnt;
      stats.total += r.cnt;
    }
    return stats;
  }),
});
