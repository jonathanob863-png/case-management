/**
 * cybersecSkills.ts
 *
 * Cybersecurity Skills Knowledge Base — powered by Anthropic Cybersecurity Skills (Apache 2.0)
 * 754 structured skills mapped to MITRE ATT&CK, NIST CSF 2.0, MITRE ATLAS, D3FEND, and NIST AI RMF.
 * Provides a queryable reference for the SOP Bot, Detection Engine, and Audit Frameworks.
 *
 * Source: https://github.com/mukul975/Anthropic-Cybersecurity-Skills
 */
import { router, protectedProcedure } from "../_core/trpc";
import { z } from "zod";
import { rawQuery, rawExecute } from "../rawDb";
import { logger } from "../logger";
import { invokeLLM } from "../_core/llm";

// ─── DB Init ─────────────────────────────────────────────────────────────────
export async function ensureCybersecSkillsTables() {
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS cybersec_skills (
      id INT AUTO_INCREMENT PRIMARY KEY,
      skillSlug VARCHAR(256) NOT NULL UNIQUE,
      name VARCHAR(512) NOT NULL,
      description TEXT,
      domain VARCHAR(128) NOT NULL DEFAULT 'cybersecurity',
      subdomain VARCHAR(128),
      tags JSON,
      mitre_attack JSON,
      nist_csf JSON,
      atlas_techniques JSON,
      d3fend JSON,
      nist_ai_rmf JSON,
      version VARCHAR(32) DEFAULT '1.0.0',
      author VARCHAR(128),
      license VARCHAR(64) DEFAULT 'Apache-2.0',
      source_url VARCHAR(512),
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )
  `);
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS cybersec_skill_bookmarks (
      id INT AUTO_INCREMENT PRIMARY KEY,
      skillId INT NOT NULL,
      userId VARCHAR(256) NOT NULL,
      notes TEXT,
      createdAt BIGINT NOT NULL,
      UNIQUE KEY uq_skill_user (skillId, userId)
    )
  `);
  // Skill-to-SOP linking table
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS cybersec_skill_sop_links (
      id INT AUTO_INCREMENT PRIMARY KEY,
      skillId INT NOT NULL,
      sopId INT NOT NULL,
      linkedBy VARCHAR(256) NOT NULL,
      linkedByName VARCHAR(256),
      notes TEXT,
      createdAt BIGINT NOT NULL,
      UNIQUE KEY uq_skill_sop (skillId, sopId)
    )
  `);
  logger.info("[CybersecSkills] Tables ready");
}

// ─── Seed from index.json ────────────────────────────────────────────────────
export async function seedCybersecSkills() {
  const existing = await rawQuery(`SELECT COUNT(*) as cnt FROM cybersec_skills`) as any[];
  if (existing[0]?.cnt > 0) {
    logger.info(`[CybersecSkills] Already seeded (${existing[0].cnt} skills), skipping.`);
    return;
  }

  const REPO_BASE = "https://raw.githubusercontent.com/mukul975/Anthropic-Cybersecurity-Skills/main";
  try {
    const resp = await fetch(`${REPO_BASE}/index.json`);
    if (!resp.ok) { logger.warn(`[CybersecSkills] GitHub fetch failed: HTTP ${resp.status}`); return; }
    const data = await resp.json() as { skills: Array<{ name: string; description: string; domain: string; path: string }> };
    const now = Date.now();

    logger.info(`[CybersecSkills] Seeding ${data.skills.length} skills from GitHub...`);

    // Derive subdomain from skill name prefix patterns
    function deriveSubdomain(name: string): string {
      const n = name.toLowerCase();
      if (n.includes("forensic") || n.includes("disk-image") || n.includes("memory-dump") || n.includes("autopsy")) return "digital-forensics";
      if (n.includes("malware") || n.includes("reverse-engineer") || n.includes("ghidra") || n.includes("ida-pro")) return "malware-analysis";
      if (n.includes("incident") || n.includes("breach") || n.includes("containment")) return "incident-response";
      if (n.includes("threat-hunt") || n.includes("hunting")) return "threat-hunting";
      if (n.includes("pentest") || n.includes("exploit") || n.includes("penetration") || n.includes("red-team")) return "penetration-testing";
      if (n.includes("cloud") || n.includes("aws") || n.includes("azure") || n.includes("gcp") || n.includes("kubernetes")) return "cloud-security";
      if (n.includes("network") || n.includes("firewall") || n.includes("ids") || n.includes("packet") || n.includes("wireshark")) return "network-security";
      if (n.includes("web") || n.includes("xss") || n.includes("sql-inject") || n.includes("owasp") || n.includes("api")) return "application-security";
      if (n.includes("siem") || n.includes("splunk") || n.includes("elastic") || n.includes("log")) return "security-monitoring";
      if (n.includes("crypto") || n.includes("encrypt") || n.includes("certificate") || n.includes("tls") || n.includes("ssl")) return "cryptography";
      if (n.includes("osint") || n.includes("recon") || n.includes("enumerat") || n.includes("subdomain") || n.includes("dns")) return "reconnaissance";
      if (n.includes("active-directory") || n.includes("kerberos") || n.includes("ldap") || n.includes("identity")) return "identity-security";
      if (n.includes("ransomware") || n.includes("recovery") || n.includes("backup") || n.includes("disaster")) return "business-continuity";
      if (n.includes("compliance") || n.includes("audit") || n.includes("policy") || n.includes("governance")) return "governance-compliance";
      if (n.includes("phishing") || n.includes("social-engineer") || n.includes("awareness")) return "social-engineering";
      if (n.includes("docker") || n.includes("container") || n.includes("devsecops") || n.includes("ci-cd")) return "devsecops";
      if (n.includes("mobile") || n.includes("android") || n.includes("ios")) return "mobile-security";
      if (n.includes("iot") || n.includes("scada") || n.includes("ics") || n.includes("industrial")) return "iot-ics-security";
      if (n.includes("c2") || n.includes("command-and-control") || n.includes("cobalt") || n.includes("beacon")) return "adversary-emulation";
      if (n.includes("apt") || n.includes("attribution") || n.includes("campaign") || n.includes("threat-intel")) return "threat-intelligence";
      return "general-cybersecurity";
    }

    // Derive tags from skill name
    function deriveTags(name: string): string[] {
      return name.split("-").filter(w => w.length > 2 && !["with", "and", "for", "the", "from"].includes(w));
    }

    // Batch insert in chunks of 50
    const CHUNK = 50;
    for (let i = 0; i < data.skills.length; i += CHUNK) {
      const chunk = data.skills.slice(i, i + CHUNK);
      const values = chunk.map(s => [
        s.name,
        s.name.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" "),
        s.description,
        s.domain,
        deriveSubdomain(s.name),
        JSON.stringify(deriveTags(s.name)),
        null, null, null, null, null,
        "1.0.0",
        "mahipal",
        "Apache-2.0",
        `https://github.com/mukul975/Anthropic-Cybersecurity-Skills/tree/main/${s.path}`,
        now, now,
      ]);

      const placeholders = values.map(() =>
        "(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).join(", ");

      await rawExecute(
        `INSERT IGNORE INTO cybersec_skills (skillSlug, name, description, domain, subdomain, tags, mitre_attack, nist_csf, atlas_techniques, d3fend, nist_ai_rmf, version, author, license, source_url, createdAt, updatedAt) VALUES ${placeholders}`,
        values.flat()
      );
    }

    logger.info(`[CybersecSkills] Seeded ${data.skills.length} skills.`);
  } catch (err) {
    logger.error({ err }, "[CybersecSkills] Seed failed — will retry on next restart.");
  }
}

// ─── Router ──────────────────────────────────────────────────────────────────
export const cybersecSkillsRouter = router({
  /** List skills with search, subdomain filter, and pagination */
  list: protectedProcedure
    .input(z.object({
      search: z.string().max(256).optional(),
      subdomain: z.string().max(128).optional(),
      framework: z.enum(["mitre_attack", "nist_csf", "atlas", "d3fend", "nist_ai_rmf"]).optional(),
      frameworkRef: z.string().max(64).optional(),
      limit: z.number().min(1).max(100).default(50),
      offset: z.number().min(0).default(0),
    }))
    .query(async ({ input }) => {
      const conditions: string[] = [];
      const params: any[] = [];

      if (input.search) {
        conditions.push("(name LIKE ? OR description LIKE ? OR tags LIKE ?)");
        const s = `%${input.search}%`;
        params.push(s, s, s);
      }
      if (input.subdomain) {
        conditions.push("subdomain = ?");
        params.push(input.subdomain);
      }
      if (input.framework && input.frameworkRef) {
        // Explicit column allowlist to prevent any SQL injection via column name
        const FRAMEWORK_COL_MAP: Record<string, string> = {
          mitre_attack: "mitre_attack",
          nist_csf: "nist_csf",
          atlas: "atlas_techniques",
          d3fend: "d3fend",
          nist_ai_rmf: "nist_ai_rmf",
        };
        const col = FRAMEWORK_COL_MAP[input.framework];
        if (col) {
          conditions.push(`JSON_CONTAINS(${col}, ?, '$')`);
          params.push(JSON.stringify(input.frameworkRef));
        }
      }

      const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      const countRows = await rawQuery(`SELECT COUNT(*) as total FROM cybersec_skills ${where}`, params) as any[];
      const total = countRows[0]?.total ?? 0;

      const rows = await rawQuery(
        `SELECT id, skillSlug, name, description, domain, subdomain, tags, mitre_attack, nist_csf, atlas_techniques, d3fend, nist_ai_rmf, source_url FROM cybersec_skills ${where} ORDER BY name ASC LIMIT ? OFFSET ?`,
        [...params, input.limit, input.offset]
      );

      return { total, skills: rows as any[] };
    }),

  /** Get a single skill by ID */
  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery(`SELECT * FROM cybersec_skills WHERE id = ?`, [input.id]) as any[];
      return rows[0] ?? null;
    }),

  /** Get all unique subdomains with counts */
  subdomains: protectedProcedure.query(async () => {
    const rows = await rawQuery(
      `SELECT subdomain, COUNT(*) as count FROM cybersec_skills GROUP BY subdomain ORDER BY count DESC`
    ) as any[];
    return rows;
  }),

  /** AI-powered skill recommendation based on a scenario or threat description */
  recommend: protectedProcedure
    .input(z.object({
      scenario: z.string().min(10).max(2048),
      maxResults: z.number().min(1).max(20).default(10),
    }))
    .mutation(async ({ input }) => {
      // Step 1: Use LLM to extract relevant search terms
      const extractResp = await invokeLLM({
        messages: [
          { role: "system", content: "Extract 5-8 cybersecurity-specific search terms from this scenario. Return JSON: { terms: string[] }" },
          { role: "user", content: input.scenario },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "terms",
            strict: true,
            schema: {
              type: "object",
              properties: { terms: { type: "array", items: { type: "string" } } },
              required: ["terms"],
              additionalProperties: false,
            },
          },
        },
      });
      const { terms } = JSON.parse(String(extractResp.choices?.[0]?.message?.content ?? '{"terms":[]}'));

      // Step 2: Search skills database
      const likeConditions = (terms as string[]).map(() => "(name LIKE ? OR description LIKE ? OR tags LIKE ?)").join(" OR ");
      const likeParams = (terms as string[]).flatMap(t => {
        const s = `%${t}%`;
        return [s, s, s];
      });

      const rows = likeConditions
        ? await rawQuery(
            `SELECT id, skillSlug, name, description, subdomain, source_url FROM cybersec_skills WHERE ${likeConditions} LIMIT ?`,
            [...likeParams, input.maxResults * 2]
          ) as any[]
        : [];

      // Step 3: Use LLM to rank and explain relevance
      if (rows.length === 0) {
        return { recommendations: [], reasoning: "No matching skills found for this scenario." };
      }

      const skillList = rows.map((r: any, i: number) => `${i + 1}. ${r.name}: ${(r.description ?? "").substring(0, 200)}`).join("\n");

      const rankResp = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a cybersecurity skills advisor. Given a scenario and a list of available skills, select the top ${input.maxResults} most relevant skills and explain why each is relevant. Return JSON: { reasoning: string, selectedIndices: number[] }`,
          },
          {
            role: "user",
            content: `Scenario: ${input.scenario}\n\nAvailable skills:\n${skillList}`,
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "ranking",
            strict: true,
            schema: {
              type: "object",
              properties: {
                reasoning: { type: "string" },
                selectedIndices: { type: "array", items: { type: "integer" } },
              },
              required: ["reasoning", "selectedIndices"],
              additionalProperties: false,
            },
          },
        },
      });

      const ranking = JSON.parse(String(rankResp.choices?.[0]?.message?.content ?? '{"reasoning":"","selectedIndices":[]}'));
      const selected = (ranking.selectedIndices as number[])
        .filter((i: number) => i >= 1 && i <= rows.length)
        .map((i: number) => rows[i - 1]);

      return { recommendations: selected, reasoning: ranking.reasoning };
    }),

  /** Bookmark a skill for a user */
  bookmark: protectedProcedure
    .input(z.object({ skillId: z.number(), notes: z.string().max(1024).optional() }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `INSERT INTO cybersec_skill_bookmarks (skillId, userId, notes, createdAt) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE notes = VALUES(notes)`,
        [input.skillId, ctx.user.id, input.notes ?? null, Date.now()]
      );
      return { success: true };
    }),

  /** Remove bookmark */
  unbookmark: protectedProcedure
    .input(z.object({ skillId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `DELETE FROM cybersec_skill_bookmarks WHERE skillId = ? AND userId = ?`,
        [input.skillId, ctx.user.id]
      );
      return { success: true };
    }),

  /** Get user's bookmarked skills */
  myBookmarks: protectedProcedure.query(async ({ ctx }) => {
    const rows = await rawQuery(
      `SELECT b.*, s.name, s.description, s.subdomain, s.source_url FROM cybersec_skill_bookmarks b JOIN cybersec_skills s ON b.skillId = s.id WHERE b.userId = ? ORDER BY b.createdAt DESC`,
      [ctx.user.id]
    ) as any[];
    return rows;
  }),

  // ─── Skill-to-SOP Linking ─────────────────────────────────────────────────
  /** Link a skill to an SOP */
  linkSop: protectedProcedure
    .input(z.object({ skillId: z.number(), sopId: z.number(), notes: z.string().max(1024).optional() }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `INSERT INTO cybersec_skill_sop_links (skillId, sopId, linkedBy, linkedByName, notes, createdAt) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE notes = VALUES(notes), linkedByName = VALUES(linkedByName)`,
        [input.skillId, input.sopId, ctx.user.id, ctx.user.name ?? "Unknown", input.notes ?? null, Date.now()]
      );
      return { success: true };
    }),
  /** Unlink a skill from an SOP */
  unlinkSop: protectedProcedure
    .input(z.object({ skillId: z.number(), sopId: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute(`DELETE FROM cybersec_skill_sop_links WHERE skillId = ? AND sopId = ?`, [input.skillId, input.sopId]);
      return { success: true };
    }),
  /** Get SOPs linked to a skill */
  linkedSops: protectedProcedure
    .input(z.object({ skillId: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery(
        `SELECT l.id, l.sopId, l.notes, l.linkedByName, l.createdAt, s.title, s.category, s.sopType FROM cybersec_skill_sop_links l JOIN sops s ON l.sopId = s.id WHERE l.skillId = ? AND s.deletedAt IS NULL ORDER BY l.createdAt DESC`,
        [input.skillId]
      ) as any[];
      return rows;
    }),
  /** Get skills linked to an SOP */
  skillsForSop: protectedProcedure
    .input(z.object({ sopId: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery(
        `SELECT l.id, l.skillId, l.notes, l.linkedByName, l.createdAt, sk.name, sk.subdomain, sk.description FROM cybersec_skill_sop_links l JOIN cybersec_skills sk ON l.skillId = sk.id WHERE l.sopId = ? ORDER BY l.createdAt DESC`,
        [input.sopId]
      ) as any[];
      return rows;
    }),
  /** Search SOPs for linking (lightweight) */
  searchSopsForLinking: protectedProcedure
    .input(z.object({ search: z.string().min(1).max(256) }))
    .query(async ({ input }) => {
      const p = `%${input.search}%`;
      const rows = await rawQuery(
        `SELECT id, title, category, sopType FROM sops WHERE deletedAt IS NULL AND (title LIKE ? OR category LIKE ?) ORDER BY updatedAt DESC LIMIT 20`,
        [p, p]
      ) as any[];
      return rows;
    }),

  // ─── Framework Drill-Down ──────────────────────────────────────────────────
  /** Get all unique MITRE ATT&CK techniques with skill counts */
  mitreIndex: protectedProcedure.query(async () => {
    const rows = await rawQuery(
      `SELECT mitre_attack FROM cybersec_skills WHERE mitre_attack IS NOT NULL`
    ) as any[];
    const counts: Record<string, number> = {};
    for (const row of rows) {
      const techs = Array.isArray(row.mitre_attack) ? row.mitre_attack : [];
      for (const t of techs) {
        counts[t] = (counts[t] || 0) + 1;
      }
    }
    return Object.entries(counts)
      .map(([technique, count]) => ({ technique, count }))
      .sort((a, b) => a.technique.localeCompare(b.technique));
  }),
  /** Get all unique NIST CSF functions with skill counts */
  nistIndex: protectedProcedure.query(async () => {
    const rows = await rawQuery(
      `SELECT nist_csf FROM cybersec_skills WHERE nist_csf IS NOT NULL`
    ) as any[];
    const counts: Record<string, number> = {};
    for (const row of rows) {
      const funcs = Array.isArray(row.nist_csf) ? row.nist_csf : [];
      for (const f of funcs) {
        counts[f] = (counts[f] || 0) + 1;
      }
    }
    return Object.entries(counts)
      .map(([func, count]) => ({ func, count }))
      .sort((a, b) => a.func.localeCompare(b.func));
  }),
  /** Get all unique ATLAS techniques with skill counts */
  atlasIndex: protectedProcedure.query(async () => {
    const rows = await rawQuery(
      `SELECT atlas_techniques FROM cybersec_skills WHERE atlas_techniques IS NOT NULL`
    ) as any[];
    const counts: Record<string, number> = {};
    for (const row of rows) {
      const techs = Array.isArray(row.atlas_techniques) ? row.atlas_techniques : [];
      for (const t of techs) {
        counts[t] = (counts[t] || 0) + 1;
      }
    }
    return Object.entries(counts)
      .map(([technique, count]) => ({ technique, count }))
      .sort((a, b) => a.technique.localeCompare(b.technique));
  }),
  /** Get all unique D3FEND techniques with skill counts */
  d3fendIndex: protectedProcedure.query(async () => {
    const rows = await rawQuery(
      `SELECT d3fend FROM cybersec_skills WHERE d3fend IS NOT NULL`
    ) as any[];
    const counts: Record<string, number> = {};
    for (const row of rows) {
      const techs = Array.isArray(row.d3fend) ? row.d3fend : [];
      for (const t of techs) {
        counts[t] = (counts[t] || 0) + 1;
      }
    }
    return Object.entries(counts)
      .map(([technique, count]) => ({ technique, count }))
      .sort((a, b) => a.technique.localeCompare(b.technique));
  }),

  /** Bulk auto-link skills to SOPs using keyword matching */
  bulkAutoLink: protectedProcedure
    .input(z.object({ dryRun: z.boolean().default(true) }))
    .mutation(async ({ input, ctx }) => {
      // Get all skills and SOPs
      const skills = await rawQuery(
        `SELECT id, name, description, subdomain, tags FROM cybersec_skills`
      ) as any[];
      const sops = await rawQuery(
        `SELECT id, title, category, sopType FROM sops WHERE deletedAt IS NULL`
      ) as any[];

      // Build keyword index for each SOP from title + category
      const sopKeywords = sops.map((sop: any) => {
        const words = `${sop.title} ${sop.category ?? ""}`.toLowerCase()
          .replace(/[^a-z0-9\s-]/g, " ")
          .split(/\s+/)
          .filter((w: string) => w.length > 3);
        return { ...sop, keywords: new Set(words) };
      });

      // Keyword mapping: skill subdomain/tags → SOP keywords
      const SUBDOMAIN_SOP_MAP: Record<string, string[]> = {
        "digital-forensics": ["forensic", "investigation", "evidence", "digital"],
        "incident-response": ["incident", "response", "breach", "crisis"],
        "malware-analysis": ["malware", "threat", "analysis", "detection"],
        "threat-hunting": ["threat", "hunting", "detection", "monitoring"],
        "penetration-testing": ["penetration", "testing", "vulnerability", "assessment"],
        "cloud-security": ["cloud", "infrastructure", "security"],
        "network-security": ["network", "firewall", "security", "infrastructure"],
        "application-security": ["application", "security", "development", "code"],
        "security-monitoring": ["monitoring", "detection", "security", "alert"],
        "cryptography": ["encryption", "cryptography", "certificate", "security"],
        "reconnaissance": ["osint", "reconnaissance", "intelligence", "investigation"],
        "identity-security": ["identity", "access", "authentication", "directory"],
        "business-continuity": ["continuity", "recovery", "disaster", "backup"],
        "governance-compliance": ["compliance", "governance", "audit", "policy"],
        "social-engineering": ["phishing", "social", "engineering", "awareness"],
        "devsecops": ["development", "security", "pipeline", "deployment"],
        "mobile-security": ["mobile", "security", "application"],
        "iot-ics-security": ["industrial", "control", "security", "infrastructure"],
        "adversary-emulation": ["adversary", "emulation", "attack", "simulation"],
        "threat-intelligence": ["threat", "intelligence", "analysis", "attribution"],
      };

      const suggestions: Array<{ skillId: number; skillName: string; sopId: number; sopTitle: string; matchScore: number; matchReason: string }> = [];

      for (const skill of skills) {
        // Build skill search terms from name, subdomain, tags
        const skillTerms = new Set<string>();
        const nameWords = (skill.name ?? "").toLowerCase().split(/[\s-]+/).filter((w: string) => w.length > 3);
        nameWords.forEach((w: string) => skillTerms.add(w));

        // Add subdomain keywords
        const subdomainKeys = SUBDOMAIN_SOP_MAP[skill.subdomain] ?? [];
        subdomainKeys.forEach((k: string) => skillTerms.add(k));

        // Add tags
        const tags = Array.isArray(skill.tags) ? skill.tags : [];
        tags.forEach((t: string) => { if (t.length > 3) skillTerms.add(t.toLowerCase()); });

        // Score each SOP
        for (const sop of sopKeywords) {
          let matchCount = 0;
          const matchedTerms: string[] = [];
          for (const term of skillTerms) {
            if (sop.keywords.has(term)) {
              matchCount++;
              matchedTerms.push(term);
            }
          }
          // Require at least 2 matching terms for a suggestion
          if (matchCount >= 2) {
            suggestions.push({
              skillId: skill.id,
              skillName: skill.name,
              sopId: sop.id,
              sopTitle: sop.title,
              matchScore: matchCount,
              matchReason: `Matched terms: ${matchedTerms.slice(0, 5).join(", ")}`,
            });
          }
        }
      }

      // Sort by match score descending
      suggestions.sort((a, b) => b.matchScore - a.matchScore);

      // Deduplicate (keep highest score per skill-sop pair)
      const seen = new Set<string>();
      const deduped = suggestions.filter(s => {
        const key = `${s.skillId}-${s.sopId}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      if (!input.dryRun) {
        // Check existing links to avoid duplicates
        const existingLinks = await rawQuery(
          `SELECT skillId, sopId FROM cybersec_skill_sop_links`
        ) as any[];
        const existingSet = new Set(existingLinks.map((l: any) => `${l.skillId}-${l.sopId}`));
        const now = Date.now();
        let created = 0;

        for (const s of deduped) {
          const key = `${s.skillId}-${s.sopId}`;
          if (existingSet.has(key)) continue;
          await rawExecute(
            `INSERT IGNORE INTO cybersec_skill_sop_links (skillId, sopId, linkedBy, linkedByName, notes, createdAt) VALUES (?, ?, ?, ?, ?, ?)`,
            [s.skillId, s.sopId, ctx.user.id, ctx.user.name ?? "Auto-Link", `Auto-linked: ${s.matchReason}`, now]
          );
          created++;
        }
        logger.info(`[CybersecSkills] Bulk auto-link: ${created} new links created from ${deduped.length} suggestions`);
        return { suggestions: deduped.slice(0, 100), totalSuggestions: deduped.length, created };
      }

      return { suggestions: deduped.slice(0, 100), totalSuggestions: deduped.length, created: 0 };
    }),

  /** Gap analysis — compare bookmarked skills against role-based requirements */
  gapAnalysis: protectedProcedure
    .input(z.object({
      roleProfile: z.enum(["soc_analyst", "threat_intel", "incident_responder", "vulnerability_mgmt", "compliance_auditor", "osint_analyst", "forensics", "red_team", "security_engineer", "all"]).default("all"),
    }))
    .query(async ({ ctx, input }) => {
      // Define role-based MITRE ATT&CK technique requirements
      const ROLE_MITRE_REQUIREMENTS: Record<string, string[]> = {
        soc_analyst: ["T1059", "T1071", "T1078", "T1110", "T1190", "T1566", "T1053", "T1021", "T1055", "T1003", "T1027", "T1070", "T1105", "T1569", "T1036"],
        threat_intel: ["T1595", "T1592", "T1589", "T1590", "T1591", "T1583", "T1584", "T1587", "T1588", "T1608", "T1598", "T1597", "T1596", "T1593", "T1594"],
        incident_responder: ["T1059", "T1071", "T1078", "T1003", "T1055", "T1070", "T1105", "T1569", "T1036", "T1547", "T1543", "T1053", "T1548", "T1134", "T1098"],
        vulnerability_mgmt: ["T1190", "T1210", "T1203", "T1211", "T1212", "T1068", "T1189", "T1195", "T1199", "T1133"],
        compliance_auditor: ["T1078", "T1098", "T1136", "T1070", "T1530", "T1537", "T1567", "T1048", "T1041", "T1020"],
        osint_analyst: ["T1593", "T1594", "T1595", "T1596", "T1597", "T1598", "T1589", "T1590", "T1591", "T1592"],
        forensics: ["T1003", "T1005", "T1039", "T1025", "T1074", "T1114", "T1119", "T1213", "T1530", "T1070"],
        red_team: ["T1059", "T1071", "T1078", "T1110", "T1190", "T1566", "T1055", "T1003", "T1027", "T1036", "T1547", "T1548", "T1068", "T1210", "T1021"],
        security_engineer: ["T1059", "T1078", "T1190", "T1133", "T1195", "T1199", "T1098", "T1136", "T1543", "T1053"],
      };

      const ROLE_NIST_REQUIREMENTS: Record<string, string[]> = {
        soc_analyst: ["DE.CM", "DE.AE", "RS.AN", "RS.CO", "RS.MI"],
        threat_intel: ["ID.RA", "ID.SC", "DE.CM", "DE.AE", "RS.AN"],
        incident_responder: ["RS.AN", "RS.CO", "RS.MI", "RS.RP", "RS.IM", "RC.RP", "RC.CO"],
        vulnerability_mgmt: ["ID.RA", "ID.AM", "PR.IP", "DE.CM", "RS.MI"],
        compliance_auditor: ["ID.GV", "ID.RA", "ID.AM", "PR.IP", "PR.PT"],
        osint_analyst: ["ID.RA", "ID.SC", "DE.CM", "DE.AE", "RS.AN"],
        forensics: ["RS.AN", "RS.MI", "RC.RP", "DE.AE", "DE.CM"],
        red_team: ["ID.RA", "PR.AC", "PR.DS", "PR.IP", "DE.CM"],
        security_engineer: ["PR.AC", "PR.DS", "PR.IP", "PR.MA", "PR.PT", "DE.CM"],
      };

      // Get user's bookmarked skills
      const bookmarks = await rawQuery(
        `SELECT b.skillId, s.name, s.mitre_attack, s.nist_csf, s.subdomain, s.domain
         FROM cybersec_skill_bookmarks b
         JOIN cybersec_skills s ON b.skillId = s.id
         WHERE b.userId = ?`,
        [ctx.user.openId]
      ) as any[];

      // Collect all MITRE and NIST refs from bookmarked skills
      const coveredMitre = new Set<string>();
      const coveredNist = new Set<string>();
      const coveredSubdomains = new Set<string>();
      for (const b of bookmarks) {
        const mitre = Array.isArray(b.mitre_attack) ? b.mitre_attack : [];
        const nist = Array.isArray(b.nist_csf) ? b.nist_csf : [];
        for (const t of mitre) coveredMitre.add(t);
        for (const f of nist) coveredNist.add(f);
        if (b.subdomain) coveredSubdomains.add(b.subdomain);
      }

      // Determine required techniques based on role
      const roles = input.roleProfile === "all" ? Object.keys(ROLE_MITRE_REQUIREMENTS) : [input.roleProfile];
      const requiredMitre = new Set<string>();
      const requiredNist = new Set<string>();
      for (const r of roles) {
        for (const t of (ROLE_MITRE_REQUIREMENTS[r] ?? [])) requiredMitre.add(t);
        for (const f of (ROLE_NIST_REQUIREMENTS[r] ?? [])) requiredNist.add(f);
      }

      // Calculate gaps
      const mitreGaps = [...requiredMitre].filter(t => !coveredMitre.has(t));
      const nistGaps = [...requiredNist].filter(f => !coveredNist.has(f));

      // Find recommended skills for gaps
      let recommendedSkills: any[] = [];
      if (mitreGaps.length > 0) {
        const gapPatterns = mitreGaps.map(g => `%${g}%`);
        const orClauses = gapPatterns.map(() => `JSON_CONTAINS(mitre_attack, JSON_QUOTE(?))`).join(" OR ");
        recommendedSkills = await rawQuery(
          `SELECT id, skillSlug, name, subdomain, mitre_attack, nist_csf FROM cybersec_skills WHERE (${orClauses}) AND id NOT IN (SELECT skillId FROM cybersec_skill_bookmarks WHERE userId = ?) ORDER BY name ASC LIMIT 30`,
          [...mitreGaps, ctx.user.openId]
        ) as any[];
      }

      return {
        bookmarkedCount: bookmarks.length,
        coveredMitreCount: coveredMitre.size,
        coveredNistCount: coveredNist.size,
        requiredMitreCount: requiredMitre.size,
        requiredNistCount: requiredNist.size,
        mitreGaps,
        nistGaps,
        mitreCoverage: requiredMitre.size > 0 ? Math.round((1 - mitreGaps.length / requiredMitre.size) * 100) : 100,
        nistCoverage: requiredNist.size > 0 ? Math.round((1 - nistGaps.length / requiredNist.size) * 100) : 100,
        coveredSubdomains: [...coveredSubdomains],
        recommendedSkills,
        roleProfiles: Object.keys(ROLE_MITRE_REQUIREMENTS),
      };
    }),

  /** Stats summary */
  stats: protectedProcedure.query(async () => {
    const total = await rawQuery(`SELECT COUNT(*) as cnt FROM cybersec_skills`) as any[];
    const bySubdomain = await rawQuery(`SELECT subdomain, COUNT(*) as cnt FROM cybersec_skills GROUP BY subdomain ORDER BY cnt DESC LIMIT 10`) as any[];
    const withMitre = await rawQuery(`SELECT COUNT(*) as cnt FROM cybersec_skills WHERE mitre_attack IS NOT NULL`) as any[];
    const withNist = await rawQuery(`SELECT COUNT(*) as cnt FROM cybersec_skills WHERE nist_csf IS NOT NULL`) as any[];
    const linkedSops = await rawQuery(`SELECT COUNT(DISTINCT skillId) as cnt FROM cybersec_skill_sop_links`) as any[];
    return {
      totalSkills: total[0]?.cnt ?? 0,
      topSubdomains: bySubdomain,
      withMitreMapping: withMitre[0]?.cnt ?? 0,
      withNistMapping: withNist[0]?.cnt ?? 0,
      linkedToSops: linkedSops[0]?.cnt ?? 0,
    };
  }),
});
