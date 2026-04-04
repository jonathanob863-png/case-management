import { describe, it, expect, beforeAll } from "vitest";
import { encryptField, decryptField, encryptFields, decryptFields, isEncryptionConfigured } from "./encryption";

describe("AES-256-GCM Field Encryption", () => {
  beforeAll(() => {
    // Ensure PII_ENCRYPTION_KEY is set
    if (!process.env.PII_ENCRYPTION_KEY) {
      process.env.PII_ENCRYPTION_KEY = "08483e8ae27ace3ee39b5f454f81d7814935993aaba5ab1a494b3eceea2a064f";
    }
  });

  it("should confirm encryption is configured", () => {
    expect(isEncryptionConfigured()).toBe(true);
  });

  it("should encrypt and decrypt a string correctly", () => {
    const plaintext = "123 Executive Drive, London, SW1A 1AA";
    const encrypted = encryptField(plaintext);

    expect(encrypted).not.toBeNull();
    expect(encrypted).not.toBe(plaintext);
    expect(encrypted!.split(":").length).toBe(3); // iv:authTag:ciphertext

    const decrypted = decryptField(encrypted);
    expect(decrypted).toBe(plaintext);
  });

  it("should produce different ciphertexts for the same plaintext (random IV)", () => {
    const plaintext = "+44 7700 900123";
    const encrypted1 = encryptField(plaintext);
    const encrypted2 = encryptField(plaintext);

    expect(encrypted1).not.toBe(encrypted2); // Different IVs
    expect(decryptField(encrypted1)).toBe(plaintext);
    expect(decryptField(encrypted2)).toBe(plaintext);
  });

  it("should return null for null/undefined/empty inputs", () => {
    expect(encryptField(null)).toBeNull();
    expect(encryptField(undefined)).toBeNull();
    expect(encryptField("")).toBeNull();
    expect(decryptField(null)).toBeNull();
    expect(decryptField(undefined)).toBeNull();
    expect(decryptField("")).toBeNull();
  });

  it("should return legacy unencrypted data as-is", () => {
    const legacyData = "Plain text without encryption markers";
    expect(decryptField(legacyData)).toBe(legacyData);
  });

  it("should encrypt/decrypt multiple fields in an object", () => {
    const exec = {
      id: 1,
      fullName: "John Smith",
      homeAddress: "10 Downing Street, London",
      personalPhone: "+44 7700 900456",
      title: "CEO",
    };

    const encrypted = encryptFields(exec, ["homeAddress", "personalPhone"]);

    expect(encrypted.id).toBe(1);
    expect(encrypted.fullName).toBe("John Smith");
    expect(encrypted.title).toBe("CEO");
    expect(encrypted.homeAddress).not.toBe(exec.homeAddress);
    expect(encrypted.personalPhone).not.toBe(exec.personalPhone);

    const decrypted = decryptFields(encrypted, ["homeAddress", "personalPhone"]);
    expect(decrypted.homeAddress).toBe(exec.homeAddress);
    expect(decrypted.personalPhone).toBe(exec.personalPhone);
  });

  it("should handle unicode and special characters", () => {
    const plaintext = "Straße der Einheit 42, München 🇩🇪";
    const encrypted = encryptField(plaintext);
    const decrypted = decryptField(encrypted);
    expect(decrypted).toBe(plaintext);
  });
});
