import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { storagePut } from "../storage";
import { nanoid } from "nanoid";

// ─── Helpers ─────────────────────────────────────────────────────────────────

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

// ─── Router ──────────────────────────────────────────────────────────────────

export const aiTimelineRouter = router({
  /**
   * Upload a media file (video or image) to S3 and return its URL.
   */
  uploadMedia: protectedProcedure
    .input(
      z.object({
        fileName: z.string(),
        mimeType: z.string(),
        base64Data: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      const buf = Buffer.from(input.base64Data, "base64");
      const MAX_SIZE = 500 * 1024 * 1024; // 500MB
      if (buf.length > MAX_SIZE) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "File exceeds 500MB limit" });
      }
      const ext = input.fileName.split(".").pop() || "bin";
      const key = `ai-timeline/${nanoid(12)}.${ext}`;
      const { url } = await storagePut(key, buf, input.mimeType);
      return { url, key };
    }),

  /**
   * Analyze a video file using LLM vision and return timeline entries.
   */
  analyzeVideo: protectedProcedure
    .input(
      z.object({
        videoUrl: z.string().url(),
        guidance: z.string().optional(),
        persons: z
          .array(z.object({ label: z.string(), description: z.string() }))
          .optional()
          .default([]),
      })
    )
    .mutation(async ({ input }) => {
      const contextBlock = buildContextBlock(input.guidance, input.persons);

      const response = await invokeLLM({
        messages: [
          { role: "system", content: VIDEO_SYSTEM_PROMPT + contextBlock },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Analyze this CCTV video and produce a complete chronological timeline of all notable events.",
              },
              {
                type: "file_url",
                file_url: {
                  url: input.videoUrl,
                  mime_type: "video/mp4",
                },
              },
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
                    required: [
                      "timestamp",
                      "videoSeconds",
                      "cameraName",
                      "location",
                      "description",
                    ],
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
        const entries = (parsed.entries || []).sort(
          (a: any, b: any) => a.videoSeconds - b.videoSeconds
        );
        return { entries };
      } catch {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to parse LLM response as JSON" });
      }
    }),

  /**
   * Analyze bulk CCTV images using LLM vision and return timeline entries.
   * Processes in batches of 10 images.
   */
  analyzeImages: protectedProcedure
    .input(
      z.object({
        imageUrls: z.array(z.string().url()).min(1).max(200),
        guidance: z.string().optional(),
        persons: z
          .array(z.object({ label: z.string(), description: z.string() }))
          .optional()
          .default([]),
      })
    )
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
                {
                  type: "text",
                  text: `Analyze these ${batch.length} CCTV screenshots (indices ${i} to ${i + batch.length - 1}) and produce a timeline entry for each.`,
                },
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
          } catch {
            // Skip malformed batch
          }
        }
      }

      allEntries.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
      return { entries: allEntries };
    }),
});
