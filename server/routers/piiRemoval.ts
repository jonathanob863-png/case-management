import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import mysql from "mysql2/promise";

async function getConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

// Platform opt-out URLs and instructions
const PLATFORM_OPT_OUTS: Record<string, { url: string; instructions: string }> = {
  "Google Search": {
    url: "https://www.google.com/webmasters/tools/removals",
    instructions: "Use Google's Remove Outdated Content tool or contact the source website directly to request removal, then request Google to de-index.",
  },
  "LinkedIn": {
    url: "https://www.linkedin.com/help/linkedin/answer/a1340507",
    instructions: "Submit a data removal request via LinkedIn's Privacy Settings > Data Privacy > Get a copy of your data, then request deletion.",
  },
  "Facebook/Meta": {
    url: "https://www.facebook.com/help/contact/144059062408922",
    instructions: "Use Facebook's Off-Facebook Activity tool and submit a data deletion request via the Privacy Center.",
  },
  "Twitter/X": {
    url: "https://help.twitter.com/en/rules-and-policies/x-privacy-policy",
    instructions: "Submit a data removal request via Twitter's Privacy Request form. For third-party content, contact the poster directly.",
  },
  "Instagram": {
    url: "https://help.instagram.com/contact/452224988254813",
    instructions: "Submit a privacy request via Instagram's Help Center. For third-party posts, use the Report feature.",
  },
  "Spokeo": {
    url: "https://www.spokeo.com/optout",
    instructions: "Navigate to spokeo.com/optout, search for the profile, and submit an opt-out request. Processing takes 24-48 hours.",
  },
  "BeenVerified": {
    url: "https://www.beenverified.com/app/optout/search",
    instructions: "Go to beenverified.com/app/optout/search, find the profile, and click 'Opt Out'. Requires email verification.",
  },
  "Whitepages": {
    url: "https://www.whitepages.com/suppression_requests",
    instructions: "Submit a suppression request at whitepages.com/suppression_requests. Requires phone verification.",
  },
  "Intelius": {
    url: "https://www.intelius.com/opt-out/submit/",
    instructions: "Submit opt-out at intelius.com/opt-out/submit. Processing takes up to 72 hours.",
  },
  "PeopleFinder": {
    url: "https://www.peoplefinder.com/optout.php",
    instructions: "Submit opt-out request at peoplefinder.com/optout.php. May require email confirmation.",
  },
  "ZabaSearch": {
    url: "https://www.zabasearch.com/block_records/",
    instructions: "Submit removal request at zabasearch.com/block_records/. Processing takes 2-5 business days.",
  },
  "Pipl": {
    url: "https://pipl.com/personal-information-removal-request",
    instructions: "Submit a personal information removal request at pipl.com. Requires proof of identity.",
  },
  "TruthFinder": {
    url: "https://www.truthfinder.com/opt-out/",
    instructions: "Submit opt-out at truthfinder.com/opt-out/. Requires email verification.",
  },
  "Radaris": {
    url: "https://radaris.com/control/privacy",
    instructions: "Submit removal request via Radaris Privacy Control page. Processing takes 24-72 hours.",
  },
  "Companies House (UK)": {
    url: "https://www.gov.uk/guidance/apply-to-protect-your-information-on-the-companies-house-register",
    instructions: "Apply to protect personal information on the Companies House register using form RP01, RP02A, or RP06 depending on the data type.",
  },
  "Electoral Roll (UK)": {
    url: "https://www.gov.uk/electoral-register/opt-out-of-the-open-register",
    instructions: "Contact your local council to opt out of the open electoral register. The full register is restricted by law.",
  },
  "Data broker (generic)": {
    url: "https://www.privacyrights.org/data-broker-opt-out",
    instructions: "Use the Privacy Rights Clearinghouse directory to find and submit opt-out requests to data brokers.",
  },
};

export const piiRemovalRouter = router({
  // ── List analyses ─────────────────────────────────────────────────────────
  list: protectedProcedure.query(async () => {
    const conn = await getConn();
    try {
      const [rows] = await conn.execute(`
        SELECT a.*, 
          COUNT(i.id) as total_items,
          SUM(CASE WHEN i.removal_status = 'removed' THEN 1 ELSE 0 END) as removed_items,
          SUM(CASE WHEN i.removal_status = 'pending' THEN 1 ELSE 0 END) as pending_items
        FROM pii_removal_analysis a
        LEFT JOIN pii_removal_items i ON i.analysis_id = a.id
        GROUP BY a.id
        ORDER BY a.created_at DESC
      `) as [any[], any];
      return rows;
    } finally { await conn.end(); }
  }),

  // ── Get single analysis with items ────────────────────────────────────────
  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const [[analysis]] = await conn.execute("SELECT * FROM pii_removal_analysis WHERE id = ?", [input.id]) as [any[], any];
        if (!analysis) throw new TRPCError({ code: "NOT_FOUND", message: "Analysis not found" });
        const [items] = await conn.execute("SELECT * FROM pii_removal_items WHERE analysis_id = ? ORDER BY pii_type", [input.id]) as [any[], any];
        return { ...analysis, items };
      } finally { await conn.end(); }
    }),

  // ── Create analysis + AI scan ─────────────────────────────────────────────
  create: protectedProcedure
    .input(z.object({
      subjectName: z.string().min(1),
      subjectEmail: z.string().max(1024).optional(),
      subjectPhone: z.string().max(1024).optional(),
      subjectAddress: z.string().max(1024).optional(),
      subjectEmployer: z.string().max(1024).optional(),
      subjectDob: z.string().max(1024).optional(),
      orpId: z.number().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const followUpAt = new Date();
        followUpAt.setDate(followUpAt.getDate() + 30);

        const [result] = await conn.execute(
          "INSERT INTO pii_removal_analysis (orp_id, subject_name, created_by, follow_up_at) VALUES (?, ?, ?, ?)",
          [input.orpId ?? null, input.subjectName, ctx.user.email, followUpAt.toISOString().split("T")[0]]
        ) as [any, any];
        const analysisId = result.insertId;

        // AI-powered PII gap analysis
        const response = await invokeLLM({
          messages: [
            {
              role: "system",
              content: `You are a privacy expert specialising in PII removal and data broker opt-outs. 
              Given information about a subject, identify all likely places their personal information appears online and provide a structured gap analysis.
              Return ONLY a JSON array of objects with these fields:
              - pii_type: one of "name","address","phone","email","dob","employer","photo","social_profile","financial","other"
              - platform: the specific platform or data source name
              - data_found: what specific data is likely present
              - opt_out_url: the opt-out URL if known
              - opt_out_instructions: brief instructions for removal
              - priority: "high","medium","low"`,
            },
            {
              role: "user",
              content: `Perform a PII gap analysis for this subject and identify all likely online exposure points:

Subject Name: ${input.subjectName}
${input.subjectEmail ? `Email: ${input.subjectEmail}` : ""}
${input.subjectPhone ? `Phone: ${input.subjectPhone}` : ""}
${input.subjectAddress ? `Address: ${input.subjectAddress}` : ""}
${input.subjectEmployer ? `Employer: ${input.subjectEmployer}` : ""}
${input.subjectDob ? `Date of Birth: ${input.subjectDob}` : ""}

Identify all likely platforms where this person's data appears:
1. Data broker and people-search sites (Spokeo, BeenVerified, Whitepages, Intelius, Pipl, TruthFinder, Radaris, ZabaSearch, PeopleFinder)
2. Social media profiles (LinkedIn, Facebook, Twitter/X, Instagram)
3. Public records (electoral roll, Companies House, court records)
4. News and media archives
5. Professional directories
6. Google Search results
7. Any other relevant sources

For each finding, provide the specific data likely present and removal instructions.`,
            },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "pii_gap_analysis",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  items: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        pii_type: { type: "string" },
                        platform: { type: "string" },
                        data_found: { type: "string" },
                        opt_out_url: { type: "string" },
                        opt_out_instructions: { type: "string" },
                        priority: { type: "string" },
                      },
                      required: ["pii_type", "platform", "data_found", "opt_out_url", "opt_out_instructions", "priority"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["items"],
                additionalProperties: false,
              },
            },
          },
        });

        let items: any[] = [];
        try {
          const parsed = JSON.parse(response.choices[0].message.content as string);
          items = parsed.items || [];
        } catch {
          // Fallback: create basic items from known platforms
          items = Object.entries(PLATFORM_OPT_OUTS).map(([platform, info]) => ({
            pii_type: "name",
            platform,
            data_found: `${input.subjectName}'s profile likely present`,
            opt_out_url: info.url,
            opt_out_instructions: info.instructions,
            priority: "medium",
          }));
        }

        // Insert all items
        for (const item of items) {
          const platformInfo = PLATFORM_OPT_OUTS[item.platform];
          await conn.execute(
            `INSERT INTO pii_removal_items 
             (analysis_id, pii_type, platform, data_found, opt_out_url, opt_out_instructions, removal_status)
             VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
            [
              analysisId,
              ["name","address","phone","email","dob","employer","photo","social_profile","financial","other"].includes(item.pii_type) ? item.pii_type : "other",
              item.platform,
              item.data_found,
              platformInfo?.url || item.opt_out_url || "",
              platformInfo?.instructions || item.opt_out_instructions || "",
            ]
          );
        }

        await conn.execute("UPDATE pii_removal_analysis SET status = 'in_progress' WHERE id = ?", [analysisId]);
        return { id: analysisId, itemCount: items.length };
      } finally { await conn.end(); }
    }),

  // ── Update item removal status ────────────────────────────────────────────
  updateItem: protectedProcedure
    .input(z.object({
      itemId: z.number(),
      status: z.enum(["pending", "requested", "removed", "unremovable", "not_applicable"]),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const updates: string[] = ["removal_status = ?"];
        const params: any[] = [input.status];
        if (input.status === "requested") { updates.push("requested_at = NOW()"); }
        if (input.status === "removed") { updates.push("removed_at = NOW()"); }
        if (input.notes !== undefined) { updates.push("notes = ?"); params.push(input.notes); }
        params.push(input.itemId);
        await conn.execute(`UPDATE pii_removal_items SET ${updates.join(", ")} WHERE id = ?`, params);

        // Check if all items are resolved and update analysis status
        const [[item]] = await conn.execute("SELECT analysis_id FROM pii_removal_items WHERE id = ?", [input.itemId]) as [any[], any];
        if (item) {
          const [[pending]] = await conn.execute(
            "SELECT COUNT(*) as cnt FROM pii_removal_items WHERE analysis_id = ? AND removal_status = 'pending'",
            [item.analysis_id]
          ) as [any[], any];
          if (pending.cnt === 0) {
            await conn.execute("UPDATE pii_removal_analysis SET status = 'completed' WHERE id = ?", [item.analysis_id]);
          }
        }
        return { success: true };
      } finally { await conn.end(); }
    }),

  // ── Get platform opt-out info ─────────────────────────────────────────────
  getPlatformOptOuts: protectedProcedure.query(async () => {
    return Object.entries(PLATFORM_OPT_OUTS).map(([platform, info]) => ({
      platform,
      ...info,
    }));
  }),
});
