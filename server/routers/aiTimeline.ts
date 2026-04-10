import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { storagePut } from "../storage";
import { rawQuery, rawExecute } from "../rawDb";
import { nanoid } from "nanoid";
import crypto from "crypto";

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
  await rawExecute(
    `INSERT INTO evidence_chain_audit (evidenceChainId, action, actorId, actorName, details)
     VALUES (?, ?, ?, ?, ?)`,
    [evidenceChainId, action, actorId, actorName, details ?? null]
  );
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

        const result = await rawExecute(
          `INSERT INTO evidence_chain
           (caseId, caseRef, sourceType, entryIndex, timestamp, cameraName, location,
            description, annotation, fileUrl, fileKey, sha256Hash, classification,
            gdprConsent, gdprLawfulBasis, gdprRegion, retentionDays, retentionExpiresAt,
            registeredById, registeredByName)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            input.caseId ?? null, input.caseRef ?? null,
            entry.sourceType, entry.entryIndex ?? null,
            entry.timestamp, entry.cameraName ?? null, entry.location ?? null,
            entry.description, entry.annotation ?? null,
            entry.fileUrl ?? null, entry.fileKey ?? null,
            hash, input.classification,
            input.gdprConsent ? 1 : 0,
            input.gdprLawfulBasis ?? null, input.gdprRegion ?? null,
            input.retentionDays, retentionExpires,
            ctx.user.openId, ctx.user.name ?? "Unknown",
          ]
        );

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
      const conditions = ["deletedAt IS NULL"];
      const params: any[] = [];
      if (input.caseId) { conditions.push("caseId = ?"); params.push(input.caseId); }
      if (input.status) { conditions.push("status = ?"); params.push(input.status); }
      const where = conditions.join(" AND ");

      const rows = await rawQuery<any>(
        `SELECT * FROM evidence_chain WHERE ${where} ORDER BY createdAt DESC LIMIT ? OFFSET ?`,
        [...params, input.limit, input.offset]
      );
      const [countRow] = await rawQuery<any>(
        `SELECT COUNT(*) as total FROM evidence_chain WHERE ${where}`,
        params
      );

      // Log access
      for (const row of rows) {
        await auditLog(row.id, "accessed", ctx.user.openId, ctx.user.name ?? "Unknown", "Listed in evidence chain view");
      }

      return { items: rows, total: countRow?.total ?? 0 };
    }),

  /** Get evidence chain audit trail */
  getEvidenceAudit: protectedProcedure
    .input(z.object({ evidenceChainId: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery<any>(
        `SELECT * FROM evidence_chain_audit WHERE evidenceChainId = ? ORDER BY createdAt DESC LIMIT 200`,
        [input.evidenceChainId]
      );
      return rows;
    }),

  /** Verify evidence integrity by re-computing hash */
  verifyEvidence: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const [row] = await rawQuery<any>(
        `SELECT * FROM evidence_chain WHERE id = ? AND deletedAt IS NULL`,
        [input.id]
      );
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
      await rawExecute(
        "UPDATE evidence_chain SET deletedAt = NOW(), status = 'deleted' WHERE id = ?",
        [input.id]
      );
      await auditLog(input.id, "deleted", ctx.user.openId, ctx.user.name ?? "Unknown", input.reason);
      return { success: true };
    }),

  /** Get evidence chain stats */
  evidenceStats: protectedProcedure
    .input(z.object({ caseId: z.number().optional() }))
    .query(async ({ input }) => {
      const caseFilter = input.caseId ? "AND caseId = ?" : "";
      const params = input.caseId ? [input.caseId] : [];

      const [total] = await rawQuery<any>(
        `SELECT COUNT(*) as cnt FROM evidence_chain WHERE deletedAt IS NULL ${caseFilter}`, params
      );
      const statuses = await rawQuery<any>(
        `SELECT status, COUNT(*) as cnt FROM evidence_chain WHERE deletedAt IS NULL ${caseFilter} GROUP BY status`, params
      );
      const sources = await rawQuery<any>(
        `SELECT sourceType, COUNT(*) as cnt FROM evidence_chain WHERE deletedAt IS NULL ${caseFilter} GROUP BY sourceType`, params
      );
      const [retention] = await rawQuery<any>(
        `SELECT COUNT(*) as cnt FROM evidence_chain WHERE deletedAt IS NULL AND retentionExpiresAt < NOW() ${caseFilter}`, params
      );

      return {
        totalItems: total?.cnt ?? 0,
        byStatus: statuses ?? [],
        bySource: sources ?? [],
        retentionExpired: retention?.cnt ?? 0,
      };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // FEATURE 2: Facial Recognition Tagging (GDPR-compliant)
  // ═══════════════════════════════════════════════════════════════════════════

  /** Check biometric consent status for current user */
  checkBiometricConsent: protectedProcedure
    .input(z.object({ consentType: z.enum(["facial_recognition", "biometric_categorization", "emotion_recognition"]).default("facial_recognition") }))
    .query(async ({ ctx, input }) => {
      const [row] = await rawQuery<any>(
        `SELECT * FROM biometric_consent WHERE userId = ? AND consentType = ?`,
        [ctx.user.openId, input.consentType]
      );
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

      await rawExecute(
        `INSERT INTO biometric_consent (userId, userName, consentType, consentGiven, lawfulBasis, region, purpose, dpiaReference, dpiaCompleted)
         VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE consentGiven = 1, lawfulBasis = VALUES(lawfulBasis), region = VALUES(region),
           purpose = VALUES(purpose), dpiaReference = VALUES(dpiaReference), withdrawnAt = NULL, updatedAt = NOW()`,
        [
          ctx.user.openId, ctx.user.name ?? "Unknown", input.consentType,
          input.lawfulBasis, input.region, input.purpose,
          input.dpiaReference ?? null, requiresDpia && input.dpiaReference ? 1 : 0,
        ]
      );

      return { success: true, requiresDpia, consentType: input.consentType };
    }),

  /** Withdraw biometric consent (GDPR Art. 7(3) — right to withdraw at any time) */
  withdrawBiometricConsent: protectedProcedure
    .input(z.object({
      consentType: z.enum(["facial_recognition", "biometric_categorization", "emotion_recognition"]),
    }))
    .mutation(async ({ ctx, input }) => {
      await rawExecute(
        `UPDATE biometric_consent SET consentGiven = 0, withdrawnAt = NOW(), updatedAt = NOW()
         WHERE userId = ? AND consentType = ?`,
        [ctx.user.openId, input.consentType]
      );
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
      const [consent] = await rawQuery<any>(
        `SELECT * FROM biometric_consent WHERE userId = ? AND consentType = 'facial_recognition' AND consentGiven = 1 AND withdrawnAt IS NULL`,
        [ctx.user.openId]
      );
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
      timelineA: z.string(), // JSON stringified
      timelineB: z.string(), // JSON stringified
      patterns: z.string().optional(), // JSON stringified
    }))
    .mutation(async ({ ctx, input }) => {
      const result = await rawExecute(
        `INSERT INTO timeline_comparisons (name, description, timelineAJson, timelineBJson, patternsJson, createdById, createdByName)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [input.name, input.description ?? null, input.timelineA, input.timelineB, input.patterns ?? null, ctx.user.openId, ctx.user.name ?? "Unknown"]
      );
      return { success: true, id: (result as any).insertId };
    }),

  /** List saved timeline comparisons */
  listComparisons: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(100).default(50) }))
    .query(async ({ ctx, input }) => {
      const rows = await rawQuery<any>(
        `SELECT id, name, description, createdById, createdByName, createdAt FROM timeline_comparisons
         WHERE createdById = ? ORDER BY createdAt DESC LIMIT ?`,
        [ctx.user.openId, input.limit]
      );
      return rows;
    }),

  /** Load a saved comparison */
  loadComparison: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const [row] = await rawQuery<any>(
        `SELECT * FROM timeline_comparisons WHERE id = ?`,
        [input.id]
      );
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

  /** Purge expired evidence (retention enforcement) */
  purgeExpiredEvidence: protectedProcedure
    .mutation(async ({ ctx }) => {
      const expired = await rawQuery<any>(
        `SELECT id FROM evidence_chain WHERE status = 'active' AND retentionExpiresAt < NOW() AND deletedAt IS NULL`
      );
      let purged = 0;
      for (const row of expired) {
        await rawExecute(
          "UPDATE evidence_chain SET status = 'purged', deletedAt = NOW() WHERE id = ?",
          [row.id]
        );
        await auditLog(row.id, "purged", ctx.user.openId, ctx.user.name ?? "Unknown", "Retention period expired — automatic purge");
        purged++;
      }
      return { purged };
    }),
});
