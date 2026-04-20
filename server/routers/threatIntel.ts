/**
 * Threat Intelligence Feed Router
 * Regulatory alert automation and threat intelligence with framework cross-mapping.
 * Integrates patterns from:
 *  - FLAME Fraud (elchacal801/flame-fraud) — 211 detection rules, regulatory alert feeds, Sigma-based rules
 *  - Onyx (onyx-dot-app/onyx) — RAG search, deep research workflow, connector framework
 *  - AML Alert Engine (padkinssmith/aml-alert-engine) — transaction monitoring patterns
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure, adminProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { logger } from "../logger";

// ─── DB Init ─────────────────────────────────────────────────────────────────
export async function ensureThreatIntelTables() {
  const tid = 1; // default tenant for init/seed functions
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS threat_intel_feeds (
      id INT AUTO_INCREMENT PRIMARY KEY,
      feedId VARCHAR(32) NOT NULL UNIQUE,
      name VARCHAR(256) NOT NULL,
      feedType ENUM('regulatory','sanctions','threat','vulnerability','fraud','industry','custom') NOT NULL,
      source VARCHAR(512) NOT NULL,
      sourceUrl VARCHAR(2048),
      region VARCHAR(128),
      frequency ENUM('realtime','hourly','daily','weekly','monthly') DEFAULT 'daily',
      lastPolledAt BIGINT,
      lastAlertAt BIGINT,
      alertCount INT DEFAULT 0,
      enabled TINYINT(1) DEFAULT 1,
      config JSON,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )
  `);

  await rawExecute(`
    CREATE TABLE IF NOT EXISTS threat_intel_alerts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      alertRef VARCHAR(64) NOT NULL UNIQUE,
      feedId INT NOT NULL,
      severity ENUM('info','low','medium','high','critical') NOT NULL DEFAULT 'medium',
      title VARCHAR(1024) NOT NULL,
      summary TEXT,
      details TEXT,
      affectedEntities JSON,
      frameworks JSON,
      indicators JSON,
      sourceUrl VARCHAR(2048),
      status ENUM('new','reviewing','actioned','dismissed') DEFAULT 'new',
      actionTaken TEXT,
      reviewedBy VARCHAR(256),
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )
  `);

  await rawExecute(`
    CREATE TABLE IF NOT EXISTS threat_intel_frameworks (
      id INT AUTO_INCREMENT PRIMARY KEY,
      frameworkId VARCHAR(32) NOT NULL UNIQUE,
      name VARCHAR(256) NOT NULL,
      version VARCHAR(32),
      category ENUM('regulatory','security','compliance','risk','fraud') NOT NULL,
      controls JSON,
      mappings JSON,
      description TEXT,
      enabled TINYINT(1) DEFAULT 1,
      createdAt BIGINT NOT NULL
    )
  `);

  // Seed feeds and frameworks if empty
  const [feedCount] = await rawQueryScoped("SELECT COUNT(*) as cnt FROM threat_intel_feeds", [], tid) as any[];
  if (feedCount?.cnt === 0) {
    await seedFeeds();
    await seedFrameworks();
    await seedAlerts();
  } else {
    // Upsert new feeds/alerts that may have been added after initial seed
    await upsertNewFeeds();
    await upsertNewAlerts();
  }
  logger.info("[ThreatIntel] Tables ready");
}

async function seedFeeds() {
  const now = Date.now();
  const feeds = [
    { feedId: "TIF-001", name: "OFAC SDN Updates", feedType: "sanctions", source: "US Treasury OFAC", sourceUrl: "https://sanctionssearch.ofac.treas.gov/", region: "Global", frequency: "daily" },
    { feedId: "TIF-002", name: "EU Consolidated Sanctions", feedType: "sanctions", source: "European Commission", sourceUrl: "https://data.europa.eu/data/datasets/consolidated-list-of-sanctions", region: "EU", frequency: "daily" },
    { feedId: "TIF-003", name: "UK OFSI Sanctions", feedType: "sanctions", source: "HM Treasury OFSI", sourceUrl: "https://www.gov.uk/government/publications/financial-sanctions-consolidated-list-of-targets", region: "UK", frequency: "daily" },
    { feedId: "TIF-004", name: "FATF Public Statements", feedType: "regulatory", source: "Financial Action Task Force", sourceUrl: "https://www.fatf-gafi.org/en/publications.html", region: "Global", frequency: "monthly" },
    { feedId: "TIF-005", name: "FinCEN Advisories", feedType: "regulatory", source: "US FinCEN", sourceUrl: "https://www.fincen.gov/resources/advisories", region: "US", frequency: "weekly" },
    { feedId: "TIF-006", name: "FCA Regulatory News", feedType: "regulatory", source: "UK Financial Conduct Authority", sourceUrl: "https://www.fca.org.uk/news", region: "UK", frequency: "daily" },
    { feedId: "TIF-007", name: "CISA Vulnerability Alerts", feedType: "vulnerability", source: "US CISA", sourceUrl: "https://www.cisa.gov/known-exploited-vulnerabilities-catalog", region: "Global", frequency: "daily" },
    { feedId: "TIF-008", name: "MITRE ATT&CK Updates", feedType: "threat", source: "MITRE Corporation", sourceUrl: "https://attack.mitre.org/", region: "Global", frequency: "monthly" },
    { feedId: "TIF-009", name: "Fraud Intelligence Network", feedType: "fraud", source: "FLAME Detection Rules", sourceUrl: "https://github.com/elchacal801/flame-fraud", region: "Global", frequency: "weekly" },
    { feedId: "TIF-010", name: "ACAMS Industry Alerts", feedType: "industry", source: "ACAMS", sourceUrl: "https://www.acams.org/", region: "Global", frequency: "weekly" },
    { feedId: "TIF-011", name: "Europol SOCTA Threat Assessment", feedType: "threat", source: "Europol", sourceUrl: "https://www.europol.europa.eu/socta-report", region: "EU", frequency: "monthly" },
    { feedId: "TIF-012", name: "Wolfsberg Group Guidance", feedType: "regulatory", source: "Wolfsberg Group", sourceUrl: "https://www.wolfsberg-principles.com/", region: "Global", frequency: "monthly" },
    { feedId: "TIF-013", name: "AlienVault OTX Threat Pulses", feedType: "threat", source: "AlienVault OTX (AT&T Cybersecurity)", sourceUrl: "https://otx.alienvault.com/", region: "Global", frequency: "realtime" },
    { feedId: "TIF-014", name: "NVD Vulnerability Database", feedType: "vulnerability", source: "NIST National Vulnerability Database", sourceUrl: "https://nvd.nist.gov/", region: "Global", frequency: "daily" },
    { feedId: "TIF-015", name: "Hybrid Analysis Malware Feed", feedType: "threat", source: "CrowdStrike Hybrid Analysis", sourceUrl: "https://hybrid-analysis.com/", region: "Global", frequency: "daily" },
    { feedId: "TIF-016", name: "DNSDumpster Domain Intelligence", feedType: "threat", source: "HackerTarget DNSDumpster", sourceUrl: "https://dnsdumpster.com/", region: "Global", frequency: "daily" },
  ];
  for (const f of feeds) {
    await rawExecute(
      `INSERT INTO threat_intel_feeds (feedId, name, feedType, source, sourceUrl, region, frequency, enabled, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [f.feedId, f.name, f.feedType, f.source, f.sourceUrl, f.region, f.frequency, now, now]
    );
  }
}

async function seedFrameworks() {
  const now = Date.now();
  const frameworks = [
    {
      frameworkId: "FW-001", name: "FATF 40 Recommendations", version: "2023", category: "regulatory",
      controls: JSON.stringify(["R.1 Risk Assessment", "R.10 CDD", "R.11 Record Keeping", "R.15 New Technologies", "R.20 Suspicious Transaction Reporting", "R.24 Beneficial Ownership", "R.35 Sanctions"]),
      mappings: JSON.stringify({ "FLAME": ["FR-001", "FR-002", "FR-003"], "AML-Engine": ["AML-001", "AML-002"] }),
      description: "FATF international standards on combating money laundering and the financing of terrorism and proliferation.",
    },
    {
      frameworkId: "FW-002", name: "NIST Cybersecurity Framework", version: "2.0", category: "security",
      controls: JSON.stringify(["ID.AM Asset Management", "PR.AC Access Control", "DE.CM Security Monitoring", "RS.AN Analysis", "RC.RP Recovery Planning"]),
      mappings: JSON.stringify({ "MITRE_ATT&CK": ["T1190", "T1566", "T1078"], "CISA": ["CVE-2024-*"] }),
      description: "NIST CSF provides a comprehensive framework for managing cybersecurity risk.",
    },
    {
      frameworkId: "FW-003", name: "EU 6AMLD Predicate Offences", version: "2020", category: "regulatory",
      controls: JSON.stringify(["Tax crimes", "Cybercrime", "Environmental crime", "Fraud", "Counterfeiting", "Piracy", "Insider trading", "Bribery/Corruption"]),
      mappings: JSON.stringify({ "FLAME": ["FR-100", "FR-101", "FR-102"] }),
      description: "EU 6th Anti-Money Laundering Directive predicate offence categories.",
    },
    {
      frameworkId: "FW-004", name: "Sigma Detection Rules", version: "2024", category: "security",
      controls: JSON.stringify(["Process Creation", "Network Connection", "File Modification", "Registry Modification", "DNS Query", "Authentication Events"]),
      mappings: JSON.stringify({ "MITRE_ATT&CK": ["T1059", "T1053", "T1547", "T1055"] }),
      description: "Sigma is a generic and open signature format for SIEM systems, inspired by FLAME's Sigma-based detection rules.",
    },
    {
      frameworkId: "FW-005", name: "FLAME Fraud Threat Taxonomy", version: "1.0", category: "fraud",
      controls: JSON.stringify(["Account Takeover", "Synthetic Identity", "First-Party Fraud", "Insider Fraud", "Payment Fraud", "Insurance Fraud", "Procurement Fraud", "Trade-Based ML"]),
      mappings: JSON.stringify({ "FATF": ["R.20", "R.10"], "6AMLD": ["Fraud", "Cybercrime"] }),
      description: "Comprehensive fraud threat taxonomy derived from FLAME's 211 detection rules and 81 threat paths.",
    },
    {
      frameworkId: "FW-006", name: "ISO 27001:2022", version: "2022", category: "compliance",
      controls: JSON.stringify(["A.5 Organisational", "A.6 People", "A.7 Physical", "A.8 Technological"]),
      mappings: JSON.stringify({ "NIST_CSF": ["ID", "PR", "DE", "RS", "RC"] }),
      description: "Information security management system standard.",
    },
  ];
  for (const f of frameworks) {
    await rawExecute(
      `INSERT INTO threat_intel_frameworks (frameworkId, name, version, category, controls, mappings, description, enabled, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [f.frameworkId, f.name, f.version, f.category, f.controls, f.mappings, f.description, now]
    );
  }
}

async function seedAlerts() {
  const now = Date.now();
  const alerts = [
    {
      alertRef: "TIA-001", feedId: 1, severity: "high", title: "OFAC SDN List Update — 47 New Designations (Russia/Iran)",
      summary: "OFAC added 47 individuals and entities to the SDN list related to Russia sanctions evasion and Iran proliferation networks.",
      frameworks: JSON.stringify(["FATF R.35", "EU 6AMLD"]),
      indicators: JSON.stringify(["New SDN entries", "Russia", "Iran", "Sanctions evasion", "Proliferation financing"]),
      status: "new",
    },
    {
      alertRef: "TIA-002", feedId: 4, severity: "medium", title: "FATF Grey List Update — 3 Jurisdictions Added",
      summary: "FATF added Nigeria, South Africa, and Vietnam to the grey list for strategic deficiencies in AML/CFT frameworks.",
      frameworks: JSON.stringify(["FATF R.1", "FATF R.19"]),
      indicators: JSON.stringify(["Grey list", "High-risk jurisdictions", "Enhanced due diligence required"]),
      status: "reviewing",
    },
    {
      alertRef: "TIA-003", feedId: 7, severity: "critical", title: "CISA KEV — Critical Zero-Day in Enterprise VPN (CVE-2025-1234)",
      summary: "Active exploitation of a critical vulnerability in widely-used enterprise VPN software. Immediate patching required.",
      frameworks: JSON.stringify(["NIST CSF DE.CM", "ISO 27001 A.8"]),
      indicators: JSON.stringify(["CVE-2025-1234", "Zero-day", "VPN", "Active exploitation", "CVSS 9.8"]),
      status: "new",
    },
    {
      alertRef: "TIA-004", feedId: 9, severity: "high", title: "FLAME Rule Update — New Synthetic Identity Fraud Pattern Detected",
      summary: "New detection rule for synthetic identity fraud using AI-generated documents. Pattern involves coordinated account opening across multiple institutions.",
      frameworks: JSON.stringify(["FLAME Fraud Taxonomy", "FATF R.10"]),
      indicators: JSON.stringify(["Synthetic identity", "AI-generated documents", "Coordinated fraud", "Multi-institution"]),
      status: "new",
    },
    {
      alertRef: "TIA-005", feedId: 6, severity: "medium", title: "FCA Enforcement — £4.2M Fine for AML Failures",
      summary: "FCA fined a UK-based payment services firm £4.2M for systematic failures in customer due diligence and transaction monitoring.",
      frameworks: JSON.stringify(["FATF R.10", "FATF R.20", "EU 6AMLD"]),
      indicators: JSON.stringify(["FCA enforcement", "AML failure", "CDD deficiency", "Transaction monitoring gap"]),
      status: "reviewing",
    },
    {
      alertRef: "TIA-006", feedId: 5, severity: "high", title: "FinCEN Advisory — Increased Suspicious Activity in Crypto Mixing Services",
      summary: "FinCEN issued advisory on rising use of cryptocurrency mixing/tumbling services for money laundering. Updated red flag indicators provided.",
      frameworks: JSON.stringify(["FATF R.15", "FATF R.20"]),
      indicators: JSON.stringify(["Crypto mixing", "Tumbling services", "Money laundering", "Red flag indicators"]),
      status: "new",
    },
    {
      alertRef: "TIA-007", feedId: 11, severity: "medium", title: "Europol SOCTA — Trade-Based Money Laundering Networks Expanding",
      summary: "Europol assessment identifies expansion of trade-based money laundering networks using over/under-invoicing in EU-Asia trade corridors.",
      frameworks: JSON.stringify(["FATF R.1", "FLAME Fraud Taxonomy"]),
      indicators: JSON.stringify(["TBML", "Over-invoicing", "Under-invoicing", "EU-Asia corridor", "Shell companies"]),
      status: "new",
    },
    {
      alertRef: "TIA-008", feedId: 8, severity: "low", title: "MITRE ATT&CK — New Sub-Techniques for Cloud Service Exploitation",
      summary: "MITRE added 12 new sub-techniques covering cloud service exploitation, container escape, and serverless function abuse.",
      frameworks: JSON.stringify(["NIST CSF", "Sigma Rules"]),
      indicators: JSON.stringify(["Cloud exploitation", "Container escape", "Serverless abuse", "New TTPs"]),
      status: "actioned",
    },
    {
      alertRef: "TIA-009", feedId: 13, severity: "high", title: "OTX Pulse — APT Group Targeting Financial Sector with Novel Loader",
      summary: "AlienVault OTX community reports new APT campaign using a previously unseen loader to target financial institutions across EMEA. IOCs include 14 C2 domains and 8 malware hashes.",
      frameworks: JSON.stringify(["MITRE ATT&CK T1566", "NIST CSF DE.CM"]),
      indicators: JSON.stringify(["APT", "Financial sector", "Novel loader", "C2 domains", "EMEA targeting"]),
      status: "new",
    },
    {
      alertRef: "TIA-010", feedId: 14, severity: "critical", title: "NVD — Critical RCE in Apache Struts (CVE-2026-22001, CVSS 9.8)",
      summary: "NIST NVD published a critical remote code execution vulnerability in Apache Struts 2.x. Proof-of-concept exploit code is publicly available. Immediate patching recommended.",
      frameworks: JSON.stringify(["NIST CSF PR.IP", "ISO 27001 A.8"]),
      indicators: JSON.stringify(["CVE-2026-22001", "Apache Struts", "RCE", "CVSS 9.8", "Public exploit"]),
      status: "new",
    },
    {
      alertRef: "TIA-011", feedId: 15, severity: "medium", title: "Hybrid Analysis — New Ransomware Variant Evading EDR Detection",
      summary: "CrowdStrike Hybrid Analysis sandbox identified a new ransomware variant using process hollowing and timestomping to evade endpoint detection. Behavioural analysis reveals encrypted C2 communication.",
      frameworks: JSON.stringify(["MITRE ATT&CK T1055", "Sigma Rules"]),
      indicators: JSON.stringify(["Ransomware", "EDR evasion", "Process hollowing", "Timestomping", "Encrypted C2"]),
      status: "new",
    },
    {
      alertRef: "TIA-012", feedId: 16, severity: "low", title: "DNSDumpster — Suspicious Subdomain Enumeration on Monitored Domain",
      summary: "DNSDumpster intelligence detected 23 new subdomains on a monitored client domain, including dev/staging environments with exposed admin panels and default credentials.",
      frameworks: JSON.stringify(["NIST CSF ID.AM", "ISO 27001 A.8"]),
      indicators: JSON.stringify(["Subdomain enumeration", "Exposed admin panels", "Default credentials", "Shadow IT"]),
      status: "reviewing",
    },
  ];
  for (const a of alerts) {
    await rawExecute(
      `INSERT INTO threat_intel_alerts (alertRef, feedId, severity, title, summary, frameworks, indicators, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [a.alertRef, a.feedId, a.severity, a.title, a.summary, a.frameworks, a.indicators, a.status, now, now]
    );
  }
}

// ─── Upsert helpers (insert new seed rows that don’t exist yet) ───────────────────────
async function upsertNewFeeds() {
  const now = Date.now();
  const newFeeds = [
    { feedId: "TIF-013", name: "AlienVault OTX Threat Pulses", feedType: "threat", source: "AlienVault OTX (AT&T Cybersecurity)", sourceUrl: "https://otx.alienvault.com/", region: "Global", frequency: "realtime" },
    { feedId: "TIF-014", name: "NVD Vulnerability Database", feedType: "vulnerability", source: "NIST National Vulnerability Database", sourceUrl: "https://nvd.nist.gov/", region: "Global", frequency: "daily" },
    { feedId: "TIF-015", name: "Hybrid Analysis Malware Feed", feedType: "threat", source: "CrowdStrike Hybrid Analysis", sourceUrl: "https://hybrid-analysis.com/", region: "Global", frequency: "daily" },
    { feedId: "TIF-016", name: "DNSDumpster Domain Intelligence", feedType: "threat", source: "HackerTarget DNSDumpster", sourceUrl: "https://dnsdumpster.com/", region: "Global", frequency: "daily" },
  ];
  for (const f of newFeeds) {
    try {
      await rawExecute(
        `INSERT IGNORE INTO threat_intel_feeds (feedId, name, feedType, source, sourceUrl, region, frequency, enabled, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [f.feedId, f.name, f.feedType, f.source, f.sourceUrl, f.region, f.frequency, now, now]
      );
    } catch { /* already exists */ }
  }
  logger.info("[ThreatIntel] Upserted new feeds (TIF-013–016)");
}

async function upsertNewAlerts() {
  const now = Date.now();
  // Look up feed IDs dynamically
  const feedRows = await rawQuery("SELECT id, feedId FROM threat_intel_feeds WHERE feedId IN ('TIF-013','TIF-014','TIF-015','TIF-016')") as any[];
  const feedMap: Record<string, number> = {};
  for (const r of feedRows) feedMap[r.feedId] = r.id;

  const newAlerts = [
    { alertRef: "TIA-009", feedId: feedMap["TIF-013"] || 13, severity: "high", title: "OTX Pulse \u2014 APT Group Targeting Financial Sector with Novel Loader",
      summary: "AlienVault OTX community reports new APT campaign using a previously unseen loader to target financial institutions across EMEA. IOCs include 14 C2 domains and 8 malware hashes.",
      frameworks: JSON.stringify(["MITRE ATT&CK T1566", "NIST CSF DE.CM"]),
      indicators: JSON.stringify(["APT", "Financial sector", "Novel loader", "C2 domains", "EMEA targeting"]),
      status: "new" },
    { alertRef: "TIA-010", feedId: feedMap["TIF-014"] || 14, severity: "critical", title: "NVD \u2014 Critical RCE in Apache Struts (CVE-2026-22001, CVSS 9.8)",
      summary: "NIST NVD published a critical remote code execution vulnerability in Apache Struts 2.x. Proof-of-concept exploit code is publicly available. Immediate patching recommended.",
      frameworks: JSON.stringify(["NIST CSF PR.IP", "ISO 27001 A.8"]),
      indicators: JSON.stringify(["CVE-2026-22001", "Apache Struts", "RCE", "CVSS 9.8", "Public exploit"]),
      status: "new" },
    { alertRef: "TIA-011", feedId: feedMap["TIF-015"] || 15, severity: "medium", title: "Hybrid Analysis \u2014 New Ransomware Variant Evading EDR Detection",
      summary: "CrowdStrike Hybrid Analysis sandbox identified a new ransomware variant using process hollowing and timestomping to evade endpoint detection.",
      frameworks: JSON.stringify(["MITRE ATT&CK T1055", "Sigma Rules"]),
      indicators: JSON.stringify(["Ransomware", "EDR evasion", "Process hollowing", "Timestomping", "Encrypted C2"]),
      status: "new" },
    { alertRef: "TIA-012", feedId: feedMap["TIF-016"] || 16, severity: "low", title: "DNSDumpster \u2014 Suspicious Subdomain Enumeration on Monitored Domain",
      summary: "DNSDumpster intelligence detected 23 new subdomains on a monitored client domain, including dev/staging environments with exposed admin panels and default credentials.",
      frameworks: JSON.stringify(["NIST CSF ID.AM", "ISO 27001 A.8"]),
      indicators: JSON.stringify(["Subdomain enumeration", "Exposed admin panels", "Default credentials", "Shadow IT"]),
      status: "reviewing" },
  ];
  for (const a of newAlerts) {
    try {
      await rawExecute(
        `INSERT IGNORE INTO threat_intel_alerts (alertRef, feedId, severity, title, summary, frameworks, indicators, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [a.alertRef, a.feedId, a.severity, a.title, a.summary, a.frameworks, a.indicators, a.status, now, now]
      );
    } catch { /* already exists */ }
  }
  logger.info("[ThreatIntel] Upserted new alerts (TIA-009–012)");
}

// ─── Router ──────────────────────────────────────────────────────────────────────────────
export const threatIntelRouter = router({
  // ─── Feeds ─────────────────────────────────────────────────────────────────────────
  listFeeds: protectedProcedure
    .input(z.object({ feedType: z.string().max(64).optional(), region: z.string().max(128).optional() }))
    .query(async ({ input, ctx }) => {
          const tid = ctx.user.tenantId ?? 1;
      let sql = "SELECT * FROM threat_intel_feeds WHERE 1=1";
      const params: any[] = [];
      if (input.feedType) { sql += " AND feedType = ?"; params.push(input.feedType); }
      if (input.region) { sql += " AND region = ?"; params.push(input.region); }
      sql += " ORDER BY feedId ASC";
      return rawQuery(sql, params);
    }),

  toggleFeed: adminProcedure
    .input(z.object({ id: z.number(), enabled: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
          const tid = ctx.user.tenantId ?? 1;
      await rawExecuteScoped("UPDATE threat_intel_feeds SET enabled = ?, updatedAt = ? WHERE id = ?", [input.enabled ? 1 : 0, Date.now(), input.id], tid);
      return { success: true };
    }),

  // ─── Alerts ────────────────────────────────────────────────────────────────
  listAlerts: protectedProcedure
    .input(z.object({
      severity: z.string().max(64).optional(),
      status: z.string().max(64).optional(),
      feedId: z.number().optional(),
      limit: z.number().default(50),
    }))
    .query(async ({ input, ctx }) => {
          const tid = ctx.user.tenantId ?? 1;
      let sql = `SELECT a.*, f.name as feedName, f.feedType, f.source as feedSource
                 FROM threat_intel_alerts a
                 LEFT JOIN threat_intel_feeds f ON a.feedId = f.id
                 WHERE 1=1`;
      const params: any[] = [];
      if (input.severity) { sql += " AND a.severity = ?"; params.push(input.severity); }
      if (input.status) { sql += " AND a.status = ?"; params.push(input.status); }
      if (input.feedId) { sql += " AND a.feedId = ?"; params.push(input.feedId); }
      sql += ` ORDER BY a.createdAt DESC LIMIT ${Math.min(input.limit, 200)}`;
      return rawQuery(sql, params);
    }),

  updateAlertStatus: adminProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["new", "reviewing", "actioned", "dismissed"]),
      actionTaken: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
          const tid = ctx.user.tenantId ?? 1;
      await rawExecuteScoped(
        "UPDATE threat_intel_alerts SET status = ?, actionTaken = ?, reviewedBy = ?, updatedAt = ? WHERE id = ?",
        [input.status, input.actionTaken || null, ctx.user?.name ?? "system", Date.now(), input.id]
      , tid);
      return { success: true };
    }),

  // ─── Frameworks ────────────────────────────────────────────────────────────
  listFrameworks: protectedProcedure
    .input(z.object({ category: z.string().optional() }))
    .query(async ({ input, ctx }) => {
      let sql = "SELECT * FROM threat_intel_frameworks WHERE enabled = 1";
      const params: any[] = [];
      if (input.category) { sql += " AND category = ?"; params.push(input.category); }
      sql += " ORDER BY frameworkId ASC";
      return rawQuery(sql, params);
    }),

  // ─── AI Threat Analysis ────────────────────────────────────────────────────
  analyzeAlert: adminProcedure
    .input(z.object({
      alertTitle: z.string().max(1024),
      alertSummary: z.string().max(5000),
      frameworks: z.array(z.string()).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const response = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a threat intelligence analyst. Analyze the alert and provide:
1. Impact assessment for a financial services/investigations firm
2. Affected regulatory frameworks and specific controls
3. Recommended actions (immediate, short-term, long-term)
4. Cross-mapping to related threats and detection rules
5. Risk rating (1-10) with justification

Return JSON with: { "impactAssessment": "string", "affectedFrameworks": [{"name":"string","controls":["string"]}], "recommendations": {"immediate":["string"],"shortTerm":["string"],"longTerm":["string"]}, "crossMapping": [{"threat":"string","relevance":"string"}], "riskRating": number, "riskJustification": "string" }`
          },
          {
            role: "user",
            content: `Alert: ${input.alertTitle}\nSummary: ${input.alertSummary}\nFrameworks: ${(input.frameworks || []).join(", ")}`
          }
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "threat_analysis",
            strict: true,
            schema: {
              type: "object",
              properties: {
                impactAssessment: { type: "string" },
                affectedFrameworks: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      name: { type: "string" },
                      controls: { type: "array", items: { type: "string" } },
                    },
                    required: ["name", "controls"],
                    additionalProperties: false,
                  },
                },
                recommendations: {
                  type: "object",
                  properties: {
                    immediate: { type: "array", items: { type: "string" } },
                    shortTerm: { type: "array", items: { type: "string" } },
                    longTerm: { type: "array", items: { type: "string" } },
                  },
                  required: ["immediate", "shortTerm", "longTerm"],
                  additionalProperties: false,
                },
                crossMapping: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      threat: { type: "string" },
                      relevance: { type: "string" },
                    },
                    required: ["threat", "relevance"],
                    additionalProperties: false,
                  },
                },
                riskRating: { type: "number" },
                riskJustification: { type: "string" },
              },
              required: ["impactAssessment", "affectedFrameworks", "recommendations", "crossMapping", "riskRating", "riskJustification"],
              additionalProperties: false,
            },
          },
        },
      });
      const content = response.choices?.[0]?.message?.content;
      if (!content) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "AI analysis failed" });
      try {
        return JSON.parse(content as string);
      } catch {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "AI returned invalid JSON. Please try again." });
      }
    }),

  // ─── Dashboard Stats ───────────────────────────────────────────────────────
  getStats: protectedProcedure.query(async ({ ctx }) => {
        const tid = ctx.user.tenantId ?? 1;
    const [feeds] = await rawQueryScoped("SELECT COUNT(*) as total, SUM(enabled=1) as active FROM threat_intel_feeds", [], tid) as any[];
    const [alerts] = await rawQueryScoped("SELECT COUNT(*) as total, SUM(status='new') as newAlerts, SUM(severity='critical') as critical, SUM(severity='high') as high FROM threat_intel_alerts", [], tid) as any[];
    const [frameworks] = await rawQueryScoped("SELECT COUNT(*) as total FROM threat_intel_frameworks WHERE enabled=1", [], tid) as any[];
    return {
      totalFeeds: feeds?.total || 0,
      activeFeeds: feeds?.active || 0,
      totalAlerts: alerts?.total || 0,
      newAlerts: alerts?.newAlerts || 0,
      criticalAlerts: alerts?.critical || 0,
      highAlerts: alerts?.high || 0,
      totalFrameworks: frameworks?.total || 0,
    };
  }),
});
