/**
 * OSINT Search Automation Router
 * Multi-source automated search engine integrating patterns from:
 *  - Seekr (seekr-osint/seekr) — person database, account discovery, OSINT search guide
 *  - Last30Days (mvanhorn/last30days-skill) — multi-source research, quality scoring, watchlist monitoring
 *  - CAI (aliasrobotics/cai) — cybersecurity recon, automated assessment patterns
 *  - Onyx (onyx-dot-app/onyx) — RAG search, deep research workflow
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure, adminProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { logger } from "../logger";

// ─── DB Init ─────────────────────────────────────────────────────────────────
export async function ensureOsintSearchTables() {
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS osint_search_profiles (
      id INT AUTO_INCREMENT PRIMARY KEY,
      profileRef VARCHAR(64) NOT NULL UNIQUE,
      subjectName VARCHAR(512) NOT NULL,
      subjectType ENUM('individual','entity','domain','crypto_wallet','phone','email','username','vehicle','address') NOT NULL DEFAULT 'individual',
      knownIdentifiers JSON,
      discoveredAccounts JSON,
      socialMediaPresence JSON,
      riskIndicators JSON,
      qualityScore FLOAT DEFAULT 0,
      searchStatus ENUM('pending','in_progress','completed','monitoring') DEFAULT 'pending',
      lastSearchedAt BIGINT,
      linkedCaseId VARCHAR(64),
      notes TEXT,
      createdBy VARCHAR(256),
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )
  `);

  await rawExecute(`
    CREATE TABLE IF NOT EXISTS osint_search_results (
      id INT AUTO_INCREMENT PRIMARY KEY,
      profileId INT NOT NULL,
      source VARCHAR(256) NOT NULL,
      sourceType ENUM('social_media','public_records','news','court','corporate','financial','dark_web','domain','crypto','forum','other') NOT NULL DEFAULT 'other',
      title VARCHAR(1024),
      url VARCHAR(2048),
      snippet TEXT,
      relevanceScore FLOAT DEFAULT 0,
      sentimentScore FLOAT DEFAULT 0,
      riskLevel ENUM('none','low','medium','high','critical') DEFAULT 'none',
      metadata JSON,
      verified TINYINT(1) DEFAULT 0,
      flagged TINYINT(1) DEFAULT 0,
      createdAt BIGINT NOT NULL
    )
  `);

  await rawExecute(`
    CREATE TABLE IF NOT EXISTS osint_search_templates (
      id INT AUTO_INCREMENT PRIMARY KEY,
      templateId VARCHAR(32) NOT NULL UNIQUE,
      name VARCHAR(256) NOT NULL,
      category ENUM('person','entity','domain','financial','cyber','social','comprehensive') NOT NULL,
      description TEXT,
      searchSources JSON,
      searchQueries JSON,
      automationSteps JSON,
      riskIndicatorChecks JSON,
      estimatedDuration VARCHAR(64),
      enabled TINYINT(1) DEFAULT 1,
      createdAt BIGINT NOT NULL
    )
  `);

  await rawExecute(`
    CREATE TABLE IF NOT EXISTS osint_watchlists (
      id INT AUTO_INCREMENT PRIMARY KEY,
      watchlistRef VARCHAR(64) NOT NULL UNIQUE,
      name VARCHAR(256) NOT NULL,
      description TEXT,
      subjectIds JSON,
      searchFrequency ENUM('hourly','daily','weekly','monthly') DEFAULT 'daily',
      lastRunAt BIGINT,
      nextRunAt BIGINT,
      alertThreshold FLOAT DEFAULT 0.7,
      alertCount INT DEFAULT 0,
      enabled TINYINT(1) DEFAULT 1,
      createdBy VARCHAR(256),
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )
  `);

  // Seed search templates if empty
  const existing = await rawQuery("SELECT COUNT(*) as cnt FROM osint_search_templates") as any[];
  if (existing[0]?.cnt === 0) {
    await seedSearchTemplates();
  }

  logger.info("[OsintSearch] Tables ready");
}

// ─── Seed Search Templates ───────────────────────────────────────────────────
async function seedSearchTemplates() {
  const now = Date.now();
  const templates = [
    {
      templateId: "ST-0001", name: "Comprehensive Person Search", category: "person",
      description: "Full-spectrum person investigation covering social media, public records, court records, corporate filings, news mentions, and dark web exposure. Inspired by Seekr's account discovery and Last30Days multi-source research.",
      searchSources: JSON.stringify([
        { source: "Social Media", platforms: ["LinkedIn", "Facebook", "X/Twitter", "Instagram", "TikTok", "Reddit", "YouTube"], priority: "high" },
        { source: "Public Records", databases: ["Court records", "Property records", "Business filings", "Voter registration", "Professional licenses"], priority: "high" },
        { source: "News & Media", services: ["Google News", "LexisNexis", "Factiva", "Local news archives"], priority: "medium" },
        { source: "Corporate", databases: ["Companies House", "SEC EDGAR", "OpenCorporates", "D&B"], priority: "medium" },
        { source: "Dark Web", services: ["Have I Been Pwned", "Dark web monitoring", "Paste sites", "Hybrid Analysis"], priority: "low" },
        { source: "Forums & Communities", platforms: ["Reddit", "PullPush (Reddit archive)", "Hacker News", "Stack Overflow", "GitHub"], priority: "low" },
      ]),
      searchQueries: JSON.stringify([
        "\"[FULL_NAME]\" site:linkedin.com",
        "\"[FULL_NAME]\" [LOCATION]",
        "\"[FULL_NAME]\" court case OR lawsuit OR defendant",
        "\"[FULL_NAME]\" company OR director OR officer",
        "\"[EMAIL]\" OR \"[PHONE]\"",
        "\"[FULL_NAME]\" fraud OR scam OR complaint",
      ]),
      automationSteps: JSON.stringify([
        "1. Collect all known identifiers (name, DOB, address, email, phone, SSN last 4)",
        "2. Run social media username search across 50+ platforms",
        "3. Search public records databases for address history and court records",
        "4. Check corporate registries for directorships and business ownership",
        "5. Search news archives for media mentions (positive and negative)",
        "6. Check dark web exposure databases for compromised credentials",
        "7. Cross-reference findings and calculate quality/relevance scores",
        "8. Generate risk indicators and flag anomalies",
        "9. Compile findings into structured profile with source citations",
      ]),
      riskIndicatorChecks: JSON.stringify([
        "Criminal record matches", "Sanctions list matches", "PEP status", "Adverse media",
        "Multiple identity variations", "Address inconsistencies", "Dark web exposure",
        "Association with high-risk entities", "Undisclosed business interests",
      ]),
      estimatedDuration: "15-30 minutes",
    },
    {
      templateId: "ST-0002", name: "Corporate Entity Deep Dive", category: "entity",
      description: "Comprehensive entity investigation covering corporate structure, beneficial ownership, financial health, regulatory actions, and supply chain relationships.",
      searchSources: JSON.stringify([
        { source: "Corporate Registries", databases: ["Companies House", "SEC EDGAR", "OpenCorporates", "State SOS filings"], priority: "high" },
        { source: "Financial Data", databases: ["D&B", "Bloomberg", "S&P Capital IQ", "Annual reports"], priority: "high" },
        { source: "Regulatory", databases: ["OFAC SDN", "EU Sanctions", "FinCEN", "FCA Register", "SEC Enforcement"], priority: "high" },
        { source: "News & Media", services: ["Google News", "LexisNexis", "Industry publications"], priority: "medium" },
        { source: "Legal", databases: ["PACER", "Court records", "Patent filings", "Trademark registrations"], priority: "medium" },
        { source: "Supply Chain", databases: ["Import/export records", "Shipping manifests", "Trade databases"], priority: "low" },
      ]),
      searchQueries: JSON.stringify([
        "\"[ENTITY_NAME]\" incorporation OR registered",
        "\"[ENTITY_NAME]\" director OR officer OR beneficial owner",
        "\"[ENTITY_NAME]\" fine OR penalty OR enforcement OR sanction",
        "\"[ENTITY_NAME]\" lawsuit OR litigation OR complaint",
        "\"[ENTITY_NAME]\" financial statement OR annual report",
        "\"[ENTITY_NAME]\" subsidiary OR parent company OR affiliate",
      ]),
      automationSteps: JSON.stringify([
        "1. Verify entity registration and current status in corporate registry",
        "2. Map corporate structure — parent, subsidiaries, affiliates",
        "3. Identify directors, officers, and beneficial owners",
        "4. Screen all persons against sanctions and PEP lists",
        "5. Check regulatory enforcement actions and fines",
        "6. Review financial health indicators and credit ratings",
        "7. Search for adverse media and litigation history",
        "8. Map supply chain relationships and trade patterns",
        "9. Generate UBO chart and risk assessment",
      ]),
      riskIndicatorChecks: JSON.stringify([
        "Shell company indicators", "Nominee directors", "Sanctions matches",
        "Tax haven jurisdiction", "Regulatory enforcement history", "Financial distress signals",
        "Complex ownership structure", "Related party transactions", "PEP connections",
      ]),
      estimatedDuration: "30-60 minutes",
    },
    {
      templateId: "ST-0003", name: "Domain & Cyber Reconnaissance", category: "cyber",
      description: "Technical domain and infrastructure investigation covering WHOIS, DNS, SSL certificates, technology stack, and security posture. Inspired by CAI cybersecurity recon patterns.",
      searchSources: JSON.stringify([
        { source: "Domain Intelligence", tools: ["WHOIS", "DNS records", "Reverse DNS", "Domain history", "DNSDumpster", "CentralOps", "MXToolbox"], priority: "high" },
        { source: "SSL/TLS", tools: ["Certificate transparency logs", "SSL Labs", "crt.sh"], priority: "high" },
        { source: "Infrastructure", tools: ["Shodan", "Censys", "FOFA", "BuiltWith", "Wappalyzer", "Lookyloo (CIRCL)"], priority: "medium" },
        { source: "Email", tools: ["MX records", "SPF/DKIM/DMARC", "Email verification", "MXToolbox"], priority: "medium" },
        { source: "Web Archives", tools: ["Wayback Machine", "Archive.org", "Google Cache"], priority: "low" },
        { source: "Threat Intel", tools: ["VirusTotal", "AbuseIPDB", "Hybrid Analysis", "NVD (NIST)", "Threat feeds"], priority: "high" },
      ]),
      searchQueries: JSON.stringify([
        "site:[DOMAIN] filetype:pdf OR filetype:doc",
        "\"[DOMAIN]\" phishing OR malware OR scam",
        "inurl:[DOMAIN] login OR admin OR portal",
        "[DOMAIN] WHOIS history",
        "[DOMAIN] SSL certificate transparency",
      ]),
      automationSteps: JSON.stringify([
        "1. WHOIS lookup — registrant, creation date, expiry, registrar",
        "2. DNS enumeration — A, AAAA, MX, TXT, CNAME, NS records",
        "3. SSL certificate analysis — issuer, validity, SANs, transparency logs",
        "4. Technology stack identification — CMS, frameworks, CDN, hosting",
        "5. Email security check — SPF, DKIM, DMARC configuration",
        "6. Subdomain enumeration and mapping",
        "7. Historical WHOIS and domain changes",
        "8. Threat intelligence check — malware, phishing, abuse reports",
        "9. Web archive review for content changes and red flags",
      ]),
      riskIndicatorChecks: JSON.stringify([
        "Recently registered domain", "Privacy-protected WHOIS", "Hosting in high-risk jurisdiction",
        "No email authentication (SPF/DKIM/DMARC)", "Known malware/phishing association",
        "Expired SSL certificate", "Suspicious redirects", "Clone of legitimate site",
      ]),
      estimatedDuration: "10-20 minutes",
    },
    {
      templateId: "ST-0004", name: "Financial Transaction Analysis", category: "financial",
      description: "Deep analysis of financial transactions, account patterns, and fund flows. Integrates AML Alert Engine detection patterns for automated screening.",
      searchSources: JSON.stringify([
        { source: "Transaction Records", databases: ["Core banking", "Wire transfer logs", "ACH records"], priority: "high" },
        { source: "Sanctions Screening", databases: ["OFAC SDN", "EU Consolidated", "UN Sanctions", "OFSI"], priority: "high" },
        { source: "PEP Databases", databases: ["World-Check", "Dow Jones", "LexisNexis PEP"], priority: "high" },
        { source: "Adverse Media", databases: ["LexisNexis", "Factiva", "Google News"], priority: "medium" },
        { source: "Corporate Registry", databases: ["Companies House", "OpenCorporates"], priority: "medium" },
      ]),
      searchQueries: JSON.stringify([
        "\"[ACCOUNT_HOLDER]\" sanctions OR OFAC OR SDN",
        "\"[ACCOUNT_HOLDER]\" money laundering OR fraud OR financial crime",
        "\"[BENEFICIARY]\" shell company OR nominee",
        "[COUNTRY] FATF grey list OR black list",
      ]),
      automationSteps: JSON.stringify([
        "1. Extract transaction data for analysis period",
        "2. Run structuring detection (deposits $8K-$9.99K, rolling 7-day windows)",
        "3. Calculate deposit spike z-scores against 12-month baseline",
        "4. Peer comparison — rank against same business type/region",
        "5. Detect rapid cash-in/cash-out patterns (layering indicators)",
        "6. Check for multi-branch deposit patterns",
        "7. Screen all counterparties against sanctions and PEP lists",
        "8. Identify high-risk country wire transfers",
        "9. Generate composite risk score and alert recommendations",
      ]),
      riskIndicatorChecks: JSON.stringify([
        "Structuring pattern detected", "Deposit spike (z-score > 3)", "Peer group outlier",
        "Rapid layering pattern", "Multi-branch deposits", "Dormant account reactivation",
        "High-risk country transactions", "Sanctions match", "PEP involvement",
      ]),
      estimatedDuration: "20-45 minutes",
    },
    {
      templateId: "ST-0005", name: "Social Media Deep Scan", category: "social",
      description: "Comprehensive social media investigation across all major platforms. Inspired by Last30Days multi-source research with quality scoring and sentiment analysis.",
      searchSources: JSON.stringify([
        { source: "Professional", platforms: ["LinkedIn", "Glassdoor", "AngelList"], priority: "high" },
        { source: "Social", platforms: ["Facebook", "Instagram", "X/Twitter", "TikTok", "Snapchat"], priority: "high" },
        { source: "Content", platforms: ["YouTube", "Medium", "Substack", "Personal blogs"], priority: "medium" },
        { source: "Community", platforms: ["Reddit", "PullPush (Reddit archive)", "Discord", "Telegram", "Forums"], priority: "medium" },
        { source: "Code/Tech", platforms: ["GitHub", "GitLab", "Stack Overflow", "HackerRank"], priority: "low" },
        { source: "Marketplace", platforms: ["eBay", "Amazon seller", "Etsy", "Depop"], priority: "low" },
      ]),
      searchQueries: JSON.stringify([
        "\"[USERNAME]\" OR \"[FULL_NAME]\" site:linkedin.com",
        "\"[USERNAME]\" OR \"[FULL_NAME]\" site:twitter.com OR site:x.com",
        "\"[USERNAME]\" OR \"[FULL_NAME]\" site:reddit.com",
        "\"[USERNAME]\" OR \"[EMAIL]\" site:github.com",
        "\"[USERNAME]\" site:instagram.com OR site:facebook.com",
      ]),
      automationSteps: JSON.stringify([
        "1. Username enumeration across 100+ platforms using known usernames",
        "2. Email-to-account correlation using breach databases",
        "3. Profile data extraction — bio, connections, activity level",
        "4. Content analysis — posts, comments, likes, shares",
        "5. Sentiment analysis on recent activity (last 30 days)",
        "6. Network mapping — connections, followers, group memberships",
        "7. Geolocation analysis from posts and check-ins",
        "8. Timeline construction of online activity",
        "9. Quality scoring and relevance ranking of findings",
      ]),
      riskIndicatorChecks: JSON.stringify([
        "Extremist content engagement", "Hate speech or threats", "Financial fraud promotion",
        "Drug/weapons references", "Undisclosed business activities", "Identity inconsistencies",
        "Fake follower patterns", "Bot-like activity", "Association with flagged accounts",
      ]),
      estimatedDuration: "20-40 minutes",
    },
    {
      templateId: "ST-0006", name: "Comprehensive Due Diligence Package", category: "comprehensive",
      description: "Full due diligence investigation combining person, entity, financial, and cyber checks into a single comprehensive package. Suitable for high-risk onboarding, M&A, and regulatory reviews.",
      searchSources: JSON.stringify([
        { source: "All Person Search sources", priority: "high" },
        { source: "All Entity Deep Dive sources", priority: "high" },
        { source: "All Financial Analysis sources", priority: "high" },
        { source: "All Cyber Recon sources", priority: "medium" },
        { source: "All Social Media sources", priority: "medium" },
      ]),
      searchQueries: JSON.stringify([
        "Combines all queries from ST-0001 through ST-0005",
        "Additional: UBO verification, source of wealth, source of funds",
        "Additional: Regulatory history, compliance track record",
      ]),
      automationSteps: JSON.stringify([
        "1. Execute Person Search template (ST-0001) for all key individuals",
        "2. Execute Entity Deep Dive (ST-0002) for the target entity",
        "3. Execute Financial Transaction Analysis (ST-0004) for account activity",
        "4. Execute Domain & Cyber Recon (ST-0003) for digital footprint",
        "5. Execute Social Media Deep Scan (ST-0005) for online presence",
        "6. Cross-reference all findings for consistency and red flags",
        "7. Generate unified risk score across all dimensions",
        "8. Compile comprehensive due diligence report with recommendations",
      ]),
      riskIndicatorChecks: JSON.stringify([
        "All risk indicators from individual templates",
        "Cross-template inconsistencies", "Undisclosed relationships",
        "Source of wealth/funds concerns", "Regulatory red flags",
        "Overall risk rating: Low/Medium/High/Prohibitive",
      ]),
      estimatedDuration: "2-4 hours",
    },
  ];

  for (const t of templates) {
    await rawExecute(
      `INSERT INTO osint_search_templates (templateId, name, category, description, searchSources, searchQueries, automationSteps, riskIndicatorChecks, estimatedDuration, enabled, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [t.templateId, t.name, t.category, t.description, t.searchSources, t.searchQueries, t.automationSteps, t.riskIndicatorChecks, t.estimatedDuration, now]
    );
  }
}

// ─── Router ──────────────────────────────────────────────────────────────────
export const osintSearchRouter = router({
  // ─── Search Profiles ───────────────────────────────────────────────────────
  listProfiles: protectedProcedure
    .input(z.object({
      search: z.string().max(500).optional(),
      status: z.string().max(64).optional(),
      subjectType: z.string().max(64).optional(),
      limit: z.number().default(50),
    }))
    .query(async ({ input, ctx }) => {
          const tid = ctx.user.tenantId ?? 1;
      let sql = "SELECT * FROM osint_search_profiles WHERE 1=1";
      const params: any[] = [];
      if (input.search) { sql += " AND (subjectName LIKE ? OR profileRef LIKE ?)"; params.push(`%${input.search}%`, `%${input.search}%`); }
      if (input.status) { sql += " AND searchStatus = ?"; params.push(input.status); }
      if (input.subjectType) { sql += " AND subjectType = ?"; params.push(input.subjectType); }
      sql += ` ORDER BY updatedAt DESC LIMIT ${Math.min(input.limit, 200)}`;
      return rawQuery(sql, params);
    }),

  getProfile: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
          const tid = ctx.user.tenantId ?? 1;
      const rows = await rawQuery("SELECT * FROM osint_search_profiles WHERE id = ?", [input.id]);
      return (rows as any[])[0] ?? null;
    }),

  createProfile: adminProcedure
    .input(z.object({
      subjectName: z.string().min(1).max(512),
      subjectType: z.enum(["individual", "entity", "domain", "crypto_wallet", "phone", "email", "username", "vehicle", "address"]),
      knownIdentifiers: z.record(z.string(), z.unknown()).optional(),
      linkedCaseId: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
          const tid = ctx.user.tenantId ?? 1;
      const now = Date.now();
      const ref = `OSP-${now.toString(36).toUpperCase()}`;
      await rawExecute(
        `INSERT INTO osint_search_profiles (profileRef, subjectName, subjectType, knownIdentifiers, searchStatus, linkedCaseId, notes, createdBy, createdAt, updatedAt) VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?)`,
        [ref, input.subjectName, input.subjectType, input.knownIdentifiers ? JSON.stringify(input.knownIdentifiers) : null, input.linkedCaseId || null, input.notes || null, ctx.user?.name ?? "system", now, now]
      );
      return { profileRef: ref };
    }),

  updateProfileStatus: adminProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["pending", "in_progress", "completed", "monitoring"]),
    }))
    .mutation(async ({ input, ctx }) => {
          const tid = ctx.user.tenantId ?? 1;
      const now = Date.now();
      await rawExecuteScoped("UPDATE osint_search_profiles SET searchStatus = ?, updatedAt = ? WHERE id = ?", [input.status, now, input.id], tid);
      return { success: true };
    }),

  // ─── Search Results ────────────────────────────────────────────────────────
  getProfileResults: protectedProcedure
    .input(z.object({ profileId: z.number() }))
    .query(async ({ input, ctx }) => {
          const tid = ctx.user.tenantId ?? 1;
      return rawQuery("SELECT * FROM osint_search_results WHERE profileId = ? ORDER BY relevanceScore DESC", [input.profileId]);
    }),

  addResult: adminProcedure
    .input(z.object({
      profileId: z.number(),
      source: z.string(),
      sourceType: z.enum(["social_media", "public_records", "news", "court", "corporate", "financial", "dark_web", "domain", "crypto", "forum", "other"]),
      title: z.string().optional(),
      url: z.string().optional(),
      snippet: z.string().optional(),
      relevanceScore: z.number().optional(),
      riskLevel: z.enum(["none", "low", "medium", "high", "critical"]).optional(),
      metadata: z.record(z.string(), z.unknown()).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
          const tid = ctx.user.tenantId ?? 1;
      const now = Date.now();
      await rawExecute(
        `INSERT INTO osint_search_results (profileId, source, sourceType, title, url, snippet, relevanceScore, riskLevel, metadata, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [input.profileId, input.source, input.sourceType, input.title || null, input.url || null, input.snippet || null, input.relevanceScore || 0, input.riskLevel || "none", input.metadata ? JSON.stringify(input.metadata) : null, now]
      );
      return { success: true };
    }),

  toggleResultFlag: adminProcedure
    .input(z.object({ id: z.number(), flagged: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
          const tid = ctx.user.tenantId ?? 1;
      await rawExecuteScoped("UPDATE osint_search_results SET flagged = ? WHERE id = ?", [input.flagged ? 1 : 0, input.id], tid);
      return { success: true };
    }),

  // ─── Search Templates ──────────────────────────────────────────────────────
  listTemplates: protectedProcedure
    .input(z.object({ category: z.string().optional() }))
    .query(async ({ input, ctx }) => {
      let sql = "SELECT * FROM osint_search_templates WHERE enabled = 1";
      const params: any[] = [];
      if (input.category) { sql += " AND category = ?"; params.push(input.category); }
      sql += " ORDER BY templateId ASC";
      return rawQuery(sql, params);
    }),

  getTemplate: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const rows = await rawQuery("SELECT * FROM osint_search_templates WHERE id = ?", [input.id]);
      return (rows as any[])[0] ?? null;
    }),

  // ─── Watchlists ────────────────────────────────────────────────────────────
  listWatchlists: protectedProcedure.query(async ({ ctx }) => {
    return rawQuery("SELECT * FROM osint_watchlists ORDER BY updatedAt DESC");
  }),

  createWatchlist: adminProcedure
    .input(z.object({
      name: z.string().min(1).max(256),
      description: z.string().optional(),
      subjectIds: z.array(z.number()).optional(),
      searchFrequency: z.enum(["hourly", "daily", "weekly", "monthly"]).optional(),
      alertThreshold: z.number().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const now = Date.now();
      const ref = `WL-${now.toString(36).toUpperCase()}`;
      await rawExecute(
        `INSERT INTO osint_watchlists (watchlistRef, name, description, subjectIds, searchFrequency, alertThreshold, enabled, createdBy, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
        [ref, input.name, input.description || null, JSON.stringify(input.subjectIds || []), input.searchFrequency || "daily", input.alertThreshold || 0.7, ctx.user?.name ?? "system", now, now]
      );
      return { watchlistRef: ref };
    }),

  // ─── AI-Powered OSINT Research ─────────────────────────────────────────────
  runAiSearch: adminProcedure
    .input(z.object({
      subjectName: z.string().min(1).max(512),
      subjectType: z.enum(["individual", "entity", "domain", "crypto_wallet", "phone", "email", "username"]),
      knownInfo: z.string().optional(),
      searchDepth: z.enum(["quick", "standard", "deep"]).default("standard"),
    }))
    .mutation(async ({ input, ctx }) => {
      const response = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are an expert OSINT analyst. Given a subject and known information, generate a comprehensive search plan and simulated findings based on publicly available information patterns. Return JSON with:
{
  "searchPlan": { "sources": ["string"], "queries": ["string"], "estimatedTime": "string" },
  "findings": [{ "source": "string", "sourceType": "string", "title": "string", "snippet": "string", "relevanceScore": 0.0-1.0, "riskLevel": "none|low|medium|high|critical" }],
  "riskAssessment": { "overallRisk": "low|medium|high|critical", "riskFactors": ["string"], "recommendations": ["string"] },
  "nextSteps": ["string"],
  "qualityScore": 0.0-1.0
}`
          },
          {
            role: "user",
            content: `Subject: ${input.subjectName}\nType: ${input.subjectType}\nKnown Info: ${input.knownInfo || "None provided"}\nSearch Depth: ${input.searchDepth}`
          }
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "osint_search",
            strict: true,
            schema: {
              type: "object",
              properties: {
                searchPlan: {
                  type: "object",
                  properties: {
                    sources: { type: "array", items: { type: "string" } },
                    queries: { type: "array", items: { type: "string" } },
                    estimatedTime: { type: "string" },
                  },
                  required: ["sources", "queries", "estimatedTime"],
                  additionalProperties: false,
                },
                findings: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      source: { type: "string" },
                      sourceType: { type: "string" },
                      title: { type: "string" },
                      snippet: { type: "string" },
                      relevanceScore: { type: "number" },
                      riskLevel: { type: "string" },
                    },
                    required: ["source", "sourceType", "title", "snippet", "relevanceScore", "riskLevel"],
                    additionalProperties: false,
                  },
                },
                riskAssessment: {
                  type: "object",
                  properties: {
                    overallRisk: { type: "string" },
                    riskFactors: { type: "array", items: { type: "string" } },
                    recommendations: { type: "array", items: { type: "string" } },
                  },
                  required: ["overallRisk", "riskFactors", "recommendations"],
                  additionalProperties: false,
                },
                nextSteps: { type: "array", items: { type: "string" } },
                qualityScore: { type: "number" },
              },
              required: ["searchPlan", "findings", "riskAssessment", "nextSteps", "qualityScore"],
              additionalProperties: false,
            },
          },
        },
      });
      const content = response.choices?.[0]?.message?.content;
      if (!content) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "AI search failed" });
      try {
        return JSON.parse(content as string);
      } catch {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "AI returned invalid JSON. Please try again." });
      }
    }),

  // ─── Dashboard Stats ───────────────────────────────────────────────────────
  getStats: protectedProcedure.query(async ({ ctx }) => {
        const tid = ctx.user.tenantId ?? 1;
    const [profiles] = await rawQueryScoped("SELECT COUNT(*) as total, SUM(searchStatus='completed') as completed, SUM(searchStatus='monitoring') as monitoring FROM osint_search_profiles", [], tid) as any[];
    const [results] = await rawQueryScoped("SELECT COUNT(*) as total, SUM(flagged=1) as flagged FROM osint_search_results", [], tid) as any[];
    const [templates] = await rawQueryScoped("SELECT COUNT(*) as total FROM osint_search_templates WHERE enabled=1", [], tid) as any[];
    const [watchlists] = await rawQueryScoped("SELECT COUNT(*) as total, SUM(enabled=1) as active FROM osint_watchlists", [], tid) as any[];
    return {
      totalProfiles: profiles?.total || 0,
      completedSearches: profiles?.completed || 0,
      monitoringSubjects: profiles?.monitoring || 0,
      totalResults: results?.total || 0,
      flaggedResults: results?.flagged || 0,
      totalTemplates: templates?.total || 0,
      totalWatchlists: watchlists?.total || 0,
      activeWatchlists: watchlists?.active || 0,
    };
  }),
});
