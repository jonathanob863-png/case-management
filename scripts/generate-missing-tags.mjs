import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const pool = mysql.createPool(process.env.DATABASE_URL);

// Map SOP titles/categories to relevant keyword tags
function generateTags(id, title, category) {
  const t = title.toLowerCase();
  const c = (category || "").toLowerCase();
  const tags = new Set();

  // Category-based tags
  if (c.includes("report")) tags.add("report");
  if (c.includes("compliance")) tags.add("compliance");
  if (c.includes("investigation")) tags.add("investigation");
  if (c.includes("intelligence")) tags.add("intelligence");
  if (c.includes("monitoring")) tags.add("monitoring");
  if (c.includes("case management")) tags.add("case management");
  if (c.includes("scorecard")) tags.add("scorecard");
  if (c.includes("administration")) tags.add("administration");
  if (c.includes("team management")) tags.add("team management");
  if (c.includes("iso")) tags.add("ISO compliance");
  if (c.includes("detection")) { tags.add("detection"); tags.add("monitoring"); }
  if (c.includes("ai")) { tags.add("AI"); tags.add("automation"); }
  if (c.includes("training")) tags.add("training");
  if (c.includes("razor")) tags.add("RAZOR");
  if (c.includes("sop bot")) tags.add("SOP bot");

  // Title-based keyword extraction
  const titleKeywords = {
    "analyst": ["analyst", "workflow"],
    "case management": ["case management", "case lifecycle", "triage"],
    "case workflow": ["case management", "workflow", "stages", "lifecycle"],
    "hours tracking": ["hours tracking", "PTO", "leave management", "time management"],
    "pto": ["PTO", "leave management", "scheduling"],
    "intel monitoring": ["intelligence", "monitoring", "alerts", "OSINT"],
    "razor": ["RAZOR", "intelligence", "threat assessment"],
    "crypto report": ["cryptocurrency", "blockchain", "crypto report", "financial crime"],
    "due diligence": ["due diligence", "KYC", "background check"],
    "affiliations": ["affiliations", "corporate links", "entity relationships"],
    "entity": ["entity", "corporate", "company profile"],
    "human rights": ["human rights", "ESG", "ethical compliance"],
    "individual": ["individual", "person", "background check"],
    "scorecard": ["scorecard", "metrics", "KPI", "performance"],
    "training": ["training", "development", "certification", "onboarding"],
    "video review": ["video", "review", "evidence", "investigation"],
    "watchlist": ["watchlist", "sanctions", "screening", "PEP"],
    "weekly recap": ["weekly recap", "summary", "report generation"],
    "writing style": ["writing standards", "style guide", "documentation"],
    "custom dashboard": ["dashboard", "customisation", "widgets", "analytics"],
    "data classification": ["data classification", "sensitivity", "GDPR", "data governance"],
    "domain management": ["domain", "infrastructure", "DNS", "administration"],
    "entity graph": ["entity graph", "network analysis", "relationship mapping"],
    "gdpr compliance gate": ["GDPR", "compliance gate", "data protection", "privacy"],
    "gdpr compliance": ["GDPR", "data protection", "privacy", "regulation"],
    "global search": ["search", "global search", "query", "discovery"],
    "iso 27009": ["ISO 27009", "sector controls", "information security", "audit"],
    "jml tracker": ["JML", "joiners movers leavers", "access management", "identity"],
    "location monitor": ["location", "geolocation", "monitoring", "travel risk"],
    "mcp security": ["MCP", "security dashboard", "threat monitoring", "vulnerability"],
    "regulatory monitor": ["regulatory", "compliance monitoring", "legislation", "updates"],
    "requester portal": ["requester portal", "service request", "intake", "submission"],
    "stream view": ["stream view", "activity feed", "real-time", "updates"],
    "subject monitoring": ["subject monitoring", "continuous monitoring", "alerts", "risk"],
    "tenant administration": ["tenant", "administration", "multi-tenancy", "configuration"],
    "workflow stages": ["workflow", "stages", "approval", "process management"],
    "admin console": ["admin console", "system administration", "configuration", "settings"],
    "ai governance": ["AI governance", "model oversight", "ethics", "automation"],
    "analyst schedules": ["analyst", "scheduling", "rota", "capacity planning"],
    "exec intel dashboard": ["executive intelligence", "dashboard", "monitoring", "VIP"],
    "exec summary": ["executive summary", "report", "briefing", "overview"],
    "financial investigations": ["financial crime", "investigation", "AML", "fraud"],
    "hr investigations": ["HR", "investigation", "workplace", "employee relations"],
    "identity governance": ["identity governance", "access control", "IAM", "permissions"],
    "kyc aml hub": ["KYC", "AML", "customer due diligence", "compliance"],
    "online risk profile": ["ORP", "online risk", "digital footprint", "social media"],
    "saved snapshots": ["snapshots", "evidence preservation", "archival", "capture"],
    "security log": ["security log", "audit trail", "access log", "monitoring"],
    "system health": ["system health", "monitoring", "uptime", "diagnostics"],
    "team analytics": ["team analytics", "performance", "metrics", "productivity"],
    "background investigations": ["background check", "investigation", "vetting", "screening"],
    "detection engine": ["detection engine", "rules", "alerts", "anomaly detection"],
    "osint search automation": ["OSINT", "search automation", "intelligence gathering", "scraping"],
    "threat intelligence feed": ["threat intelligence", "feeds", "IOC", "cyber threat"],
    "agent security scanning": ["agent security", "scanning", "vulnerability", "code review"],
    "automated report builder": ["report builder", "automation", "template", "generation"],
    "notification rules engine": ["notifications", "rules engine", "alerts", "automation"],
    "periodic reviews": ["periodic review", "compliance", "audit", "recertification"],
    "stakeholder portal": ["stakeholder", "portal", "communication", "reporting"],
    "hours capacity management": ["capacity management", "hours", "resource planning", "workload"],
    "service request portal": ["service request", "portal", "intake", "ticketing"],
    "workspace integrations": ["workspace", "integrations", "API", "connectors"],
    "analyst workflow": ["analyst", "workflow", "process", "operations"],
    "manager approval": ["manager", "approval", "review", "authorisation"],
    "analyst queue": ["analyst queue", "task assignment", "workload", "prioritisation"],
    "bulk team upload": ["bulk upload", "team management", "import", "onboarding"],
    "cost scorecard": ["cost scorecard", "financial metrics", "budget", "cost analysis"],
    "report template engine": ["report template", "template engine", "generation", "customisation"],
    "review workflow": ["review workflow", "approval", "quality assurance", "sign-off"],
    "search builder": ["search builder", "query construction", "boolean search", "OSINT"],
    "triveracore": ["TriveraCore", "platform", "operations"],
    "supply chain": ["supply chain", "cargo theft", "logistics", "investigation"],
    "investigation report": ["investigation report", "IR", "findings", "analysis"],
    "financial crime report": ["financial crime", "FinCrime", "SAR", "report"],
    "risk assessment": ["risk assessment", "threat analysis", "vulnerability", "mitigation"],
    "skill architecture": ["skill architecture", "design pattern", "modular", "extensibility"],
  };

  for (const [keyword, kwTags] of Object.entries(titleKeywords)) {
    if (t.includes(keyword)) {
      for (const tag of kwTags) tags.add(tag);
    }
  }

  // If we still have very few tags, add generic ones from the title
  if (tags.size < 3) {
    // Extract meaningful words from title
    const stopWords = new Set(["standard", "operating", "procedure", "working", "instruction", "guide", "the", "a", "an", "and", "or", "for", "of", "in", "to", "with", "on", "by", "at", "from", "sop"]);
    const words = t.replace(/[—–\-()]/g, " ").split(/\s+/).filter(w => w.length > 2 && !stopWords.has(w));
    for (const w of words.slice(0, 4)) {
      tags.add(w);
    }
  }

  return [...tags].slice(0, 8);
}

async function main() {
  const [rows] = await pool.query(
    `SELECT id, title, category FROM sops WHERE deletedAt IS NULL AND (tags IS NULL OR tags = '')`
  );

  console.log(`Found ${rows.length} SOPs without tags\n`);

  let updated = 0;
  for (const row of rows) {
    const tags = generateTags(row.id, row.title, row.category);
    if (tags.length > 0) {
      const tagStr = tags.join(",");
      await pool.execute(`UPDATE sops SET tags = ? WHERE id = ?`, [tagStr, row.id]);
      updated++;
      console.log(`  [${row.id}] "${row.title}" → ${tags.join(", ")}`);
    } else {
      console.log(`  [${row.id}] "${row.title}" — NO TAGS GENERATED (skipped)`);
    }
  }

  console.log(`\n✅ Updated ${updated} of ${rows.length} SOPs with generated tags`);

  // Final stats
  const [total] = await pool.query(`SELECT COUNT(*) as cnt FROM sops WHERE deletedAt IS NULL`);
  const [withTags] = await pool.query(`SELECT COUNT(*) as cnt FROM sops WHERE deletedAt IS NULL AND tags IS NOT NULL AND tags != ''`);
  const [without] = await pool.query(`SELECT COUNT(*) as cnt FROM sops WHERE deletedAt IS NULL AND (tags IS NULL OR tags = '')`);
  console.log(`\nFinal: ${total[0].cnt} total SOPs, ${withTags[0].cnt} with tags, ${without[0].cnt} without tags`);

  await pool.end();
}

main().catch(console.error);
