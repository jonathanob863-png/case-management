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
import { rawQuery, rawExecute } from "./rawDb";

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

export interface SSELogEntry {
  id: number;
  type: string;
  data: unknown;
  targetUserId: number | string;
  sentTo: number;
  timestamp: number;
}

// ── Client registry ────────────────────────────────────────────────────────

const clients = new Map<string, SSEClient>();
let idCounter = 0;

function addClient(userId: number | null, res: Response): SSEClient {
  const id = `sse_${++idCounter}_${Date.now()}`;
  const client: SSEClient = { id, userId, res, connectedAt: new Date() };
  clients.set(id, client);
  logger.info({ clientId: id, userId, total: clients.size }, "[SSE] Client connected");

  // Log connection event
  addLogEntry("_client:connected", { clientId: id, userId }, 0);

  return client;
}

function removeClient(id: string) {
  clients.delete(id);
  logger.info({ clientId: id, total: clients.size }, "[SSE] Client disconnected");

  // Log disconnection event
  addLogEntry("_client:disconnected", { clientId: id }, 0);
}

// ── Event Log (ring buffer) ───────────────────────────────────────────────

const MAX_LOG_SIZE = 500;
const eventLog: SSELogEntry[] = [];
let logIdCounter = 0;

function addLogEntry(type: string, data: unknown, sentTo: number, targetUserId?: number) {
  const entry: SSELogEntry = {
    id: ++logIdCounter,
    type,
    data,
    targetUserId: targetUserId ?? "all",
    sentTo,
    timestamp: Date.now(),
  };
  eventLog.push(entry);
  // Trim to ring buffer size
  if (eventLog.length > MAX_LOG_SIZE) {
    eventLog.splice(0, eventLog.length - MAX_LOG_SIZE);
  }
}

/** Get recent event log entries */
export function getEventLog(opts?: { limit?: number; sinceId?: number; type?: string }): SSELogEntry[] {
  let entries = eventLog;
  if (opts?.sinceId) {
    entries = entries.filter(e => e.id > opts.sinceId);
  }
  if (opts?.type) {
    entries = entries.filter(e => e.type === opts.type);
  }
  const limit = opts?.limit ?? 100;
  return entries.slice(-limit);
}

/** Get unique event types from the log */
export function getEventTypes(): string[] {
  const types = new Set(eventLog.map(e => e.type));
  return [...types].sort();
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

  // Always log the broadcast
  addLogEntry(type, data, sent, targetUserId);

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

  // Event log endpoint for admin debugging
  router.get("/api/sse/log", (req: Request, res: Response) => {
    const limit = parseInt(req.query.limit as string) || 100;
    const sinceId = parseInt(req.query.sinceId as string) || undefined;
    const type = (req.query.type as string) || undefined;
    res.json({
      entries: getEventLog({ limit, sinceId, type }),
      types: getEventTypes(),
      stats: sseStats(),
    });
  });

  // Replay last N events — re-broadcasts historical events to all connected clients
  router.post("/api/sse/replay", async (req: Request, res: Response) => {
    const { count, type, eventIds } = req.body ?? {};
    let toReplay: SSELogEntry[] = [];

    if (eventIds && Array.isArray(eventIds)) {
      // Replay specific events by ID
      const idSet = new Set(eventIds as number[]);
      toReplay = eventLog.filter(e => idSet.has(e.id));
    } else {
      // Replay last N events, optionally filtered by type
      let entries = eventLog.filter(e => !e.type.startsWith('_client:'));
      if (type) entries = entries.filter(e => e.type === type);
      const limit = Math.min(count ?? 10, 50); // Cap at 50
      toReplay = entries.slice(-limit);
    }

    let totalSent = 0;
    for (const entry of toReplay) {
      const replayData = { ...entry.data as object, _replay: true, _originalTimestamp: entry.timestamp };
      const payload = `event: ${entry.type}\ndata: ${JSON.stringify(replayData)}\n\n`;
      for (const [, client] of clients) {
        if (entry.targetUserId !== 'all' && client.userId !== entry.targetUserId) continue;
        try {
          client.res.write(payload);
          totalSent++;
        } catch { /* disconnected */ }
      }
    }

    // Log the replay action
    addLogEntry('_admin:replay', { replayed: toReplay.length, sentTo: totalSent, type: type ?? 'all' }, totalSent);

    // Persist to audit table
    try {
      await rawExecute(`CREATE TABLE IF NOT EXISTS sse_replay_audit (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT DEFAULT NULL,
        user_name VARCHAR(255) DEFAULT NULL,
        replay_count INT DEFAULT 0,
        event_type VARCHAR(100) DEFAULT 'all',
        event_ids JSON DEFAULT NULL,
        sent_to INT DEFAULT 0,
        connected_clients INT DEFAULT 0,
        created_at BIGINT DEFAULT 0
      )` as any);
      // Try to get user info from session cookie
      let userId: number | null = null;
      let userName: string | null = null;
      try {
        const { sdk } = await import('./_core/sdk.js');
        const user = await sdk.authenticateRequest(req);
        if (user) { userId = user.id; userName = user.name; }
      } catch { /* no auth context */ }
      await rawExecute(
        `INSERT INTO sse_replay_audit (user_id, user_name, replay_count, event_type, event_ids, sent_to, connected_clients, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, userName ?? 'unknown', toReplay.length, type ?? 'all', JSON.stringify(toReplay.map(e => e.id)), totalSent, clients.size, Date.now()]
      );
    } catch (auditErr: any) {
      logger.warn({ err: auditErr?.message }, '[SSE] Failed to persist replay audit');
    }

    res.json({
      replayed: toReplay.length,
      sentTo: totalSent,
      connectedClients: clients.size,
      events: toReplay.map(e => ({ id: e.id, type: e.type, timestamp: e.timestamp })),
    });
  });

  // Live SSE stream of the event log itself (meta-stream)
  router.get("/api/sse/log/stream", (req: Request, res: Response) => {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`);

    // Poll the log every 2 seconds for new entries
    let lastId = logIdCounter;
    const poll = setInterval(() => {
      const newEntries = eventLog.filter(e => e.id > lastId);
      for (const entry of newEntries) {
        try {
          res.write(`event: sse_log\ndata: ${JSON.stringify(entry)}\n\n`);
        } catch {
          clearInterval(poll);
        }
        lastId = entry.id;
      }
    }, 2000);

    const heartbeat = setInterval(() => {
      try { res.write(`: heartbeat ${Date.now()}\n\n`); } catch { clearInterval(heartbeat); }
    }, 30000);

    req.on("close", () => {
      clearInterval(poll);
      clearInterval(heartbeat);
    });
  });

  // Replay audit history
  router.get("/api/sse/replay/audit", async (_req: Request, res: Response) => {
    try {
      await rawExecute(`CREATE TABLE IF NOT EXISTS sse_replay_audit (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT DEFAULT NULL,
        user_name VARCHAR(255) DEFAULT NULL,
        replay_count INT DEFAULT 0,
        event_type VARCHAR(100) DEFAULT 'all',
        event_ids JSON DEFAULT NULL,
        sent_to INT DEFAULT 0,
        connected_clients INT DEFAULT 0,
        created_at BIGINT DEFAULT 0
      )` as any);
      const rows = await rawQuery(
        `SELECT * FROM sse_replay_audit ORDER BY created_at DESC LIMIT 50`
      ) as any[];
      res.json({ entries: rows });
    } catch (err: any) {
      res.json({ entries: [], error: err?.message });
    }
  });

  return router;
}
