import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { invokeLLM } from "../_core/llm";

export const icpRouter = router({
  // ===== ICP Plans =====
  listPlans: protectedProcedure.query(async () => {
    const plans = await rawQuery(`
      SELECT 
        p.*,
        COUNT(DISTINCT c.id) as ccir_count,
        COUNT(DISTINCT pir.id) as pir_count,
        COUNT(DISTINCT s.id) as sir_count,
        COUNT(DISTINCT e.id) as eei_count
      FROM icp_plans p
      LEFT JOIN icp_ccirs c ON p.id = c.plan_id
      LEFT JOIN icp_pirs pir ON c.id = pir.ccir_id
      LEFT JOIN icp_sirs s ON pir.id = s.pir_id
      LEFT JOIN icp_eeis e ON s.id = e.sir_id
      GROUP BY p.id
      ORDER BY p.created_at DESC
    `);
    return plans;
  }),

  createPlan: protectedProcedure
    .input(
      z.object({
        plan_ref: z.string().max(1024),
        title: z.string().max(512),
        context: z.string().max(1024).optional(),
        classification: z.enum(["UNCLASSIFIED", "RESTRICTED", "CONFIDENTIAL", "SECRET"]).default("RESTRICTED"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `INSERT INTO icp_plans (plan_ref, title, context, classification, created_by) VALUES (?, ?, ?, ?, ?)`,
        [input.plan_ref, input.title, input.context || "", input.classification, ctx.user.name]
      );
      return { success: true };
    }),

  getPlan: protectedProcedure
    .input(z.object({ planId: z.number() }))
    .query(async ({ input, ctx }) => {
      const [plan] = await rawQuery(`SELECT * FROM icp_plans WHERE id = ?`, [input.planId]);
      if (!plan) throw new TRPCError({ code: "NOT_FOUND", message: "Plan not found" });

      const ccirs = await rawQuery(
        `SELECT c.*, 
          COUNT(DISTINCT pir.id) as pir_count,
          COUNT(DISTINCT s.id) as sir_count,
          COUNT(DISTINCT e.id) as eei_count
        FROM icp_ccirs c
        LEFT JOIN icp_pirs pir ON c.id = pir.ccir_id
        LEFT JOIN icp_sirs s ON pir.id = s.pir_id
        LEFT JOIN icp_eeis e ON s.id = e.sir_id
        WHERE c.plan_id = ?
        GROUP BY c.id
        ORDER BY c.priority, c.created_at`,
        [input.planId]
      );

      return { plan, ccirs };
    }),

  // ===== CCIRs =====
  createCCIR: protectedProcedure
    .input(
      z.object({
        plan_id: z.number(),
        ccir_ref: z.string().max(1024),
        statement: z.string().max(1024),
        priority: z.number().default(1),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `INSERT INTO icp_ccirs (plan_id, ccir_ref, statement, priority) VALUES (?, ?, ?, ?)`,
        [input.plan_id, input.ccir_ref, input.statement, input.priority]
      );
      return { success: true };
    }),

  getCCIR: protectedProcedure
    .input(z.object({ ccirId: z.number() }))
    .query(async ({ input, ctx }) => {
      const [ccir] = await rawQuery(`SELECT * FROM icp_ccirs WHERE id = ?`, [input.ccirId]);
      if (!ccir) throw new TRPCError({ code: "NOT_FOUND", message: "CCIR not found" });

      const pirs = await rawQuery(
        `SELECT pir.*,
          COUNT(DISTINCT s.id) as sir_count,
          COUNT(DISTINCT e.id) as eei_count
        FROM icp_pirs pir
        LEFT JOIN icp_sirs s ON pir.id = s.pir_id
        LEFT JOIN icp_eeis e ON s.id = e.sir_id
        WHERE pir.ccir_id = ?
        GROUP BY pir.id
        ORDER BY pir.priority, pir.created_at`,
        [input.ccirId]
      );

      return { ccir, pirs };
    }),

  // ===== PIRs =====
  generatePIRs: protectedProcedure
    .input(
      z.object({
        ccir_id: z.number(),
        ccir_statement: z.string().max(1024),
        context: z.string().max(1024),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const prompt = `You are an experienced military intelligence assistant. Generate 3-5 Priority Intelligence Requirements (PIRs) for the following Commander's Critical Information Requirement (CCIR):

CCIR: ${input.ccir_statement}

Context: ${input.context}

Each PIR should:
- Be a specific intelligence-focused question derived from the CCIR
- Break down the CCIR into priority sub-questions
- Be distinct and non-overlapping
- Be answerable through intelligence collection

Format your response as a JSON array of strings, e.g.:
["PIR 1 text", "PIR 2 text", "PIR 3 text"]`;

      const response = await invokeLLM({
        messages: [{ role: "user", content: prompt }],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "pir_list",
            strict: true,
            schema: {
              type: "object",
              properties: {
                pirs: {
                  type: "array",
                  items: { type: "string" },
                },
              },
              required: ["pirs"],
              additionalProperties: false,
            },
          },
        },
      });

      const content = response.choices[0].message.content;
      const parsed = JSON.parse(typeof content === 'string' ? content : JSON.stringify(content));
      const pirs = parsed.pirs;

      // Get the next PIR ref number
      const [lastPir] = await rawQuery(
        `SELECT pir_ref FROM icp_pirs WHERE ccir_id = ? ORDER BY id DESC LIMIT 1`,
        [input.ccir_id]
      );
      let nextNum = 1;
      if (lastPir) {
        const match = lastPir.pir_ref.match(/PIR-(\d+)/);
        if (match) nextNum = parseInt(match[1]) + 1;
      }

      // Insert all generated PIRs
      for (let i = 0; i < pirs.length; i++) {
        await rawExecute(
          `INSERT INTO icp_pirs (ccir_id, pir_ref, question, priority, ai_generated) VALUES (?, ?, ?, ?, 1)`,
          [input.ccir_id, `PIR-${nextNum + i}`, pirs[i], i + 1]
        );
      }

      return { success: true, count: pirs.length };
    }),

  createPIR: protectedProcedure
    .input(
      z.object({
        ccir_id: z.number(),
        pir_ref: z.string().max(1024),
        question: z.string().max(1024),
        priority: z.number().default(1),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `INSERT INTO icp_pirs (ccir_id, pir_ref, question, priority) VALUES (?, ?, ?, ?)`,
        [input.ccir_id, input.pir_ref, input.question, input.priority]
      );
      return { success: true };
    }),

  getPIR: protectedProcedure
    .input(z.object({ pirId: z.number() }))
    .query(async ({ input, ctx }) => {
      const [pir] = await rawQuery(`SELECT * FROM icp_pirs WHERE id = ?`, [input.pirId]);
      if (!pir) throw new TRPCError({ code: "NOT_FOUND", message: "PIR not found" });

      const sirs = await rawQuery(
        `SELECT s.*,
          COUNT(DISTINCT e.id) as eei_count
        FROM icp_sirs s
        LEFT JOIN icp_eeis e ON s.id = e.sir_id
        WHERE s.pir_id = ?
        GROUP BY s.id
        ORDER BY s.created_at`,
        [input.pirId]
      );

      return { pir, sirs };
    }),

  // ===== SIRs =====
  generateSIRs: protectedProcedure
    .input(
      z.object({
        pir_id: z.number(),
        ccir_statement: z.string().max(1024),
        pir_question: z.string().max(1024),
        context: z.string().max(1024),
      })
    )
    .mutation(async ({ input, ctx }) => {
      // Get all other PIRs for context
      const [pir] = await rawQuery(`SELECT ccir_id FROM icp_pirs WHERE id = ?`, [input.pir_id]);
      const otherPirs = await rawQuery(
        `SELECT question FROM icp_pirs WHERE ccir_id = ? AND id != ?`,
        [pir.ccir_id, input.pir_id]
      );
      const pirContext = otherPirs.map((p: any) => p.question).join("; ");

      // Get existing SIRs to avoid overlap
      const existingSirs = await rawQuery(
        `SELECT question FROM icp_sirs WHERE pir_id IN (SELECT id FROM icp_pirs WHERE ccir_id = ?)`,
        [pir.ccir_id]
      );
      const sirContext = existingSirs.map((s: any) => s.question).join("; ");

      const prompt = `Generate 3-5 Specific Information Requirements (SIRs) for the following PIR:

CCIR: ${input.ccir_statement}
PIR: ${input.pir_question}
Context: ${input.context}

Other PIRs (for context, do not overlap): ${pirContext}
Existing SIRs (avoid overlap): ${sirContext}

Each SIR should:
- Be a specific, taskable question that helps answer the PIR
- Focus only on this PIR, not general questions about the CCIR
- Not overlap with other SIRs
- Be assignable to a collection asset or sensor

Format your response as a JSON array of strings.`;

      const response = await invokeLLM({
        messages: [{ role: "user", content: prompt }],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "sir_list",
            strict: true,
            schema: {
              type: "object",
              properties: {
                sirs: {
                  type: "array",
                  items: { type: "string" },
                },
              },
              required: ["sirs"],
              additionalProperties: false,
            },
          },
        },
      });

      const content = response.choices[0].message.content;
      const parsed = JSON.parse(typeof content === 'string' ? content : JSON.stringify(content));
      const sirs = parsed.sirs;

      // Get the next SIR ref number
      const [lastSir] = await rawQuery(
        `SELECT sir_ref FROM icp_sirs WHERE pir_id = ? ORDER BY id DESC LIMIT 1`,
        [input.pir_id]
      );
      let nextNum = 1;
      if (lastSir) {
        const match = lastSir.sir_ref.match(/SIR-(\d+)/);
        if (match) nextNum = parseInt(match[1]) + 1;
      }

      // Insert all generated SIRs
      for (let i = 0; i < sirs.length; i++) {
        await rawExecute(
          `INSERT INTO icp_sirs (pir_id, sir_ref, question, ai_generated) VALUES (?, ?, ?, 1)`,
          [input.pir_id, `SIR-${nextNum + i}`, sirs[i]]
        );
      }

      return { success: true, count: sirs.length };
    }),

  createSIR: protectedProcedure
    .input(
      z.object({
        pir_id: z.number(),
        sir_ref: z.string().max(1024),
        question: z.string().max(1024),
        collection_asset: z.string().max(1024).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `INSERT INTO icp_sirs (pir_id, sir_ref, question, collection_asset) VALUES (?, ?, ?, ?)`,
        [input.pir_id, input.sir_ref, input.question, input.collection_asset || null]
      );
      return { success: true };
    }),

  getSIR: protectedProcedure
    .input(z.object({ sirId: z.number() }))
    .query(async ({ input, ctx }) => {
      const [sir] = await rawQuery(`SELECT * FROM icp_sirs WHERE id = ?`, [input.sirId]);
      if (!sir) throw new TRPCError({ code: "NOT_FOUND", message: "SIR not found" });

      const eeis = await rawQuery(
        `SELECT * FROM icp_eeis WHERE sir_id = ? ORDER BY created_at`,
        [input.sirId]
      );

      return { sir, eeis };
    }),

  // ===== EEIs =====
  generateEEIs: protectedProcedure
    .input(
      z.object({
        sir_id: z.number(),
        ccir_statement: z.string().max(1024),
        pir_question: z.string().max(1024),
        sir_question: z.string().max(1024),
        context: z.string().max(1024),
        limit: z.number().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      // Get all other SIRs for context
      const [sir] = await rawQuery(`SELECT pir_id FROM icp_sirs WHERE id = ?`, [input.sir_id]);
      const otherSirs = await rawQuery(
        `SELECT question FROM icp_sirs WHERE pir_id = ? AND id != ?`,
        [sir.pir_id, input.sir_id]
      );
      const sirContext = otherSirs.map((s: any) => s.question).join("; ");

      const limitClause = input.limit ? `Give only the ${input.limit} most relevant EEIs.` : "";

      const prompt = `Generate Essential Elements of Information (EEIs) for the following SIR:

CCIR: ${input.ccir_statement}
PIR: ${input.pir_question}
SIR: ${input.sir_question}
Context: ${input.context}

Other SIRs (for context, do not overlap): ${sirContext}

Each EEI should:
- Be a concrete fact or data point needed to answer the SIR
- Be answerable by a person, number, category, or boolean
- Not be a general question about the topic
- Be specific and actionable

${limitClause}

Format your response as a JSON array of objects with fields: "data_point" (string) and "answer_type" (one of: "person", "number", "category", "boolean", "text").`;

      const response = await invokeLLM({
        messages: [{ role: "user", content: prompt }],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "eei_list",
            strict: true,
            schema: {
              type: "object",
              properties: {
                eeis: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      data_point: { type: "string" },
                      answer_type: {
                        type: "string",
                        enum: ["person", "number", "category", "boolean", "text"],
                      },
                    },
                    required: ["data_point", "answer_type"],
                    additionalProperties: false,
                  },
                },
              },
              required: ["eeis"],
              additionalProperties: false,
            },
          },
        },
      });

      const content = response.choices[0].message.content;
      const parsed = JSON.parse(typeof content === 'string' ? content : JSON.stringify(content));
      const eeis = parsed.eeis;

      // Get the next EEI ref number
      const [lastEei] = await rawQuery(
        `SELECT eei_ref FROM icp_eeis WHERE sir_id = ? ORDER BY id DESC LIMIT 1`,
        [input.sir_id]
      );
      let nextNum = 1;
      if (lastEei) {
        const match = lastEei.eei_ref.match(/EEI-(\d+)/);
        if (match) nextNum = parseInt(match[1]) + 1;
      }

      // Insert all generated EEIs
      for (let i = 0; i < eeis.length; i++) {
        await rawExecute(
          `INSERT INTO icp_eeis (sir_id, eei_ref, data_point, answer_type, ai_generated) VALUES (?, ?, ?, ?, 1)`,
          [input.sir_id, `EEI-${nextNum + i}`, eeis[i].data_point, eeis[i].answer_type]
        );
      }

      return { success: true, count: eeis.length };
    }),

  createEEI: protectedProcedure
    .input(
      z.object({
        sir_id: z.number(),
        eei_ref: z.string().max(1024),
        data_point: z.string().max(1024),
        answer_type: z.enum(["person", "number", "category", "boolean", "text"]).default("text"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `INSERT INTO icp_eeis (sir_id, eei_ref, data_point, answer_type) VALUES (?, ?, ?, ?)`,
        [input.sir_id, input.eei_ref, input.data_point, input.answer_type]
      );
      return { success: true };
    }),

  answerEEI: protectedProcedure
    .input(
      z.object({
        eei_id: z.number(),
        answer: z.string().max(1024),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `UPDATE icp_eeis SET answer = ?, answered_by = ?, answered_at = NOW(), status = 'collected' WHERE id = ?`,
        [input.answer, ctx.user.name, input.eei_id]
      );
      return { success: true };
    }),

  // ===== AUTO-POPULATE FROM INTEL SOURCES =====
  // Pulls recent RAZOR OSINT entries and generates AI-derived CCIRs/PIRs for a plan
  autoPopulateFromIntel: protectedProcedure
    .input(z.object({
      planId: z.number(),
      region: z.string().max(1024).optional(),
      severity: z.enum(["low", "medium", "high", "critical"]).optional(),
      hoursBack: z.number().default(72),
    }))
    .mutation(async ({ input, ctx }) => {
      // 1. Fetch recent RAZOR entries
      const filters: string[] = ['created_at >= DATE_SUB(NOW(), INTERVAL ? HOUR)'];
      const params: any[] = [input.hoursBack];
      if (input.region) { filters.push('region = ?'); params.push(input.region); }
      if (input.severity) { filters.push('severity = ?'); params.push(input.severity); }
      const entries = await rawQuery(
        `SELECT title, summary, source, source_url, region, severity, category, location, created_at
         FROM razor_osint_entries
         WHERE ${filters.join(' AND ')}
         ORDER BY created_at DESC LIMIT 30`,
        params
      );

      if (!entries.length) {
        return { success: false, message: 'No RAZOR entries found for the specified filters. Try expanding the time window or removing filters.' };
      }

      // 2. Get plan context
      const [plan] = await rawQuery('SELECT * FROM icp_plans WHERE id = ?', [input.planId]);
      if (!plan) throw new TRPCError({ code: "NOT_FOUND", message: 'Plan not found' });

      // 3. Build intel summary for AI
      const intelSummary = entries.map((e: any, i: number) =>
        `${i + 1}. [${e.severity?.toUpperCase() ?? 'UNKNOWN'}] ${e.title}\n   Region: ${e.region ?? 'Global'} | Category: ${e.category ?? 'General'}\n   Summary: ${e.summary ?? 'No summary'}\n   Source: ${e.source ?? 'Unknown'}`
      ).join('\n\n');

      // 4. AI generates structured CCIRs and PIRs
      const response = await invokeLLM({
        messages: [
          {
            role: 'system',
            content: `You are an intelligence planning officer. Based on recent OSINT/RAZOR intelligence entries, generate structured Commander's Critical Information Requirements (CCIRs) and Priority Intelligence Requirements (PIRs) for an Intelligence Collection Plan.\n\nOutput ONLY valid JSON in this exact format:\n{\n  "ccirs": [\n    {\n      "ccir_ref": "CCIR-001",\n      "statement": "...",\n      "priority": 1,\n      "pirs": [\n        { "pir_ref": "PIR-001-A", "question": "..." },\n        { "pir_ref": "PIR-001-B", "question": "..." }\n      ]\n    }\n  ]\n}\n\nGenerate 3-5 CCIRs each with 2-3 PIRs. Make them specific, actionable, and intelligence-driven.`
          },
          {
            role: 'user',
            content: `Plan: ${plan.title}\nContext: ${plan.context ?? 'No context provided'}\n\nRecent Intel (last ${input.hoursBack}h):\n\n${intelSummary}\n\nGenerate CCIRs and PIRs for this plan based on the intelligence above.`
          }
        ],
        response_format: { type: 'json_object' } as any,
      });

      const content = response.choices?.[0]?.message?.content ?? '{}';
      let parsed: { ccirs?: any[] };
      try {
        parsed = JSON.parse(typeof content === 'string' ? content : JSON.stringify(content));
      } catch {
        return { success: false, message: 'AI returned invalid JSON. Please try again.' };
      }

      const ccirs = parsed.ccirs ?? [];
      if (!ccirs.length) return { success: false, message: 'AI did not generate any CCIRs. Please try again.' };

      // 5. Insert CCIRs and PIRs into the database
      let ccirCount = 0;
      let pirCount = 0;
      for (const ccir of ccirs) {
        await rawExecute(
          `INSERT INTO icp_ccirs (plan_id, ccir_ref, statement, priority, created_by) VALUES (?, ?, ?, ?, ?)`,
          [input.planId, ccir.ccir_ref ?? `CCIR-${Date.now()}`, ccir.statement, ccir.priority ?? 1, ctx.user.name]
        );
        const [inserted] = await rawQuery('SELECT LAST_INSERT_ID() as id');
        const ccirId = (inserted as any).id;
        ccirCount++;

        for (const pir of (ccir.pirs ?? [])) {
          await rawExecute(
            `INSERT INTO icp_pirs (ccir_id, pir_ref, question, created_by) VALUES (?, ?, ?, ?)`,
            [ccirId, pir.pir_ref ?? `PIR-${Date.now()}`, pir.question, ctx.user.name]
          );
          pirCount++;
        }
      }

      return {
        success: true,
        ccirCount,
        pirCount,
        intelEntriesUsed: entries.length,
        message: `Generated ${ccirCount} CCIRs and ${pirCount} PIRs from ${entries.length} RAZOR intel entries.`,
      };
    }),
});
