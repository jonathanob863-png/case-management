/**
 * storage.ts — portable S3-compatible file storage helper
 *
 * Self-hosted (AWS S3 / MinIO / Cloudflare R2):
 *   Required: AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, S3_BUCKET_NAME
 *   Optional: AWS_REGION (default: us-east-1), S3_ENDPOINT (for non-AWS S3-compatible stores)
 *
 * MinIO example:
 *   S3_ENDPOINT=http://localhost:9000
 *   AWS_ACCESS_KEY_ID=minioadmin
 *   AWS_SECRET_ACCESS_KEY=minioadmin
 *   S3_BUCKET_NAME=my-bucket
 *   AWS_REGION=us-east-1
 *
 * Cloudflare R2 example:
 *   S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
 *   AWS_ACCESS_KEY_ID=<r2-access-key>
 *   AWS_SECRET_ACCESS_KEY=<r2-secret-key>
 *   S3_BUCKET_NAME=my-bucket
 *   AWS_REGION=auto
 */

// ─── Helpers ──────────────────────────────────────────────────────────────────

function s3Configured(): boolean {
  return !!(
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY &&
    process.env.S3_BUCKET_NAME
  );
}

function normalizeKey(relKey: string): string {
  return relKey.replace(/^\/+/, "");
}

function requireS3Config(): void {
  if (!s3Configured()) {
    throw new Error(
      "File storage is not configured. " +
        "Set AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, S3_BUCKET_NAME, and optionally " +
        "AWS_REGION (default: us-east-1) and S3_ENDPOINT (for MinIO/R2/other S3-compatible stores)."
    );
  }
}

// ─── S3 implementation ────────────────────────────────────────────────────────

async function s3Put(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType: string
): Promise<{ key: string; url: string }> {
  requireS3Config();
  const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
  const bucket = process.env.S3_BUCKET_NAME!;
  const region = process.env.AWS_REGION ?? "us-east-1";
  const endpoint = process.env.S3_ENDPOINT;
  const client = new S3Client({
    region,
    ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
  });
  const key = normalizeKey(relKey);
  const body = typeof data === "string" ? Buffer.from(data) : data;
  await client.send(
    new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType })
  );
  const baseUrl = endpoint
    ? `${endpoint.replace(/\/+$/, "")}/${bucket}`
    : `https://${bucket}.s3.${region}.amazonaws.com`;
  return { key, url: `${baseUrl}/${key}` };
}

async function s3Get(
  relKey: string,
  expiresIn: number
): Promise<{ key: string; url: string }> {
  requireS3Config();
  const { S3Client, GetObjectCommand } = await import("@aws-sdk/client-s3");
  const { getSignedUrl } = await import("@aws-sdk/s3-request-presigner");
  const bucket = process.env.S3_BUCKET_NAME!;
  const region = process.env.AWS_REGION ?? "us-east-1";
  const endpoint = process.env.S3_ENDPOINT;
  const client = new S3Client({
    region,
    ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
  });
  const key = normalizeKey(relKey);
  const url = await getSignedUrl(
    client,
    new GetObjectCommand({ Bucket: bucket, Key: key }),
    { expiresIn }
  );
  return { key, url };
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Upload bytes to S3-compatible storage.
 * Throws if AWS credentials are not configured.
 */
export async function storagePut(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream"
): Promise<{ key: string; url: string }> {
  return s3Put(relKey, data, contentType);
}

/**
 * Get a presigned download URL for a stored file.
 * Throws if AWS credentials are not configured.
 */
export async function storageGet(
  relKey: string,
  expiresIn = 3600
): Promise<{ key: string; url: string }> {
  return s3Get(relKey, expiresIn);
}
