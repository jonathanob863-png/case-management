/**
 * SSE Event Bus — lightweight server-sent events for real-time updates.
 *
 * Usage:
 *   Server: import { sseBroadcast } from "./sseEventBus";
 *           sseBroadcast("case:updated", { caseId: 42, status: "closed" });
 *
 *   Client: const es = new EventSource("/api/sse");
 *           es.addEventListener("case:updated", (e) => { ... });
 */

import { Request, Response, Router } from "express";
import { logger } from "./logger";

// ── Types ──────────────────────────────────────────────────────────────────

export interface SSEClient {
  id: string;
  userId: number | null;
  res: Response;
  connectedAt: Date;
}

export type SSEEvent = {
  type: string;
  data: unknown;
  /** If set, only send to clients with this userId */
  targetUserId?: number;
};

// ── Client registry ────────────────────────────────────────────────────────

const clients = new Map<string, SSEClient>();
let idCounter = 0;

function addClient(userId: number | null, res: Response): SSEClient {
  const id = `sse_${++idCounter}_${Date.now()}`;
  const client: SSEClient = { id, userId, res, connectedAt: new Date() };
  clients.set(id, client);
  logger.info({ clientId: id, userId, total: clients.size }, "[SSE] Client connected");
  return client;
}

function removeClient(id: string) {
  clients.delete(id);
  logger.info({ clientId: id, total: clients.size }, "[SSE] Client disconnected");
}

// ── Broadcast ──────────────────────────────────────────────────────────────

/**
 * Broadcast an event to all connected SSE clients (or targeted user).
 */
export function sseBroadcast(type: string, data: unknown, targetUserId?: number) {
  const payload = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  let sent = 0;

  for (const [, client] of clients) {
    // If targeted, only send to matching user
    if (targetUserId !== undefined && client.userId !== targetUserId) continue;
    try {
      client.res.write(payload);
      sent++;
    } catch {
      // Client probably disconnected — will be cleaned up on close
    }
  }

  if (sent > 0) {
    logger.debug({ type, sent, targeted: targetUserId ?? "all" }, "[SSE] Broadcast");
  }
}

/** Get current connection stats */
export function sseStats() {
  const userIds = new Set<number>();
  for (const [, c] of clients) {
    if (c.userId) userIds.add(c.userId);
  }
  return {
    totalConnections: clients.size,
    uniqueUsers: userIds.size,
    oldestConnection: clients.size > 0
      ? Math.min(...[...clients.values()].map(c => c.connectedAt.getTime()))
      : null,
  };
}

// ── Express router ─────────────────────────────────────────────────────────

export function createSSERouter() {
  const router = Router();

  router.get("/api/sse", (req: Request, res: Response) => {
    // Extract userId from session cookie (same as tRPC context)
    const userId = (req as any).userId ?? null;

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no", // Disable nginx buffering
    });

    // Send initial connection event
    res.write(`event: connected\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`);

    const client = addClient(userId, res);

    // Heartbeat every 30s to keep connection alive
    const heartbeat = setInterval(() => {
      try {
        res.write(`: heartbeat ${Date.now()}\n\n`);
      } catch {
        clearInterval(heartbeat);
      }
    }, 30000);

    req.on("close", () => {
      clearInterval(heartbeat);
      removeClient(client.id);
    });
  });

  // Stats endpoint for admin monitoring
  router.get("/api/sse/stats", (_req: Request, res: Response) => {
    res.json(sseStats());
  });

  return router;
}
