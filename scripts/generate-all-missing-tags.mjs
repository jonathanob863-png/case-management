/**
 * generate-all-missing-tags.mjs
 *
 * Generates proper keyword tags for ALL SOPs that currently have no tags,
 * using a comprehensive mapping from SOP titles/categories to relevant keywords.
 */
import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// Get all SOPs without tags
const [empty] = await conn.execute(
  "SELECT id, title, category FROM sops WHERE tags IS NULL OR tags = ''"
);
console.log(`Found ${empty.length} SOPs without tags\n`);

// Keyword extraction rules based on title patterns
function generateTags(title, category) {
  const t = title.toLowerCase();
  const tags = new Set();

  // Add category as a tag if meaningful
  if (category && category !== "General") {
    tags.add(category.toLowerCase());
  }

  // ── Case Management & Workflow ──
  if (t.includes("case management")) { tags.add("case management"); tags.add("workflow"); tags.add("tracking"); }
  if (t.includes("case workflow")) { tags.add("case management"); tags.add("workflow"); tags.add("lifecycle"); }
  if (t.includes("workflow stage")) { tags.add("workflow"); tags.add("stages"); tags.add("lifecycle"); }
  if (t.includes("review workflow")) { tags.add("review"); tags.add("workflow"); tags.add("quality assurance"); }
  if (t.includes("analyst queue")) { tags.add("analyst"); tags.add("queue"); tags.add("task management"); }
  if (t.includes("analyst routine")) { tags.add("analyst"); tags.add("routines"); tags.add("daily operations"); }
  if (t.includes("service request")) { tags.add("service request"); tags.add("intake"); tags.add("workflow"); }
  if (t.includes("requester portal")) { tags.add("requester"); tags.add("portal"); tags.add("intake"); tags.add("submission"); }
  if (t.includes("stream view")) { tags.add("stream"); tags.add("real-time"); tags.add("activity feed"); }

  // ── Reports ──
  if (t.includes("investigation report") || t.includes("ir ")) { tags.add("investigation report"); tags.add("IR"); tags.add("report writing"); }
  if (t.includes("due diligence report") || t.includes("ddrs")) { tags.add("due diligence"); tags.add("DDRS"); tags.add("report writing"); }
  if (t.includes("affiliations") || t.includes("ddrs-aff")) { tags.add("affiliations"); tags.add("network analysis"); }
  if (t.includes("entity") || t.includes("ddrs-ent")) { tags.add("entity"); tags.add("corporate"); }
  if (t.includes("human rights") || t.includes("ddrs-hra")) { tags.add("human rights"); tags.add("ESG"); }
  if (t.includes("individual") || t.includes("ddrs-ind")) { tags.add("individual"); tags.add("person"); }
  if (t.includes("crypto report")) { tags.add("cryptocurrency"); tags.add("blockchain"); tags.add("crypto report"); }
  if (t.includes("financial crime")) { tags.add("financial crime"); tags.add("AML"); tags.add("fraud"); }
  if (t.includes("online risk profile") || t.includes("orp")) { tags.add("ORP"); tags.add("online risk"); tags.add("digital footprint"); }
  if (t.includes("risk assessment")) { tags.add("risk assessment"); tags.add("risk scoring"); tags.add("threat analysis"); }
  if (t.includes("report template")) { tags.add("report template"); tags.add("template engine"); tags.add("automation"); }
  if (t.includes("weekly recap")) { tags.add("weekly recap"); tags.add("summary"); tags.add("reporting"); }
  if (t.includes("writing style")) { tags.add("writing standards"); tags.add("style guide"); tags.add("language"); }

  // ── Intelligence & Monitoring ──
  if (t.includes("intel") && !t.includes("intelligence")) { tags.add("intelligence"); }
  if (t.includes("intelligence")) { tags.add("intelligence"); }
  if (t.includes("razor")) { tags.add("RAZOR"); tags.add("intelligence"); tags.add("alerts"); }
  if (t.includes("monitoring")) { tags.add("monitoring"); tags.add("surveillance"); }
  if (t.includes("subject monitoring")) { tags.add("subject monitoring"); tags.add("ongoing monitoring"); tags.add("alerts"); }
  if (t.includes("location monitor")) { tags.add("location"); tags.add("geospatial"); tags.add("monitoring"); }
  if (t.includes("regulatory monitor")) { tags.add("regulatory"); tags.add("compliance"); tags.add("monitoring"); }
  if (t.includes("monitoring search")) { tags.add("monitoring"); tags.add("search"); tags.add("boolean"); }
  if (t.includes("watchlist")) { tags.add("watchlist"); tags.add("sanctions"); tags.add("screening"); }
  if (t.includes("search builder")) { tags.add("search"); tags.add("boolean"); tags.add("query builder"); }
  if (t.includes("global search")) { tags.add("search"); tags.add("global"); tags.add("discovery"); }

  // ── Compliance & GDPR ──
  if (t.includes("gdpr")) { tags.add("GDPR"); tags.add("data protection"); tags.add("privacy"); }
  if (t.includes("compliance")) { tags.add("compliance"); }
  if (t.includes("iso 27001") || t.includes("iso 27009")) { tags.add("ISO 27001"); tags.add("information security"); tags.add("audit"); }
  if (t.includes("dora")) { tags.add("DORA"); tags.add("digital resilience"); tags.add("compliance"); }
  if (t.includes("data classification")) { tags.add("data classification"); tags.add("security"); tags.add("sensitivity"); }
  if (t.includes("compliance gate")) { tags.add("compliance gate"); tags.add("approval"); tags.add("data protection"); }

  // ── Security & Administration ──
  if (t.includes("mcp security") || t.includes("security dashboard")) { tags.add("security"); tags.add("MCP"); tags.add("dashboard"); }
  if (t.includes("tenant admin")) { tags.add("tenant"); tags.add("administration"); tags.add("configuration"); }
  if (t.includes("admin console")) { tags.add("admin"); tags.add("console"); tags.add("configuration"); }
  if (t.includes("domain management")) { tags.add("domain"); tags.add("management"); tags.add("configuration"); }
  if (t.includes("agent security")) { tags.add("agent"); tags.add("security"); tags.add("scanning"); }
  if (t.includes("skill architecture")) { tags.add("skill"); tags.add("architecture"); tags.add("pattern"); }

  // ── Team & HR ──
  if (t.includes("hours tracking") || t.includes("pto")) { tags.add("hours tracking"); tags.add("PTO"); tags.add("time management"); }
  if (t.includes("scorecard") || t.includes("performance metric")) { tags.add("scorecard"); tags.add("KPI"); tags.add("performance"); }
  if (t.includes("training")) { tags.add("training"); tags.add("development"); tags.add("learning"); }
  if (t.includes("jml tracker")) { tags.add("JML"); tags.add("joiners"); tags.add("movers"); tags.add("leavers"); }
  if (t.includes("bulk team upload")) { tags.add("bulk upload"); tags.add("team management"); tags.add("onboarding"); }
  if (t.includes("shift handoff") || t.includes("handoff")) { tags.add("shift handoff"); tags.add("handover"); tags.add("continuity"); }
  if (t.includes("hr investigation")) { tags.add("HR"); tags.add("investigation"); tags.add("workplace"); }

  // ── Data & Analytics ──
  if (t.includes("custom dashboard")) { tags.add("dashboard"); tags.add("custom"); tags.add("analytics"); }
  if (t.includes("entity graph")) { tags.add("entity graph"); tags.add("network"); tags.add("visualization"); }
  if (t.includes("cost scorecard")) { tags.add("cost"); tags.add("scorecard"); tags.add("financial"); }
  if (t.includes("exec summary") || t.includes("executive")) { tags.add("executive"); tags.add("summary"); tags.add("reporting"); }

  // ── Video & Media ──
  if (t.includes("video")) { tags.add("video"); tags.add("review"); tags.add("media"); }

  // ── Saved/Archive ──
  if (t.includes("saved snapshot")) { tags.add("snapshots"); tags.add("archive"); tags.add("versioning"); }

  // ── AI & Automation ──
  if (t.includes("ai governance")) { tags.add("AI"); tags.add("governance"); tags.add("automation"); }
  if (t.includes("automated report") || t.includes("report builder")) { tags.add("automation"); tags.add("report builder"); tags.add("AI"); }

  // ── Supply Chain ──
  if (t.includes("supply chain") || t.includes("cargo theft")) { tags.add("supply chain"); tags.add("cargo"); tags.add("theft"); tags.add("investigation"); }

  // ── Analyst Schedules ──
  if (t.includes("analyst schedule")) { tags.add("scheduling"); tags.add("analyst"); tags.add("capacity"); }

  // ── Fallback: extract meaningful words from title ──
  if (tags.size === 0 || (tags.size === 1 && tags.has(category?.toLowerCase()))) {
    // Remove common suffixes
    const cleaned = t
      .replace(/— standard operating procedure/gi, "")
      .replace(/— working instruction/gi, "")
      .replace(/— guide/gi, "")
      .replace(/standard operating procedure/gi, "")
      .replace(/working instruction/gi, "")
      .trim();

    // Split into words and take meaningful ones
    const words = cleaned.split(/[\s—–-]+/).filter(w => w.length > 2);
    const stopWords = new Set(["the", "and", "for", "with", "from", "into", "that", "this", "are", "was", "has", "have"]);
    for (const w of words) {
      if (!stopWords.has(w) && tags.size < 6) {
        tags.add(w);
      }
    }
  }

  return [...tags].slice(0, 8);
}

let updated = 0;
for (const sop of empty) {
  const tags = generateTags(sop.title, sop.category);
  if (tags.length > 0) {
    await conn.execute("UPDATE sops SET tags = ? WHERE id = ?", [tags.join(","), sop.id]);
    updated++;
    console.log(`  SOP ${sop.id} "${sop.title}" → [${tags.join(", ")}]`);
  } else {
    console.log(`  SOP ${sop.id} "${sop.title}" — NO TAGS GENERATED (needs manual review)`);
  }
}

console.log(`\nUpdated ${updated} of ${empty.length} SOPs`);

// Final verification
const [finalEmpty] = await conn.execute(
  "SELECT COUNT(*) as cnt FROM sops WHERE tags IS NULL OR tags = ''"
);
console.log(`SOPs still without tags: ${finalEmpty[0].cnt}`);

// Count unique tags
const [allTags] = await conn.execute("SELECT tags FROM sops WHERE tags IS NOT NULL AND tags != ''");
const tagSet = new Set();
for (const row of allTags) {
  row.tags.split(",").map(t => t.trim()).filter(Boolean).forEach(t => tagSet.add(t));
}
console.log(`Total unique tags: ${tagSet.size}`);

await conn.end();
