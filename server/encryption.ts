/**
 * AES-256-GCM Field-Level Encryption Utility
 *
 * Provides encrypt/decrypt functions for sensitive PII fields.
 * Uses AES-256-GCM (authenticated encryption) with random IV per encryption.
 *
 * The encryption key is sourced from the PII_ENCRYPTION_KEY environment variable.
 * This is a 64-char hex string (32 bytes = 256 bits).
 *
 * Format: iv:authTag:ciphertext (all hex-encoded)
 *
 * This module is platform-agnostic — works on any Node.js runtime (Manus, AWS, GCP, Azure, bare metal).
 */

import crypto from "crypto";
import { logger } from "./logger";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 16; // 128-bit IV
const AUTH_TAG_LENGTH = 16; // 128-bit auth tag
const SEPARATOR = ":";

function getEncryptionKey(): Buffer {
  const keyHex = process.env.PII_ENCRYPTION_KEY;
  if (!keyHex) {
    throw new Error(
      "PII_ENCRYPTION_KEY environment variable is not set. " +
      "Generate one with: node -e \"logger.info(require('crypto').randomBytes(32).toString('hex'))\""
    );
  }
  if (keyHex.length !== 64) {
    throw new Error(
      "PII_ENCRYPTION_KEY must be a 64-character hex string (32 bytes). " +
      "Current length: " + keyHex.length
    );
  }
  return Buffer.from(keyHex, "hex");
}

/**
 * Encrypt a plaintext string using AES-256-GCM.
 * Returns null if input is null/undefined/empty.
 * Returns the encrypted string in format: iv:authTag:ciphertext
 */
export function encryptField(plaintext: string | null | undefined): string | null {
  if (!plaintext) return null;

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(plaintext, "utf8", "hex");
  encrypted += cipher.final("hex");

  const authTag = cipher.getAuthTag();

  return [
    iv.toString("hex"),
    authTag.toString("hex"),
    encrypted,
  ].join(SEPARATOR);
}

/**
 * Decrypt an AES-256-GCM encrypted string.
 * Returns null if input is null/undefined/empty.
 * Returns the original plaintext string.
 */
export function decryptField(encryptedText: string | null | undefined): string | null {
  if (!encryptedText) return null;

  // If the text doesn't look encrypted (no separator), return as-is (legacy unencrypted data)
  if (!encryptedText.includes(SEPARATOR)) {
    return encryptedText;
  }

  const parts = encryptedText.split(SEPARATOR);
  if (parts.length !== 3) {
    // Not in expected format — return as-is (legacy data)
    return encryptedText;
  }

  try {
    const key = getEncryptionKey();
    const iv = Buffer.from(parts[0], "hex");
    const authTag = Buffer.from(parts[1], "hex");
    const ciphertext = parts[2];

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(ciphertext, "hex", "utf8");
    decrypted += decipher.final("utf8");

    return decrypted;
  } catch (err) {
    // If decryption fails (wrong key, corrupted data), return as-is
    logger.error({ err }, "[Encryption] Decryption failed, returning raw value:");
    return encryptedText;
  }
}

/**
 * Encrypt multiple fields in an object. Only encrypts specified field names.
 * Returns a new object with encrypted values.
 */
export function encryptFields<T extends Record<string, any>>(
  obj: T,
  fieldNames: (keyof T)[]
): T {
  const result = { ...obj };
  for (const field of fieldNames) {
    if (result[field] && typeof result[field] === "string") {
      (result as any)[field] = encryptField(result[field] as string);
    }
  }
  return result;
}

/**
 * Decrypt multiple fields in an object. Only decrypts specified field names.
 * Returns a new object with decrypted values.
 */
export function decryptFields<T extends Record<string, any>>(
  obj: T,
  fieldNames: (keyof T)[]
): T {
  const result = { ...obj };
  for (const field of fieldNames) {
    if (result[field] && typeof result[field] === "string") {
      (result as any)[field] = decryptField(result[field] as string);
    }
  }
  return result;
}

/**
 * Check if PII_ENCRYPTION_KEY is configured.
 * Returns true if the key is set and valid.
 */
export function isEncryptionConfigured(): boolean {
  const keyHex = process.env.PII_ENCRYPTION_KEY;
  return !!keyHex && keyHex.length === 64;
}

/**
 * Generate a new encryption key (for initial setup).
 * Returns a 64-character hex string.
 */
export function generateEncryptionKey(): string {
  return crypto.randomBytes(32).toString("hex");
}
