/**
 * seedSops.ts
 * Reads all SOP markdown files from server/sop-docs/ and upserts them
 * into the `sops` database table so the SOP Bot can search them.
 * Called on server startup from server/_core/index.ts
 */

import { readFileSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { getDb } from "./db.js";
import { sops } from "../drizzle/schema.js";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const SOP_DIR = join(__dirname, "sop-docs");

interface SopMeta {
  filename: string;
  title: string;
  category: string;
  tags: string;
  version: string;
  owner: string;
  toolKey: string | null;
  sopType: string;
  estimatedMinutes: number;
}

function extractMeta(content: string, filename: string): SopMeta {
  const titleMatch = content.match(/^# (.+)$/m);
  const title = titleMatch ? titleMatch[1].trim() : filename.replace(".md", "").replace(/-/g, " ");

  const versionMatch = content.match(/\*\*Version:\*\*\s*(.+)/);
  const version = versionMatch ? versionMatch[1].trim() : "1.0";

  const ownerMatch = content.match(/\*\*Owner:\*\*\s*(.+)/);
  const owner = ownerMatch ? ownerMatch[1].trim() : "Security Operations";

  // Derive category from filename
  let category = "General";
  if (filename.startsWith("report-")) category = "Reports";
  else if (filename.startsWith("reports-")) category = "Reports";
  else if (filename.includes("case")) category = "Case Management";
  else if (filename.includes("razor")) category = "RAZOR Intelligence";
  else if (filename.includes("monitoring")) category = "Monitoring";
  else if (filename.includes("sop-bot")) category = "SOP Bot";
  else if (filename.includes("scorecard")) category = "Scorecard";
  else if (filename.includes("iso")) category = "ISO Compliance";
  else if (filename.includes("background-investigation")) category = "Investigations";
  else if (filename.includes("detection-engine")) category = "Detection & Monitoring";
  else if (filename.includes("osint")) category = "Investigations";
  else if (filename.includes("threat-intel")) category = "Detection & Monitoring";

  // Build tags from content headings
  const headings: string[] = [];
  const headingRe = /^## (.+)$/gm;
  let hm: RegExpExecArray | null;
  while ((hm = headingRe.exec(content)) !== null) headings.push(hm[1].trim());
  const tags = headings.slice(0, 8).join(", ");

  // Extract new metadata fields
  const toolKeyMatch = content.match(/\*\*Tool Key:\*\*\s*(.+)/);
  const toolKey = toolKeyMatch ? toolKeyMatch[1].trim() : null;

  const sopTypeMatch = content.match(/\*\*SOP Type:\*\*\s*(.+)/);
  const sopType = sopTypeMatch ? sopTypeMatch[1].trim() : "sop";

  const estMinMatch = content.match(/\*\*Estimated Minutes:\*\*\s*(\d+)/);
  const estimatedMinutes = estMinMatch ? parseInt(estMinMatch[1], 10) : 60;

  return { filename, title, category, tags, version, owner, toolKey, sopType, estimatedMinutes };
}

export async function seedSops(): Promise<void> {
  const db = await getDb();

  let files: string[];
  try {
    files = readdirSync(SOP_DIR).filter(f => f.endsWith(".md"));
  } catch {
    logger.warn("[SOP Seed] sop-docs directory not found, skipping seed.");
    return;
  }

  logger.info(`[SOP Seed] Found ${files.length} SOP documents to seed.`);

  for (const filename of files) {
    try {
      const content = readFileSync(join(SOP_DIR, filename), "utf-8");
      const meta = extractMeta(content, filename);

      // Check if this SOP already exists by filename stored in driveUrl field (repurposed as source path)
      const existing = await db
        .select({ id: sops.id })
        .from(sops)
        .where(eq(sops.driveUrl, `file:${filename}`))
        .limit(1);

      if (existing.length > 0) {
        // Update existing record
        await db
          .update(sops)
          .set({
            title: meta.title,
            category: meta.category,
            content: content,
            tags: meta.tags,
            version: meta.version,
            owner: meta.owner,
            toolKey: meta.toolKey,
            sopType: meta.sopType,
            estimatedMinutes: meta.estimatedMinutes,
            updatedAt: new Date(),
          })
          .where(eq(sops.id, existing[0].id));
        logger.info(`[SOP Seed] Updated: ${meta.title}`);
      } else {
        // Insert new record
        await db.insert(sops).values({
          title: meta.title,
          category: meta.category,
          content: content,
          tags: meta.tags,
          version: meta.version,
          owner: meta.owner,
            driveUrl: `file:${filename}`,
            toolKey: meta.toolKey,
            sopType: meta.sopType,
            estimatedMinutes: meta.estimatedMinutes,
            createdAt: new Date(),
            updatedAt: new Date(),
        });
        logger.info(`[SOP Seed] Inserted: ${meta.title}`);
      }
    } catch (err) {
      logger.error({ err: err }, `[SOP Seed] Failed to seed ${filename}:`);
    }
  }

  logger.info("[SOP Seed] Complete.");
}
