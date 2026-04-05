import { router, protectedProcedure, publicProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 180);
}

export const helpCentreRouter = router({
  // ─── List articles (public — published only; admin sees all) ──────────────
  list: protectedProcedure
    .input(z.object({
      category: z.string().max(1024).optional(),
      search: z.string().max(1024).optional(),
      includeUnpublished: z.boolean().default(false),
    }))
    .query(async ({ input, ctx }) => {
      const isAdmin = ctx.user.role === "admin";
      let sql = `SELECT id, slug, title, category, excerpt, tags, is_published, view_count, author_name, published_at, created_at, updated_at FROM help_articles WHERE 1=1`;
      const params: any[] = [];
      if (!isAdmin || !input.includeUnpublished) {
        sql += ` AND is_published = 1`;
      }
      if (input.category) {
        sql += ` AND category = ?`;
        params.push(input.category);
      }
      if (input.search) {
        sql += ` AND (title LIKE ? OR excerpt LIKE ? OR tags LIKE ?)`;
        const q = `%${input.search}%`;
        params.push(q, q, q);
      }
      sql += ` ORDER BY published_at DESC, created_at DESC LIMIT 100`;
      const rows = await rawQuery(sql, params);
      return rows.map((r: any) => ({
        ...r,
        tags: r.tags ? r.tags.split(",").map((t: string) => t.trim()).filter(Boolean) : [],
        is_published: Boolean(r.is_published),
      }));
    }),

  // ─── Get single article by slug ───────────────────────────────────────────
  getBySlug: protectedProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ input, ctx }) => {
      const rows = await rawQuery(
        `SELECT * FROM help_articles WHERE slug = ? LIMIT 1`,
        [input.slug]
      );
      if (!rows.length) return null;
      const article = rows[0];
      // Increment view count
      await rawExecute(
        `UPDATE help_articles SET view_count = view_count + 1 WHERE id = ?`,
        [article.id]
      ).catch(() => {});
      // Get feedback summary
      const [feedback] = await rawQuery(
        `SELECT SUM(helpful = 1) as helpful_count, SUM(helpful = 0) as not_helpful_count FROM help_article_feedback WHERE article_id = ?`,
        [article.id]
      );
      return {
        ...article,
        tags: article.tags ? article.tags.split(",").map((t: string) => t.trim()).filter(Boolean) : [],
        is_published: Boolean(article.is_published),
        helpful_count: Number(feedback?.helpful_count ?? 0),
        not_helpful_count: Number(feedback?.not_helpful_count ?? 0),
      };
    }),

  // ─── Get categories ───────────────────────────────────────────────────────
  getCategories: protectedProcedure.query(async () => {
    const rows = await rawQuery(
      `SELECT category, COUNT(*) as article_count FROM help_articles WHERE is_published = 1 GROUP BY category ORDER BY article_count DESC`
    );
    return rows;
  }),

  // ─── Create article (admin only) ──────────────────────────────────────────
  create: protectedProcedure
    .input(z.object({
      title: z.string().min(3).max(500),
      category: z.string().min(1).max(100),
      content: z.string().min(10),
      excerpt: z.string().max(500).optional(),
      tags: z.array(z.string().max(512)).optional(),
      is_published: z.boolean().default(false),
    }))
    .mutation(async ({ input, ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
      const baseSlug = slugify(input.title);
      // Ensure unique slug
      const existing = await rawQuery(
        `SELECT slug FROM help_articles WHERE slug LIKE ? LIMIT 10`,
        [`${baseSlug}%`]
      );
      const slug = existing.length > 0 ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;
      const result = await rawExecute(
        `INSERT INTO help_articles (slug, title, category, content, excerpt, tags, is_published, author_id, author_name, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          slug,
          input.title,
          input.category,
          input.content,
          input.excerpt || input.content.slice(0, 200).replace(/[#*`]/g, ""),
          input.tags?.join(", ") || null,
          input.is_published ? 1 : 0,
          ctx.user.id,
          ctx.user.name || ctx.user.email,
          input.is_published ? new Date() : null,
        ]
      );
      return { id: result.insertId, slug };
    }),

  // ─── Update article (admin only) ──────────────────────────────────────────
  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      title: z.string().min(3).max(500).optional(),
      category: z.string().min(1).max(100).optional(),
      content: z.string().min(10).optional(),
      excerpt: z.string().max(500).optional(),
      tags: z.array(z.string().max(512)).optional(),
      is_published: z.boolean().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
      const sets: string[] = [];
      const params: any[] = [];
      if (input.title !== undefined) { sets.push("title = ?"); params.push(input.title); }
      if (input.category !== undefined) { sets.push("category = ?"); params.push(input.category); }
      if (input.content !== undefined) { sets.push("content = ?"); params.push(input.content); }
      if (input.excerpt !== undefined) { sets.push("excerpt = ?"); params.push(input.excerpt); }
      if (input.tags !== undefined) { sets.push("tags = ?"); params.push(input.tags.join(", ")); }
      if (input.is_published !== undefined) {
        sets.push("is_published = ?");
        params.push(input.is_published ? 1 : 0);
        sets.push("published_at = ?");
        params.push(input.is_published ? new Date() : null);
      }
      if (!sets.length) return { ok: true };
      params.push(input.id);
      await rawExecuteScoped(`UPDATE help_articles SET ${sets.join(", ")} WHERE id = ?`, params, ctx.user!.tenantId ?? 1);
      return { ok: true };
    }),

  // ─── Delete article (admin only) ──────────────────────────────────────────
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
      await rawExecuteScoped(`DELETE FROM help_articles WHERE id = ?`, [input.id], ctx.user!.tenantId ?? 1);
      await rawExecuteScoped(`DELETE FROM help_article_feedback WHERE article_id = ?`, [input.id], ctx.user!.tenantId ?? 1);
      return { ok: true };
    }),

  // ─── Submit feedback ──────────────────────────────────────────────────────
  submitFeedback: protectedProcedure
    .input(z.object({
      article_id: z.number(),
      helpful: z.boolean(),
      comment: z.string().max(500).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      // Upsert: one feedback per user per article
      await rawExecute(
        `INSERT INTO help_article_feedback (article_id, user_id, helpful, comment)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE helpful = VALUES(helpful), comment = VALUES(comment)`,
        [input.article_id, ctx.user.id, input.helpful ? 1 : 0, input.comment || null]
      ).catch(async () => {
        // Fallback if no unique key — just insert
        await rawExecute(
          `INSERT INTO help_article_feedback (article_id, user_id, helpful, comment) VALUES (?, ?, ?, ?)`,
          [input.article_id, ctx.user.id, input.helpful ? 1 : 0, input.comment || null]
        );
      });
      return { ok: true };
    }),

  // ─── Seed default articles (admin only) ───────────────────────────────────
  seedDefaults: protectedProcedure.mutation(async ({ ctx }) => {
    if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
    const defaults = [
      {
        slug: "getting-started",
        title: "Getting Started with TriveraCore",
        category: "Getting Started",
        excerpt: "Learn how to navigate TriveraCore and set up your workspace.",
        tags: "onboarding, basics, navigation",
        content: `# Getting Started with TriveraCore\n\nWelcome to TriveraCore — your unified intelligence and compliance operations platform.\n\n## First Steps\n\n1. **Log in** using your organisation's SSO credentials.\n2. **Navigate the Hub** — the Hub dashboard gives you a real-time overview of all active cases, RAZOR alerts, and team workload.\n3. **Set up your profile** — visit Admin Console → Users & Roles to confirm your role and permissions.\n\n## Key Sections\n\n- **RAZOR Intelligence** — real-time OSINT feed with AI-classified severity\n- **Financial Investigations** — AML/CFT case management, PEP screening, and sanctions checking\n- **Case Management** — full lifecycle case tracking from intake to closure\n- **Compliance Hub** — ISO, GDPR, SOX, and NIST audit frameworks\n- **Identity Governance** — IAM role management and JML lifecycle automation\n\n## Getting Help\n\nUse the Help Centre search bar to find articles by keyword, or browse by category using the left panel.`,
      },
      {
        slug: "razor-intelligence-guide",
        title: "Using the RAZOR Intelligence Feed",
        category: "Intelligence",
        excerpt: "How to configure monitors, set alert thresholds, and escalate RAZOR entries.",
        tags: "RAZOR, OSINT, alerts, intelligence",
        content: `# Using the RAZOR Intelligence Feed\n\n## What is RAZOR?\n\nRAZOR is TriveraCore's real-time Open Source Intelligence (OSINT) engine. It continuously polls configured RSS feeds, classifies each article by severity using AI, and surfaces relevant threat intelligence to your team.\n\n## Severity Levels\n\n| Level | Description |\n|---|---|\n| **Critical** | Immediate threat requiring urgent action |\n| **High** | Significant risk, review within 24 hours |\n| **Medium** | Noteworthy, review within 72 hours |\n| **Low** | Informational, review at next cycle |\n\n## Configuring Monitors\n\n1. Navigate to **RAZOR Intelligence → Subject Monitoring**\n2. Click **Add Monitor** and select a category (Cyber, Protest, Geopolitical, etc.)\n3. Set your severity threshold and region filter\n4. Save — the monitor will begin populating within the next RSS poll cycle (every 15 minutes)\n\n## Escalating Entries\n\nClick any RAZOR entry and select **Escalate** to create a linked case. The entry will be marked as escalated and appear in the Case Management queue.`,
      },
      {
        slug: "financial-investigations-guide",
        title: "Financial Investigations & AML Workflow",
        category: "Compliance",
        excerpt: "Step-by-step guide to running AML checks, PEP screening, and sanctions searches.",
        tags: "AML, PEP, sanctions, due diligence, MLRO",
        content: `# Financial Investigations & AML Workflow\n\n## Overview\n\nThe Financial Investigations module covers the full AML/CFT workflow: sanctions screening, PEP identification, due diligence case management, and MLRO sign-off.\n\n## Running a Sanctions Check\n\n1. Go to **Financial Investigations → Sanctions Screening**\n2. Enter the subject name or entity\n3. Click **Search** — results are matched against the live sanctions database\n4. Review matches and click **Create Due Diligence Case** if a match requires investigation\n\n## PEP Screening\n\n1. Navigate to **Financial Investigations → PEP Screening**\n2. Use **Add PEP Entity** to register a new politically exposed person\n3. Set the risk level (Low / Medium / High / Critical)\n4. The system will automatically re-screen registered PEPs on a scheduled basis and alert you to tier upgrades\n\n## MLRO Sign-Off\n\nDue diligence cases requiring MLRO approval appear in the **Pending Sign-Off** queue. The MLRO can approve, reject, or escalate with a decision note. All decisions are logged in the Audit Trail.\n\n## Generating a SAR Draft\n\nIn **Financial Intelligence → SAR Drafting**, enter the subject details and click **Generate SAR Draft**. The AI will produce a structured Suspicious Activity Report draft based on the case data.`,
      },
      {
        slug: "identity-governance-guide",
        title: "Identity Governance & Access Management",
        category: "Administration",
        excerpt: "How to manage roles, run access reviews, and automate JML lifecycle events.",
        tags: "IAM, IGA, JML, roles, access review",
        content: `# Identity Governance & Access Management\n\n## Overview\n\nThe Identity Governance module provides full IAM/IGA capabilities: role-based access control, periodic access reviews, and automated Joiner-Mover-Leaver (JML) lifecycle management.\n\n## Managing Roles\n\n1. Navigate to **Identity Governance → Roles**\n2. View all system roles with their permission sets\n3. Admins can create custom roles and assign specific permissions\n\n## Assigning Roles to Users\n\n1. Go to **Identity Governance → User Assignments**\n2. Select a user and click **Assign Role**\n3. Set an optional expiry date for time-limited access\n4. All assignments are logged in the Security Event Log\n\n## Running an Access Review\n\n1. Navigate to **Identity Governance → Access Reviews**\n2. Click **Start New Review** — the system generates a review for all current role assignments\n3. For each assignment, mark as **Approved**, **Revoked**, or **Escalated**\n4. Complete the review to generate the audit record\n\n## JML Lifecycle Events\n\n- **Joiner** — triggers a provisioning checklist when a new user joins\n- **Mover** — triggers a role-change workflow when a user changes department or role\n- **Leaver** — triggers an offboarding checklist including access revocation and data handover`,
      },
      {
        slug: "admin-console-guide",
        title: "Admin Console & User Management",
        category: "Administration",
        excerpt: "Managing users, roles, system settings, and workspace integrations.",
        tags: "admin, users, roles, settings",
        content: `# Admin Console & User Management\n\n## Accessing the Admin Console\n\nThe Admin Console is available at **Admin → Admin Console** in the sidebar. Only users with the **admin** role can access this section.\n\n## Managing Users\n\n1. Navigate to **Admin Console → Users & Roles**\n2. View all registered users with their roles and last-seen timestamps\n3. Click the shield icon next to any user to view their Security History\n4. To promote a user to admin, update their role directly in the database via the Database panel\n\n## Workspace Integrations\n\nConfigure Slack, Microsoft Teams, and email notification channels in **Admin Console → Integrations**. These channels receive alerts from Notification Rules and SIEM webhooks.\n\n## Security Log\n\nThe Security Log (Admin → Security Log) provides a full audit trail of all authentication events, MLRO decisions, data exports, and system changes. Supports CEF CSV export for SIEM ingestion.`,
      },
    ];

    let created = 0;
    for (const article of defaults) {
      const existing = await rawQueryScoped(`SELECT id FROM help_articles WHERE slug = ? LIMIT 1`, [article.slug], ctx.user!.tenantId ?? 1);
      if (existing.length > 0) continue;
      await rawExecute(
        `INSERT INTO help_articles (slug, title, category, content, excerpt, tags, is_published, author_name, published_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, NOW())`,
        [article.slug, article.title, article.category, article.content, article.excerpt, article.tags, "TriveraCore System"]
      );
      created++;
    }
    return { created };
  }),
});
