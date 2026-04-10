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

  // ═══════════════════════════════════════════════════════════════════════════
  // FEATURE: Evidence Chain Analytics Dashboard
  // ═══════════════════════════════════════════════════════════════════════════

  /** Get evidence analytics — aggregated stats for the analytics dashboard */
  getEvidenceAnalytics: protectedProcedure
    .query(async () => {
      // Total evidence by status
      const statusCounts = await rawQuery<any>(
        `SELECT status, COUNT(*) as count FROM evidence_chain WHERE deletedAt IS NULL GROUP BY status`
      );

      // By classification
      const classificationCounts = await rawQuery<any>(
        `SELECT classification, COUNT(*) as count FROM evidence_chain WHERE deletedAt IS NULL GROUP BY classification`
      );

      // By category
      const categoryCounts = await rawQuery<any>(
        `SELECT category, COUNT(*) as count FROM evidence_chain WHERE deletedAt IS NULL GROUP BY category`
      );

      // By lawful basis
      const lawfulBasisCounts = await rawQuery<any>(
        `SELECT gdprLawfulBasis, COUNT(*) as count FROM evidence_chain WHERE deletedAt IS NULL AND gdprLawfulBasis IS NOT NULL GROUP BY gdprLawfulBasis`
      );

      // Registrations over time (last 30 days)
      const registrationsOverTime = await rawQuery<any>(
        `SELECT DATE(createdAt) as date, COUNT(*) as count FROM evidence_chain WHERE deletedAt IS NULL AND createdAt >= DATE_SUB(NOW(), INTERVAL 30 DAY) GROUP BY DATE(createdAt) ORDER BY date`
      );

      // Retention compliance
      const retentionStats = await rawQuery<any>(
        `SELECT 
          SUM(CASE WHEN retentionExpiresAt IS NOT NULL AND retentionExpiresAt < NOW() AND status = 'active' THEN 1 ELSE 0 END) as expired,
          SUM(CASE WHEN retentionExpiresAt IS NOT NULL AND retentionExpiresAt BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 7 DAY) AND status = 'active' THEN 1 ELSE 0 END) as expiringSoon,
          SUM(CASE WHEN retentionExpiresAt IS NOT NULL AND retentionExpiresAt > DATE_ADD(NOW(), INTERVAL 7 DAY) AND status = 'active' THEN 1 ELSE 0 END) as compliant,
          SUM(CASE WHEN retentionExpiresAt IS NULL AND status = 'active' THEN 1 ELSE 0 END) as noRetention,
          COUNT(*) as total
        FROM evidence_chain WHERE deletedAt IS NULL`
      );

      // Integrity verification stats
      const integrityStats = await rawQuery<any>(
        `SELECT 
          SUM(CASE WHEN action = 'verified' AND details LIKE '%Integrity verified%' THEN 1 ELSE 0 END) as passed,
          SUM(CASE WHEN action = 'verified' AND details LIKE '%TAMPERED%' THEN 1 ELSE 0 END) as failed,
          COUNT(DISTINCT evidenceChainId) as totalChecked
        FROM evidence_chain_audit WHERE action = 'verified'`
      );

      // Recent audit activity
      const recentAudit = await rawQuery<any>(
        `SELECT action, actorName, details, createdAt FROM evidence_chain_audit ORDER BY createdAt DESC LIMIT 20`
      );

      // Items approaching retention deadline
      const approachingRetention = await rawQuery<any>(
        `SELECT id, title, classification, category, retentionExpiresAt, registeredByName
         FROM evidence_chain
         WHERE status = 'active' AND deletedAt IS NULL AND retentionExpiresAt IS NOT NULL
           AND retentionExpiresAt BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 30 DAY)
         ORDER BY retentionExpiresAt ASC LIMIT 50`
      );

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
      const consents = await rawQuery<any>(
        `SELECT * FROM biometric_consent WHERE consentGiven = 1 AND withdrawnAt IS NULL ORDER BY createdAt DESC`
      );

      // Gather evidence with GDPR metadata
      const evidenceItems = await rawQuery<any>(
        `SELECT classification, category, gdprLawfulBasis, gdprRegion, retentionDays, COUNT(*) as count
         FROM evidence_chain WHERE deletedAt IS NULL AND gdprLawfulBasis IS NOT NULL
         GROUP BY classification, category, gdprLawfulBasis, gdprRegion, retentionDays`
      );

      // Gather audit activity summary
      const auditSummary = await rawQuery<any>(
        `SELECT action, COUNT(*) as count FROM evidence_chain_audit GROUP BY action`
      );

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
      const rows = await rawQuery<any>(
        `SELECT id, name, description, createdByName, createdAt FROM timeline_comparisons WHERE name LIKE 'DPIA:%' ORDER BY createdAt DESC LIMIT 50`
      );
      return rows;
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
      // Get all timeline comparisons with patterns
      let compQuery = `SELECT id, name, description, timelineAJson, timelineBJson, patternsJson, createdAt FROM timeline_comparisons WHERE patternsJson IS NOT NULL`;
      const params: any[] = [];
      if (input.dateFrom) {
        compQuery += ` AND createdAt >= ?`;
        params.push(input.dateFrom);
      }
      if (input.dateTo) {
        compQuery += ` AND createdAt <= ?`;
        params.push(input.dateTo);
      }
      compQuery += ` ORDER BY createdAt DESC LIMIT 100`;
      const comparisons = await rawQuery<any>(compQuery, params);

      // Get evidence items with descriptions
      let evQuery = `SELECT id, title, description, category, classification, registeredByName, createdAt FROM evidence_chain WHERE deletedAt IS NULL`;
      const evParams: any[] = [];
      if (input.dateFrom) {
        evQuery += ` AND createdAt >= ?`;
        evParams.push(input.dateFrom);
      }
      if (input.dateTo) {
        evQuery += ` AND createdAt <= ?`;
        evParams.push(input.dateTo);
      }
      evQuery += ` ORDER BY createdAt DESC LIMIT 200`;
      const evidence = await rawQuery<any>(evQuery, evParams);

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
              description: `Evidence: ${ev.title}`,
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
      const comparisons = await rawQuery<any>(
        `SELECT name, patternsJson FROM timeline_comparisons WHERE patternsJson IS NOT NULL ORDER BY createdAt DESC LIMIT 50`
      );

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
