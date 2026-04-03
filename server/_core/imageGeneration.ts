/**
 * Image Generation — Self-hosted via OpenAI Images API
 *
 * Set OPENAI_API_KEY (and optionally OPENAI_API_URL for a custom endpoint)
 * in your .env to enable image generation.
 *
 * Supports both generation (prompt only) and editing (prompt + originalImages).
 * Generated images are uploaded to S3 and a CDN URL is returned.
 */
import { storagePut } from "server/storage";
import { ENV } from "./env";

export type GenerateImageOptions = {
  prompt: string;
  originalImages?: Array<{
    url?: string;
    b64Json?: string;
    mimeType?: string;
  }>;
};

export type GenerateImageResponse = {
  url?: string;
};

/**
 * Generate or edit an image using the OpenAI Images API.
 *
 * - Generation: provide only `prompt`
 * - Editing:    provide `prompt` + `originalImages`
 *
 * Returns a CDN URL for the resulting image (uploaded to S3).
 */
export async function generateImage(
  options: GenerateImageOptions
): Promise<GenerateImageResponse> {
  const apiKey = ENV.openaiApiKey;
  if (!apiKey) {
    throw new Error(
      "Image generation unavailable: set OPENAI_API_KEY in your environment"
    );
  }

  const baseUrl = (ENV.openaiApiUrl || "https://api.openai.com/v1").replace(/\/$/, "");

  // ── Editing mode (image + prompt) ──────────────────────────────────────────────────────
  if (options.originalImages && options.originalImages.length > 0) {
    const firstImage = options.originalImages[0];
    let imageBuffer: Buffer;

    if (firstImage.b64Json) {
      imageBuffer = Buffer.from(firstImage.b64Json, "base64");
    } else if (firstImage.url) {
      const imgRes = await fetch(firstImage.url);
      if (!imgRes.ok) throw new Error(`Failed to fetch source image: ${imgRes.status}`);
      imageBuffer = Buffer.from(await imgRes.arrayBuffer());
    } else {
      throw new Error("originalImages entry must have either url or b64Json");
    }

    const formData = new FormData();
    const mimeType = firstImage.mimeType || "image/png";
    formData.append("model", "dall-e-2");
    formData.append("prompt", options.prompt);
    formData.append(
      "image",
      new Blob([new Uint8Array(imageBuffer)], { type: mimeType }),
      "image.png"
    );
    formData.append("response_format", "b64_json");
    formData.append("n", "1");

    const editRes = await fetch(`${baseUrl}/images/edits`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: formData,
    });

    if (!editRes.ok) {
      const detail = await editRes.text().catch(() => "");
      throw new Error(`OpenAI image edit failed (${editRes.status}): ${detail}`);
    }

    const editPayload = (await editRes.json()) as {
      data?: Array<{ b64_json?: string }>;
    };
    const b64 = editPayload.data?.[0]?.b64_json;
    if (!b64) throw new Error("OpenAI image edit returned no image data");

    const resultBuffer = Buffer.from(b64, "base64");
    const key = `generated-images/${Date.now()}-edit.png`;
    const { url } = await storagePut(key, resultBuffer, "image/png");
    return { url };
  }

  // ── Generation mode (prompt only) ──────────────────────────────────────────────────
  const genRes = await fetch(`${baseUrl}/images/generations`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "dall-e-3",
      prompt: options.prompt,
      n: 1,
      size: "1024x1024",
      response_format: "b64_json",
    }),
  });

  if (!genRes.ok) {
    const detail = await genRes.text().catch(() => "");
    throw new Error(`OpenAI image generation failed (${genRes.status}): ${detail}`);
  }

  const genPayload = (await genRes.json()) as {
    data?: Array<{ b64_json?: string }>;
  };
  const b64 = genPayload.data?.[0]?.b64_json;
  if (!b64) throw new Error("OpenAI image generation returned no image data");

  const resultBuffer = Buffer.from(b64, "base64");
  const key = `generated-images/${Date.now()}-gen.png`;
  const { url } = await storagePut(key, resultBuffer, "image/png");
  return { url };
}
