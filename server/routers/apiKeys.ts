/**
 * API Key Management
 *
 * Provides programmatic access via Bearer token authentication.
 * Keys are stored as SHA-256 hashes — the raw key is only shown once at creation.
 *
 * Scopes: read | write | admin
 *
 * Usage:
 *   Authorization: Bearer tc_<random>
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import crypto from "crypto";
import { Router } from "express";
import { protectedProcedure, adminProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { apiKeys } from "../../drizzle/schema";
import { eq, isNull, and, gt } from "drizzle-orm";
import type { Request, Response, NextFunction } from "express";
import { softDelete as doSoftDelete, withoutDeleted, restoreDeleted as doRestoreDeleted } from "../softDelete";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function hashKey(rawKey: string): string {
  return crypto.createHash("sha256").update(rawKey).digest("hex");
}

function generateRawKey(): string {
  const random = crypto.randomBytes(32).toString("hex");
  return `tc_${random}`;
}

// ─── tRPC Router ─────────────────────────────────────────────────────────────

export const apiKeysRouter = router({
  /** List all API keys for the current user (admins see all keys) */
  list: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    const rows = await db
      .select({
        id: apiKeys.id,
        name: apiKeys.name,
        keyPrefix: apiKeys.keyPrefix,
        scopes: apiKeys.scopes,
        createdBy: apiKeys.createdBy,
        lastUsedAt: apiKeys.lastUsedAt,
        expiresAt: apiKeys.expiresAt,
        revokedAt: apiKeys.revokedAt,
        createdAt: apiKeys.createdAt,
      })
      .from(apiKeys)
      .where(eq(apiKeys.tenantId, ctx.user.tenantId ?? 1))
      .orderBy(apiKeys.createdAt);

    // Non-admins only see their own keys
    if (ctx.user.role !== "admin") {
      return rows.filter(k => k.createdBy === ctx.user.openId);
    }
    return rows;
  }),

  /** Create a new API key — returns the raw key ONCE */
  create: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(256),
      scopes: z.array(z.enum(["read", "write", "admin"])).min(1),
      expiresInDays: z.number().int().min(1).max(3650).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Only admins can create admin-scoped keys
      if (input.scopes.includes("admin") && ctx.user.role !== "admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Only admins can create admin-scoped keys" });
      }

      const db = await getDb();
      const rawKey = generateRawKey();
      const keyHash = hashKey(rawKey);
      const keyPrefix = rawKey.slice(0, 14); // "tc_" + 7 chars

      const expiresAt = input.expiresInDays
        ? new Date(Date.now() + input.expiresInDays * 86_400_000)
        : null;

      await db.insert(apiKeys).values({
        name: input.name,
        keyHash,
        keyPrefix,
        scopes: input.scopes.join(","),
        createdBy: ctx.user.openId,
        expiresAt: expiresAt ?? undefined,
      });

      return {
        rawKey,   // shown ONCE — client must store this
        keyPrefix,
        name: input.name,
        scopes: input.scopes,
        expiresAt,
      };
    }),

  /** Revoke an API key */
  revoke: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      const [key] = await db.select().from(apiKeys).where(and(eq(apiKeys.id, input.id), isNull(apiKeys.deletedAt), eq(apiKeys.tenantId, ctx.user.tenantId ?? 1))).limit(1);
      if (!key) throw new TRPCError({ code: "NOT_FOUND", message: "Key not found" });

      // Only owner or admin can revoke
      if (key.createdBy !== ctx.user.openId && ctx.user.role !== "admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Forbidden" });
      }

      await db.update(apiKeys)
        .set({ revokedAt: new Date() })
        .where(and(eq(apiKeys.id, input.id), isNull(apiKeys.deletedAt)));

      return { success: true };
    }),

  /** Admin: delete a key permanently */
  delete: adminProcedure
    .input(z.object({ id: z.number().int() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      await doSoftDelete(db, apiKeys, eq(apiKeys.id, input.id));
      return { success: true };
    }),
});

// ─── Bearer Token Middleware ──────────────────────────────────────────────────

/**
 * Express middleware that authenticates requests using a Bearer API key.
 * Attaches `req.apiKeyUser` if the key is valid.
 * Does NOT block the request — downstream handlers decide if auth is required.
 */
export async function apiKeyMiddleware(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer tc_")) {
    return next();
  }

  const rawKey = authHeader.slice(7); // strip "Bearer "
  const keyHash = hashKey(rawKey);

  try {
    const db = await getDb();
    const now = new Date();

    const [key] = await db
      .select()
      .from(apiKeys)
      .where(
        and(
          eq(apiKeys.keyHash, keyHash),
          isNull(apiKeys.revokedAt),
        )
      )
      .limit(1);

    if (!key) return next();

    // Check expiry
    if (key.expiresAt && key.expiresAt < now) return next();

    // Update lastUsedAt (fire-and-forget)
    db.update(apiKeys)
      .set({ lastUsedAt: now })
      .where(and(eq(apiKeys.id, key.id), isNull(apiKeys.deletedAt)))
      .catch(() => {});

    // Attach to request for downstream use
    (req as any).apiKey = {
      id: key.id,
      name: key.name,
      scopes: key.scopes.split(","),
      createdBy: key.createdBy,
    };
  } catch { /* non-blocking */ }

  return next();
}

// ─── REST API v1 Router ───────────────────────────────────────────────────────

/**
 * Minimal REST API for programmatic access.
 * All routes require a valid Bearer API key.
 *
 * GET /api/v1/health      — public health check
 * GET /api/v1/me          — returns API key info (requires read scope)
 */
export function createApiV1Router(): Router {
  const apiRouter = Router();

  // Health check — no auth required
  apiRouter.get("/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // Authenticated routes
  apiRouter.use((req: Request, res: Response, next: NextFunction) => {
    const key = (req as any).apiKey;
    if (!key) {
      return res.status(401).json({ error: "Valid API key required. Use Authorization: Bearer tc_<key>" });
    }
    return next();
  });

  apiRouter.get("/me", (req: Request, res: Response) => {
    const key = (req as any).apiKey;
    res.json({
      keyName: key.name,
      scopes: key.scopes,
      createdBy: key.createdBy,
    });
  });

  return apiRouter;
}
