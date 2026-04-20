import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, adminProcedure, router } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { storagePut } from "../storage";
import { rawQuery, rawExecute } from "../rawDb";
import { getDb } from "../db";
import {
  evidenceChain, subjectAlerts, dpiaApprovals, dpiaTemplateVersions,
  dpiaCustomTemplates, evidenceChainAudit, alertSlaConfig, timelineComparisons,
  biometricConsent, integrityCheckRuns, integrityCheckConfig,
  complianceDigestConfig, complianceRetentionConfig, complianceAuditArchive, users,
  complianceCalendarReminders, complianceWebhooks, complianceWebhookDeliveries,
  complianceWebhookAlerts, complianceCalendarNotes,
  caseAuditLog, monitoringAuditLog, reportExports, inAppNotifications, complianceFrameworks,
} from "../../drizzle/schema";
import { eq, desc, asc, and, sql, isNull, isNotNull, count, like, inArray, ne } from "drizzle-orm";
import { nanoid } from "nanoid";
import crypto from "crypto";
import { logger } from "../logger";

// ─── Constants ──────────────────────────────────────────────────────────────

const GDPR_REGIONS = ["EU_EEA", "UK", "US", "APAC", "LATAM", "GLOBAL"] as const;
const LAWFUL_BASES = [
  "consent", "contract", "legal_obligation", "vital_interest",
  "public_task", "legitimate_interest", "substantial_public_interest",
] as const;
const CLASSIFICATIONS = ["UNCLASSIFIED", "RESTRICTED", "CONFIDENTIAL", "SECRET"] as const;

// ─── Helpers ────────────────────────────────────────────────────────────────

function buildContextBlock(
  guidance: string | undefined,
  persons: { label: string; description: string }[]
): string {
  const parts: string[] = [];
  if (guidance?.trim()) {
    parts.push(`ANALYSIS GUIDANCE:\n${guidance.trim()}`);
  }
  if (persons.length > 0) {
    parts.push(
      `PERSON IDENTIFICATION (use these labels consistently):\n` +
        persons.map((p) => `• ${p.label}: ${p.description}`).join("\n")
    );
  }
  return parts.length > 0 ? `\n\n--- USER CONTEXT ---\n${parts.join("\n\n")}` : "";
}

function sha256(data: string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

async function auditLog(
  evidenceChainId: number,
  action: string,
  actorId: string,
  actorName: string,
  details?: string
) {
  const db = await getDb();
  await db.insert(evidenceChainAudit).values({
    evidenceChainId,
    action: action as any,
    actorId,
    actorName,
    details: details ?? null,
  });
}

// ─── LLM Prompts ────────────────────────────────────────────────────────────

const VIDEO_SYSTEM_PROMPT = `You are a CCTV video analysis specialist. You will be given a video file from a security camera. Analyze the ENTIRE footage from start to finish and produce a chronological timeline of every notable event.

For EACH event, return:
- timestamp: The date/time visible on the camera overlay (e.g., "6:41:56 PM"). If no overlay timestamp exists, use the video playback time as HH:MM:SS.
- videoSeconds: The exact playback position in seconds from the start of the video.
- cameraName: The COMPLETE text overlay from the bottom-left corner of the video frame. CCTV cameras display a full identifier string (e.g., "NYC0050.01 (C01.0010) Elevator Lby C [CAM-01-004]"). Transcribe the ENTIRE string exactly — do not abbreviate.
- location: The physical location/area visible in the footage, derived first from the camera overlay text, then from visible signage or scene features.
- description: A detailed, objective description of what is happening (people entering/exiting, actions, interactions, movements, objects of interest).

Return ONLY valid JSON matching this schema:
{
  "entries": [
    {
      "timestamp": "string",
      "videoSeconds": number,
      "cameraName": "string",
      "location": "string",
      "description": "string"
    }
  ]
}`;

const IMAGE_SYSTEM_PROMPT = `You are a CCTV image analysis specialist. You will be given one or more CCTV screenshot images. Analyze each image and produce a timeline entry.

For EACH image, return:
- index: The 0-based index matching the image order provided.
- timestamp: The date/time visible on the screenshot overlay (AM/PM format). If no overlay timestamp exists, write "Unknown".
- cameraName: The COMPLETE text overlay from the bottom-left corner of the image. CCTV cameras display a full identifier string (e.g., "NYC0050.01 (C01.0010) Elevator Lby C [CAM-01-004]"). Transcribe the ENTIRE string exactly — do not abbreviate.
- description: A brief, objective description of what is happening in the image.

Return ONLY valid JSON matching this schema:
{
  "entries": [
    {
      "index": number,
      "timestamp": "string",
      "cameraName": "string",
      "description": "string"
    }
  ]
}`;

const FACE_DETECTION_PROMPT = `You are a security image analysis specialist. Analyze the provided CCTV image(s) and identify all visible persons.

For EACH person detected, return:
- personIndex: Sequential 0-based index of the person in this image
- boundingBox: Approximate bounding box as {x, y, width, height} in percentage of image dimensions (0-100)
- confidence: Your confidence level ("high", "medium", "low") that this is a distinct person
- description: Physical description (clothing, build, hair, distinguishing features) — NO racial profiling, NO ethnicity guessing
- matchLabel: If the person matches a known person from the provided person identification list, put their label here. Otherwise null.

CRITICAL GDPR COMPLIANCE RULES:
- Do NOT attempt to identify real-world identities
- Do NOT infer ethnicity, race, religion, or political affiliation
- Do NOT assess emotional state or make behavioral predictions
- Focus ONLY on objective physical descriptors (clothing, height estimate, hair color/style, accessories)

Return ONLY valid JSON:
{
  "persons": [
    {
      "personIndex": number,
      "boundingBox": { "x": number, "y": number, "width": number, "height": number },
      "confidence": "high" | "medium" | "low",
      "description": "string",
      "matchLabel": "string | null"
    }
  ]
}`;

const TIMELINE_COMPARISON_PROMPT = `You are an investigation analysis specialist. You will be given two timelines from different incidents or time periods. Analyze both timelines and identify:

1. TEMPORAL PATTERNS: Similar time-of-day activity, recurring intervals, or scheduling patterns
2. BEHAVIORAL PATTERNS: Similar actions, movements, or sequences of events across both timelines
3. SUBJECT CORRELATIONS: Same or similar person descriptions appearing in both timelines
4. LOCATION PATTERNS: Same locations or movement routes appearing in both timelines
5. ANOMALIES: Events in one timeline that have no counterpart in the other

Return ONLY valid JSON:
{
  "patterns": [
    {
      "type": "temporal" | "behavioral" | "subject" | "location" | "anomaly",
      "severity": "high" | "medium" | "low",
      "title": "string",
      "description": "string",
      "timelineAEntries": [number],
      "timelineBEntries": [number]
    }
  ],
  "summary": "string"
}`;

// ─── Router ─────────────────────────────────────────────────────────────────

export const aiTimelineRouter = router({
  // ═══════════════════════════════════════════════════════════════════════════
  // EXISTING: Upload, Analyze Video, Analyze Images
  // ═══════════════════════════════════════════════════════════════════════════

  uploadMedia: protectedProcedure
    .input(z.object({ fileName: z.string(), mimeType: z.string(), base64Data: z.string() }))
    .mutation(async ({ input }) => {
      const buf = Buffer.from(input.base64Data, "base64");
      const MAX_SIZE = 500 * 1024 * 1024;
      if (buf.length > MAX_SIZE) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "File exceeds 500MB limit" });
      }
      const ext = input.fileName.split(".").pop() || "bin";
      const key = `ai-timeline/${nanoid(12)}.${ext}`;
      const { url } = await storagePut(key, buf, input.mimeType);
      return { url, key };
    }),

  analyzeVideo: protectedProcedure
    .input(z.object({
      videoUrl: z.string().url(),
      guidance: z.string().optional(),
      persons: z.array(z.object({ label: z.string(), description: z.string() })).optional().default([]),
    }))
    .mutation(async ({ input }) => {
      const contextBlock = buildContextBlock(input.guidance, input.persons);
      const response = await invokeLLM({
        messages: [
          { role: "system", content: VIDEO_SYSTEM_PROMPT + contextBlock },
          {
            role: "user",
            content: [
              { type: "text", text: "Analyze this CCTV video and produce a complete chronological timeline of all notable events." },
              { type: "file_url", file_url: { url: input.videoUrl, mime_type: "video/mp4" } },
            ],
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "video_timeline",
            strict: true,
            schema: {
              type: "object",
              properties: {
                entries: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      timestamp: { type: "string" },
                      videoSeconds: { type: "number" },
                      cameraName: { type: "string" },
                      location: { type: "string" },
                      description: { type: "string" },
                    },
                    required: ["timestamp", "videoSeconds", "cameraName", "location", "description"],
                    additionalProperties: false,
                  },
                },
              },
              required: ["entries"],
              additionalProperties: false,
            },
          },
        },
      });
      const content = response.choices?.[0]?.message?.content;
      if (!content) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "No response from LLM" });
      try {
        const parsed = JSON.parse(content as string);
        const entries = (parsed.entries || []).sort((a: any, b: any) => a.videoSeconds - b.videoSeconds);
        return { entries };
      } catch {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to parse LLM response as JSON" });
      }
    }),

  analyzeImages: protectedProcedure
    .input(z.object({
      imageUrls: z.array(z.string().url()).min(1).max(200),
      guidance: z.string().optional(),
      persons: z.array(z.object({ label: z.string(), description: z.string() })).optional().default([]),
    }))
    .mutation(async ({ input }) => {
      const contextBlock = buildContextBlock(input.guidance, input.persons);
      const BATCH_SIZE = 10;
      const allEntries: any[] = [];
      for (let i = 0; i < input.imageUrls.length; i += BATCH_SIZE) {
        const batch = input.imageUrls.slice(i, i + BATCH_SIZE);
        const imageContent = batch.map((url) => ({
          type: "image_url" as const,
          image_url: { url, detail: "high" as const },
        }));
        const response = await invokeLLM({
          messages: [
            { role: "system", content: IMAGE_SYSTEM_PROMPT + contextBlock },
            {
              role: "user",
              content: [
                { type: "text", text: `Analyze these ${batch.length} CCTV screenshots (indices ${i} to ${i + batch.length - 1}) and produce a timeline entry for each.` },
                ...imageContent,
              ],
            },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "image_timeline",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  entries: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        index: { type: "number" },
                        timestamp: { type: "string" },
                        cameraName: { type: "string" },
                        description: { type: "string" },
                      },
                      required: ["index", "timestamp", "cameraName", "description"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["entries"],
                additionalProperties: false,
              },
            },
          },
        });
        const content = response.choices?.[0]?.message?.content;
        if (content) {
          try {
            const parsed = JSON.parse(content as string);
            for (const entry of parsed.entries || []) {
              entry.index = i + (entry.index ?? 0);
              allEntries.push(entry);
            }
          } catch { /* skip malformed batch */ }
        }
      }
      allEntries.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
      return { entries: allEntries };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // FEATURE 1: Evidence Chain Linking
  // ═══════════════════════════════════════════════════════════════════════════

  /** Register AI timeline entries as formal evidence with chain-of-custody */
  registerEvidence: protectedProcedure
    .input(z.object({
      entries: z.array(z.object({
        sourceType: z.enum(["video_timeline", "image_timeline", "manual"]),
        entryIndex: z.number().optional(),
        timestamp: z.string(),
        cameraName: z.string().optional(),
        location: z.string().optional(),
        description: z.string(),
        annotation: z.string().optional(),
        fileUrl: z.string().optional(),
        fileKey: z.string().optional(),
      })),
      caseId: z.number().optional(),
      caseRef: z.string().optional(),
      classification: z.enum(CLASSIFICATIONS).default("RESTRICTED"),
      gdprConsent: z.boolean().default(false),
      gdprLawfulBasis: z.enum(LAWFUL_BASES).optional(),
      gdprRegion: z.enum(GDPR_REGIONS).optional(),
      retentionDays: z.number().min(1).max(3650).default(365),
    }))
    .mutation(async ({ ctx, input }) => {
      const registeredIds: number[] = [];
      const retentionExpires = new Date(Date.now() + input.retentionDays * 86400000);

      for (const entry of input.entries) {
        const hashInput = `${entry.timestamp}|${entry.cameraName ?? ""}|${entry.description}|${entry.fileUrl ?? ""}`;
        const hash = sha256(hashInput);

         const db = await getDb();
        const [result] = await db.insert(evidenceChain).values({
          caseId: input.caseId ?? null,
          caseRef: input.caseRef ?? null,
          sourceType: entry.sourceType,
          entryIndex: entry.entryIndex ?? null,
          timestamp: entry.timestamp,
          cameraName: entry.cameraName ?? null,
          location: entry.location ?? null,
          description: entry.description,
          annotation: entry.annotation ?? null,
          fileUrl: entry.fileUrl ?? null,
          fileKey: entry.fileKey ?? null,
          sha256Hash: hash,
          classification: input.classification,
          gdprConsent: input.gdprConsent ? 1 : 0,
          gdprLawfulBasis: input.gdprLawfulBasis ?? null,
          gdprRegion: input.gdprRegion ?? null,
          retentionDays: input.retentionDays,
          retentionExpiresAt: retentionExpires,
          registeredById: ctx.user.openId,
          registeredByName: ctx.user.name ?? "Unknown",
        } as any);
        const insertId = (result as any).insertId;
        registeredIds.push(insertId);

        await auditLog(insertId, "registered", ctx.user.openId, ctx.user.name ?? "Unknown",
          `Registered from ${entry.sourceType}, hash: ${hash.slice(0, 16)}...`);
      }

      return { success: true, registeredIds, count: registeredIds.length };
    }),

  /** List evidence chain entries for a case or all */
  listEvidence: protectedProcedure
    .input(z.object({
      caseId: z.number().optional(),
      status: z.string().optional(),
      limit: z.number().min(1).max(500).default(100),
      offset: z.number().min(0).default(0),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) return { items: [], total: 0 };
      const conditions: any[] = [isNull(evidenceChain.deletedAt)];
      if (input.caseId) conditions.push(eq(evidenceChain.caseId, input.caseId));
      if (input.status) conditions.push(eq(evidenceChain.status, input.status as any));
      const whereClause = and(...conditions);

      const rows = await db.select().from(evidenceChain)
        .where(whereClause)
        .orderBy(desc(evidenceChain.createdAt))
        .limit(input.limit)
        .offset(input.offset);

      const [countRow] = await db.select({ total: count() }).from(evidenceChain)
        .where(whereClause);

      // Log access
      for (const row of rows) {
        await auditLog(row.id, "accessed", ctx.user.openId, ctx.user.name ?? "Unknown", "Listed in evidence chain view");
      }

      return { items: rows as any[], total: countRow?.total ?? 0 };
    }),

  /** Get evidence chain audit trail */
  getEvidenceAudit: protectedProcedure
    .input(z.object({ evidenceChainId: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      return db.select().from(evidenceChainAudit)
        .where(eq(evidenceChainAudit.evidenceChainId, input.evidenceChainId))
        .orderBy(desc(evidenceChainAudit.createdAt))
        .limit(200);
    }),

  /** Verify evidence integrity by re-computing hash */
  verifyEvidence: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [row] = await db.select().from(evidenceChain)
        .where(and(eq(evidenceChain.id, input.id), isNull(evidenceChain.deletedAt)));
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Evidence not found" });

      const hashInput = `${row.timestamp}|${row.cameraName ?? ""}|${row.description}|${row.fileUrl ?? ""}`;
      const computedHash = sha256(hashInput);
      const verified = computedHash === row.sha256Hash;

      await auditLog(input.id, "verified", ctx.user.openId, ctx.user.name ?? "Unknown",
        `Integrity check: ${verified ? "PASSED" : "FAILED"} (stored: ${row.sha256Hash?.slice(0, 16)}, computed: ${computedHash.slice(0, 16)})`);

      return { verified, storedHash: row.sha256Hash, computedHash };
    }),

  /** Soft-delete evidence with audit trail */
  deleteEvidence: protectedProcedure
    .input(z.object({ id: z.number(), reason: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await db.update(evidenceChain)
        .set({ deletedAt: sql`NOW()`, status: "deleted" })
        .where(eq(evidenceChain.id, input.id));
      await auditLog(input.id, "deleted", ctx.user.openId, ctx.user.name ?? "Unknown", input.reason);
      return { success: true };
    }),

   /** Get evidence chain stats */
  evidenceStats: protectedProcedure
    .input(z.object({ caseId: z.number().optional() }))
    .query(async ({ input }) => {
      const db = await getDb();
      const conditions = [isNull(evidenceChain.deletedAt)];
      if (input.caseId) conditions.push(eq(evidenceChain.caseId, input.caseId));
      const where = and(...conditions);
      const [totalRow] = await db.select({ cnt: count() }).from(evidenceChain).where(where);
      const statuses = await db.select({ status: evidenceChain.status, cnt: count() }).from(evidenceChain).where(where).groupBy(evidenceChain.status);
      const sources = await db.select({ sourceType: evidenceChain.sourceType, cnt: count() }).from(evidenceChain).where(where).groupBy(evidenceChain.sourceType);
      const [retentionRow] = await db.select({ cnt: count() }).from(evidenceChain)
        .where(and(...conditions, sql`${evidenceChain.retentionExpiresAt} < NOW()`));
      return {
        totalItems: totalRow?.cnt ?? 0,
        byStatus: statuses ?? [],
        bySource: sources ?? [],
        retentionExpired: retentionRow?.cnt ?? 0,
      };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // FEATURE 2: Facial Recognition Tagging (GDPR-compliant)
  // ═══════════════════════════════════════════════════════════════════════════

  /** Check biometric consent status for current user */
  checkBiometricConsent: protectedProcedure
    .input(z.object({ consentType: z.enum(["facial_recognition", "biometric_categorization", "emotion_recognition"]).default("facial_recognition") }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      const [row] = await db.select().from(biometricConsent)
        .where(and(eq(biometricConsent.userId, ctx.user.openId), eq(biometricConsent.consentType, input.consentType)));
      return {
        hasConsent: row ? Boolean(row.consentGiven) && !row.withdrawnAt : false,
        consent: row ?? null,
      };
    }),

  /** Grant biometric processing consent (GDPR Art. 9) */
  grantBiometricConsent: protectedProcedure
    .input(z.object({
      consentType: z.enum(["facial_recognition", "biometric_categorization", "emotion_recognition"]),
      lawfulBasis: z.enum(LAWFUL_BASES),
      region: z.enum(GDPR_REGIONS).default("EU_EEA"),
      purpose: z.string().min(10).max(2000),
      dpiaReference: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      // EU AI Act: facial recognition for law enforcement requires explicit consent + DPIA
      const requiresDpia = input.region === "EU_EEA" || input.region === "UK";

      const db = await getDb();
      await db.insert(biometricConsent).values({
        userId: ctx.user.openId,
        userName: ctx.user.name ?? "Unknown",
        consentType: input.consentType,
        consentGiven: 1,
        lawfulBasis: input.lawfulBasis,
        region: input.region,
        purpose: input.purpose,
        dpiaReference: input.dpiaReference ?? null,
        dpiaCompleted: requiresDpia && input.dpiaReference ? 1 : 0,
      }).onDuplicateKeyUpdate({
        set: {
          consentGiven: 1,
          lawfulBasis: sql`VALUES(lawfulBasis)`,
          region: sql`VALUES(region)`,
          purpose: sql`VALUES(purpose)`,
          dpiaReference: sql`VALUES(dpiaReference)`,
          withdrawnAt: sql`NULL`,
          updatedAt: sql`NOW()`,
        },
      });

      return { success: true, requiresDpia, consentType: input.consentType };
    }),

  /** Withdraw biometric consent (GDPR Art. 7(3) — right to withdraw at any time) */
  withdrawBiometricConsent: protectedProcedure
    .input(z.object({
      consentType: z.enum(["facial_recognition", "biometric_categorization", "emotion_recognition"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      await db.update(biometricConsent).set({
        consentGiven: 0,
        withdrawnAt: new Date(),
      }).where(and(eq(biometricConsent.userId, ctx.user.openId), eq(biometricConsent.consentType, input.consentType)));
      return { success: true };
    }),

  /** Run GDPR-compliant face detection on images (requires consent) */
  detectFaces: protectedProcedure
    .input(z.object({
      imageUrls: z.array(z.string().url()).min(1).max(20),
      persons: z.array(z.object({ label: z.string(), description: z.string() })).optional().default([]),
    }))
    .mutation(async ({ ctx, input }) => {
      // Verify biometric consent exists
      const db2 = await getDb();
      const [consent] = await db2.select().from(biometricConsent)
        .where(and(
          eq(biometricConsent.userId, ctx.user.openId),
          eq(biometricConsent.consentType, "facial_recognition"),
          eq(biometricConsent.consentGiven, 1),
          isNull(biometricConsent.withdrawnAt),
        ));
      if (!consent) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Biometric processing consent required. Please grant consent before using facial recognition features. (GDPR Art. 9, EU AI Act Art. 26)",
        });
      }

      // EU/UK regions require DPIA
      if ((consent.region === "EU_EEA" || consent.region === "UK") && !consent.dpiaCompleted) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "A Data Protection Impact Assessment (DPIA) must be completed before processing biometric data in EU/EEA or UK regions. (GDPR Art. 35)",
        });
      }

      const personContext = input.persons.length > 0
        ? `\n\nKNOWN PERSONS (match against these labels if possible):\n${input.persons.map(p => `• ${p.label}: ${p.description}`).join("\n")}`
        : "";

      const imageContent = input.imageUrls.map((url) => ({
        type: "image_url" as const,
        image_url: { url, detail: "high" as const },
      }));

      const response = await invokeLLM({
        messages: [
          { role: "system", content: FACE_DETECTION_PROMPT + personContext },
          {
            role: "user",
            content: [
              { type: "text", text: `Analyze ${input.imageUrls.length} CCTV image(s) and identify all visible persons with GDPR-compliant descriptions.` },
              ...imageContent,
            ],
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "face_detection",
            strict: true,
            schema: {
              type: "object",
              properties: {
                persons: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      personIndex: { type: "number" },
                      boundingBox: {
                        type: "object",
                        properties: {
                          x: { type: "number" },
                          y: { type: "number" },
                          width: { type: "number" },
                          height: { type: "number" },
                        },
                        required: ["x", "y", "width", "height"],
                        additionalProperties: false,
                      },
                      confidence: { type: "string" },
                      description: { type: "string" },
                      matchLabel: { type: ["string", "null"] },
                    },
                    required: ["personIndex", "boundingBox", "confidence", "description", "matchLabel"],
                    additionalProperties: false,
                  },
                },
              },
              required: ["persons"],
              additionalProperties: false,
            },
          },
        },
      });

      const content = response.choices?.[0]?.message?.content;
      if (!content) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "No response from LLM" });

      try {
        const parsed = JSON.parse(content as string);
        return {
          persons: parsed.persons || [],
          gdprNotice: "Face detection performed under lawful basis: " + consent.lawfulBasis +
            ". Region: " + consent.region + ". Data will not be stored beyond this session unless explicitly registered as evidence.",
          consentId: consent.id,
        };
      } catch {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to parse face detection response" });
      }
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // FEATURE 3: Timeline Comparison Mode
  // ═══════════════════════════════════════════════════════════════════════════

  /** Compare two timelines using LLM pattern analysis */
  compareTimelines: protectedProcedure
    .input(z.object({
      timelineA: z.object({
        name: z.string(),
        entries: z.array(z.object({
          timestamp: z.string(),
          cameraName: z.string().optional(),
          location: z.string().optional(),
          description: z.string(),
        })),
      }),
      timelineB: z.object({
        name: z.string(),
        entries: z.array(z.object({
          timestamp: z.string(),
          cameraName: z.string().optional(),
          location: z.string().optional(),
          description: z.string(),
        })),
      }),
    }))
    .mutation(async ({ input }) => {
      const prompt = `TIMELINE A: "${input.timelineA.name}" (${input.timelineA.entries.length} entries)\n` +
        input.timelineA.entries.map((e, i) => `  A[${i}] ${e.timestamp} | ${e.cameraName ?? "N/A"} | ${e.location ?? "N/A"} | ${e.description}`).join("\n") +
        `\n\nTIMELINE B: "${input.timelineB.name}" (${input.timelineB.entries.length} entries)\n` +
        input.timelineB.entries.map((e, i) => `  B[${i}] ${e.timestamp} | ${e.cameraName ?? "N/A"} | ${e.location ?? "N/A"} | ${e.description}`).join("\n");

      const response = await invokeLLM({
        messages: [
          { role: "system", content: TIMELINE_COMPARISON_PROMPT },
          { role: "user", content: prompt },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "timeline_comparison",
            strict: true,
            schema: {
              type: "object",
              properties: {
                patterns: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      type: { type: "string" },
                      severity: { type: "string" },
                      title: { type: "string" },
                      description: { type: "string" },
                      timelineAEntries: { type: "array", items: { type: "number" } },
                      timelineBEntries: { type: "array", items: { type: "number" } },
                    },
                    required: ["type", "severity", "title", "description", "timelineAEntries", "timelineBEntries"],
                    additionalProperties: false,
                  },
                },
                summary: { type: "string" },
              },
              required: ["patterns", "summary"],
              additionalProperties: false,
            },
          },
        },
      });

      const content = response.choices?.[0]?.message?.content;
      if (!content) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "No response from LLM" });

      try {
        return JSON.parse(content as string);
      } catch {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to parse comparison response" });
      }
    }),

  /** Save a timeline comparison for future reference */
  saveComparison: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(255),
      description: z.string().optional(),
      timelineA: z.string(),
      timelineB: z.string(),
      patterns: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      const result = await db.insert(timelineComparisons).values({
        name: input.name,
        description: input.description ?? null,
        timelineAJson: input.timelineA,
        timelineBJson: input.timelineB,
        patternsJson: input.patterns ?? null,
        createdById: ctx.user.openId,
        createdByName: ctx.user.name ?? "Unknown",
      });
      return { success: true, id: (result as any)[0]?.insertId ?? 0 };
    }),

  /** List saved timeline comparisons */
  listComparisons: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(100).default(50) }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      return db.select({
        id: timelineComparisons.id,
        name: timelineComparisons.name,
        createdById: timelineComparisons.createdById,
        createdByName: timelineComparisons.createdByName,
        createdAt: timelineComparisons.createdAt,
      }).from(timelineComparisons)
        .where(eq(timelineComparisons.createdById, ctx.user.openId))
        .orderBy(desc(timelineComparisons.createdAt))
        .limit(input.limit);
    }),

  /** Load a saved comparison */
  loadComparison: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      const [row] = await db.select().from(timelineComparisons).where(eq(timelineComparisons.id, input.id));
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Comparison not found" });
      return {
        ...row,
        timelineA: JSON.parse(row.timelineAJson),
        timelineB: JSON.parse(row.timelineBJson),
        patterns: row.patternsJson ? JSON.parse(row.patternsJson) : null,
      };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // GDPR: Data Retention & Purge
  // ═══════════════════════════════════════════════════════════════════════════

  // ═══════════════════════════════════════════════════════════════════════════
  // FEATURE: Evidence Chain Analytics Dashboard
  // ═══════════════════════════════════════════════════════════════════════════

  /** Get evidence analytics — aggregated stats for the analytics dashboard */
  getEvidenceAnalytics: protectedProcedure
    .query(async () => {
      const db = await getDb();
      const notDeleted = isNull(evidenceChain.deletedAt);
      // Total evidence by status
      const statusCounts = await db.select({ status: evidenceChain.status, count: count() })
        .from(evidenceChain).where(notDeleted).groupBy(evidenceChain.status);
      // By classification
      const classificationCounts = await db.select({ classification: evidenceChain.classification, count: count() })
        .from(evidenceChain).where(notDeleted).groupBy(evidenceChain.classification);
      // By source type
      const categoryCounts = await db.select({ category: evidenceChain.sourceType, count: count() })
        .from(evidenceChain).where(notDeleted).groupBy(evidenceChain.sourceType);
      // By lawful basis
      const lawfulBasisCounts = await db.select({ gdprLawfulBasis: evidenceChain.gdprLawfulBasis, count: count() })
        .from(evidenceChain).where(and(notDeleted, isNotNull(evidenceChain.gdprLawfulBasis)))
        .groupBy(evidenceChain.gdprLawfulBasis);
      // Registrations over time (last 30 days)
      const registrationsOverTime = await db.select({ date: sql<string>`DATE(\`evidence_chain\`.\`createdAt\`)`.as('date'), count: count() })
        .from(evidenceChain).where(and(notDeleted, sql`${evidenceChain.createdAt} >= DATE_SUB(NOW(), INTERVAL 30 DAY)`))
        .groupBy(sql`DATE(\`evidence_chain\`.\`createdAt\`)`).orderBy(sql`date`);
      // Retention compliance
      const retentionStats = await db.select({
        expired: sql<number>`SUM(CASE WHEN retentionExpiresAt IS NOT NULL AND retentionExpiresAt < NOW() AND status = 'active' THEN 1 ELSE 0 END)`,
        expiringSoon: sql<number>`SUM(CASE WHEN retentionExpiresAt IS NOT NULL AND retentionExpiresAt BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 7 DAY) AND status = 'active' THEN 1 ELSE 0 END)`,
        compliant: sql<number>`SUM(CASE WHEN retentionExpiresAt IS NOT NULL AND retentionExpiresAt > DATE_ADD(NOW(), INTERVAL 7 DAY) AND status = 'active' THEN 1 ELSE 0 END)`,
        noRetention: sql<number>`SUM(CASE WHEN retentionExpiresAt IS NULL AND status = 'active' THEN 1 ELSE 0 END)`,
        total: count(),
      }).from(evidenceChain).where(notDeleted);
      // Integrity verification stats
      const integrityStats = await db.select({
        passed: sql<number>`SUM(CASE WHEN action = 'verified' AND details LIKE '%Integrity verified%' THEN 1 ELSE 0 END)`,
        failed: sql<number>`SUM(CASE WHEN action = 'verified' AND details LIKE '%TAMPERED%' THEN 1 ELSE 0 END)`,
        totalChecked: sql<number>`COUNT(DISTINCT evidenceChainId)`,
      }).from(evidenceChainAudit).where(eq(evidenceChainAudit.action, 'verified'));
      // Recent audit activity
      const recentAudit = await db.select({
        action: evidenceChainAudit.action, actorName: evidenceChainAudit.actorName,
        details: evidenceChainAudit.details, createdAt: evidenceChainAudit.createdAt,
      }).from(evidenceChainAudit).orderBy(desc(evidenceChainAudit.createdAt)).limit(20);
      // Items approaching retention deadline
      const approachingRetention = await db.select({
        id: evidenceChain.id, title: evidenceChain.description, classification: evidenceChain.classification,
        category: evidenceChain.sourceType, retentionExpiresAt: evidenceChain.retentionExpiresAt,
        registeredByName: evidenceChain.registeredByName,
      }).from(evidenceChain).where(and(
        eq(evidenceChain.status, 'active'), notDeleted, isNotNull(evidenceChain.retentionExpiresAt),
        sql`${evidenceChain.retentionExpiresAt} BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 30 DAY)`,
      )).orderBy(evidenceChain.retentionExpiresAt).limit(50);

      return {
        statusCounts,
        classificationCounts,
        categoryCounts,
        lawfulBasisCounts,
        registrationsOverTime,
        retentionStats: retentionStats[0] || { expired: 0, expiringSoon: 0, compliant: 0, noRetention: 0, total: 0 },
        integrityStats: integrityStats[0] || { passed: 0, failed: 0, totalChecked: 0 },
        recentAudit,
        approachingRetention,
      };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // FEATURE: Automated DPIA Report Generator
  // ═══════════════════════════════════════════════════════════════════════════

  /** Generate a DPIA report from biometric consent records and evidence metadata */
  generateDpiaReport: protectedProcedure
    .input(z.object({
      projectName: z.string().min(1).max(255),
      processingDescription: z.string().optional(),
      dataControllerName: z.string().optional(),
      dpoName: z.string().optional(),
      dpoEmail: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
       // Gather biometric consent records
      const db = await getDb();
      const consents = await db.select().from(biometricConsent)
        .where(and(eq(biometricConsent.consentGiven, 1), isNull(biometricConsent.withdrawnAt)))
        .orderBy(desc(biometricConsent.createdAt));
      // Gather evidence with GDPR metadata
      const evidenceItems = await db.select({
        classification: evidenceChain.classification, category: evidenceChain.sourceType,
        gdprLawfulBasis: evidenceChain.gdprLawfulBasis, gdprRegion: evidenceChain.gdprRegion,
        retentionDays: evidenceChain.retentionDays, count: count(),
      }).from(evidenceChain)
        .where(and(isNull(evidenceChain.deletedAt), isNotNull(evidenceChain.gdprLawfulBasis)))
        .groupBy(evidenceChain.classification, evidenceChain.sourceType, evidenceChain.gdprLawfulBasis, evidenceChain.gdprRegion, evidenceChain.retentionDays);
      // Gather audit activity summary
      const auditSummary = await db.select({ action: evidenceChainAudit.action, count: count() })
        .from(evidenceChainAudit).groupBy(evidenceChainAudit.action);

      // Use LLM to generate the full DPIA report
      const dpiaPrompt = `Generate a comprehensive Data Protection Impact Assessment (DPIA) report based on the following data.

PROJECT: ${input.projectName}
DATA CONTROLLER: ${input.dataControllerName || "[To be specified]"}
DPO: ${input.dpoName || "[To be specified]"} (${input.dpoEmail || "[To be specified]"})
PROCESSING DESCRIPTION: ${input.processingDescription || "AI-powered CCTV video and image analysis for security investigations"}

BIOMETRIC CONSENT RECORDS (${consents.length} active):
${consents.map((c: any) => `- Type: ${c.consentType}, Basis: ${c.lawfulBasis}, Region: ${c.region}, Purpose: ${c.purpose}, DPIA Ref: ${c.dpiaReference || "N/A"}`).join("\n")}

EVIDENCE DATA CATEGORIES:
${evidenceItems.map((e: any) => `- ${e.category} (${e.classification}): ${e.count} items, Basis: ${e.gdprLawfulBasis}, Region: ${e.gdprRegion}, Retention: ${e.retentionDays} days`).join("\n") || "No evidence registered yet"}

AUDIT ACTIVITY:
${auditSummary.map((a: any) => `- ${a.action}: ${a.count} events`).join("\n") || "No audit events yet"}

Generate a DPIA report with these sections:
1. PROCESSING DESCRIPTION - What data is processed, how, and why
2. NECESSITY & PROPORTIONALITY - Why this processing is necessary and proportionate
3. RISK ASSESSMENT - Identify risks to data subjects (likelihood: high/medium/low, severity: high/medium/low)
4. MITIGATION MEASURES - Technical and organisational measures to mitigate each risk
5. DATA SUBJECT RIGHTS - How rights (access, erasure, portability, objection) are facilitated
6. CONSULTATION - Whether supervisory authority consultation is required
7. REVIEW SCHEDULE - When and how the DPIA should be reviewed
8. DPO RECOMMENDATION - DPO sign-off recommendation

Return ONLY valid JSON matching this schema.`;

      const response = await invokeLLM({
        messages: [
          { role: "system", content: "You are a GDPR compliance specialist generating Data Protection Impact Assessment reports. Be thorough, specific, and reference relevant GDPR articles." },
          { role: "user", content: dpiaPrompt },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "dpia_report",
            strict: true,
            schema: {
              type: "object",
              properties: {
                processingDescription: { type: "string" },
                necessityAssessment: { type: "string" },
                risks: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      riskTitle: { type: "string" },
                      description: { type: "string" },
                      likelihood: { type: "string" },
                      severity: { type: "string" },
                      overallRisk: { type: "string" },
                    },
                    required: ["riskTitle", "description", "likelihood", "severity", "overallRisk"],
                    additionalProperties: false,
                  },
                },
                mitigationMeasures: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      measure: { type: "string" },
                      description: { type: "string" },
                      riskAddressed: { type: "string" },
                      status: { type: "string" },
                    },
                    required: ["measure", "description", "riskAddressed", "status"],
                    additionalProperties: false,
                  },
                },
                dataSubjectRights: { type: "string" },
                consultationRequired: { type: "string" },
                reviewSchedule: { type: "string" },
                dpoRecommendation: { type: "string" },
                generatedAt: { type: "string" },
              },
              required: ["processingDescription", "necessityAssessment", "risks", "mitigationMeasures", "dataSubjectRights", "consultationRequired", "reviewSchedule", "dpoRecommendation", "generatedAt"],
              additionalProperties: false,
            },
          },
        },
      });

      const content = response.choices?.[0]?.message?.content;
      if (!content) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to generate DPIA report" });

      try {
        const report = JSON.parse(content as string);
        return {
          ...report,
          projectName: input.projectName,
          dataControllerName: input.dataControllerName,
          dpoName: input.dpoName,
          dpoEmail: input.dpoEmail,
          consentCount: consents.length,
          evidenceCount: evidenceItems.reduce((sum: number, e: any) => sum + Number(e.count), 0),
          auditEventCount: auditSummary.reduce((sum: number, a: any) => sum + Number(a.count), 0),
        };
      } catch {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to parse DPIA report" });
      }
    }),

  /** List previously generated DPIA reports (stored in timeline_comparisons as type='dpia') */
  listDpiaReports: protectedProcedure
    .query(async () => {
      const db = await getDb();
      return await db.select({
        id: timelineComparisons.id, name: timelineComparisons.name,
        description: timelineComparisons.description, createdByName: timelineComparisons.createdByName,
        createdAt: timelineComparisons.createdAt,
      }).from(timelineComparisons)
        .where(like(timelineComparisons.name, 'DPIA:%'))
        .orderBy(desc(timelineComparisons.createdAt)).limit(50);
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // FEATURE: Cross-Incident Subject Graph
  // ═══════════════════════════════════════════════════════════════════════════

  /** Build subject graph data from timeline comparisons and evidence */
  getSubjectGraphData: protectedProcedure
    .input(z.object({
      dateFrom: z.string().optional(),
      dateTo: z.string().optional(),
      subjectFilter: z.string().optional(),
    }))
    .query(async ({ input }) => {
       const db = await getDb();
      // Get all timeline comparisons with patterns
      const compConditions: any[] = [isNotNull(timelineComparisons.patternsJson)];
      if (input.dateFrom) compConditions.push(sql`${timelineComparisons.createdAt} >= ${input.dateFrom}`);
      if (input.dateTo) compConditions.push(sql`${timelineComparisons.createdAt} <= ${input.dateTo}`);
      const comparisons = await db.select({
        id: timelineComparisons.id, name: timelineComparisons.name,
        description: timelineComparisons.description,
        timelineAJson: timelineComparisons.timelineAJson, timelineBJson: timelineComparisons.timelineBJson,
        patternsJson: timelineComparisons.patternsJson, createdAt: timelineComparisons.createdAt,
      }).from(timelineComparisons).where(and(...compConditions))
        .orderBy(desc(timelineComparisons.createdAt)).limit(100);
      // Get evidence items with descriptions
      const evConditions: any[] = [isNull(evidenceChain.deletedAt)];
      if (input.dateFrom) evConditions.push(sql`${evidenceChain.createdAt} >= ${input.dateFrom}`);
      if (input.dateTo) evConditions.push(sql`${evidenceChain.createdAt} <= ${input.dateTo}`);
      const evidence = await db.select({
        id: evidenceChain.id, title: evidenceChain.description, description: evidenceChain.description,
        category: evidenceChain.sourceType, classification: evidenceChain.classification,
        registeredByName: evidenceChain.registeredByName, createdAt: evidenceChain.createdAt,
      }).from(evidenceChain).where(and(...evConditions))
        .orderBy(desc(evidenceChain.createdAt)).limit(200);

      // Build nodes and edges
      const subjectMap = new Map<string, { id: string; label: string; incidents: string[]; evidence: number[]; descriptions: string[]; count: number }>();
      const incidentNodes: any[] = [];
      const edges: any[] = [];

      // Process comparisons for subject patterns
      for (const comp of comparisons) {
        const incidentId = `incident-${comp.id}`;
        incidentNodes.push({
          id: incidentId,
          type: "incident",
          label: comp.name,
          date: comp.createdAt,
        });

        try {
          const patterns = JSON.parse(comp.patternsJson);
          if (patterns?.patterns) {
            for (const pattern of patterns.patterns) {
              if (pattern.type === "subject") {
                const subjectKey = pattern.title.toLowerCase().replace(/[^a-z0-9]/g, "-");
                if (!subjectMap.has(subjectKey)) {
                  subjectMap.set(subjectKey, {
                    id: `subject-${subjectKey}`,
                    label: pattern.title,
                    incidents: [],
                    evidence: [],
                    descriptions: [],
                    count: 0,
                  });
                }
                const subject = subjectMap.get(subjectKey)!;
                subject.incidents.push(incidentId);
                subject.descriptions.push(pattern.description);
                subject.count++;
                edges.push({
                  source: subject.id,
                  target: incidentId,
                  type: "appeared_in",
                  severity: pattern.severity,
                  description: pattern.description,
                });
              }
            }
          }
        } catch { /* skip malformed patterns */ }
      }

      // Process evidence for additional subject references
      for (const ev of evidence) {
        const desc = (ev.description || "").toLowerCase();
        for (const [key, subject] of subjectMap) {
          if (desc.includes(key) || desc.includes(subject.label.toLowerCase())) {
            subject.evidence.push(ev.id);
            edges.push({
              source: subject.id,
              target: `evidence-${ev.id}`,
              type: "evidence_link",
              severity: "medium",
              description: `Evidence: ${ev.title || ev.description || 'Unknown'}`,
            });
          }
        }
      }

      // Apply subject filter
      let subjectNodes = Array.from(subjectMap.values());
      if (input.subjectFilter) {
        const filter = input.subjectFilter.toLowerCase();
        subjectNodes = subjectNodes.filter(s => s.label.toLowerCase().includes(filter));
      }

      const evidenceNodes = evidence.map((ev: any) => ({
        id: `evidence-${ev.id}`,
        type: "evidence",
        label: ev.title,
        category: ev.category,
        classification: ev.classification,
        date: ev.createdAt,
      }));

      return {
        nodes: [
          ...subjectNodes.map(s => ({ ...s, type: "subject" })),
          ...incidentNodes,
          ...evidenceNodes,
        ],
        edges: edges.filter(e => {
          if (input.subjectFilter) {
            const filter = input.subjectFilter.toLowerCase();
            return subjectNodes.some(s => e.source === s.id || e.target === s.id);
          }
          return true;
        }),
        stats: {
          totalSubjects: subjectNodes.length,
          totalIncidents: incidentNodes.length,
          totalEvidence: evidenceNodes.length,
          totalEdges: edges.length,
        },
      };
    }),

  /** AI-powered subject analysis — identify key subjects across all data */
  analyzeSubjectNetwork: protectedProcedure
    .mutation(async () => {
      // Get all comparisons with subject patterns
      const db = await getDb();
      const comparisons = await db.select({ name: timelineComparisons.name, patternsJson: timelineComparisons.patternsJson })
        .from(timelineComparisons).where(isNotNull(timelineComparisons.patternsJson))
        .orderBy(desc(timelineComparisons.createdAt)).limit(50);

      const subjectPatterns: string[] = [];
      for (const comp of comparisons) {
        try {
          const patterns = JSON.parse(comp.patternsJson);
          if (patterns?.patterns) {
            for (const p of patterns.patterns) {
              if (p.type === "subject") {
                subjectPatterns.push(`[${comp.name}] ${p.title}: ${p.description} (severity: ${p.severity})`);
              }
            }
          }
        } catch { /* skip */ }
      }

      if (subjectPatterns.length === 0) {
        return {
          analysis: "No subject patterns found across timeline comparisons. Upload and compare more timelines to build the subject network.",
          keySubjects: [],
          recommendations: [],
        };
      }

      const response = await invokeLLM({
        messages: [
          { role: "system", content: `You are a security intelligence analyst. Analyze the following subject patterns extracted from multiple incident timeline comparisons. Identify key subjects of interest, their activity patterns, and recommend investigation priorities.\n\nReturn ONLY valid JSON.` },
          { role: "user", content: `SUBJECT PATTERNS (${subjectPatterns.length} total):\n${subjectPatterns.join("\n")}` },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "subject_analysis",
            strict: true,
            schema: {
              type: "object",
              properties: {
                analysis: { type: "string" },
                keySubjects: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      name: { type: "string" },
                      riskLevel: { type: "string" },
                      incidentCount: { type: "number" },
                      pattern: { type: "string" },
                      recommendation: { type: "string" },
                    },
                    required: ["name", "riskLevel", "incidentCount", "pattern", "recommendation"],
                    additionalProperties: false,
                  },
                },
                recommendations: {
                  type: "array",
                  items: { type: "string" },
                },
              },
              required: ["analysis", "keySubjects", "recommendations"],
              additionalProperties: false,
            },
          },
        },
      });

      const content = response.choices?.[0]?.message?.content;
      if (!content) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to analyze subject network" });

      try {
        return JSON.parse(content as string);
      } catch {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to parse subject analysis" });
      }
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // GDPR: Data Retention & Purge
  // ═══════════════════════════════════════════════════════════════════════════

  /** Purge expired evidence (retention enforcement) */
  purgeExpiredEvidence: protectedProcedure
    .mutation(async ({ ctx }) => {
      const db = await getDb();
      const expired = await db.select({ id: evidenceChain.id }).from(evidenceChain)
        .where(and(
          sql`${evidenceChain.status} = 'active'`,
          sql`${evidenceChain.retentionExpiresAt} < NOW()`,
          isNull(evidenceChain.deletedAt)
        ));
      let purged = 0;
      for (const row of expired) {
        await db.update(evidenceChain).set({
          status: 'purged', deletedAt: new Date(),
        } as any).where(eq(evidenceChain.id, row.id));
        await auditLog(row.id, "purged", ctx.user.openId, ctx.user.name ?? "Unknown", "Retention period expired — automatic purge");
        purged++;
      }
      return { purged };
    }),

  // ─── Feature 1: Evidence Chain PDF Export ──────────────────────────────────

  generateEvidencePdf: protectedProcedure
    .input(z.object({
      caseId: z.number().optional(),
      evidenceIds: z.array(z.number()).optional(),
      includeAuditTrail: z.boolean().default(true),
      examinerName: z.string().optional(),
      examinerTitle: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      const conditions: any[] = [isNull(evidenceChain.deletedAt)];
      if (input.evidenceIds && input.evidenceIds.length > 0) {
        conditions.push(inArray(evidenceChain.id, input.evidenceIds));
      } else if (input.caseId) {
        conditions.push(eq(evidenceChain.caseId, input.caseId));
      }
      const evidence = await db.select().from(evidenceChain)
        .where(and(...conditions)).orderBy(evidenceChain.createdAt);

      if (evidence.length === 0) {
        throw new TRPCError({ code: "NOT_FOUND", message: "No evidence items found for the specified criteria." });
      }

      // Get audit trail for each evidence item
      let auditTrails: Record<number, any[]> = {};
      if (input.includeAuditTrail) {
        for (const item of evidence) {
          const trail = await db.select().from(evidenceChainAudit)
            .where(eq(evidenceChainAudit.evidenceChainId, item.id))
            .orderBy(evidenceChainAudit.createdAt);
          auditTrails[item.id] = trail;
        }
      }

      // Verify integrity for each item
      const integrityResults: Record<number, { verified: boolean; currentHash: string; storedHash: string }> = {};
      for (const item of evidence) {
        const dataToHash = `${item.sourceType}|${item.timestamp}|${item.cameraName}|${item.description}|${item.fileUrl}`;
        const currentHash = sha256(dataToHash);
        integrityResults[item.id] = {
          verified: currentHash === item.sha256Hash,
          currentHash,
          storedHash: item.sha256Hash || "N/A",
        };
      }

      // Log the export action
      for (const item of evidence) {
        await auditLog(item.id, "exported", ctx.user.openId, ctx.user.name ?? "Unknown", "Court-ready PDF export generated");
      }

      const examiner = input.examinerName || ctx.user.name || "Unknown Examiner";
      const examinerTitle = input.examinerTitle || "Digital Forensics Examiner";
      const generatedAt = new Date().toISOString();
      const reportId = `ECR-${nanoid(8).toUpperCase()}`;

      return {
        reportId,
        generatedAt,
        examiner,
        examinerTitle,
        totalItems: evidence.length,
        evidence: evidence.map((item: any) => ({
          id: item.id,
          caseRef: item.caseRef || `CASE-${item.caseId || "UNLINKED"}`,
          sourceType: item.sourceType,
          timestamp: item.timestamp,
          cameraName: item.cameraName,
          location: item.location,
          description: item.description,
          annotation: item.annotation,
          classification: item.classification,
          gdprLawfulBasis: item.gdprLawfulBasis,
          gdprRegion: item.gdprRegion,
          gdprConsent: item.gdprConsent,
          retentionDays: item.retentionDays,
          retentionExpiresAt: item.retentionExpiresAt,
          status: item.status,
          registeredBy: item.registeredByName,
          registeredAt: item.createdAt,
          integrity: integrityResults[item.id],
          auditTrail: auditTrails[item.id] || [],
        })),
      };
    }),

  // ─── Feature 2: Subject Graph Alerting ────────────────────────────────────

  checkRepeatOffenders: protectedProcedure
    .input(z.object({ threshold: z.number().min(2).default(3) }))
    .mutation(async ({ input, ctx }) => {
      // Get all subjects from timeline comparisons and evidence
      const db = await getDb();
      const comparisons = await db.select({
        id: timelineComparisons.id, name: timelineComparisons.name,
        timelineAJson: timelineComparisons.timelineAJson, timelineBJson: timelineComparisons.timelineBJson,
        patternsJson: timelineComparisons.patternsJson,
      }).from(timelineComparisons).orderBy(desc(timelineComparisons.createdAt)).limit(100);

      const subjectMap: Record<string, { incidents: Set<string>; count: number; descriptions: string[] }> = {};

      for (const comp of comparisons) {
        try {
          const tlA = JSON.parse(comp.timelineAJson || "[]");
          const tlB = JSON.parse(comp.timelineBJson || "[]");
          const allEntries = [...tlA, ...tlB];
          for (const entry of allEntries) {
            const desc = entry.description || "";
            // Extract person references from descriptions
            const personMatches = desc.match(/(?:Person|Subject|Individual)\s+[A-Z][a-z]*/gi) || [];
            for (const match of personMatches) {
              const name = match.trim();
              if (!subjectMap[name]) subjectMap[name] = { incidents: new Set(), count: 0, descriptions: [] };
              subjectMap[name].incidents.add(comp.name || `Comparison-${comp.id}`);
              subjectMap[name].count++;
              subjectMap[name].descriptions.push(desc.substring(0, 200));
            }
          }
          // Also check patterns
          if (comp.patternsJson) {
            const patterns = JSON.parse(comp.patternsJson);
            for (const p of patterns) {
              if (p.subject) {
                const name = p.subject;
                if (!subjectMap[name]) subjectMap[name] = { incidents: new Set(), count: 0, descriptions: [] };
                subjectMap[name].incidents.add(comp.name || `Comparison-${comp.id}`);
                subjectMap[name].count++;
              }
            }
          }
        } catch { /* skip malformed JSON */ }
      }

      // Also scan evidence chain for subject references
      const evidenceItems = await db.select({
        id: evidenceChain.id, caseRef: evidenceChain.caseRef,
        description: evidenceChain.description, annotation: evidenceChain.annotation,
      }).from(evidenceChain).where(isNull(evidenceChain.deletedAt));
      for (const item of evidenceItems) {
        const text = `${item.description || ""} ${item.annotation || ""}`;
        const personMatches = text.match(/(?:Person|Subject|Individual)\s+[A-Z][a-z]*/gi) || [];
        for (const match of personMatches) {
          const name = match.trim();
          if (!subjectMap[name]) subjectMap[name] = { incidents: new Set(), count: 0, descriptions: [] };
          subjectMap[name].incidents.add(item.caseRef || `Evidence-${item.id}`);
          subjectMap[name].count++;
        }
      }

      // Find repeat offenders exceeding threshold
      const alerts: any[] = [];
      for (const [name, data] of Object.entries(subjectMap)) {
        const incidentCount = data.incidents.size;
        if (incidentCount >= input.threshold) {
          const alertLevel = incidentCount >= input.threshold * 2 ? "critical" : incidentCount >= input.threshold ? "warning" : "warning";
          
          // Check if alert already exists
          const existing = await db.select({ id: subjectAlerts.id, acknowledged: subjectAlerts.acknowledged })
            .from(subjectAlerts).where(eq(subjectAlerts.subjectName, name))
            .orderBy(desc(subjectAlerts.createdAt)).limit(1);

          if (existing.length === 0 || existing[0].acknowledged) {
            // Create new alert
            await db.insert(subjectAlerts).values({
              subjectName: name, incidentCount, threshold: input.threshold,
              alertLevel, incidentIds: JSON.stringify([...data.incidents]),
            } as any);

            // Send notification
            try {
              const { notifyOwner } = await import("../_core/notification");
              await notifyOwner({
                title: `\u26A0\uFE0F Repeat Offender Alert: ${name}`,
                content: `Subject "${name}" has been identified across ${incidentCount} incidents (threshold: ${input.threshold}).\n\nIncidents: ${[...data.incidents].join(", ")}\n\nAlert Level: ${alertLevel.toUpperCase()}\n\nPlease review the Subject Graph for detailed analysis.`,
              });
              const latestAlert = await db.select({ id: subjectAlerts.id }).from(subjectAlerts)
                .where(eq(subjectAlerts.subjectName, name)).orderBy(desc(subjectAlerts.createdAt)).limit(1);
              if (latestAlert.length > 0) {
                await db.update(subjectAlerts).set({ notificationSent: 1 } as any)
                  .where(eq(subjectAlerts.id, latestAlert[0].id));
              }
            } catch { /* notification service may be unavailable */ }

            alerts.push({ subjectName: name, incidentCount, alertLevel, incidents: [...data.incidents], isNew: true });
          } else {
            alerts.push({ subjectName: name, incidentCount, alertLevel, incidents: [...data.incidents], isNew: false, alertId: existing[0].id });
          }
        }
      }

      return { alerts, totalSubjectsScanned: Object.keys(subjectMap).length, threshold: input.threshold };
    }),

  listSubjectAlerts: protectedProcedure
    .input(z.object({ includeAcknowledged: z.boolean().default(false) }))
    .query(async ({ input }) => {
      const db = await getDb();
      const conditions = input.includeAcknowledged ? [] : [eq(subjectAlerts.acknowledged, 0)];
      const alerts = await db.select().from(subjectAlerts)
        .where(conditions.length ? and(...conditions) : undefined)
        .orderBy(desc(subjectAlerts.createdAt))
        .limit(100);
      return alerts.map((a: any) => ({
        ...a,
        incidentIds: (() => { try { return JSON.parse(a.incidentIds || "[]"); } catch { return []; } })(),
      }));
    }),

  acknowledgeAlert: protectedProcedure
    .input(z.object({ alertId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      await db.update(subjectAlerts).set({
        acknowledged: 1,
        acknowledgedById: ctx.user.id,
        acknowledgedByName: ctx.user.name ?? "Unknown",
        acknowledgedAt: new Date(),
      }).where(eq(subjectAlerts.id, input.alertId));
      return { success: true };
    }),

  escalateAlert: protectedProcedure
    .input(z.object({ alertId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      await db.update(subjectAlerts).set({ alertLevel: sql`'escalated'` }).where(eq(subjectAlerts.id, input.alertId));
      try {
        const alert = await db.select().from(subjectAlerts).where(eq(subjectAlerts.id, input.alertId));
        if (alert.length > 0) {
          const { notifyOwner } = await import("../_core/notification");
          await notifyOwner({
            title: `\uD83D\uDEA8 ESCALATED: Repeat Offender — ${alert[0].subjectName}`,
            content: `Alert for "${alert[0].subjectName}" has been escalated by ${ctx.user.name || "an analyst"}.\n\nIncident count: ${alert[0].incidentCount}\nOriginal threshold: ${alert[0].threshold}\n\nImmediate review required.`,
          });
        }
      } catch { /* notification service may be unavailable */ }
      return { success: true };
    }),

  getAlertConfig: protectedProcedure
    .query(async () => {
      // Return default config — could be stored in a settings table later
      return {
        threshold: 3,
        autoEscalateAt: 6,
        notificationsEnabled: true,
        autoScanEnabled: false,
      };
    }),

  // ─── Feature 3: DPIA Approval Workflow ────────────────────────────────────

  submitDpiaForApproval: protectedProcedure
    .input(z.object({
      dpiaId: z.string(),
      dpiaName: z.string(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      // Check if already submitted
      const existing = await db.select({ id: dpiaApprovals.id })
        .from(dpiaApprovals)
        .where(and(eq(dpiaApprovals.dpiaId, input.dpiaId), eq(dpiaApprovals.stage, 'dpo_review')))
        .limit(1);
      if (existing.length > 0) {
        throw new TRPCError({ code: "CONFLICT", message: "This DPIA has already been submitted for approval." });
      }

      // Create all three approval stages
      const stages = ["dpo_review", "legal_review", "management_approval"] as const;
      for (const stage of stages) {
        await db.insert(dpiaApprovals).values({
          dpiaId: input.dpiaId,
          dpiaName: input.dpiaName,
          stage,
          status: 'pending',
          submittedById: ctx.user.openId,
          submittedByName: ctx.user.name ?? "Unknown",
        });
      }

      // Notify about first stage
      try {
        const { notifyOwner } = await import("../_core/notification");
        await notifyOwner({
          title: `\uD83D\uDCCB DPIA Review Required: ${input.dpiaName}`,
          content: `A Data Protection Impact Assessment has been submitted for review by ${ctx.user.name || "an analyst"}.\n\nDPIA: ${input.dpiaName}\nStage: DPO Review\n\nPlease review and approve/reject in the DPIA Generator.`,
        });
      } catch { /* notification service may be unavailable */ }

      return { success: true, dpiaId: input.dpiaId };
    }),

  getDpiaApprovals: protectedProcedure
    .input(z.object({ dpiaId: z.string() }))
    .query(async ({ input }) => {
      const db = await getDb();
      const approvals = await db.select().from(dpiaApprovals)
        .where(eq(dpiaApprovals.dpiaId, input.dpiaId))
        .orderBy(sql.raw(`FIELD(stage, 'dpo_review', 'legal_review', 'management_approval')`));
      // Note: dpiaApprovals.stage column is used for ordering by approval workflow stage
      return approvals;
    }),

  reviewDpia: protectedProcedure
    .input(z.object({
      dpiaId: z.string(),
      stage: z.enum(["dpo_review", "legal_review", "management_approval"]),
      action: z.enum(["approved", "rejected"]),
      comments: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      // Verify the previous stage is approved (except for dpo_review which is first)
      const stageOrder = ["dpo_review", "legal_review", "management_approval"];
      const stageIndex = stageOrder.indexOf(input.stage);
      const db = await getDb();
      if (stageIndex > 0) {
        const prevStage = stageOrder[stageIndex - 1] as "dpo_review" | "legal_review" | "management_approval";
        const prev = await db.select({ status: dpiaApprovals.status })
          .from(dpiaApprovals)
          .where(and(eq(dpiaApprovals.dpiaId, input.dpiaId), eq(dpiaApprovals.stage, prevStage)))
          .limit(1);
        if (prev.length === 0 || prev[0].status !== "approved") {
          throw new TRPCError({ code: "BAD_REQUEST", message: `Previous stage (${prevStage.replace(/_/g, " ")}) must be approved first.` });
        }
      }

      // Update the approval
      await db.update(dpiaApprovals)
        .set({
          status: input.action,
          reviewerId: ctx.user.openId,
          reviewerName: ctx.user.name ?? "Unknown",
          comments: input.comments || null,
          updatedAt: new Date(),
        })
        .where(and(eq(dpiaApprovals.dpiaId, input.dpiaId), eq(dpiaApprovals.stage, input.stage)));

      // Notify about next stage or completion
      try {
        const { notifyOwner } = await import("../_core/notification");
        if (input.action === "approved" && stageIndex < stageOrder.length - 1) {
          const nextStage = stageOrder[stageIndex + 1].replace(/_/g, " ");
          await notifyOwner({
            title: `\u2705 DPIA Stage Approved — Next: ${nextStage}`,
            content: `${input.stage.replace(/_/g, " ")} has been approved by ${ctx.user.name || "a reviewer"}.\n\nNext stage: ${nextStage}\nComments: ${input.comments || "None"}`,
          });
        } else if (input.action === "approved" && stageIndex === stageOrder.length - 1) {
          await notifyOwner({
            title: `\uD83C\uDF89 DPIA Fully Approved`,
            content: `All approval stages for the DPIA have been completed.\n\nFinal approval by: ${ctx.user.name || "management"}\nComments: ${input.comments || "None"}`,
          });
        } else if (input.action === "rejected") {
          await notifyOwner({
            title: `\u274C DPIA Rejected at ${input.stage.replace(/_/g, " ")}`,
            content: `The DPIA has been rejected by ${ctx.user.name || "a reviewer"} at the ${input.stage.replace(/_/g, " ")} stage.\n\nReason: ${input.comments || "No reason provided"}\n\nPlease revise and resubmit.`,
          });
        }
      } catch { /* notification service may be unavailable */ }

      // Dispatch compliance webhooks for DPIA approval/rejection
      try {
        const dpiaNameRows = await db.select({ dpiaName: dpiaApprovals.dpiaName }).from(dpiaApprovals).where(eq(dpiaApprovals.dpiaId, input.dpiaId)).limit(1);
        const dpiaName = dpiaNameRows?.[0]?.dpiaName || input.dpiaId;
        if (input.action === "approved") {
          await dispatchComplianceWebhooks({
            eventType: "dpia_approval",
            severity: "info",
            title: `DPIA Approved at ${input.stage.replace(/_/g, " ")}`,
            description: `DPIA "${dpiaName}" was approved by ${ctx.user.name || "a reviewer"} at the ${input.stage.replace(/_/g, " ")} stage.${stageIndex === stageOrder.length - 1 ? " All stages complete — DPIA fully approved." : ""}`,
            metadata: { dpiaId: input.dpiaId, dpiaName, stage: input.stage, reviewer: ctx.user.name, fullyApproved: stageIndex === stageOrder.length - 1 },
          });
        } else if (input.action === "rejected") {
          await dispatchComplianceWebhooks({
            eventType: "dpia_rejection",
            severity: "warning",
            title: `DPIA Rejected at ${input.stage.replace(/_/g, " ")}`,
            description: `DPIA "${dpiaName}" was rejected by ${ctx.user.name || "a reviewer"} at the ${input.stage.replace(/_/g, " ")} stage. Reason: ${input.comments || "No reason provided"}`,
            metadata: { dpiaId: input.dpiaId, dpiaName, stage: input.stage, reviewer: ctx.user.name, reason: input.comments },
          });
        }
      } catch { /* webhook dispatch should never block main flow */ }

      return { success: true };
    }),

  listAllDpiaApprovals: protectedProcedure
    .query(async () => {
      const db = await getDb();
      const approvals = await db.select({
        ...(() => {
          const cols: Record<string, any> = {};
          for (const [k, v] of Object.entries(dpiaApprovals)) {
            if (typeof v === 'object' && v?.name) cols[k] = v;
          }
          return cols;
        })(),
        approvedCount: sql<number>`(SELECT COUNT(*) FROM dpia_approvals da2 WHERE da2.dpiaId = ${dpiaApprovals.dpiaId} AND da2.status = 'approved')`,
        rejectedCount: sql<number>`(SELECT COUNT(*) FROM dpia_approvals da2 WHERE da2.dpiaId = ${dpiaApprovals.dpiaId} AND da2.status = 'rejected')`,
      }).from(dpiaApprovals)
        .where(eq(dpiaApprovals.stage, 'dpo_review'))
        .orderBy(desc(dpiaApprovals.createdAt)).limit(50);
      return approvals;
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // FEATURE: Evidence Tamper Detection (Bulk Integrity Check)
  // ═══════════════════════════════════════════════════════════════════════════

  /** Run SHA-256 integrity check across all active evidence items */
  bulkIntegrityCheck: protectedProcedure
    .mutation(async ({ ctx }) => {
      const db = await getDb();
      const items = await db.select({
        id: evidenceChain.id,
        timestamp: evidenceChain.timestamp,
        cameraName: evidenceChain.cameraName,
        description: evidenceChain.description,
        fileUrl: evidenceChain.fileUrl,
        sha256Hash: evidenceChain.sha256Hash,
        status: evidenceChain.status,
      }).from(evidenceChain)
        .where(and(isNull(evidenceChain.deletedAt), sql`${evidenceChain.status} != 'purged'`))
        .orderBy(asc(evidenceChain.id));

      const results: { id: number; status: "verified" | "tampered" | "missing_hash"; storedHash: string | null; computedHash: string }[] = [];
      let passed = 0;
      let failed = 0;
      let missingHash = 0;

      for (const item of items) {
        const hashInput = `${item.timestamp}|${item.cameraName ?? ""}|${item.description}|${item.fileUrl ?? ""}`;
        const computedHash = sha256(hashInput);

        if (!item.sha256Hash) {
          results.push({ id: item.id, status: "missing_hash", storedHash: null, computedHash });
          missingHash++;
          continue;
        }

        const match = computedHash === item.sha256Hash;
        results.push({
          id: item.id,
          status: match ? "verified" : "tampered",
          storedHash: item.sha256Hash,
          computedHash,
        });

        if (match) {
          passed++;
        } else {
          failed++;
          // Flag tampered item
          await db.update(evidenceChain)
            .set({ status: 'tampered' })
            .where(and(eq(evidenceChain.id, item.id), sql`${evidenceChain.status} != 'tampered'`));
          await auditLog(item.id, "tamper_detected", ctx.user.openId, ctx.user.name ?? "Unknown",
            `Bulk integrity check: TAMPERED (stored: ${item.sha256Hash?.slice(0, 16)}, computed: ${computedHash.slice(0, 16)})`);
        }
      }

      // Notify if any tampering detected
      if (failed > 0) {
        try {
          const { notifyOwner } = await import("../_core/notification");
          await notifyOwner({
            title: `\u26A0\uFE0F Evidence Tamper Alert: ${failed} item${failed > 1 ? "s" : ""} compromised`,
            content: `Bulk integrity check by ${ctx.user.name || "an analyst"} detected ${failed} tampered evidence item${failed > 1 ? "s" : ""} out of ${items.length} total.\n\nPassed: ${passed}\nFailed: ${failed}\nMissing hash: ${missingHash}\n\nImmediate review required in the Evidence Analytics dashboard.`,
          });
        } catch { /* notification service may be unavailable */ }
      }

      return {
        total: items.length,
        passed,
        failed,
        missingHash,
        tamperedIds: results.filter(r => r.status === "tampered").map(r => r.id),
        results: results.filter(r => r.status !== "verified").slice(0, 100), // only return non-verified for UI
      };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // FEATURE: DPIA Template Library
  // ═══════════════════════════════════════════════════════════════════════════

  /** Return pre-built DPIA templates for common processing activities */
  getDpiaTemplates: protectedProcedure
    .query(async () => {
      const templates = [
        {
          id: "cctv_surveillance",
          name: "CCTV Surveillance",
          description: "Video surveillance using fixed and PTZ cameras in public or semi-public areas for security monitoring.",
          riskLevel: "high",
          icon: "camera",
          projectName: "CCTV Video Surveillance System",
          processingDescription: "Continuous video recording and monitoring of premises using fixed and pan-tilt-zoom (PTZ) CCTV cameras. Footage is stored on-premises and in cloud storage for security investigation purposes. AI-powered analytics may be applied for motion detection, object tracking, and incident alerting.",
          dataControllerName: "",
          dpoName: "",
          dpoEmail: "",
        },
        {
          id: "employee_monitoring",
          name: "Employee Monitoring",
          description: "Monitoring employee activities including email, internet usage, and access logs for compliance and security.",
          riskLevel: "high",
          icon: "user-check",
          projectName: "Employee Activity Monitoring Programme",
          processingDescription: "Systematic monitoring of employee digital activities including email communications, internet browsing history, application usage, physical access logs, and workstation activity. Data is collected for compliance with internal policies, regulatory obligations, and security incident detection. Monitoring covers both on-premises and remote working environments.",
          dataControllerName: "",
          dpoName: "",
          dpoEmail: "",
        },
        {
          id: "biometric_access",
          name: "Biometric Access Control",
          description: "Fingerprint, facial recognition, or iris scanning for physical access control to secure areas.",
          riskLevel: "high",
          icon: "fingerprint",
          projectName: "Biometric Access Control System",
          processingDescription: "Collection and processing of biometric data (fingerprints, facial geometry, and/or iris patterns) for identity verification and physical access control to restricted areas. Biometric templates are stored in encrypted form and compared against live scans at access points. The system logs all access attempts with timestamps and location data.",
          dataControllerName: "",
          dpoName: "",
          dpoEmail: "",
        },
        {
          id: "customer_profiling",
          name: "Customer Profiling",
          description: "Automated profiling of customers based on behaviour, preferences, and transaction history for targeted services.",
          riskLevel: "medium",
          icon: "users",
          projectName: "Customer Behaviour Profiling System",
          processingDescription: "Automated analysis and profiling of customer data including purchase history, browsing behaviour, communication preferences, and demographic information. Profiles are used for personalised service delivery, risk scoring, fraud detection, and targeted marketing communications. Machine learning models process aggregated behavioural data to generate customer segments and individual risk scores.",
          dataControllerName: "",
          dpoName: "",
          dpoEmail: "",
        },
        {
          id: "cross_border_transfer",
          name: "Cross-Border Data Transfer",
          description: "Transfer of personal data to third countries or international organisations outside the EEA.",
          riskLevel: "high",
          icon: "globe",
          projectName: "International Data Transfer Framework",
          processingDescription: "Systematic transfer of personal data from EU/EEA entities to third-country recipients including cloud service providers, group companies, and business partners. Transfers cover employee data, customer records, and operational data. Safeguards include Standard Contractual Clauses (SCCs), Binding Corporate Rules (BCRs), and supplementary technical measures including encryption in transit and at rest.",
          dataControllerName: "",
          dpoName: "",
          dpoEmail: "",
        },
      ];
      return templates;
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // FEATURE: Alert Escalation SLA
  // ═══════════════════════════════════════════════════════════════════════════

  /** Save SLA configuration per severity level */
  saveAlertSlaConfig: adminProcedure
    .input(z.object({
      critical: z.number().min(1).max(10080), // minutes, max 7 days
      high: z.number().min(1).max(10080),
      medium: z.number().min(1).max(10080),
      low: z.number().min(1).max(10080),
    }))
    .mutation(async ({ ctx, input }) => {
      // Upsert SLA config — use a simple settings table approach
       const configJson = JSON.stringify(input);
      const db = await getDb();
      const existing = await db.select({ id: alertSlaConfig.id }).from(alertSlaConfig).limit(1);
      if (existing.length > 0) {
        await db.update(alertSlaConfig).set({
          configJson, updatedById: ctx.user.openId,
          updatedByName: ctx.user.name ?? "Unknown", updatedAt: new Date(),
        }).where(eq(alertSlaConfig.id, existing[0].id));
      } else {
        await db.insert(alertSlaConfig).values({
          configJson, updatedById: ctx.user.openId,
          updatedByName: ctx.user.name ?? "Unknown", updatedAt: new Date(),
        } as any);
      }
      return { success: true };
    }),

  /** Get current SLA configuration */
  getAlertSlaConfig: protectedProcedure
    .query(async () => {
      try {
        const db = await getDb();
        const rows = await db.select({ configJson: alertSlaConfig.configJson }).from(alertSlaConfig)
          .orderBy(desc(alertSlaConfig.updatedAt)).limit(1);
        if (rows.length > 0 && rows[0].configJson) {
          return JSON.parse(rows[0].configJson as string);
        }
      } catch { /* table may not exist yet */ }
      // Default SLA windows in minutes
      return { critical: 30, high: 120, medium: 480, low: 1440 };
    }),

  /** Check for SLA breaches and auto-escalate overdue alerts */
  checkSlaBreaches: protectedProcedure
    .mutation(async ({ ctx }) => {
      // Get SLA config
      let slaConfig = { critical: 30, high: 120, medium: 480, low: 1440 };
      const db = await getDb();
      try {
        const rows = await db.select({ configJson: alertSlaConfig.configJson }).from(alertSlaConfig)
          .orderBy(desc(alertSlaConfig.updatedAt)).limit(1);
        if (rows.length > 0 && rows[0].configJson) {
          slaConfig = JSON.parse(rows[0].configJson as string);
        }
      } catch { /* use defaults */ }
      // Get unacknowledged, non-escalated alerts
      const alerts = await db.select().from(subjectAlerts)
        .where(and(eq(subjectAlerts.acknowledged, 0), sql`${subjectAlerts.alertLevel} != 'escalated'`))
        .orderBy(subjectAlerts.createdAt);

      const breached: any[] = [];
      const now = Date.now();

      for (const alert of alerts) {
        const createdAt = new Date(alert.createdAt).getTime();
        const severity = (alert.alertLevel || "medium").toLowerCase();
        const slaMinutes = (slaConfig as any)[severity === "warning" ? "medium" : severity === "critical" ? "critical" : severity] || slaConfig.medium;
        const slaMs = slaMinutes * 60 * 1000;
        const elapsed = now - createdAt;

        if (elapsed > slaMs) {
          // Auto-escalate
          await db.update(subjectAlerts).set({
            alertLevel: 'escalated', slaBreachedAt: new Date(),
          }).where(eq(subjectAlerts.id, alert.id));
          breached.push({
            id: alert.id,
            subjectName: alert.subjectName,
            severity,
            slaMinutes,
            elapsedMinutes: Math.round(elapsed / 60000),
          });
        }
      }

      // Notify if any SLA breaches
      if (breached.length > 0) {
        try {
          const { notifyOwner } = await import("../_core/notification");
          const summary = breached.slice(0, 5).map(b =>
            `- ${b.subjectName}: ${b.elapsedMinutes}min elapsed (SLA: ${b.slaMinutes}min)`
          ).join("\n");
          await notifyOwner({
            title: `\u23F0 SLA Breach: ${breached.length} alert${breached.length > 1 ? "s" : ""} auto-escalated`,
            content: `${breached.length} unacknowledged alert${breached.length > 1 ? "s" : ""} exceeded their SLA window and have been auto-escalated.\n\n${summary}${breached.length > 5 ? `\n...and ${breached.length - 5} more` : ""}\n\nTriggered by: ${ctx.user.name || "system"}`,
          });
        } catch { /* notification service may be unavailable */ }
      }

      return { breached, total: alerts.length, escalated: breached.length };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // FEATURE: Analyst-Specific SLA Breach Notifications
  // ═══════════════════════════════════════════════════════════════════════════

  notifyAnalystOnSlaBreach: protectedProcedure
    .input(z.object({
      alertId: z.number(),
      analystName: z.string().optional(),
      analystEmail: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
       const db = await getDb();
      const alert = await db.select().from(subjectAlerts).where(eq(subjectAlerts.id, input.alertId));
      if (!alert.length) throw new TRPCError({ code: "NOT_FOUND", message: "Alert not found" });
      const a = alert[0];
      const analystName = input.analystName || ctx.user.name || "Analyst";

      // Create in-app notification for the analyst
      await db.insert(inAppNotifications).values({
        title: `SLA Breach: ${a.subjectName}`,
        message: `Alert for subject "${a.subjectName}" has breached its SLA window. Alert level: ${a.alertLevel}. Incidents: ${a.incidentCount}. Please acknowledge and investigate immediately.`,
        type: 'sla_breach', severity: 'warning', read: false, link: '/subject-graph',
        createdAt: new Date(),
      } as any);

      // Also notify owner
      try {
        const { notifyOwner } = await import("../_core/notification");
        await notifyOwner({
          title: `SLA Breach Notification Sent to ${analystName}`,
          content: `An SLA breach notification for subject "${a.subjectName}" (Alert #${a.id}) has been sent to ${analystName}${input.analystEmail ? ` (${input.analystEmail})` : ""}.\n\nAlert Level: ${a.alertLevel}\nIncidents: ${a.incidentCount}\n\nThe analyst has been notified via in-app notification.`,
        });
      } catch { /* notification service may be unavailable */ }

      return { success: true, notifiedAnalyst: analystName };
    }),

  // Get analysts available for alert assignment
  getAvailableAnalysts: protectedProcedure.query(async () => {
    try {
      const db = await getDb();
      return await db.select({ id: users.id, name: users.name, email: users.email })
        .from(users)
        .where(sql`${users.role} IN ('admin', 'user')`)
        .orderBy(users.name).limit(100);
    } catch {
      return [];
    }
  }),

  // ═══════════════════════════════════════════════════════════════════════════
  // FEATURE: DPIA Custom Template Editor (CRUD)
  // ═══════════════════════════════════════════════════════════════════════════

  listCustomDpiaTemplates: protectedProcedure.query(async () => {
    try {
      const db = await getDb();
      return await db.select().from(dpiaCustomTemplates).orderBy(desc(dpiaCustomTemplates.createdAt));
    } catch {
      return [];
    }
  }),

  createDpiaTemplate: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(256),
      icon: z.string().max(64).default("shield"),
      riskLevel: z.enum(["high", "medium", "low"]).default("medium"),
      projectName: z.string().min(1).max(512),
      processingDescription: z.string().min(1),
      dataControllerName: z.string().max(256).default(""),
      dpoName: z.string().max(256).default(""),
      dpoEmail: z.string().max(256).default(""),
      description: z.string().max(2000).default(""),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      const templateId = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      await db.insert(dpiaCustomTemplates).values({
        templateId,
        name: input.name,
        icon: input.icon,
        riskLevel: input.riskLevel,
        projectName: input.projectName,
        processingDescription: input.processingDescription,
        dataControllerName: input.dataControllerName,
        dpoName: input.dpoName,
        dpoEmail: input.dpoEmail,
        description: input.description,
        createdById: ctx.user.id,
        createdByName: ctx.user.name,
      });
      return { success: true, templateId };
    }),

  updateDpiaTemplate: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(1).max(256),
      icon: z.string().max(64).default("shield"),
      riskLevel: z.enum(["high", "medium", "low"]).default("medium"),
      projectName: z.string().min(1).max(512),
      processingDescription: z.string().min(1),
      dataControllerName: z.string().max(256).default(""),
      dpoName: z.string().max(256).default(""),
      dpoEmail: z.string().max(256).default(""),
      description: z.string().max(2000).default(""),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      // Auto-save current state as a version before updating
      try {
        const current = await db.select().from(dpiaCustomTemplates).where(eq(dpiaCustomTemplates.id, input.id)).limit(1);
        if (current.length > 0) {
          const c = current[0];
          const maxVer = await db.select({ maxV: sql<number>`MAX(${dpiaTemplateVersions.versionNumber})` })
            .from(dpiaTemplateVersions)
            .where(eq(dpiaTemplateVersions.templateId, input.id));
          const nextVer = (maxVer[0]?.maxV || 0) + 1;
          // Compute change summary
          const changes: string[] = [];
          if (c.name !== input.name) changes.push(`name: "${c.name}" → "${input.name}"`);
          if (c.riskLevel !== input.riskLevel) changes.push(`risk: ${c.riskLevel} → ${input.riskLevel}`);
          if (c.projectName !== input.projectName) changes.push(`project updated`);
          if (c.processingDescription !== input.processingDescription) changes.push(`description updated`);
          if (c.dpoName !== input.dpoName || c.dpoEmail !== input.dpoEmail) changes.push(`DPO info updated`);
          const changeSummary = changes.length > 0 ? changes.join("; ") : "Minor edits";
          await db.insert(dpiaTemplateVersions).values({
            templateId: input.id,
            versionNumber: nextVer,
            name: c.name,
            icon: c.icon,
            riskLevel: c.riskLevel,
            projectName: c.projectName,
            processingDescription: c.processingDescription,
            dataControllerName: c.dataControllerName,
            dpoName: c.dpoName,
            dpoEmail: c.dpoEmail,
            description: c.description,
            changeSummary,
            changedById: ctx.user?.id || null,
            changedByName: ctx.user?.name || "System",
          });
        }
      } catch (e) { /* version save is best-effort */ }

      await db.update(dpiaCustomTemplates)
        .set({
          name: input.name,
          icon: input.icon,
          riskLevel: input.riskLevel,
          projectName: input.projectName,
          processingDescription: input.processingDescription,
          dataControllerName: input.dataControllerName,
          dpoName: input.dpoName,
          dpoEmail: input.dpoEmail,
          description: input.description,
          updatedAt: new Date(),
        })
        .where(eq(dpiaCustomTemplates.id, input.id));
      return { success: true };
    }),

  deleteDpiaTemplate: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      await db.delete(dpiaCustomTemplates).where(eq(dpiaCustomTemplates.id, input.id));
      return { success: true };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // FEATURE: Scheduled Daily Integrity Check
  // ═══════════════════════════════════════════════════════════════════════════

  getIntegrityCheckConfig: protectedProcedure.query(async () => {
    try {
      const db = await getDb();
      const rows = await db.select().from(integrityCheckConfig).orderBy(integrityCheckConfig.id).limit(1);
      if (rows.length > 0) {
        return { enabled: !!rows[0].enabled, cronHour: rows[0].cronHour, cronMinute: rows[0].cronMinute, lastRunAt: rows[0].lastRunAt };
      }
    } catch { /* table may not exist */ }
    return { enabled: true, cronHour: 2, cronMinute: 0, lastRunAt: null };
  }),

  saveIntegrityCheckConfig: protectedProcedure
    .input(z.object({
      enabled: z.boolean(),
      cronHour: z.number().min(0).max(23).default(2),
      cronMinute: z.number().min(0).max(59).default(0),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      const rows = await db.select({ id: integrityCheckConfig.id }).from(integrityCheckConfig).limit(1);
      if (rows.length > 0) {
        await db.update(integrityCheckConfig).set({
          enabled: input.enabled ? 1 : 0, cronHour: input.cronHour, cronMinute: input.cronMinute,
        }).where(eq(integrityCheckConfig.id, rows[0].id));
      } else {
        await db.insert(integrityCheckConfig).values({
          enabled: input.enabled ? 1 : 0, cronHour: input.cronHour, cronMinute: input.cronMinute,
        } as any);
      }
      return { success: true };
    }),

  getIntegrityCheckHistory: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(50).default(10) }))
    .query(async ({ input }) => {
      try {
        const db = await getDb();
        const rows = await db.select().from(integrityCheckRuns)
          .orderBy(desc(integrityCheckRuns.completedAt)).limit(input.limit);
        return rows.map((r: any) => ({
          ...r,
          tamperedIds: typeof r.tamperedIds === "string" ? JSON.parse(r.tamperedIds) : (r.tamperedIds || []),
        }));
      } catch {
        return [];
      }
    }),

  // ════════════════════════════════════════════════════════════════════════════
  // Feature: SLA Breach Dashboard Widget (Features 1 & 4 merged)
  // ════════════════════════════════════════════════════════════════════════════

  getSlaBreachDashboard: protectedProcedure.query(async () => {
    try {
      // Get SLA config
       const db = await getDb();
      const configRows = await db.select({ configJson: alertSlaConfig.configJson }).from(alertSlaConfig)
        .orderBy(desc(alertSlaConfig.id)).limit(1);
      const slaWindows: Record<string, number> = configRows.length > 0
        ? JSON.parse(configRows[0].configJson as string)
        : { critical: 60, high: 240, medium: 1440, low: 4320 };
      // Get all alerts
      const alerts = await db.select({
        id: subjectAlerts.id, alertLevel: subjectAlerts.alertLevel,
        acknowledged: subjectAlerts.acknowledged, createdAt: subjectAlerts.createdAt,
        slaBreachedAt: subjectAlerts.slaBreachedAt,
      }).from(subjectAlerts).orderBy(desc(subjectAlerts.createdAt));

      const now = Date.now();
      const summary = { critical: { total: 0, breached: 0, acknowledged: 0, avgResponseMin: 0, responseTimes: [] as number[] },
                        high:     { total: 0, breached: 0, acknowledged: 0, avgResponseMin: 0, responseTimes: [] as number[] },
                        medium:   { total: 0, breached: 0, acknowledged: 0, avgResponseMin: 0, responseTimes: [] as number[] },
                        low:      { total: 0, breached: 0, acknowledged: 0, avgResponseMin: 0, responseTimes: [] as number[] } };

      // Trend data — breaches per day for last 7 days
      const trendDays = 7;
      const trend: { date: string; breaches: number }[] = [];
      for (let i = trendDays - 1; i >= 0; i--) {
        const d = new Date(now - i * 86400000);
        trend.push({ date: d.toISOString().slice(0, 10), breaches: 0 });
      }

      for (const a of alerts) {
        const level = (a.alertLevel === "escalated" ? "critical" : a.alertLevel) as keyof typeof summary;
        if (!summary[level]) continue;
        summary[level].total++;
        if (a.acknowledged) summary[level].acknowledged++;

        const createdMs = new Date(a.createdAt).getTime();
        const windowMs = (slaWindows[level] || 1440) * 60000;
        if (!a.acknowledged && (now - createdMs) > windowMs) {
          summary[level].breached++;
          // Count in trend
          const breachDate = a.slaBreachedAt ? new Date(a.slaBreachedAt).toISOString().slice(0, 10) : new Date(createdMs + windowMs).toISOString().slice(0, 10);
          const trendEntry = trend.find(t => t.date === breachDate);
          if (trendEntry) trendEntry.breaches++;
        }

        if (a.acknowledged && a.createdAt) {
          const ackTime = a.slaBreachedAt ? new Date(a.slaBreachedAt).getTime() : now;
          const responseMin = Math.round((ackTime - createdMs) / 60000);
          if (responseMin > 0) summary[level].responseTimes.push(responseMin);
        }
      }

      // Calculate averages
      for (const level of Object.keys(summary) as (keyof typeof summary)[]) {
        const times = summary[level].responseTimes;
        summary[level].avgResponseMin = times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0;
      }

      const totalActive = alerts.filter((a: any) => !a.acknowledged).length;
      const totalBreached = Object.values(summary).reduce((s, v) => s + v.breached, 0);

      return {
        totalAlerts: alerts.length,
        totalActive,
        totalBreached,
        totalAcknowledged: alerts.filter((a: any) => a.acknowledged).length,
        bySeverity: {
          critical: { total: summary.critical.total, breached: summary.critical.breached, acknowledged: summary.critical.acknowledged, avgResponseMin: summary.critical.avgResponseMin },
          high:     { total: summary.high.total,     breached: summary.high.breached,     acknowledged: summary.high.acknowledged,     avgResponseMin: summary.high.avgResponseMin },
          medium:   { total: summary.medium.total,   breached: summary.medium.breached,   acknowledged: summary.medium.acknowledged,   avgResponseMin: summary.medium.avgResponseMin },
          low:      { total: summary.low.total,       breached: summary.low.breached,       acknowledged: summary.low.acknowledged,       avgResponseMin: summary.low.avgResponseMin },
        },
        trend,
        slaWindows,
      };
    } catch {
      return { totalAlerts: 0, totalActive: 0, totalBreached: 0, totalAcknowledged: 0, bySeverity: { critical: { total: 0, breached: 0, acknowledged: 0, avgResponseMin: 0 }, high: { total: 0, breached: 0, acknowledged: 0, avgResponseMin: 0 }, medium: { total: 0, breached: 0, acknowledged: 0, avgResponseMin: 0 }, low: { total: 0, breached: 0, acknowledged: 0, avgResponseMin: 0 } }, trend: [], slaWindows: {} };
    }
  }),

  // ════════════════════════════════════════════════════════════════════════════
  // Feature: DPIA Template Versioning (Features 2 & 5 merged)
  // ════════════════════════════════════════════════════════════════════════════

  getTemplateVersions: protectedProcedure
    .input(z.object({ templateId: z.number() }))
    .query(async ({ input }) => {
      try {
        const db = await getDb();
        return await db.select().from(dpiaTemplateVersions)
          .where(eq(dpiaTemplateVersions.templateId, input.templateId))
          .orderBy(desc(dpiaTemplateVersions.versionNumber));
      } catch {
        return [];
      }
    }),

  restoreTemplateVersion: protectedProcedure
    .input(z.object({ templateId: z.number(), versionId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      const versions = await db.select().from(dpiaTemplateVersions)
        .where(and(eq(dpiaTemplateVersions.id, input.versionId), eq(dpiaTemplateVersions.templateId, input.templateId)))
        .limit(1);
      if (versions.length === 0) throw new TRPCError({ code: "NOT_FOUND", message: "Version not found" });
      const v = versions[0];

      // Save current state as a new version before restoring
      const current = await db.select().from(dpiaCustomTemplates).where(eq(dpiaCustomTemplates.id, input.templateId)).limit(1);
      if (current.length > 0) {
        const c = current[0];
        const maxVer = await db.select({ maxV: sql<number>`MAX(${dpiaTemplateVersions.versionNumber})` })
          .from(dpiaTemplateVersions)
          .where(eq(dpiaTemplateVersions.templateId, input.templateId));
        const nextVer = (maxVer[0]?.maxV || 0) + 1;
        await db.insert(dpiaTemplateVersions).values({
          templateId: input.templateId,
          versionNumber: nextVer,
          name: c.name,
          icon: c.icon,
          riskLevel: c.riskLevel,
          projectName: c.projectName,
          processingDescription: c.processingDescription,
          dataControllerName: c.dataControllerName,
          dpoName: c.dpoName,
          dpoEmail: c.dpoEmail,
          description: c.description,
          changeSummary: `Auto-saved before restoring to v${v.versionNumber}`,
          changedById: ctx.user?.id || null,
          changedByName: ctx.user?.name || "System",
        });
      }

      // Restore the selected version
      await db.update(dpiaCustomTemplates)
        .set({
          name: v.name,
          icon: v.icon,
          riskLevel: v.riskLevel,
          projectName: v.projectName,
          processingDescription: v.processingDescription,
          dataControllerName: v.dataControllerName,
          dpoName: v.dpoName,
          dpoEmail: v.dpoEmail,
          description: v.description,
          updatedAt: new Date(),
        })
        .where(eq(dpiaCustomTemplates.id, input.templateId));

      return { success: true, restoredVersion: v.versionNumber };
    }),

  // ════════════════════════════════════════════════════════════════════════════
  // Feature: Integrity Check Export CSV/PDF (Features 3 & 6 merged)
  // ════════════════════════════════════════════════════════════════════════════

  exportIntegrityHistory: protectedProcedure
    .input(z.object({
      format: z.enum(["csv", "json"]),
      dateFrom: z.string().optional(),
      dateTo: z.string().optional(),
      limit: z.number().min(1).max(500).default(100),
    }))
    .query(async ({ input }) => {
      try {
        const db = await getDb();
        const conds: any[] = [];
        if (input.dateFrom) conds.push(sql`${integrityCheckRuns.completedAt} >= ${input.dateFrom}`);
        if (input.dateTo) conds.push(sql`${integrityCheckRuns.completedAt} <= ${input.dateTo}`);
        const rows = await db.select().from(integrityCheckRuns)
          .where(conds.length ? and(...conds) : undefined)
          .orderBy(desc(integrityCheckRuns.completedAt)).limit(input.limit);

        if (input.format === "csv") {
          const headers = ["ID", "Run Type", "Total Checked", "Passed", "Failed", "Missing Hash", "Tampered IDs", "Triggered By", "Completed At", "Notification Sent"];
          const csvRows = rows.map((r: any) => [
            r.id, r.runType, r.totalChecked, r.passed, r.failed, r.missingHash,
            typeof r.tamperedIds === "string" ? r.tamperedIds : JSON.stringify(r.tamperedIds || []),
            r.triggeredBy, r.completedAt, r.notificationSent ? "Yes" : "No"
          ].map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","));
          return { format: "csv", data: [headers.join(","), ...csvRows].join("\n"), rows: rows.length };
        }

        return { format: "json", data: JSON.stringify(rows, null, 2), rows: rows.length };
      } catch {
        return { format: input.format, data: "", rows: 0 };
      }
    }),

  getComplianceReport: protectedProcedure
    .input(z.object({
      dateFrom: z.string().optional(),
      dateTo: z.string().optional(),
    }))
    .query(async ({ input }) => {
      try {
         const db = await getDb();
        const conds: any[] = [];
        if (input.dateFrom) conds.push(sql`${integrityCheckRuns.completedAt} >= ${input.dateFrom}`);
        if (input.dateTo) conds.push(sql`${integrityCheckRuns.completedAt} <= ${input.dateTo}`);
        const runs = await db.select().from(integrityCheckRuns)
          .where(conds.length ? and(...conds) : undefined)
          .orderBy(desc(integrityCheckRuns.completedAt));

        const totalRuns = runs.length;
        const totalChecked = runs.reduce((s: number, r: any) => s + (r.totalChecked || 0), 0);
        const totalPassed = runs.reduce((s: number, r: any) => s + (r.passed || 0), 0);
        const totalFailed = runs.reduce((s: number, r: any) => s + (r.failed || 0), 0);
        const totalMissing = runs.reduce((s: number, r: any) => s + (r.missingHash || 0), 0);
        const scheduledRuns = runs.filter((r: any) => r.runType === "scheduled").length;
        const manualRuns = runs.filter((r: any) => r.runType === "manual").length;
        const allTampered = runs.flatMap((r: any) => {
          const ids = typeof r.tamperedIds === "string" ? JSON.parse(r.tamperedIds || "[]") : (r.tamperedIds || []);
          return ids;
        });
        const uniqueTampered = [...new Set(allTampered)];
        const passRate = totalChecked > 0 ? ((totalPassed / totalChecked) * 100).toFixed(2) : "N/A";

        return {
          period: { from: input.dateFrom || "All time", to: input.dateTo || "Present" },
          summary: { totalRuns, scheduledRuns, manualRuns, totalChecked, totalPassed, totalFailed, totalMissing, passRate: passRate + "%", uniqueTamperedCount: uniqueTampered.length, uniqueTamperedIds: uniqueTampered },
          runs: runs.map((r: any) => ({
            id: r.id, runType: r.runType, totalChecked: r.totalChecked, passed: r.passed, failed: r.failed,
            missingHash: r.missingHash, triggeredBy: r.triggeredBy, completedAt: r.completedAt,
            tamperedIds: typeof r.tamperedIds === "string" ? JSON.parse(r.tamperedIds || "[]") : (r.tamperedIds || []),
          })),
          generatedAt: new Date().toISOString(),
        };
      } catch {
        return { period: { from: "N/A", to: "N/A" }, summary: { totalRuns: 0, scheduledRuns: 0, manualRuns: 0, totalChecked: 0, totalPassed: 0, totalFailed: 0, totalMissing: 0, passRate: "N/A", uniqueTamperedCount: 0, uniqueTamperedIds: [] }, runs: [], generatedAt: new Date().toISOString() };
      }
    }),

  // ─── Feature: Template Version Diff Viewer ───────────────────────────────

  /** Compare two template versions field-by-field */
  compareTemplateVersions: protectedProcedure
    .input(z.object({
      templateId: z.number(),
      versionIdA: z.number(), // older version
      versionIdB: z.number(), // newer version
    }))
    .query(async ({ input }) => {
      const DIFF_FIELDS = [
        { key: "name", label: "Template Name" },
        { key: "description", label: "Description" },
        { key: "riskLevel", label: "Risk Level" },
        { key: "icon", label: "Icon" },
        { key: "projectName", label: "Project Name" },
        { key: "processingDescription", label: "Processing Description" },
        { key: "dataControllerName", label: "Data Controller" },
        { key: "dpoName", label: "DPO Name" },
        { key: "dpoEmail", label: "DPO Email" },
      ];

      // Fetch both versions
      const db = await getDb();
      const [versionsA, versionsB] = await Promise.all([
        db.select().from(dpiaTemplateVersions).where(and(eq(dpiaTemplateVersions.id, input.versionIdA), eq(dpiaTemplateVersions.templateId, input.templateId))).limit(1),
        db.select().from(dpiaTemplateVersions).where(and(eq(dpiaTemplateVersions.id, input.versionIdB), eq(dpiaTemplateVersions.templateId, input.templateId))).limit(1),
      ]);

      if (versionsA.length === 0 || versionsB.length === 0) {
        throw new TRPCError({ code: "NOT_FOUND", message: "One or both versions not found" });
      }

      const a = versionsA[0];
      const b = versionsB[0];

      const diffs = DIFF_FIELDS.map(f => {
        const valA = a[f.key] ?? "";
        const valB = b[f.key] ?? "";
        return {
          field: f.label,
          key: f.key,
          valueA: String(valA),
          valueB: String(valB),
          changed: String(valA) !== String(valB),
        };
      });

      return {
        versionA: { id: a.id, versionNumber: a.versionNumber, changedByName: a.changedByName, createdAt: a.createdAt, changeSummary: a.changeSummary },
        versionB: { id: b.id, versionNumber: b.versionNumber, changedByName: b.changedByName, createdAt: b.createdAt, changeSummary: b.changeSummary },
        diffs,
        totalFields: DIFF_FIELDS.length,
        changedFields: diffs.filter(d => d.changed).length,
      };
    }),

  /** Check if current user has admin role (for RBAC gating on frontend) */
  checkUserRole: protectedProcedure
    .query(async ({ ctx }) => {
      return {
        role: ctx.user.role ?? "user",
        isAdmin: ctx.user.role === "admin",
        canEditSlaConfig: ctx.user.role === "admin" || ctx.user.role === "manager",
      };
    }),

  /** Consolidated compliance audit log — aggregates integrity checks, SLA breaches, DPIA approvals, and template changes */
  getComplianceAuditLog: protectedProcedure
    .input(z.object({
      eventTypes: z.array(z.enum(["integrity_check", "sla_breach", "dpia_approval", "template_change"])).optional(),
      severity: z.enum(["critical", "high", "medium", "low", "info", "all"]).optional().default("all"),
      search: z.string().optional().default(""),
      dateFrom: z.string().optional(),
      dateTo: z.string().optional(),
      page: z.number().min(1).optional().default(1),
      pageSize: z.number().min(10).max(100).optional().default(25),
    }))
    .query(async ({ input }) => {
      const events: Array<{
        id: string;
        eventType: "integrity_check" | "sla_breach" | "dpia_approval" | "template_change";
        severity: "critical" | "high" | "medium" | "low" | "info";
        title: string;
        description: string;
        actor: string;
        timestamp: string;
        metadata: Record<string, any>;
      }> = [];

      // 1. Integrity check runs
      const db = await getDb();
      const integrityRuns = await db.select().from(integrityCheckRuns).orderBy(desc(integrityCheckRuns.completedAt)).limit(200);
      for (const run of integrityRuns) {
        const failed = run.failed ?? 0;
        const sev = failed > 5 ? "critical" : failed > 0 ? "high" : "info";
        events.push({
          id: `ic-${run.id}`,
          eventType: "integrity_check",
          severity: sev,
          title: `Evidence Integrity Check ${failed > 0 ? "— Tampering Detected" : "— All Passed"}`,
          description: `Checked ${run.totalChecked ?? 0} items: ${run.passed ?? 0} passed, ${failed} failed${run.tamperedIds ? `. Tampered IDs: ${run.tamperedIds}` : ""}`,
          actor: run.triggeredBy === "scheduled" ? "System (Scheduled)" : "Manual Trigger",
          timestamp: run.completedAt ?? new Date().toISOString(),
          metadata: { totalChecked: run.totalChecked, passed: run.passed, failed, tamperedIds: run.tamperedIds },
        });
      }

      // 2. SLA breaches (escalated alerts)
      const slaAlerts = await db.select().from(subjectAlerts)
        .where(sql`${subjectAlerts.alertLevel} = 'escalated' OR ${subjectAlerts.slaBreachedAt} IS NOT NULL`)
        .orderBy(desc(subjectAlerts.createdAt)).limit(200);
      for (const alert of slaAlerts) {
        const sev = alert.incidentCount >= 5 ? "critical" : alert.incidentCount >= 4 ? "high" : "medium";
        events.push({
          id: `sla-${alert.id}`,
          eventType: "sla_breach",
          severity: sev,
          title: `SLA Breach — ${alert.subjectName}`,
          description: `Alert for ${alert.subjectName} (${alert.incidentCount} incidents) breached SLA window. Level: ${alert.alertLevel}${alert.acknowledgedByName ? `. Acknowledged by ${alert.acknowledgedByName}` : ""}`,
          actor: alert.acknowledgedByName || "Unacknowledged",
          timestamp: alert.slaBreachedAt ?? alert.createdAt ?? new Date().toISOString(),
          metadata: { subjectName: alert.subjectName, incidentCount: alert.incidentCount, alertLevel: alert.alertLevel, acknowledged: !!alert.acknowledged },
        });
      }

      // 3. DPIA approvals
      const dpiaApprovalRows = await db.select().from(dpiaApprovals)
        .where(inArray(dpiaApprovals.status, ['approved', 'rejected']))
        .orderBy(desc(dpiaApprovals.updatedAt)).limit(200);
      for (const approval of dpiaApprovalRows) {
        const sev = approval.status === "rejected" ? "high" : "info";
        events.push({
          id: `dpia-${approval.id}`,
          eventType: "dpia_approval",
          severity: sev,
          title: `DPIA ${approval.status === "approved" ? "Approved" : "Rejected"} — ${approval.dpiaName ?? "Unknown"}`,
          description: `Stage: ${(approval.stage ?? "").replace(/_/g, " ")}. Reviewer: ${approval.reviewerName ?? "N/A"}${approval.comments ? `. Comments: ${approval.comments}` : ""}`,
          actor: approval.reviewerName ?? "Unknown",
          timestamp: approval.updatedAt ?? approval.createdAt ?? new Date().toISOString(),
          metadata: { dpiaId: approval.dpiaId, stage: approval.stage, status: approval.status, comments: approval.comments },
        });
      }

       // 4. Template version changes
      const templateVersions = await db.select().from(dpiaTemplateVersions).orderBy(desc(dpiaTemplateVersions.createdAt)).limit(200);
      for (const ver of templateVersions) {
        events.push({
          id: `tv-${ver.id}`,
          eventType: "template_change",
          severity: "info",
          title: `Template Updated — ${ver.name ?? "Unknown"}`,
          description: `Version ${ver.versionNumber} by ${ver.changedByName ?? "Unknown"}${ver.changeSummary ? `. ${ver.changeSummary}` : ""}. Risk: ${ver.riskLevel ?? "N/A"}`,
          actor: ver.changedByName ?? "Unknown",
          timestamp: ver.createdAt ?? new Date().toISOString(),
          metadata: { templateId: ver.templateId, versionNumber: ver.versionNumber, riskLevel: ver.riskLevel, changeSummary: ver.changeSummary },
        });
      }

      // Sort all events by timestamp descending
      events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      // Apply filters
      let filtered = events;

      // Event type filter
      if (input.eventTypes && input.eventTypes.length > 0) {
        filtered = filtered.filter(e => input.eventTypes!.includes(e.eventType));
      }

      // Severity filter
      if (input.severity && input.severity !== "all") {
        filtered = filtered.filter(e => e.severity === input.severity);
      }

      // Date range filter
      if (input.dateFrom) {
        const from = new Date(input.dateFrom).getTime();
        filtered = filtered.filter(e => new Date(e.timestamp).getTime() >= from);
      }
      if (input.dateTo) {
        const to = new Date(input.dateTo).getTime() + 86400000; // include full day
        filtered = filtered.filter(e => new Date(e.timestamp).getTime() <= to);
      }

      // Text search
      if (input.search && input.search.trim()) {
        const q = input.search.toLowerCase();
        filtered = filtered.filter(e =>
          e.title.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q) ||
          e.actor.toLowerCase().includes(q)
        );
      }

      // Pagination
      const total = filtered.length;
      const totalPages = Math.ceil(total / input.pageSize);
      const start = (input.page - 1) * input.pageSize;
      const paged = filtered.slice(start, start + input.pageSize);

      // Summary stats
      const stats = {
        total: events.length,
        byType: {
          integrity_check: events.filter(e => e.eventType === "integrity_check").length,
          sla_breach: events.filter(e => e.eventType === "sla_breach").length,
          dpia_approval: events.filter(e => e.eventType === "dpia_approval").length,
          template_change: events.filter(e => e.eventType === "template_change").length,
        },
        bySeverity: {
          critical: events.filter(e => e.severity === "critical").length,
          high: events.filter(e => e.severity === "high").length,
          medium: events.filter(e => e.severity === "medium").length,
          low: events.filter(e => e.severity === "low").length,
          info: events.filter(e => e.severity === "info").length,
        },
      };

      return {
        events: paged,
        pagination: { page: input.page, pageSize: input.pageSize, total, totalPages },
        stats,
      };
    }),

  // ── Compliance Digest Config ──────────────────────────────────────
  getDigestConfig: protectedProcedure.query(async () => {
    const db = await getDb();
    const rows = await db.select().from(complianceDigestConfig).limit(1);
    if (rows.length === 0) return { enabled: false, frequency: "weekly", lastSentAt: null };
    const row = rows[0];
    return { enabled: !!row.enabled, frequency: row.frequency ?? "weekly", lastSentAt: row.lastSentAt };
  }),

  saveDigestConfig: adminProcedure
    .input(z.object({
      enabled: z.boolean(),
      frequency: z.enum(["daily", "weekly"]),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      const existing = await db.select({ id: complianceDigestConfig.id }).from(complianceDigestConfig).limit(1);
      if (existing.length === 0) {
        await db.insert(complianceDigestConfig).values({
          enabled: input.enabled,
          frequency: input.frequency,
        });
      } else {
        await db.update(complianceDigestConfig)
          .set({ enabled: input.enabled, frequency: input.frequency })
          .where(eq(complianceDigestConfig.id, existing[0].id));
      }
      return { success: true };
    }),

  // ── Retention Config ──────────────────────────────────────────────
  getRetentionConfig: protectedProcedure.query(async () => {
    const db = await getDb();
    const rows = await db.select().from(complianceRetentionConfig).limit(1);
    if (rows.length === 0) return { enabled: false, retentionDays: 90, autoArchive: true, lastRunAt: null };
    const row = rows[0];
    return { enabled: !!row.enabled, retentionDays: row.retentionDays ?? 90, autoArchive: !!row.autoArchive, lastRunAt: row.lastRunAt };
  }),

  saveRetentionConfig: adminProcedure
    .input(z.object({
      enabled: z.boolean(),
      retentionDays: z.number().min(7).max(3650),
      autoArchive: z.boolean(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      const existing = await db.select({ id: complianceRetentionConfig.id }).from(complianceRetentionConfig).limit(1);
      if (existing.length === 0) {
        await db.insert(complianceRetentionConfig).values({
          enabled: input.enabled,
          retentionDays: input.retentionDays,
          autoArchive: input.autoArchive,
        });
      } else {
        await db.update(complianceRetentionConfig)
          .set({ enabled: input.enabled, retentionDays: input.retentionDays, autoArchive: input.autoArchive })
          .where(eq(complianceRetentionConfig.id, existing[0].id));
      }
      return { success: true };
    }),

  // ── Archive Viewer ────────────────────────────────────────────────
  getArchivedAuditLog: protectedProcedure
    .input(z.object({
      eventTypes: z.array(z.enum(["integrity_check", "sla_breach", "dpia_approval", "template_change"])).optional(),
      search: z.string().optional().default(""),
      page: z.number().min(1).optional().default(1),
      pageSize: z.number().min(10).max(100).optional().default(25),
    }))
    .query(async ({ input }) => {
        const db = await getDb();
      const conds: any[] = [];
      if (input.eventTypes && input.eventTypes.length > 0) {
        conds.push(inArray(complianceAuditArchive.eventType, input.eventTypes));
      }
      if (input.search && input.search.trim()) {
        const q = `%${input.search}%`;
        conds.push(sql`(${complianceAuditArchive.title} LIKE ${q} OR ${complianceAuditArchive.description} LIKE ${q} OR ${complianceAuditArchive.actor} LIKE ${q})`);
      }
      const whereClause = conds.length ? and(...conds) : undefined;
      const [countResult] = await db.select({ cnt: count() }).from(complianceAuditArchive).where(whereClause);
      const total = countResult?.cnt ?? 0;
      const totalPages = Math.ceil(total / input.pageSize);
      const offset = (input.page - 1) * input.pageSize;
      const events = await db.select().from(complianceAuditArchive)
        .where(whereClause)
        .orderBy(desc(complianceAuditArchive.eventTimestamp))
        .limit(input.pageSize).offset(offset);

      return {
        events: events.map((e: any) => ({
          id: e.id,
          originalId: e.originalId,
          eventType: e.eventType,
          severity: e.severity,
          title: e.title,
          description: e.description,
          actor: e.actor,
          timestamp: e.eventTimestamp,
          metadata: typeof e.metadata === "string" ? JSON.parse(e.metadata) : (e.metadata ?? {}),
          archivedAt: e.archivedAt,
          archivedBy: e.archivedBy,
        })),
        pagination: { page: input.page, pageSize: input.pageSize, total, totalPages },
      };
    }),

  // ── Manual Archive / Restore ──────────────────────────────────────
  archiveAuditEvent: adminProcedure
    .input(z.object({
      originalId: z.string(),
      eventType: z.string(),
      severity: z.string(),
      title: z.string(),
      description: z.string(),
      actor: z.string(),
      timestamp: z.string(),
      metadata: z.record(z.string(), z.any()).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      await db.insert(complianceAuditArchive).values({
        originalId: input.originalId,
        eventType: input.eventType,
        severity: input.severity,
        title: input.title,
        description: input.description,
        actor: input.actor,
        eventTimestamp: new Date(input.timestamp),
        metadata: JSON.stringify(input.metadata ?? {}),
        archivedBy: ctx.user.name ?? "Manual",
      });
      return { success: true };
    }),

  restoreArchivedEvent: adminProcedure
    .input(z.object({ archiveId: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      await db.delete(complianceAuditArchive).where(eq(complianceAuditArchive.id, input.archiveId));
      return { success: true };
    }),

  // ── Get Audit Event Detail ────────────────────────────────────────
  getAuditEventDetail: protectedProcedure
    .input(z.object({
      eventId: z.string(),
      eventType: z.enum(["integrity_check", "sla_breach", "dpia_approval", "template_change"]),
    }))
    .query(async ({ input }) => {
      let detail: any = null;
      let relatedItems: Array<{ label: string; path: string; type: string }> = [];

      const db = await getDb();
      if (input.eventType === "integrity_check") {
        const numId = Number(input.eventId.replace("ic-", ""));
        const rows = await db.select().from(integrityCheckRuns).where(eq(integrityCheckRuns.id, numId)).limit(1);
        if (rows.length > 0) {
          detail = rows[0];
          relatedItems.push({ label: "Evidence Analytics", path: "/evidence-analytics", type: "page" });
          if (detail.tamperedIds) {
            try {
              const ids = JSON.parse(detail.tamperedIds);
              if (Array.isArray(ids)) {
                relatedItems.push({ label: `${ids.length} tampered evidence item(s)`, path: "/evidence-analytics", type: "evidence" });
              }
            } catch {}
          }
        }
      } else if (input.eventType === "sla_breach") {
        const numId = Number(input.eventId.replace("sla-", ""));
        const rows = await db.select().from(subjectAlerts).where(eq(subjectAlerts.id, numId)).limit(1);
        if (rows.length > 0) {
          detail = rows[0];
          relatedItems.push({ label: "Subject Graph", path: "/subject-graph", type: "page" });
          relatedItems.push({ label: `Subject: ${detail.subjectName}`, path: "/subject-graph", type: "subject" });
        }
      } else if (input.eventType === "dpia_approval") {
        const db = await getDb();
        const numId = Number(input.eventId.replace("dpia-", ""));
        const rows = await db.select().from(dpiaApprovals).where(eq(dpiaApprovals.id, numId)).limit(1);
        if (rows.length > 0) {
          detail = rows[0];
          relatedItems.push({ label: "DPIA Generator", path: "/dpia-generator", type: "page" });
          if (detail.dpiaId) {
            relatedItems.push({ label: `DPIA #${detail.dpiaId}`, path: "/dpia-generator", type: "dpia" });
          }
        }
      } else if (input.eventType === "template_change") {
        const db = await getDb();
        const numId = Number(input.eventId.replace("tv-", ""));
        const rows = await db.select().from(dpiaTemplateVersions).where(eq(dpiaTemplateVersions.id, numId)).limit(1);
        if (rows.length > 0) {
          detail = rows[0];
          relatedItems.push({ label: "DPIA Generator", path: "/dpia-generator", type: "page" });
          if (detail.templateId) {
            relatedItems.push({ label: `Template #${detail.templateId}`, path: "/dpia-generator", type: "template" });
          }
        }
      }

      return { detail, relatedItems };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // Feature: Compliance Scorecard PDF Export
  // ═══════════════════════════════════════════════════════════════════════════

  /** Generate aggregated compliance scorecard data for PDF export */
  getComplianceScorecard: protectedProcedure
    .input(z.object({
      dateFrom: z.string().optional(),
      dateTo: z.string().optional(),
    }))
    .query(async ({ input }) => {
      const dateFilter = (col: string) => {
        const parts: string[] = [];
        const params: any[] = [];
        if (input.dateFrom) { parts.push(`${col} >= ?`); params.push(input.dateFrom); }
        if (input.dateTo) { parts.push(`${col} <= ?`); params.push(input.dateTo); }
        return { clause: parts.length > 0 ? " WHERE " + parts.join(" AND ") : "", params };
      };

      // SLA Performance
      const db = await getDb();
      const allAlerts = await db.select().from(subjectAlerts).orderBy(desc(subjectAlerts.createdAt)).catch(() => [] as any[]);
      const totalAlerts = allAlerts.length;
      const breachedAlerts = allAlerts.filter((a: any) => a.slaBreachedAt != null).length;
      const acknowledgedAlerts = allAlerts.filter((a: any) => a.acknowledged).length;
      const escalatedAlerts = allAlerts.filter((a: any) => a.alertLevel === "escalated").length;
      const slaComplianceRate = totalAlerts > 0 ? (((totalAlerts - breachedAlerts) / totalAlerts) * 100).toFixed(1) : "100.0";
      const bySeverity = {
        critical: allAlerts.filter((a: any) => a.incidentCount >= 5).length,
        high: allAlerts.filter((a: any) => a.incidentCount >= 4 && a.incidentCount < 5).length,
        medium: allAlerts.filter((a: any) => a.incidentCount >= 3 && a.incidentCount < 4).length,
        low: allAlerts.filter((a: any) => a.incidentCount < 3).length,
      };

      // DPIA Completion
      const dpiaApprovalRows2 = await db.select().from(dpiaApprovals).catch(() => [] as any[]);
      const totalDpias = dpiaApprovalRows2.length;
      const approvedDpias = dpiaApprovalRows2.filter((d: any) => d.status === "approved").length;
      const rejectedDpias = dpiaApprovalRows2.filter((d: any) => d.status === "rejected").length;
      const pendingDpias = dpiaApprovalRows2.filter((d: any) => d.status === "pending").length;
      const dpiaCompletionRate = totalDpias > 0 ? ((approvedDpias / totalDpias) * 100).toFixed(1) : "N/A";

      // Evidence Integrity
      const integrityRunRows = await db.select().from(integrityCheckRuns).catch(() => [] as any[]);
      const totalChecked = integrityRunRows.reduce((s: number, r: any) => s + (r.totalChecked || 0), 0);
      const totalPassed = integrityRunRows.reduce((s: number, r: any) => s + (r.passed || 0), 0);
      const totalFailed = integrityRunRows.reduce((s: number, r: any) => s + (r.failed || 0), 0);
      const integrityPassRate = totalChecked > 0 ? ((totalPassed / totalChecked) * 100).toFixed(1) : "100.0";
      const uniqueTampered = [...new Set(integrityRunRows.flatMap((r: any) => {
        try { return typeof r.tamperedIds === "string" ? JSON.parse(r.tamperedIds || "[]") : (r.tamperedIds || []); } catch { return []; }
      }))];

      // Overall score (weighted average: SLA 40%, DPIA 30%, Integrity 30%)
      const slaScore = parseFloat(slaComplianceRate) || 100;
      const dpiaScore = dpiaCompletionRate !== "N/A" ? parseFloat(dpiaCompletionRate) : 100;
      const intScore = parseFloat(integrityPassRate) || 100;
      const overallScore = ((slaScore * 0.4) + (dpiaScore * 0.3) + (intScore * 0.3)).toFixed(1);

      return {
        period: { from: input.dateFrom || "All time", to: input.dateTo || "Present" },
        sla: { totalAlerts, breachedAlerts, acknowledgedAlerts, escalatedAlerts, complianceRate: slaComplianceRate + "%", bySeverity },
        dpia: { total: totalDpias, approved: approvedDpias, rejected: rejectedDpias, pending: pendingDpias, completionRate: dpiaCompletionRate + "%" },
        integrity: { totalRuns: integrityRunRows.length, totalChecked, totalPassed, totalFailed, passRate: integrityPassRate + "%", tamperedCount: uniqueTampered.length },
        overallScore: overallScore + "%",
        generatedAt: new Date().toISOString(),
      };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // Feature: Compliance Webhook Notifications
  // ═══════════════════════════════════════════════════════════════════════════

  /** List all compliance webhook subscriptions */
  listComplianceWebhooks: protectedProcedure.query(async () => {
    const db = await getDb();
    const rows = await db.select().from(complianceWebhooks).orderBy(desc(complianceWebhooks.id));
    return rows.map((r) => ({
      ...r,
      eventTypes: typeof r.eventTypes === "string" ? JSON.parse(r.eventTypes as string) : r.eventTypes,
      enabled: !!r.enabled,
      payloadConfig: r.payloadConfig ? (typeof r.payloadConfig === "string" ? JSON.parse(r.payloadConfig as string) : r.payloadConfig) : null,
    }));
  }),

  /** Create a new compliance webhook subscription */
  createComplianceWebhook: adminProcedure
    .input(z.object({
      name: z.string().min(1).max(255),
      url: z.string().url(),
      secret: z.string().optional(),
      eventTypes: z.array(z.enum(["sla_breach", "dpia_approval", "dpia_rejection", "integrity_tamper", "escalation", "archival"])).min(1),
      payloadConfig: z.object({
        includeFields: z.array(z.string()).optional(),
        excludeFields: z.array(z.string()).optional(),
        customTemplate: z.string().optional(),
      }).optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      await db.insert(complianceWebhooks).values({
        name: input.name,
        url: input.url,
        secret: input.secret || null,
        eventTypes: input.eventTypes,
        enabled: 1,
        payloadConfig: input.payloadConfig || null,
      });
      return { success: true };
    }),

  /** Update an existing compliance webhook */
  updateComplianceWebhook: adminProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(1).max(255).optional(),
      url: z.string().url().optional(),
      secret: z.string().optional(),
      eventTypes: z.array(z.enum(["sla_breach", "dpia_approval", "dpia_rejection", "integrity_tamper", "escalation", "archival"])).min(1).optional(),
      enabled: z.boolean().optional(),
      payloadConfig: z.object({
        includeFields: z.array(z.string()).optional(),
        excludeFields: z.array(z.string()).optional(),
        customTemplate: z.string().optional(),
      }).nullish(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      const updateData: Record<string, any> = {};
      if (input.name !== undefined) updateData.name = input.name;
      if (input.url !== undefined) updateData.url = input.url;
      if (input.secret !== undefined) updateData.secret = input.secret;
      if (input.eventTypes !== undefined) updateData.eventTypes = input.eventTypes;
      if (input.enabled !== undefined) updateData.enabled = input.enabled ? 1 : 0;
      if (input.payloadConfig !== undefined) updateData.payloadConfig = input.payloadConfig || null;
      if (Object.keys(updateData).length === 0) return { success: false };
      await db.update(complianceWebhooks).set(updateData).where(eq(complianceWebhooks.id, input.id));
      return { success: true };
    }),

  /** Delete a compliance webhook subscription */
  deleteComplianceWebhook: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      await db.delete(complianceWebhooks).where(eq(complianceWebhooks.id, input.id));
      return { success: true };
    }),

  /** Test a compliance webhook by sending a test payload */
  testComplianceWebhook: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      const rows = await db.select().from(complianceWebhooks).where(eq(complianceWebhooks.id, input.id));
      if (rows.length === 0) throw new TRPCError({ code: "NOT_FOUND", message: "Webhook not found" });
      const wh = rows[0];

      const payload = JSON.stringify({
        event_type: "test",
        severity: "info",
        title: "Test Webhook Delivery",
        description: "This is a test event from TriveraCore Compliance.",
        timestamp: new Date().toISOString(),
        source: "triveracore-compliance",
      });

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "User-Agent": "TriveraCore-Compliance/1.0",
      };
      if (wh.secret) {
        const sig = crypto.createHmac("sha256", wh.secret).update(payload).digest("hex");
        headers["X-Compliance-Signature"] = `sha256=${sig}`;
      }

      let httpStatus = 0;
      let responseBody = "";
      let status = "failed";
      try {
        const res = await fetch(wh.url, { method: "POST", headers, body: payload, signal: AbortSignal.timeout(10000) });
        httpStatus = res.status;
        responseBody = (await res.text()).slice(0, 500);
        status = res.ok ? "delivered" : "failed";
      } catch (err: any) {
        responseBody = err?.message ?? "Network error";
      }

      await db.insert(complianceWebhookDeliveries).values({
        webhookId: input.id,
        eventType: "test",
        status,
        httpStatus: httpStatus || null,
        responseBody,
        payload: JSON.parse(payload),
        deliveredAt: status === "delivered" ? new Date() : null,
      });

      return { success: status === "delivered", httpStatus, responseBody };
    }),

  /** Get recent delivery history for a webhook */
  getWebhookDeliveries: protectedProcedure
    .input(z.object({ webhookId: z.number(), limit: z.number().min(1).max(100).optional().default(20) }))
    .query(async ({ input }) => {
      const db = await getDb();
      const rows = await db.select().from(complianceWebhookDeliveries)
        .where(eq(complianceWebhookDeliveries.webhookId, input.webhookId))
        .orderBy(desc(complianceWebhookDeliveries.id))
        .limit(input.limit);
      return rows;
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // Feature: Compliance Calendar View
  // ═══════════════════════════════════════════════════════════════════════════

  /** Get compliance calendar events for a given month */
  getComplianceCalendarEvents: protectedProcedure
    .input(z.object({
      year: z.number().min(2020).max(2100),
      month: z.number().min(1).max(12),
    }))
    .query(async ({ input }) => {
      const events: Array<{
        id: string;
        date: string;
        title: string;
        type: "dpia_review" | "sla_deadline" | "integrity_check" | "digest_scheduled";
        severity: "info" | "low" | "medium" | "high" | "critical";
        description: string;
        link?: string;
      }> = [];

      const monthStart = `${input.year}-${String(input.month).padStart(2, "0")}-01`;
      const nextMonth = input.month === 12 ? `${input.year + 1}-01-01` : `${input.year}-${String(input.month + 1).padStart(2, "0")}-01`;

      // 1. DPIA review dates — approvals with upcoming review dates
      try {
        const db2 = await getDb();
        const dpias = await db2.select().from(dpiaApprovals)
          .where(eq(dpiaApprovals.status, 'approved'))
          .orderBy(desc(dpiaApprovals.updatedAt)).limit(200);
        for (const d of dpias) {
          // Schedule review 90 days after approval
          const approvedDate = new Date(d.updatedAt || d.createdAt);
          const reviewDate = new Date(approvedDate.getTime() + 90 * 86400000);
          const reviewStr = reviewDate.toISOString().slice(0, 10);
          if (reviewStr >= monthStart && reviewStr < nextMonth) {
            events.push({
              id: `dpia-review-${d.id}`,
              date: reviewStr,
              title: `DPIA Review Due — ${d.dpiaName || "Unknown"}`,
              type: "dpia_review",
              severity: "medium",
              description: `90-day review for DPIA "${d.dpiaName || "Unknown"}" (Stage: ${(d.stage || "").replace(/_/g, " ")})`,
              link: "/dpia-generator",
            });
          }
        }
      } catch { /* table may not exist yet */ }

      // 2. SLA deadlines — active unacknowledged alerts with SLA config
      try {
        const db3 = await getDb();
        const configRows = await db3.select({ configJson: alertSlaConfig.configJson }).from(alertSlaConfig)
          .orderBy(desc(alertSlaConfig.id)).limit(1);
        if (configRows.length > 0) {
          const config = typeof configRows[0].configJson === "string" ? JSON.parse(configRows[0].configJson) : configRows[0].configJson;
          const activeAlerts = await db3.select().from(subjectAlerts)
            .where(eq(subjectAlerts.acknowledged, 0)).orderBy(subjectAlerts.createdAt);
          for (const alert of activeAlerts) {
            const level = alert.incidentCount >= 5 ? "critical" : alert.incidentCount >= 4 ? "high" : alert.incidentCount >= 3 ? "medium" : "low";
            const slaMinutes = config[level] || config.medium || 60;
            const deadline = new Date(new Date(alert.createdAt).getTime() + slaMinutes * 60000);
            const deadlineStr = deadline.toISOString().slice(0, 10);
            if (deadlineStr >= monthStart && deadlineStr < nextMonth) {
              events.push({
                id: `sla-deadline-${alert.id}`,
                date: deadlineStr,
                title: `SLA Deadline — ${alert.subjectName}`,
                type: "sla_deadline",
                severity: level as any,
                description: `SLA window (${slaMinutes}min) for ${alert.subjectName} (${alert.incidentCount} incidents)`,
                link: "/subject-graph",
              });
            }
          }
        }
      } catch { /* table may not exist yet */ }

      // 3. Scheduled integrity checks — daily checks
      try {
        const schedConfig = await rawQuery<any>("SELECT configJson FROM integrity_schedule_config ORDER BY id DESC LIMIT 1").catch(() => []);
        if (schedConfig.length > 0) {
          const cfg = typeof schedConfig[0].configJson === "string" ? JSON.parse(schedConfig[0].configJson) : schedConfig[0].configJson;
          if (cfg.enabled) {
            const hour = cfg.hour ?? 2;
            const minute = cfg.minute ?? 0;
            // Generate daily entries for the month
            const daysInMonth = new Date(input.year, input.month, 0).getDate();
            for (let day = 1; day <= daysInMonth; day++) {
              const dateStr = `${input.year}-${String(input.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              events.push({
                id: `integrity-${dateStr}`,
                date: dateStr,
                title: `Scheduled Integrity Check`,
                type: "integrity_check",
                severity: "info",
                description: `Daily integrity check at ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")} UTC`,
                link: "/evidence-analytics",
              });
            }
          }
        }
      } catch { /* table may not exist yet */ }

      // 4. Digest scheduled events
      try {
        const db5 = await getDb();
        const digestConfig = await db5.select().from(complianceDigestConfig).limit(1).catch(() => [] as any[]);
        if (digestConfig.length > 0 && digestConfig[0].enabled) {
          const freq = digestConfig[0].frequency || "weekly";
          const daysInMonth = new Date(input.year, input.month, 0).getDate();
          for (let day = 1; day <= daysInMonth; day++) {
            const d = new Date(input.year, input.month - 1, day);
            if (freq === "daily" || (freq === "weekly" && d.getDay() === 1)) {
              const dateStr = `${input.year}-${String(input.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              events.push({
                id: `digest-${dateStr}`,
                date: dateStr,
                title: `Compliance Digest (${freq})`,
                type: "digest_scheduled",
                severity: "info",
                description: `${freq === "daily" ? "Daily" : "Weekly"} compliance email digest scheduled`,
                link: "/compliance-audit-log",
              });
            }
          }
        }
      } catch { /* table may not exist yet */ }

      // Sort by date
      events.sort((a, b) => a.date.localeCompare(b.date));

      return {
        year: input.year,
        month: input.month,
        events,
        summary: {
          total: events.length,
          byType: {
            dpia_review: events.filter(e => e.type === "dpia_review").length,
            sla_deadline: events.filter(e => e.type === "sla_deadline").length,
            integrity_check: events.filter(e => e.type === "integrity_check").length,
            digest_scheduled: events.filter(e => e.type === "digest_scheduled").length,
          },
        },
      };
    }),

  /** Export compliance calendar events as iCal (.ics) format */
  /** Webhook Delivery Dashboard — aggregate stats */
  getWebhookDashboardStats: protectedProcedure
    .input(z.object({
      days: z.number().min(1).max(90).default(30),
    }))
    .query(async ({ input }) => {
      const db = await getDb();
      const cutoff = new Date(Date.now() - input.days * 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');

      // Overall stats
      const [totals] = await db.select({
        total: sql<number>`COUNT(*)`,
        delivered: sql<number>`SUM(CASE WHEN ${complianceWebhookDeliveries.status} = 'delivered' THEN 1 ELSE 0 END)`,
        failed: sql<number>`SUM(CASE WHEN ${complianceWebhookDeliveries.status} = 'failed' THEN 1 ELSE 0 END)`,
        pending: sql<number>`SUM(CASE WHEN ${complianceWebhookDeliveries.status} = 'pending' THEN 1 ELSE 0 END)`,
      }).from(complianceWebhookDeliveries)
        .where(sql`${complianceWebhookDeliveries.createdAt} >= ${cutoff}`)
        .catch(() => [{ total: 0, delivered: 0, failed: 0, pending: 0 }]);

      // Average latency (for delivered items with deliveredAt)
      const [latencyRow] = await db.select({
        avgLatency: sql<number>`AVG(TIMESTAMPDIFF(SECOND, ${complianceWebhookDeliveries.createdAt}, ${complianceWebhookDeliveries.deliveredAt}))`,
      }).from(complianceWebhookDeliveries)
        .where(and(
          eq(complianceWebhookDeliveries.status, 'delivered'),
          sql`${complianceWebhookDeliveries.deliveredAt} IS NOT NULL`,
          sql`${complianceWebhookDeliveries.createdAt} >= ${cutoff}`,
        ))
        .catch(() => [{ avgLatency: null }]);

      // Deliveries over time (daily buckets)
      const dailyBuckets = await db.select({
        day: sql<string>`DATE(${complianceWebhookDeliveries.createdAt})`,
        delivered: sql<number>`SUM(CASE WHEN ${complianceWebhookDeliveries.status} = 'delivered' THEN 1 ELSE 0 END)`,
        failed: sql<number>`SUM(CASE WHEN ${complianceWebhookDeliveries.status} = 'failed' THEN 1 ELSE 0 END)`,
      }).from(complianceWebhookDeliveries)
        .where(sql`${complianceWebhookDeliveries.createdAt} >= ${cutoff}`)
        .groupBy(sql`DATE(${complianceWebhookDeliveries.createdAt})`)
        .orderBy(sql`day ASC`)
        .catch(() => []);

      // Per-webhook breakdown
      const perWebhook = await db.select({
        id: complianceWebhooks.id, name: complianceWebhooks.name,
        url: complianceWebhooks.url, enabled: complianceWebhooks.enabled,
        totalDeliveries: sql<number>`COUNT(${complianceWebhookDeliveries.id})`,
        successCount: sql<number>`SUM(CASE WHEN ${complianceWebhookDeliveries.status} = 'delivered' THEN 1 ELSE 0 END)`,
        failCount: sql<number>`SUM(CASE WHEN ${complianceWebhookDeliveries.status} = 'failed' THEN 1 ELSE 0 END)`,
        avgResponseTime: sql<number>`AVG(CASE WHEN ${complianceWebhookDeliveries.status} = 'delivered' AND ${complianceWebhookDeliveries.deliveredAt} IS NOT NULL THEN TIMESTAMPDIFF(SECOND, ${complianceWebhookDeliveries.createdAt}, ${complianceWebhookDeliveries.deliveredAt}) ELSE NULL END)`,
        lastDeliveryAt: sql<Date>`MAX(${complianceWebhookDeliveries.createdAt})`,
        lastStatus: sql<string>`(SELECT status FROM compliance_webhook_deliveries WHERE webhookId = ${complianceWebhooks.id} ORDER BY createdAt DESC LIMIT 1)`,
      }).from(complianceWebhooks)
        .leftJoin(complianceWebhookDeliveries, and(
          eq(complianceWebhooks.id, complianceWebhookDeliveries.webhookId),
          sql`${complianceWebhookDeliveries.createdAt} >= ${cutoff}`
        ))
        .groupBy(complianceWebhooks.id)
        .orderBy(sql`totalDeliveries DESC`)
        .catch(() => []);

      // By event type breakdown
      const byEventType = await db.select({
        eventType: complianceWebhookDeliveries.eventType,
        total: sql<number>`COUNT(*)`,
        delivered: sql<number>`SUM(CASE WHEN ${complianceWebhookDeliveries.status} = 'delivered' THEN 1 ELSE 0 END)`,
        failed: sql<number>`SUM(CASE WHEN ${complianceWebhookDeliveries.status} = 'failed' THEN 1 ELSE 0 END)`,
      }).from(complianceWebhookDeliveries)
        .where(sql`${complianceWebhookDeliveries.createdAt} >= ${cutoff}`)
        .groupBy(complianceWebhookDeliveries.eventType)
        .orderBy(sql`total DESC`)
        .catch(() => []);

      return {
        summary: {
          total: Number(totals?.total || 0),
          delivered: Number(totals?.delivered || 0),
          failed: Number(totals?.failed || 0),
          pending: Number(totals?.pending || 0),
          successRate: totals?.total > 0 ? Math.round((Number(totals?.delivered || 0) / Number(totals?.total)) * 100) : 0,
          avgLatencySeconds: latencyRow?.avgLatency ? Math.round(Number(latencyRow.avgLatency) * 10) / 10 : null,
        },
        dailyBuckets: dailyBuckets.map((b: any) => ({
          day: b.day instanceof Date ? b.day.toISOString().slice(0, 10) : String(b.day).slice(0, 10),
          delivered: Number(b.delivered || 0),
          failed: Number(b.failed || 0),
        })),
        perWebhook: perWebhook.map((w: any) => ({
          id: w.id,
          name: w.name,
          url: w.url,
          enabled: !!w.enabled,
          totalDeliveries: Number(w.totalDeliveries || 0),
          successCount: Number(w.successCount || 0),
          failCount: Number(w.failCount || 0),
          successRate: w.totalDeliveries > 0 ? Math.round((Number(w.successCount || 0) / Number(w.totalDeliveries)) * 100) : 0,
          avgResponseTime: w.avgResponseTime ? Math.round(Number(w.avgResponseTime) * 10) / 10 : null,
          lastDeliveryAt: w.lastDeliveryAt,
          lastStatus: w.lastStatus,
        })),
        byEventType: byEventType.map((e: any) => ({
          eventType: e.eventType,
          total: Number(e.total || 0),
          delivered: Number(e.delivered || 0),
          failed: Number(e.failed || 0),
        })),
        days: input.days,
      };
    }),

  exportComplianceIcal: protectedProcedure
    .input(z.object({
      year: z.number(),
      month: z.number().min(1).max(12),
    }))
    .query(async ({ input }) => {
      // Reuse the same calendar events query logic
      const startDate = `${input.year}-${String(input.month).padStart(2, "0")}-01`;
      const endDate = input.month === 12
        ? `${input.year + 1}-01-01`
        : `${input.year}-${String(input.month + 1).padStart(2, "0")}-01`;

      const allEvents: Array<{ date: string; type: string; title: string; description?: string }> = [];

      // Compliance framework reviews
      try {
        const db5 = await getDb();
        const frameworks = await db5.select({
          id: complianceFrameworks.id, name: complianceFrameworks.name,
          nextReviewDate: complianceFrameworks.nextReviewDate,
        }).from(complianceFrameworks).where(and(
          sql`${complianceFrameworks.nextReviewDate} >= ${startDate}`,
          sql`${complianceFrameworks.nextReviewDate} < ${endDate}`,
          eq(complianceFrameworks.status, 'active')
        ));
        for (const d of frameworks) {
          if (d.nextReviewDate) {
            allEvents.push({
              date: new Date(d.nextReviewDate).toISOString().slice(0, 10),
              type: "dpia_review",
              title: `Compliance Review: ${d.name}`,
              description: `Scheduled compliance framework review for ${d.name}`,
            });
          }
        }
      } catch { /* table may not exist */ }

      // SLA breaches
      try {
        const db6 = await getDb();
        const breaches = await db6.select({
          id: subjectAlerts.id, subjectName: subjectAlerts.subjectName,
          slaBreachedAt: subjectAlerts.slaBreachedAt, alertLevel: subjectAlerts.alertLevel,
        }).from(subjectAlerts).where(and(
          sql`${subjectAlerts.slaBreachedAt} >= ${startDate}`,
          sql`${subjectAlerts.slaBreachedAt} < ${endDate}`
        ));
        for (const b of breaches) {
          allEvents.push({
            date: new Date(b.slaBreachedAt).toISOString().slice(0, 10),
            type: "sla_deadline",
            title: `SLA Breach: ${b.subjectName}`,
            description: `SLA breach for subject ${b.subjectName} (alert level: ${b.alertLevel})`,
          });
        }
      } catch { /* table may not exist */ }

      // Integrity checks
      try {
        const db7 = await getDb();
        const checks = await db7.select({
          id: integrityCheckRuns.id, completedAt: integrityCheckRuns.completedAt,
          totalChecked: integrityCheckRuns.totalChecked, passed: integrityCheckRuns.passed,
          failed: integrityCheckRuns.failed,
        }).from(integrityCheckRuns).where(and(
          sql`${integrityCheckRuns.completedAt} >= ${startDate}`,
          sql`${integrityCheckRuns.completedAt} < ${endDate}`
        ));
        for (const c of checks) {
          allEvents.push({
            date: new Date(c.completedAt).toISOString().slice(0, 10),
            type: "integrity_check",
            title: `Integrity Check: ${c.totalChecked} items (${c.failed > 0 ? c.failed + " failed" : "all passed"})`,
            description: `Evidence integrity check: ${c.totalChecked} checked, ${c.passed} passed, ${c.failed} failed`,
          });
        }
      } catch { /* table may not exist */ }

      const icalContent = generateComplianceIcal(allEvents);
      return { icalContent, eventCount: allEvents.length };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // Feature 1: Webhook Alerting Thresholds
  // ═══════════════════════════════════════════════════════════════════════════

  updateWebhookAlertThreshold: adminProcedure
    .input(z.object({
      webhookId: z.number(),
      alertThreshold: z.object({
        failureRatePercent: z.number().min(1).max(100),
        windowMinutes: z.number().min(5).max(1440),
      }).nullable(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      await db.update(complianceWebhooks).set({
        alertThreshold: input.alertThreshold ? JSON.stringify(input.alertThreshold) : null,
      } as any).where(eq(complianceWebhooks.id, input.webhookId));
      return { success: true };
    }),

  getWebhookAlertHistory: adminProcedure
    .input(z.object({ webhookId: z.number().optional(), limit: z.number().default(50) }))
    .query(async ({ input }) => {
      const db = await getDb();
      const conditions = input.webhookId
        ? eq(complianceWebhookAlerts.webhookId, input.webhookId)
        : undefined;
      const alerts = await db.select({
        id: complianceWebhookAlerts.id,
        webhookId: complianceWebhookAlerts.webhookId,
        failureRate: complianceWebhookAlerts.failureRate,
        threshold: complianceWebhookAlerts.threshold,
        windowMinutes: complianceWebhookAlerts.windowMinutes,
        totalDeliveries: complianceWebhookAlerts.totalDeliveries,
        failedDeliveries: complianceWebhookAlerts.failedDeliveries,
        acknowledged: complianceWebhookAlerts.acknowledged,
        createdAt: complianceWebhookAlerts.createdAt,
        webhookName: complianceWebhooks.name,
        webhookUrl: complianceWebhooks.url,
      })
        .from(complianceWebhookAlerts)
        .leftJoin(complianceWebhooks, eq(complianceWebhookAlerts.webhookId, complianceWebhooks.id))
        .where(conditions)
        .orderBy(desc(complianceWebhookAlerts.id))
        .limit(input.limit);
      return alerts;
    }),

  acknowledgeWebhookAlert: adminProcedure
    .input(z.object({ alertId: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      await db.update(complianceWebhookAlerts).set({ acknowledged: 1 }).where(eq(complianceWebhookAlerts.id, input.alertId));
      return { success: true };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // Feature 2: Calendar Email Reminders
  // ═══════════════════════════════════════════════════════════════════════════

  listCalendarReminders: adminProcedure
    .query(async () => {
      const db = await getDb();
      const rows = await db.select().from(complianceCalendarReminders)
        .orderBy(asc(complianceCalendarReminders.eventDate));
      return rows;
    }),

  createCalendarReminder: adminProcedure
    .input(z.object({
      eventType: z.string(),
      eventId: z.string().optional(),
      eventTitle: z.string(),
      eventDate: z.string(),
      reminderDays: z.number().min(1).max(30).default(1),
      email: z.string().email().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      const [result] = await db.insert(complianceCalendarReminders).values({
        eventType: input.eventType,
        eventId: input.eventId || null,
        eventTitle: input.eventTitle,
        eventDate: new Date(input.eventDate),
        reminderDays: input.reminderDays,
        email: input.email || null,
      });
      return { id: (result as any).insertId };
    }),

  deleteCalendarReminder: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      await db.delete(complianceCalendarReminders).where(eq(complianceCalendarReminders.id, input.id));
      return { success: true };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // Feature 3: Webhook Payload Templates (Handlebars-style)
  // ═══════════════════════════════════════════════════════════════════════════

  updateWebhookPayloadTemplate: adminProcedure
    .input(z.object({
      webhookId: z.number(),
      payloadTemplate: z.string().nullable(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      await db.update(complianceWebhooks)
        .set({ payloadConfig: input.payloadTemplate ? { customTemplate: input.payloadTemplate } : null })
        .where(eq(complianceWebhooks.id, input.webhookId));
      return { success: true };
    }),

  previewWebhookPayloadTemplate: adminProcedure
    .input(z.object({
      template: z.string(),
      sampleEvent: z.object({
        event_type: z.string().default("sla_breach"),
        severity: z.string().default("high"),
        title: z.string().default("Sample SLA Breach"),
        description: z.string().default("Subject exceeded 72-hour SLA threshold"),
        timestamp: z.string().optional(),
      }).default({ event_type: "sla_breach", severity: "high", title: "Sample SLA Breach", description: "Subject exceeded 72-hour SLA threshold" }),
    }))
    .mutation(async ({ input }) => {
      const rendered = renderPayloadTemplate(input.template, {
        ...input.sampleEvent,
        timestamp: input.sampleEvent.timestamp || new Date().toISOString(),
        metadata: {},
        source: "triveracore-compliance",
      });
      return { rendered, isValid: true };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // Feature 4: Webhook Delivery Rate Limiting
  // ═══════════════════════════════════════════════════════════════════════════

  updateWebhookRateLimit: adminProcedure
    .input(z.object({
      webhookId: z.number(),
      rateLimit: z.object({
        maxPerMinute: z.number().min(1).max(1000),
      }).nullable(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      // Store rateLimit in payloadConfig JSON field (no dedicated column)
      const current = await db.select({ payloadConfig: complianceWebhooks.payloadConfig })
        .from(complianceWebhooks).where(eq(complianceWebhooks.id, input.webhookId)).limit(1);
      const existing = current[0]?.payloadConfig ?? {};
      const merged = { ...(typeof existing === 'object' ? existing : {}), rateLimit: input.rateLimit };
      await db.update(complianceWebhooks)
        .set({ payloadConfig: merged })
        .where(eq(complianceWebhooks.id, input.webhookId));
      return { success: true };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // Feature 5: Calendar Event Notes
  // ═══════════════════════════════════════════════════════════════════════════

  listCalendarNotes: adminProcedure
    .input(z.object({ year: z.number(), month: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      const startDate = `${input.year}-${String(input.month).padStart(2, "0")}-01`;
      const endDate = input.month === 12
        ? `${input.year + 1}-01-01`
        : `${input.year}-${String(input.month + 1).padStart(2, "0")}-01`;
      const rows = await db.select().from(complianceCalendarNotes)
        .where(and(
          sql`${complianceCalendarNotes.noteDate} >= ${startDate}`,
          sql`${complianceCalendarNotes.noteDate} < ${endDate}`,
        ))
        .orderBy(asc(complianceCalendarNotes.noteDate));
      return rows;
    }),

  saveCalendarNote: adminProcedure
    .input(z.object({
      id: z.number().optional(),
      noteDate: z.string(),
      content: z.string().min(1).max(2000),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (input.id) {
        await db.update(complianceCalendarNotes)
          .set({ content: input.content, author: ctx.user?.name || "Admin" })
          .where(eq(complianceCalendarNotes.id, input.id));
        return { id: input.id };
      } else {
        const [result] = await db.insert(complianceCalendarNotes).values({
          noteDate: input.noteDate,
          content: input.content,
          author: ctx.user?.name || "Admin",
        });
        return { id: (result as any).insertId };
      }
    }),

  deleteCalendarNote: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      await db.delete(complianceCalendarNotes).where(eq(complianceCalendarNotes.id, input.id));
      return { success: true };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // Feature 6: Compliance Dashboard Summary Widget
  // ═══════════════════════════════════════════════════════════════════════════

  getComplianceSummary: adminProcedure
    .query(async () => {
      const db = await getDb();

      // Open DPIAs (pending review) — gdpr_dpias table doesn't exist in DB yet, use rawQuery with catch
      let openDpias = 0;
      try {
        const dpiaRows = await rawQuery<any>(
          "SELECT COUNT(*) as cnt FROM gdpr_dpias WHERE status IN ('draft', 'pending', 'in_review')"
        );
        openDpias = dpiaRows[0]?.cnt || 0;
      } catch { openDpias = 0; }

      // Active SLA breaches (last 30 days) — subject_sla_alerts doesn't exist in DB yet
      let slaBreaches = 0;
      try {
        const slaRows = await rawQuery<any>(
          "SELECT COUNT(*) as cnt FROM subject_sla_alerts WHERE status = 'breached' AND createdAt >= DATE_SUB(NOW(), INTERVAL 30 DAY)"
        );
        slaBreaches = slaRows[0]?.cnt || 0;
      } catch { slaBreaches = 0; }

      // Evidence integrity score (% passed in last check) — evidence_integrity_checks doesn't exist in DB yet
      let integrityScore = 100;
      try {
        const intRows = await rawQuery<any>(
          `SELECT totalChecked, passed FROM evidence_integrity_checks ORDER BY runAt DESC LIMIT 1`
        );
        if (intRows[0]?.totalChecked > 0) {
          integrityScore = Math.round((intRows[0].passed / intRows[0].totalChecked) * 100);
        }
      } catch { integrityScore = 100; }

      // Webhook health (delivery success rate last 7 days) — migrated to Drizzle
      let webhookHealth = 100;
      try {
        const whRows = await db.select({
          total: sql<number>`COUNT(*)`,
          delivered: sql<number>`SUM(CASE WHEN ${complianceWebhookDeliveries.status} = 'delivered' THEN 1 ELSE 0 END)`,
        }).from(complianceWebhookDeliveries)
          .where(sql`${complianceWebhookDeliveries.createdAt} >= DATE_SUB(NOW(), INTERVAL 7 DAY)`);
        if (whRows[0]?.total > 0) {
          webhookHealth = Math.round((Number(whRows[0].delivered) / Number(whRows[0].total)) * 100);
        }
      } catch { webhookHealth = 100; }

      // Active webhook alerts (unacknowledged) — migrated to Drizzle
      let activeAlerts = 0;
      try {
        const alertRows = await db.select({
          cnt: sql<number>`COUNT(*)`,
        }).from(complianceWebhookAlerts)
          .where(eq(complianceWebhookAlerts.acknowledged, 0));
        activeAlerts = Number(alertRows[0]?.cnt || 0);
      } catch { activeAlerts = 0; }

      // Pending reminders — migrated to Drizzle
      let pendingReminders = 0;
      try {
        const remRows = await db.select({
          cnt: sql<number>`COUNT(*)`,
        }).from(complianceCalendarReminders)
          .where(and(
            eq(complianceCalendarReminders.sent, 0),
            sql`${complianceCalendarReminders.eventDate} >= CURDATE()`,
          ));
        pendingReminders = Number(remRows[0]?.cnt || 0);
      } catch { pendingReminders = 0; }

      return {
        openDpias,
        slaBreaches,
        integrityScore,
        webhookHealth,
        activeAlerts,
        pendingReminders,
      };
    }),

  /** Manually retry a specific failed webhook delivery */
  retryWebhookDelivery: protectedProcedure
    .input(z.object({ deliveryId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin" && ctx.user.role !== "manager")
        throw new TRPCError({ code: "FORBIDDEN", message: "Admin or manager required" });

      // Get the failed delivery
      const db = await getDb();
      const rows = await db.select()
        .from(complianceWebhookDeliveries)
        .innerJoin(complianceWebhooks, eq(complianceWebhookDeliveries.webhookId, complianceWebhooks.id))
        .where(eq(complianceWebhookDeliveries.id, input.deliveryId)) as any[];
      if (!rows.length) throw new TRPCError({ code: "NOT_FOUND", message: "Delivery not found" });
      const delivery = rows[0];
      if (delivery.status === "delivered") throw new TRPCError({ code: "BAD_REQUEST", message: "Delivery already succeeded" });
      if (!delivery.enabled) throw new TRPCError({ code: "BAD_REQUEST", message: "Webhook is disabled" });

      // Re-send the payload
      const payload = delivery.payload ? (typeof delivery.payload === "string" ? delivery.payload : JSON.stringify(delivery.payload)) : "{}";
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (delivery.secret) {
        const { createHmac } = await import("crypto");
        const sig = createHmac("sha256", delivery.secret).update(payload).digest("hex");
        headers["X-Webhook-Signature"] = `sha256=${sig}`;
      }

      const start = Date.now();
      try {
        const resp = await fetch(delivery.url, { method: "POST", headers, body: payload, signal: AbortSignal.timeout(15000) });
        const latency = Date.now() - start;
        const newStatus = resp.ok ? "delivered" : "failed";
        await db.insert(complianceWebhookDeliveries).values({
          webhookId: delivery.webhookId, eventType: delivery.eventType,
          payload: payload, status: newStatus, httpStatus: resp.status,
          retryCount: (delivery.retryCount || 0) + 1, createdAt: new Date(),
        } as any);
        if (newStatus === "delivered") {
          await db.update(complianceWebhooks).set({ updatedAt: new Date() } as any)
            .where(eq(complianceWebhooks.id, delivery.webhookId));
        }
        return { success: resp.ok, httpStatus: resp.status, latencyMs: latency };
      } catch (err: any) {
        const latency = Date.now() - start;
        await db.insert(complianceWebhookDeliveries).values({
          webhookId: delivery.webhookId, eventType: delivery.eventType,
          payload: payload, status: 'failed', httpStatus: 0,
          retryCount: (delivery.retryCount || 0) + 1, createdAt: new Date(),
        } as any);
        return { success: false, httpStatus: 0, latencyMs: latency, error: err.message };
      }
    }),

  /** Export webhook deliveries as CSV or JSON */
  exportWebhookDeliveries: protectedProcedure
    .input(z.object({
      format: z.enum(["csv", "json"]),
      webhookId: z.number().optional(),
      status: z.enum(["delivered", "failed", "rate_limited"]).optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      limit: z.number().min(1).max(10000).default(5000),
    }))
    .query(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin" && ctx.user.role !== "manager")
        throw new TRPCError({ code: "FORBIDDEN", message: "Admin or manager required" });

      const db = await getDb();
      const conds: any[] = [];
      if (input.webhookId) conds.push(eq(complianceWebhookDeliveries.webhookId, input.webhookId));
      if (input.status) conds.push(eq(complianceWebhookDeliveries.status, input.status));
      if (input.startDate) conds.push(sql`${complianceWebhookDeliveries.createdAt} >= ${input.startDate}`);
      if (input.endDate) conds.push(sql`${complianceWebhookDeliveries.createdAt} <= ${input.endDate}`);
      const rows = await db.select({
        id: complianceWebhookDeliveries.id,
        webhook_id: complianceWebhookDeliveries.webhookId,
        webhook_url: complianceWebhooks.url,
        webhook_name: complianceWebhooks.name,
        event_type: complianceWebhookDeliveries.eventType,
        status: complianceWebhookDeliveries.status,
        http_status: complianceWebhookDeliveries.httpStatus,
        attempt: complianceWebhookDeliveries.retryCount,
        created_at: complianceWebhookDeliveries.createdAt,
        delivered_at: complianceWebhookDeliveries.deliveredAt,
      }).from(complianceWebhookDeliveries)
        .leftJoin(complianceWebhooks, eq(complianceWebhookDeliveries.webhookId, complianceWebhooks.id))
        .where(conds.length ? and(...conds) : undefined)
        .orderBy(desc(complianceWebhookDeliveries.createdAt))
        .limit(input.limit) as any[];

      const deliveries = (Array.isArray(rows[0]) ? rows[0] : rows).map((r: any) => ({
        id: r.id,
        webhook_id: r.webhook_id,
        webhook_name: r.webhook_name || "Unknown",
        webhook_url: r.webhook_url || "Unknown",
        event_type: r.event_type,
        status: r.status,
        http_status: r.http_status,
        latency_ms: r.latency_ms,
        attempt: r.attempt,
        created_at: r.created_at ? new Date(Number(r.created_at)).toISOString() : null,
        delivered_at: r.delivered_at ? new Date(Number(r.delivered_at)).toISOString() : null,
      }));

      if (input.format === "json") {
        return { format: "json", data: JSON.stringify(deliveries, null, 2), count: deliveries.length, filename: `webhook-deliveries-${new Date().toISOString().slice(0,10)}.json` };
      }

      // CSV
      const headers = ["id","webhook_id","webhook_name","webhook_url","event_type","status","http_status","latency_ms","attempt","created_at","delivered_at"];
      const csvRows = [headers.join(",")];
      for (const d of deliveries) {
        csvRows.push(headers.map(h => {
          const val = (d as any)[h];
          if (val === null || val === undefined) return "";
          const str = String(val);
          return str.includes(",") || str.includes('"') || str.includes("\n") ? `"${str.replace(/"/g, '""')}"` : str;
        }).join(","));
      }
      return { format: "csv", data: csvRows.join("\n"), count: deliveries.length, filename: `webhook-deliveries-${new Date().toISOString().slice(0,10)}.csv` };
    }),

  // ─── Activity Feed ─────────────────────────────────────────────────────
  getActivityFeed: protectedProcedure
    .input(z.object({
      limit: z.number().min(1).max(100).default(30),
      offset: z.number().min(0).default(0),
      types: z.array(z.enum(["cases", "razor", "compliance", "reports", "system"])).optional(),
    }).optional())
    .query(async ({ input }) => {
      const limit = input?.limit ?? 30;
      const offset = input?.offset ?? 0;
      const types = input?.types;

      const feeds: Array<{ id: string; type: string; action: string; detail: string; userName: string; userEmail: string; timestamp: string; link?: string }> = [];

      // Cases audit log
      if (!types || types.includes("cases")) {
        const db = await getDb();
        const caseRows = await db.select().from(caseAuditLog)
          .orderBy(desc(caseAuditLog.createdAt)).limit(50) as any[];
        for (const r of caseRows) {
          feeds.push({
            id: `case-${r.id}`,
            type: "cases",
            action: r.action || "Case action",
            detail: r.detail || "",
            userName: r.userName || "System",
            userEmail: r.userEmail || "",
            timestamp: r.createdAt ? new Date(r.createdAt).toISOString() : new Date().toISOString(),
            link: r.caseRef ? `/cms/cases` : undefined,
          });
        }
      }

      // Monitoring audit log (RAZOR/monitoring)
      if (!types || types.includes("razor")) {
        const dbMon = await getDb();
        const monRows = await dbMon.select().from(monitoringAuditLog)
          .orderBy(desc(monitoringAuditLog.createdAt)).limit(50) as any[];
        for (const r of monRows) {
          feeds.push({
            id: `razor-${r.id}`,
            type: "razor",
            action: r.action || "Monitoring action",
            detail: r.detail || "",
            userName: r.userName || "System",
            userEmail: r.userEmail || "",
            timestamp: r.createdAt ? new Date(r.createdAt).toISOString() : new Date().toISOString(),
            link: "/razor",
          });
        }
      }

      // Compliance events (from compliance_audit_events if exists, otherwise from timeline)
      if (!types || types.includes("compliance")) {
        try {
          const compRows = await rawQuery(
            `SELECT id, event_type, title, description, severity, created_at FROM ai_timeline_events WHERE category IN ('compliance','sla','dpia','integrity') ORDER BY created_at DESC LIMIT 50`
          ) as any[];
          for (const r of compRows) {
            feeds.push({
              id: `comp-${r.id}`,
              type: "compliance",
              action: r.event_type || r.title || "Compliance event",
              detail: r.description || r.title || "",
              userName: "Compliance System",
              userEmail: "",
              timestamp: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
              link: "/compliance-audit-log",
            });
          }
        } catch { /* table may not exist yet */ }
      }

      // Report exports
      if (!types || types.includes("reports")) {
        try {
          const dbRep = await getDb();
          const repRows = await dbRep.select().from(reportExports)
            .orderBy(desc(reportExports.createdAt)).limit(50) as any[];
          for (const r of repRows) {
            feeds.push({
              id: `report-${r.id}`,
              type: "reports",
              action: `Exported ${r.reportType || "report"}`,
              detail: r.reportTitle || "",
              userName: r.exporterName || "Unknown",
              userEmail: r.exporterEmail || "",
              timestamp: r.createdAt ? new Date(r.createdAt).toISOString() : new Date().toISOString(),
              link: "/reports",
            });
          }
        } catch { /* table may not exist yet */ }
      }

      // Sort all feeds by timestamp descending
      feeds.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      // Apply pagination
      const paginated = feeds.slice(offset, offset + limit);
      return { items: paginated, total: feeds.length, hasMore: offset + limit < feeds.length };
    }),
});

// ═══════════════════════════════════════════════════════════════════════════
// Exported: Compliance Webhook Dispatch Helper
// ═══════════════════════════════════════════════════════════════════════════

// ─── Retry backoff schedule (in minutes): 1, 5, 30, 120, 720 ────────────────
const RETRY_BACKOFF_MINUTES = [1, 5, 30, 120, 720];
const MAX_RETRIES = 5;
const CONSECUTIVE_FAILURES_DISABLE = 10;

/** Fire compliance webhooks for a given event type */
export async function dispatchComplianceWebhooks(event: {
  eventType: string;
  severity: string;
  title: string;
  description: string;
  metadata?: Record<string, any>;
}) {
  try {
    const db = await getDb();
    const webhooks = await db.select().from(complianceWebhooks)
      .where(eq(complianceWebhooks.enabled, 1)).catch(() => [] as any[]);

    for (const wh of webhooks) {
      const allowedTypes: string[] = typeof wh.eventTypes === "string" ? JSON.parse(wh.eventTypes) : (wh.eventTypes || []);
      if (!allowedTypes.includes(event.eventType)) continue;

      // Rate limiting check
      try {
        const rlConfig = typeof wh.rateLimit === "string" ? JSON.parse(wh.rateLimit) : wh.rateLimit;
        if (rlConfig?.maxPerMinute) {
          const recentCount = await db.select({ cnt: sql<number>`COUNT(*)` })
            .from(complianceWebhookDeliveries)
            .where(and(
              eq(complianceWebhookDeliveries.webhookId, wh.id),
              sql`${complianceWebhookDeliveries.createdAt} >= DATE_SUB(NOW(), INTERVAL 1 MINUTE)`
            ));
          if ((recentCount[0]?.cnt || 0) >= rlConfig.maxPerMinute) {
            // Rate limited — queue for next cycle
            await db.insert(complianceWebhookDeliveries).values({
              webhookId: wh.id, eventType: event.eventType, status: 'queued',
              payload: JSON.stringify({ event_type: event.eventType, severity: event.severity, title: event.title, description: event.description, metadata: event.metadata || {}, timestamp: new Date().toISOString(), source: "triveracore-compliance" }),
              retryCount: 0, nextRetryAt: new Date(Date.now() + 60000), maxRetries: MAX_RETRIES,
            } as any).catch(() => {});
            continue;
          }
        }
      } catch { /* ignore rate limit config errors */ }

      // Build raw payload object
      let payloadObj: Record<string, any> = {
        event_type: event.eventType,
        severity: event.severity,
        title: event.title,
        description: event.description,
        metadata: event.metadata || {},
        timestamp: new Date().toISOString(),
        source: "triveracore-compliance",
      };

      // Apply payload config if present
      try {
        const config = typeof wh.payloadConfig === "string" ? JSON.parse(wh.payloadConfig) : wh.payloadConfig;
        if (config) {
          if (config.includeFields?.length) {
            const filtered: Record<string, any> = {};
            for (const f of config.includeFields) {
              if (f in payloadObj) filtered[f] = payloadObj[f];
            }
            payloadObj = filtered;
          } else if (config.excludeFields?.length) {
            for (const f of config.excludeFields) {
              delete payloadObj[f];
            }
          }
        }
      } catch { /* ignore malformed config */ }

      // Apply payload template if present (overrides field filtering)
      let payload: string;
      try {
        const tmpl = typeof wh.payloadTemplate === "string" ? wh.payloadTemplate : null;
        if (tmpl) {
          payload = renderPayloadTemplate(tmpl, payloadObj);
        } else {
          payload = JSON.stringify(payloadObj);
        }
      } catch {
        payload = JSON.stringify(payloadObj);
      }

      const { status, httpStatus, responseBody } = await attemptWebhookDelivery(wh, payload);

      // Calculate next retry time if failed
      let nextRetryAt: Date | null = null;
      if (status === "failed") {
        const backoffMinutes = RETRY_BACKOFF_MINUTES[0] ?? 1;
        nextRetryAt = new Date(Date.now() + backoffMinutes * 60 * 1000);
      }

      await db.insert(complianceWebhookDeliveries).values({
        webhookId: wh.id, eventType: event.eventType, status, httpStatus: httpStatus || null,
        responseBody, payload, deliveredAt: status === "delivered" ? new Date() : null,
        retryCount: 0, nextRetryAt, maxRetries: MAX_RETRIES,
      } as any).catch(() => {});

      // Check consecutive failures for auto-disable
      if (status === "failed") {
        await checkAndAutoDisableWebhook(wh.id);
      }

      // Check alert threshold
      await checkWebhookAlertThreshold(wh.id);
    }
  } catch (err) {
    logger.error({ err: err }, "[Compliance Webhook] Dispatch error:");
  }
}

/** Attempt a single webhook delivery */
async function attemptWebhookDelivery(wh: any, payload: string): Promise<{ status: string; httpStatus: number; responseBody: string }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": "TriveraCore-Compliance/1.0",
  };
  if (wh.secret) {
    const sig = crypto.createHmac("sha256", wh.secret).update(payload).digest("hex");
    headers["X-Compliance-Signature"] = `sha256=${sig}`;
  }

  let httpStatus = 0;
  let responseBody = "";
  let status = "failed";
  try {
    const res = await fetch(wh.url, { method: "POST", headers, body: payload, signal: AbortSignal.timeout(10000) });
    httpStatus = res.status;
    responseBody = (await res.text()).slice(0, 500);
    status = res.ok ? "delivered" : "failed";
  } catch (err: any) {
    responseBody = err?.message ?? "Network error";
  }
  return { status, httpStatus, responseBody };
}

/** Check if a webhook has too many consecutive failures and auto-disable it */
async function checkAndAutoDisableWebhook(webhookId: number): Promise<void> {
  try {
    const db = await getDb();
    const recent = await db.select({ status: complianceWebhookDeliveries.status })
      .from(complianceWebhookDeliveries)
      .where(eq(complianceWebhookDeliveries.webhookId, webhookId))
      .orderBy(desc(complianceWebhookDeliveries.createdAt))
      .limit(CONSECUTIVE_FAILURES_DISABLE);
    if (recent.length >= CONSECUTIVE_FAILURES_DISABLE && recent.every((r: any) => r.status === "failed")) {
      await db.update(complianceWebhooks).set({ enabled: false } as any)
        .where(eq(complianceWebhooks.id, webhookId));
      logger.info(`[Compliance Webhook] Auto-disabled webhook #${webhookId} after ${CONSECUTIVE_FAILURES_DISABLE} consecutive failures`);
    }
  } catch { /* ignore */ }
}

/** Retry failed webhook deliveries — called by background job */
export async function retryFailedWebhookDeliveries(): Promise<number> {
  let retried = 0;
  try {
     const db = await getDb();
    // Find failed deliveries that are due for retry
    const pendingRetries = await db.select({
      id: complianceWebhookDeliveries.id,
      webhookId: complianceWebhookDeliveries.webhookId,
      eventType: complianceWebhookDeliveries.eventType,
      status: complianceWebhookDeliveries.status,
      payload: complianceWebhookDeliveries.payload,
      retryCount: complianceWebhookDeliveries.retryCount,
      maxRetries: complianceWebhookDeliveries.maxRetries,
      url: complianceWebhooks.url,
      secret: complianceWebhooks.secret,
    }).from(complianceWebhookDeliveries)
      .innerJoin(complianceWebhooks, eq(complianceWebhookDeliveries.webhookId, complianceWebhooks.id))
      .where(and(
        eq(complianceWebhookDeliveries.status, 'failed'),
        isNotNull(complianceWebhookDeliveries.nextRetryAt),
        sql`${complianceWebhookDeliveries.nextRetryAt} <= NOW()`,
        sql`${complianceWebhookDeliveries.retryCount} < ${complianceWebhookDeliveries.maxRetries}`,
        eq(complianceWebhooks.enabled, 1),
      ))
      .orderBy(asc(complianceWebhookDeliveries.nextRetryAt))
      .limit(50).catch(() => [] as any[]);

    for (const delivery of pendingRetries) {
      const wh = { id: delivery.webhookId, url: delivery.url, secret: delivery.secret };
      const payload = typeof delivery.payload === "string" ? delivery.payload : JSON.stringify(delivery.payload);

      const { status, httpStatus, responseBody } = await attemptWebhookDelivery(wh, payload);
      const newRetryCount = (delivery.retryCount ?? 0) + 1;

       if (status === "delivered") {
        await db.update(complianceWebhookDeliveries).set({
          status: 'delivered', httpStatus, responseBody,
          deliveredAt: new Date(), retryCount: newRetryCount, nextRetryAt: null,
        } as any).where(eq(complianceWebhookDeliveries.id, delivery.id)).catch(() => {});
      } else {
        let nextRetryAt: Date | null = null;
        if (newRetryCount < MAX_RETRIES) {
          const backoffMinutes = RETRY_BACKOFF_MINUTES[Math.min(newRetryCount, RETRY_BACKOFF_MINUTES.length - 1)];
          nextRetryAt = new Date(Date.now() + backoffMinutes * 60 * 1000);
        }
        await db.update(complianceWebhookDeliveries).set({
          retryCount: newRetryCount, httpStatus: httpStatus || null, responseBody, nextRetryAt,
        } as any).where(eq(complianceWebhookDeliveries.id, delivery.id)).catch(() => {});
        await checkAndAutoDisableWebhook(delivery.webhookId);
      }
      retried++;
    }

    if (retried > 0) {
      logger.info(`[Compliance Webhook Retry] Processed ${retried} retries`);
    }
  } catch (err) {
    logger.error({ err: err }, "[Compliance Webhook Retry] Error:");
  }
  return retried;
}

/** Generate iCal (.ics) content from compliance calendar events */
export function generateComplianceIcal(events: Array<{ date: string; type: string; title: string; description?: string }>): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TriveraCore//Compliance Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:TriveraCore Compliance Calendar",
    "X-WR-TIMEZONE:UTC",
  ];

  for (const ev of events) {
    const dateStr = ev.date.replace(/-/g, "");
    const uid = `${dateStr}-${ev.type}-${Math.random().toString(36).slice(2, 10)}@triveracore`;
    const now = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const summary = escapeIcalText(ev.title);
    const desc = escapeIcalText(ev.description || "");

    lines.push("BEGIN:VEVENT");
    lines.push(`DTSTART;VALUE=DATE:${dateStr}`);
    lines.push(`DTEND;VALUE=DATE:${dateStr}`);
    lines.push(`DTSTAMP:${now}`);
    lines.push(`UID:${uid}`);
    lines.push(`SUMMARY:${summary}`);
    if (desc) lines.push(`DESCRIPTION:${desc}`);

    // Map event types to categories
    const categoryMap: Record<string, string> = {
      dpia_review: "DPIA Review",
      sla_deadline: "SLA Deadline",
      integrity_check: "Integrity Check",
      digest_scheduled: "Digest Schedule",
    };
    lines.push(`CATEGORIES:${categoryMap[ev.type] || ev.type}`);
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

function escapeIcalText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}


// ═══════════════════════════════════════════════════════════════════════════
// Payload Template Rendering (Handlebars-style)
// ═══════════════════════════════════════════════════════════════════════════

function renderPayloadTemplate(template: string, data: Record<string, any>): string {
  // Simple Handlebars-style: {{variable}} and {{metadata.key}}
  return template.replace(/\{\{(\w+(?:\.\w+)*)\}\}/g, (_, path: string) => {
    const parts = path.split(".");
    let val: any = data;
    for (const p of parts) {
      val = val?.[p];
      if (val === undefined) return `{{${path}}}`;
    }
    return typeof val === "object" ? JSON.stringify(val) : String(val);
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// Webhook Threshold Check (called after each delivery)
// ═══════════════════════════════════════════════════════════════════════════

export async function checkWebhookAlertThreshold(webhookId: number): Promise<void> {
  try {
    const db = await getDb();
    const webhooks = await db.select().from(complianceWebhooks)
      .where(eq(complianceWebhooks.id, webhookId));
    if (!webhooks[0]?.alertThreshold) return;

    const config = typeof webhooks[0].alertThreshold === "string"
      ? JSON.parse(webhooks[0].alertThreshold)
      : webhooks[0].alertThreshold;
    if (!config?.failureRatePercent || !config?.windowMinutes) return;

    const deliveries = await db.select({
      total: sql<number>`COUNT(*)`,
      failed: sql<number>`SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END)`,
    }).from(complianceWebhookDeliveries)
      .where(and(
        eq(complianceWebhookDeliveries.webhookId, webhookId),
        sql`${complianceWebhookDeliveries.createdAt} >= DATE_SUB(NOW(), INTERVAL ${config.windowMinutes} MINUTE)`,
      ));

    const total = deliveries[0]?.total || 0;
    const failed = deliveries[0]?.failed || 0;
    if (total < 3) return; // Need minimum sample size

    const failureRate = (failed / total) * 100;
    if (failureRate >= config.failureRatePercent) {
      // Check if we already alerted recently (within the window)
      const recentAlerts = await db.select({ id: complianceWebhookAlerts.id })
        .from(complianceWebhookAlerts)
        .where(and(
          eq(complianceWebhookAlerts.webhookId, webhookId),
          sql`${complianceWebhookAlerts.createdAt} >= DATE_SUB(NOW(), INTERVAL ${config.windowMinutes} MINUTE)`,
        ));
      if (recentAlerts.length > 0) return; // Already alerted
      await db.insert(complianceWebhookAlerts).values({
        webhookId, failureRate: failureRate.toFixed(2), threshold: config.failureRatePercent.toString(),
        windowMinutes: config.windowMinutes, totalDeliveries: total, failedDeliveries: failed,
      } as any);

      // Notify owner
      try {
        const { notifyOwner } = await import("../_core/notification");
        await notifyOwner({
          title: `⚠️ Webhook Alert: ${webhooks[0].name}`,
          content: `Failure rate ${failureRate.toFixed(1)}% exceeds threshold ${config.failureRatePercent}% in ${config.windowMinutes}min window (${failed}/${total} deliveries failed)`,
        });
      } catch { /* notification optional */ }
    }
  } catch (err) {
    logger.error({ err: err }, "[Webhook Alert Threshold] Check error:");
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// Calendar Reminder Background Job
// ═══════════════════════════════════════════════════════════════════════════

export async function processCalendarReminders(): Promise<number> {
  try {
    const db = await getDb();
    // Find reminders due today
    const dueReminders = await db.select().from(complianceCalendarReminders)
      .where(and(
        eq(complianceCalendarReminders.sent, 0),
        sql`DATE_SUB(${complianceCalendarReminders.eventDate}, INTERVAL ${complianceCalendarReminders.reminderDays} DAY) <= CURDATE()`,
        sql`${complianceCalendarReminders.eventDate} >= CURDATE()`,
      ));

    let sent = 0;
    for (const reminder of dueReminders) {
      try {
        const { notifyOwner } = await import("../_core/notification");
        const daysUntil = Math.ceil((new Date(reminder.eventDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        await notifyOwner({
          title: `📅 Compliance Reminder: ${reminder.eventTitle}`,
          content: `${reminder.eventType} event "${reminder.eventTitle}" is due in ${daysUntil} day${daysUntil !== 1 ? "s" : ""} (${reminder.eventDate}).`,
        });
        await db.update(complianceCalendarReminders).set({
          sent: 1, sentAt: new Date(),
        } as any).where(eq(complianceCalendarReminders.id, reminder.id));
        sent++;
      } catch { /* skip failed reminders */ }
    }
    return sent;
  } catch (err) {
    logger.error({ err: err }, "[Calendar Reminders] Processing error:");
    return 0;
  }
}
