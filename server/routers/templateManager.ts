/**
 * Template Manager Router
 * Unified template system with copy-on-write semantics.
 *
 * - platform_templates: system defaults (read-only for teams)
 * - tenant_templates: team-editable copies (cloned on first edit)
 *
 * Resolution: tenant template > platform template (fallback)
 * Teams can also create brand-new templates from scratch.
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";

// ─── Categories ──────────────────────────────────────────────────────────────
const CATEGORIES = ["case", "report", "playbook", "review", "search", "sop"] as const;
type Category = (typeof CATEGORIES)[number];

// ─── Seed platform_templates from existing data ─────────────────────────────
async function seedPlatformTemplatesIfNeeded() {
  const [[{ c }]] = (await rawQuery("SELECT COUNT(*) as c FROM platform_templates")) as any;
  if (c > 0) return; // Already seeded

  // 1. Seed from case_templates
  const caseTemplates = (await rawQuery(
    "SELECT * FROM case_templates WHERE isActive = 1"
  )) as any[];
  for (const ct of caseTemplates) {
    await rawExecute(
      `INSERT INTO platform_templates (category, subCategory, name, description, serviceType, content, metadata, isSystem)
       VALUES ('case', ?, ?, ?, ?, ?, ?, TRUE)`,
      [
        ct.category || null,
        ct.name,
        ct.description || null,
        ct.serviceType || null,
        JSON.stringify({
          searchRequirements: ct.searchRequirements ? safeParseJSON(ct.searchRequirements) : null,
          reviewChecklist: ct.reviewChecklist ? safeParseJSON(ct.reviewChecklist) : null,
        }),
        JSON.stringify({
          defaultPhc: ct.defaultPhc,
          reviewPhc: ct.reviewPhc,
          slaNormalPri: ct.slaNormalPri,
          slaHiPri: ct.slaHiPri,
          priorityDefault: ct.priorityDefault,
          estimatedDays: ct.estimatedDays,
          sourceCaseTemplateId: ct.id,
        }),
      ]
    );
  }

  // 2. Seed from report_templates
  const reportTemplates = (await rawQuery(
    "SELECT * FROM report_templates WHERE isActive = 1"
  )) as any[];
  for (const rt of reportTemplates) {
    await rawExecute(
      `INSERT INTO platform_templates (category, subCategory, name, description, serviceType, content, metadata, isSystem)
       VALUES ('report', ?, ?, ?, ?, ?, ?, TRUE)`,
      [
        rt.templateType || null,
        rt.title || rt.productName,
        rt.description || null,
        null,
        JSON.stringify({
          sections: rt.sections ? safeParseJSON(rt.sections) : null,
          searchRequirements: rt.searchRequirements ? safeParseJSON(rt.searchRequirements) : null,
          reviewChecklist: rt.reviewChecklist ? safeParseJSON(rt.reviewChecklist) : null,
        }),
        JSON.stringify({
          productName: rt.productName,
          sourceReportTemplateId: rt.id,
        }),
      ]
    );
  }

  // 3. Seed IR playbook templates (hardcoded in irPlaybooks.ts)
  const playbooks = getIRPlaybookSeeds();
  for (const pb of playbooks) {
    await rawExecute(
      `INSERT INTO platform_templates (category, subCategory, name, description, serviceType, content, metadata, isSystem)
       VALUES ('playbook', ?, ?, ?, 'IR', ?, ?, TRUE)`,
      [
        pb.category,
        pb.title,
        pb.description,
        JSON.stringify({ phases: pb.phases }),
        JSON.stringify({
          severity: pb.severity,
          mitreMapping: pb.mitreMapping,
          estimatedTime: pb.estimatedTime,
          sourcePlaybookId: pb.id,
        }),
      ]
    );
  }

  // 4. Seed periodic review templates (hardcoded in periodicReviews.ts)
  const reviews = [
    { key: "country", label: "Country Threat Review", sections: ["Threat Overview", "Political Stability", "Security Environment", "Crime & Civil Unrest", "Health & Natural Hazards", "Key Developments Since Last Review", "Outlook & Recommendations"] },
    { key: "subject", label: "Subject / Entity Review", sections: ["Subject Overview", "Current Risk Assessment", "Recent Activity", "Associations & Networks", "Open Investigations", "Changes Since Last Review", "Recommended Actions"] },
    { key: "topic", label: "Topic Intelligence Review", sections: ["Topic Overview", "Current Landscape", "Key Actors", "Recent Developments", "Trend Analysis", "Changes Since Last Review", "Outlook"] },
    { key: "incident", label: "Incident Pattern Review", sections: ["Incident Summary", "Pattern Analysis", "Affected Locations", "Responsible Actors", "Response Effectiveness", "Changes Since Last Review", "Mitigation Recommendations"] },
  ];
  for (const r of reviews) {
    await rawExecute(
      `INSERT INTO platform_templates (category, subCategory, name, description, content, metadata, isSystem)
       VALUES ('review', ?, ?, ?, ?, ?, TRUE)`,
      [
        r.key,
        r.label,
        `Structured recurring ${r.key} review template`,
        JSON.stringify({ sections: r.sections }),
        JSON.stringify({ sourceReviewKey: r.key }),
      ]
    );
  }
}

function safeParseJSON(val: any): any {
  if (typeof val === "string") {
    try { return JSON.parse(val); } catch { return val; }
  }
  return val;
}

function getIRPlaybookSeeds() {
  return [
    { id: "pb-phishing", title: "Phishing Incident Response", category: "Email Security", severity: "medium", mitreMapping: ["T1566.001", "T1566.002"], estimatedTime: "2-4 hours", description: "Structured response for phishing attacks.", phases: [{ phase: "Detection", steps: ["Identify phishing indicators", "Check email gateway logs", "Determine recipient scope", "Check for clicked links"] }, { phase: "Containment", steps: ["Block sender domain/IP", "Quarantine email", "Disable compromised accounts", "Block malicious URLs"] }, { phase: "Eradication", steps: ["Reset passwords", "Revoke sessions", "Remove malware", "Update filtering rules"] }, { phase: "Recovery", steps: ["Re-enable accounts", "Monitor for follow-up", "Verify no lateral movement", "Restore data"] }, { phase: "Lessons Learned", steps: ["Document timeline", "Update training", "Review controls", "File report"] }] },
    { id: "pb-ransomware", title: "Ransomware Incident Response", category: "Malware", severity: "critical", mitreMapping: ["T1486", "T1490"], estimatedTime: "24-72 hours", description: "Critical response for ransomware attacks.", phases: [{ phase: "Detection", steps: ["Identify variant", "Determine infection vector", "Map affected systems", "Preserve evidence"] }, { phase: "Containment", steps: ["Isolate systems", "Disable shares", "Block C2", "Protect backups"] }, { phase: "Eradication", steps: ["Remove ransomware", "Patch vulnerabilities", "Scan for persistence", "Reset credentials"] }, { phase: "Recovery", steps: ["Restore from backups", "Rebuild systems", "Reconnect with monitoring", "Verify integrity"] }, { phase: "Lessons Learned", steps: ["Document IOCs", "Review backup procedures", "Assess endpoint detection", "Report to authorities"] }] },
    { id: "pb-data-breach", title: "Data Breach Response", category: "Data Protection", severity: "critical", mitreMapping: ["T1530", "T1567"], estimatedTime: "48-96 hours", description: "GDPR-compliant data breach response.", phases: [{ phase: "Detection", steps: ["Identify data types", "Determine breach vector", "Assess affected subjects", "Preserve evidence"] }, { phase: "Containment", steps: ["Close breach vector", "Revoke access", "Isolate systems", "Engage legal/DPO"] }, { phase: "Assessment", steps: ["Classify data against GDPR", "Determine reportability", "Assess risk to subjects", "Prepare DPIA"] }, { phase: "Notification", steps: ["Notify ICO within 72h", "Prepare subject letters", "Notify individuals", "Coordinate PR"] }, { phase: "Recovery", steps: ["Implement controls", "Monitor for misuse", "Offer identity protection", "Update records"] }] },
    { id: "pb-insider-threat", title: "Insider Threat Response", category: "Internal Security", severity: "high", mitreMapping: ["T1078", "T1213"], estimatedTime: "8-24 hours", description: "Response for suspected insider threats.", phases: [{ phase: "Detection", steps: ["Review access anomalies", "Check DLP alerts", "Analyse user behaviour", "Identify data accessed"] }, { phase: "Investigation", steps: ["Preserve digital evidence", "Review access logs", "Interview witnesses", "Assess data exposure"] }, { phase: "Containment", steps: ["Restrict access", "Preserve evidence chain", "Coordinate with HR/Legal", "Monitor communications"] }, { phase: "Resolution", steps: ["Determine disciplinary action", "Revoke all access", "Assess regulatory obligations", "Implement controls"] }] },
    { id: "pb-ddos", title: "DDoS Attack Response", category: "Network Security", severity: "high", mitreMapping: ["T1498", "T1499"], estimatedTime: "4-12 hours", description: "Response for distributed denial-of-service attacks.", phases: [{ phase: "Detection", steps: ["Identify attack type", "Determine scale", "Identify target services", "Capture traffic samples"] }, { phase: "Mitigation", steps: ["Activate DDoS protection", "Implement rate limiting", "Block attack sources", "Scale infrastructure"] }, { phase: "Recovery", steps: ["Verify service restoration", "Monitor for follow-up", "Review capacity", "Update protection rules"] }] },
    { id: "pb-supply-chain", title: "Supply Chain Compromise Response", category: "Third Party", severity: "critical", mitreMapping: ["T1195", "T1199"], estimatedTime: "24-48 hours", description: "Response for supply chain attacks.", phases: [{ phase: "Detection", steps: ["Identify compromised vendor", "Assess impact scope", "Check for IOCs", "Notify stakeholders"] }, { phase: "Containment", steps: ["Isolate vendor connections", "Revoke vendor access", "Scan for backdoors", "Preserve evidence"] }, { phase: "Assessment", steps: ["Map affected systems", "Determine data exposure", "Evaluate business impact", "Engage vendor"] }, { phase: "Recovery", steps: ["Remove compromised components", "Rebuild from trusted sources", "Re-establish vendor controls", "Update vendor risk assessment"] }] },
    { id: "pb-executive-threat", title: "Executive Threat Response", category: "Executive Protection", severity: "high", mitreMapping: ["T1566", "T1598"], estimatedTime: "4-8 hours", description: "Response for threats targeting executives.", phases: [{ phase: "Assessment", steps: ["Evaluate threat credibility", "Identify threat actor", "Assess physical/digital risk", "Notify security team"] }, { phase: "Protection", steps: ["Enhance physical security", "Secure digital accounts", "Brief executive", "Coordinate with law enforcement"] }, { phase: "Investigation", steps: ["Trace threat origin", "Monitor threat actor", "Document evidence", "Assess ongoing risk"] }, { phase: "Resolution", steps: ["Implement long-term protections", "Update threat model", "Debrief stakeholders", "File reports"] }] },
    { id: "pb-fraud", title: "Fraud Investigation Response", category: "Financial Crime", severity: "high", mitreMapping: ["T1078", "T1530"], estimatedTime: "8-24 hours", description: "Response for suspected fraud incidents.", phases: [{ phase: "Detection", steps: ["Identify fraud indicators", "Review transaction patterns", "Assess financial impact", "Preserve evidence"] }, { phase: "Investigation", steps: ["Trace fund flows", "Identify involved parties", "Document evidence chain", "Coordinate with compliance"] }, { phase: "Containment", steps: ["Freeze affected accounts", "Block suspicious transactions", "Restrict access", "Notify regulators if required"] }, { phase: "Resolution", steps: ["Recover assets where possible", "Implement controls", "File regulatory reports", "Update fraud detection rules"] }] },
  ];
}

export const templateManagerRouter = router({
  // ─── Seed system templates on first access ──────────────────────────────────
  seed: protectedProcedure.mutation(async () => {
    await seedPlatformTemplatesIfNeeded();
    return { ok: true };
  }),

  // ─── List templates (merged: tenant overrides + platform defaults) ─────────
  list: protectedProcedure
    .input(z.object({
      category: z.string().max(64).optional(),
      search: z.string().max(256).optional(),
    }))
    .query(async ({ input, ctx }) => {
      // Ensure seeded
      await seedPlatformTemplatesIfNeeded();
      const tid = ctx.user?.tenantId ?? 1;

      let sql = `
        SELECT pt.*, tt.id as tenantOverrideId, tt.name as tenantName, tt.description as tenantDescription,
               tt.content as tenantContent, tt.metadata as tenantMetadata, tt.editedByName, tt.updatedAt as tenantUpdatedAt,
               tt.isActive as tenantIsActive, tt.version as tenantVersion
        FROM platform_templates pt
        LEFT JOIN tenant_templates tt ON tt.sourceTemplateId = pt.id AND tt.tenantId = ?
        WHERE pt.isActive = 1
      `;
      const params: any[] = [tid];
      if (input.category) {
        sql += " AND pt.category = ?";
        params.push(input.category);
      }
      if (input.search) {
        sql += " AND (pt.name LIKE ? OR pt.description LIKE ?)";
        const q = `%${input.search}%`;
        params.push(q, q);
      }
      sql += " ORDER BY pt.category, pt.name";

      const platformRows = (await rawQuery(sql, params)) as any[];

      // Also get tenant-only templates (no sourceTemplateId — created from scratch)
      let tenantSql = `
        SELECT * FROM tenant_templates
        WHERE tenantId = ? AND sourceTemplateId IS NULL AND isActive = 1
      `;
      const tenantParams: any[] = [tid];
      if (input.category) {
        tenantSql += " AND category = ?";
        tenantParams.push(input.category);
      }
      if (input.search) {
        tenantSql += " AND (name LIKE ? OR description LIKE ?)";
        const q = `%${input.search}%`;
        tenantParams.push(q, q);
      }
      tenantSql += " ORDER BY name";
      const tenantOnlyRows = (await rawQuery(tenantSql, tenantParams)) as any[];

      // Merge: for platform templates, use tenant override if exists
      const merged = platformRows.map((pt: any) => ({
        id: pt.tenantOverrideId ?? pt.id,
        platformTemplateId: pt.id,
        tenantTemplateId: pt.tenantOverrideId ?? null,
        category: pt.category,
        subCategory: pt.subCategory,
        name: pt.tenantName ?? pt.name,
        description: pt.tenantDescription ?? pt.description,
        content: pt.tenantContent ? safeParseJSON(pt.tenantContent) : safeParseJSON(pt.content),
        serviceType: pt.serviceType,
        metadata: pt.tenantMetadata ? safeParseJSON(pt.tenantMetadata) : safeParseJSON(pt.metadata),
        version: pt.tenantVersion ?? pt.version,
        isCustomised: !!pt.tenantOverrideId,
        isSystem: true,
        editedByName: pt.editedByName ?? null,
        updatedAt: pt.tenantUpdatedAt ?? pt.updatedAt,
      }));

      // Add tenant-only templates
      for (const tt of tenantOnlyRows) {
        merged.push({
          id: tt.id,
          platformTemplateId: null,
          tenantTemplateId: tt.id,
          category: tt.category,
          subCategory: tt.subCategory,
          name: tt.name,
          description: tt.description,
          content: safeParseJSON(tt.content),
          serviceType: tt.serviceType,
          metadata: safeParseJSON(tt.metadata),
          version: tt.version,
          isCustomised: true,
          isSystem: false,
          editedByName: tt.editedByName ?? null,
          updatedAt: tt.updatedAt,
        });
      }

      return merged;
    }),

  // ─── Get single template (resolved) ─────────────────────────────────────────
  get: protectedProcedure
    .input(z.object({ id: z.number(), source: z.enum(["platform", "tenant"]).default("platform") }))
    .query(async ({ input, ctx }) => {
      const tid = ctx.user?.tenantId ?? 1;
      if (input.source === "tenant") {
        const rows = (await rawQuery("SELECT * FROM tenant_templates WHERE id = ? LIMIT 1", [input.id])) as any[];
        if (!rows[0]) return null;
        const t = rows[0];
        return { ...t, content: safeParseJSON(t.content), metadata: safeParseJSON(t.metadata) };
      }
      // Platform template with tenant override check
      const rows = (await rawQuery("SELECT * FROM platform_templates WHERE id = ? LIMIT 1", [input.id])) as any[];
      if (!rows[0]) return null;
      const pt = rows[0];
      const tenantRows = (await rawQuery(
        "SELECT * FROM tenant_templates WHERE sourceTemplateId = ? AND tenantId = ? LIMIT 1",
        [input.id, tid]
      )) as any[];
      const tt = tenantRows[0];
      return {
        ...pt,
        content: tt ? safeParseJSON(tt.content) : safeParseJSON(pt.content),
        metadata: tt ? safeParseJSON(tt.metadata) : safeParseJSON(pt.metadata),
        name: tt?.name ?? pt.name,
        description: tt?.description ?? pt.description,
        tenantTemplateId: tt?.id ?? null,
        isCustomised: !!tt,
      };
    }),

  // ─── Save (copy-on-write): edit a template → creates/updates tenant copy ───
  save: protectedProcedure
    .input(z.object({
      platformTemplateId: z.number().nullable(),
      tenantTemplateId: z.number().nullable(),
      category: z.string().max(64),
      subCategory: z.string().max(128).nullable().optional(),
      name: z.string().min(1).max(512),
      description: z.string().max(5000).nullable().optional(),
      content: z.any().optional(),
      serviceType: z.string().max(64).nullable().optional(),
      metadata: z.any().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const userId = ctx.user.id;
      const userName = ctx.user.name ?? ctx.user.email ?? "Unknown";

      if (input.tenantTemplateId) {
        // Update existing tenant template
        await rawExecute(
          `UPDATE tenant_templates SET name=?, description=?, content=?, serviceType=?, metadata=?, subCategory=?, editedById=?, editedByName=?, updatedAt=NOW()
           WHERE id=?`,
          [
            input.name,
            input.description ?? null,
            input.content ? JSON.stringify(input.content) : null,
            input.serviceType ?? null,
            input.metadata ? JSON.stringify(input.metadata) : null,
            input.subCategory ?? null,
            userId,
            userName,
            input.tenantTemplateId,
          ]
        );
        return { id: input.tenantTemplateId, action: "updated" };
      }

      // Copy-on-write: create tenant copy from platform template, or create from scratch
      const result = await rawExecute(
        `INSERT INTO tenant_templates (tenantId, sourceTemplateId, category, subCategory, name, description, content, serviceType, metadata, editedById, editedByName)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.platformTemplateId,
          input.category,
          input.subCategory ?? null,
          input.name,
          input.description ?? null,
          input.content ? JSON.stringify(input.content) : null,
          input.serviceType ?? null,
          input.metadata ? JSON.stringify(input.metadata) : null,
          userId,
          userName,
        ]
      );
      return { id: (result as any).insertId, action: "created" };
    }),

  // ─── Create new template from scratch ───────────────────────────────────────
  create: protectedProcedure
    .input(z.object({
      category: z.string().max(64),
      subCategory: z.string().max(128).nullable().optional(),
      name: z.string().min(1).max(512),
      description: z.string().max(5000).nullable().optional(),
      content: z.any().optional(),
      serviceType: z.string().max(64).nullable().optional(),
      metadata: z.any().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const userId = ctx.user.id;
      const userName = ctx.user.name ?? ctx.user.email ?? "Unknown";
      const result = await rawExecute(
        `INSERT INTO tenant_templates (tenantId, sourceTemplateId, category, subCategory, name, description, content, serviceType, metadata, editedById, editedByName)
         VALUES (1, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.category,
          input.subCategory ?? null,
          input.name,
          input.description ?? null,
          input.content ? JSON.stringify(input.content) : null,
          input.serviceType ?? null,
          input.metadata ? JSON.stringify(input.metadata) : null,
          userId,
          userName,
        ]
      );
      return { id: (result as any).insertId };
    }),

  // ─── Delete tenant template (never deletes platform templates) ──────────────
  delete: protectedProcedure
    .input(z.object({ tenantTemplateId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const tid = ctx.user?.tenantId ?? 1;
      await rawExecute("DELETE FROM tenant_templates WHERE id = ? AND tenantId = ?", [input.tenantTemplateId, tid]);
      return { ok: true };
    }),

  // ─── Reset to system default (delete tenant override) ──────────────────────
  resetToDefault: protectedProcedure
    .input(z.object({ platformTemplateId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const tid = ctx.user?.tenantId ?? 1;
      await rawExecute(
        "DELETE FROM tenant_templates WHERE sourceTemplateId = ? AND tenantId = ?",
        [input.platformTemplateId, tid]
      );
      return { ok: true };
    }),

  // ─── Duplicate a template ──────────────────────────────────────────────────
  duplicate: protectedProcedure
    .input(z.object({ id: z.number(), source: z.enum(["platform", "tenant"]) }))
    .mutation(async ({ input, ctx }) => {
      const userId = ctx.user.id;
      const userName = ctx.user.name ?? ctx.user.email ?? "Unknown";

      let src: any;
      if (input.source === "tenant") {
        const rows = (await rawQuery("SELECT * FROM tenant_templates WHERE id = ?", [input.id])) as any[];
        src = rows[0];
      } else {
        const rows = (await rawQuery("SELECT * FROM platform_templates WHERE id = ?", [input.id])) as any[];
        src = rows[0];
      }
      if (!src) throw new TRPCError({ code: "NOT_FOUND" });

      const result = await rawExecute(
        `INSERT INTO tenant_templates (tenantId, sourceTemplateId, category, subCategory, name, description, content, serviceType, metadata, editedById, editedByName)
         VALUES (1, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          src.category,
          src.subCategory ?? null,
          `${src.name} (Copy)`,
          src.description ?? null,
          typeof src.content === "string" ? src.content : JSON.stringify(src.content),
          src.serviceType ?? null,
          typeof src.metadata === "string" ? src.metadata : JSON.stringify(src.metadata),
          userId,
          userName,
        ]
      );
      return { id: (result as any).insertId };
    }),

  // ─── Get category summary ──────────────────────────────────────────────────
  getCategorySummary: protectedProcedure.query(async ({ ctx }) => {
    await seedPlatformTemplatesIfNeeded();
    const tid = ctx.user?.tenantId ?? 1;
    const rows = (await rawQuery(
      `SELECT pt.category, COUNT(DISTINCT pt.id) as platformCount,
              COUNT(DISTINCT tt.id) as tenantCount
       FROM platform_templates pt
       LEFT JOIN tenant_templates tt ON tt.sourceTemplateId = pt.id AND tt.tenantId = ?
       WHERE pt.isActive = 1
       GROUP BY pt.category`,
      [tid]
    )) as any[];

    // Also count tenant-only templates
    const tenantOnly = (await rawQuery(
      `SELECT category, COUNT(*) as c FROM tenant_templates
       WHERE tenantId = ? AND sourceTemplateId IS NULL AND isActive = 1
       GROUP BY category`,
      [tid]
    )) as any[];

    const summary: Record<string, { platform: number; customised: number; custom: number }> = {};
    for (const r of rows) {
      summary[r.category] = { platform: Number(r.platformCount), customised: Number(r.tenantCount), custom: 0 };
    }
    for (const r of tenantOnly) {
      if (!summary[r.category]) summary[r.category] = { platform: 0, customised: 0, custom: 0 };
      summary[r.category].custom = Number(r.c);
    }
    return summary;
  }),
});
