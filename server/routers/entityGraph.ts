/**
 * Entity Graph Analysis Router
 * Visual link analysis — nodes, edges, graphs, and evidence-grade export
 */
import { router, protectedProcedure } from "../_core/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { rawQuery, rawExecute, getRawDb } from "../rawDb";

// ─── DB Init ─────────────────────────────────────────────────────────────────
export async function ensureEntityGraphTables() {
  // Graphs (named link analysis sessions)
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS entity_graphs (
      id VARCHAR(36) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      created_by VARCHAR(255) NOT NULL,
      created_by_name VARCHAR(255),
      case_id VARCHAR(36),
      is_shared TINYINT(1) DEFAULT 0,
      node_count INT DEFAULT 0,
      edge_count INT DEFAULT 0,
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL
    )
  `);

  // Nodes (entities on the graph)
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS graph_nodes (
      id VARCHAR(36) PRIMARY KEY,
      graph_id VARCHAR(36) NOT NULL,
      label VARCHAR(255) NOT NULL,
      entity_type VARCHAR(64) NOT NULL,
      properties JSON,
      x FLOAT DEFAULT 0,
      y FLOAT DEFAULT 0,
      color VARCHAR(32),
      notes TEXT,
      created_at BIGINT NOT NULL
    )
  `);

  // Edges (relationships between nodes)
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS graph_edges (
      id VARCHAR(36) PRIMARY KEY,
      graph_id VARCHAR(36) NOT NULL,
      from_node_id VARCHAR(36) NOT NULL,
      to_node_id VARCHAR(36) NOT NULL,
      label VARCHAR(255),
      relationship_type VARCHAR(64),
      strength VARCHAR(16) DEFAULT 'medium',
      is_directed TINYINT(1) DEFAULT 1,
      notes TEXT,
      created_at BIGINT NOT NULL
    )
  `);

  // Evidence attachments on nodes
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS graph_node_evidence (
      id VARCHAR(36) PRIMARY KEY,
      node_id VARCHAR(36) NOT NULL,
      graph_id VARCHAR(36) NOT NULL,
      file_name VARCHAR(255),
      file_url TEXT,
      evidence_type VARCHAR(64),
      added_by VARCHAR(255),
      added_at BIGINT NOT NULL
    )
  `);

  console.log("[EntityGraph] Tables ready");
}

// ─── Entity Types ─────────────────────────────────────────────────────────────
export const ENTITY_TYPES = [
  { value: "person", label: "Person", color: "#3b82f6", icon: "👤" },
  { value: "organisation", label: "Organisation", color: "#8b5cf6", icon: "🏢" },
  { value: "location", label: "Location", color: "#10b981", icon: "📍" },
  { value: "phone", label: "Phone Number", color: "#f59e0b", icon: "📞" },
  { value: "email", label: "Email Address", color: "#ef4444", icon: "📧" },
  { value: "vehicle", label: "Vehicle", color: "#6366f1", icon: "🚗" },
  { value: "bank_account", label: "Bank Account", color: "#14b8a6", icon: "🏦" },
  { value: "social_media", label: "Social Media", color: "#ec4899", icon: "💬" },
  { value: "document", label: "Document", color: "#f97316", icon: "📄" },
  { value: "event", label: "Event", color: "#84cc16", icon: "📅" },
  { value: "website", label: "Website / Domain", color: "#06b6d4", icon: "🌐" },
  { value: "ip_address", label: "IP Address", color: "#a78bfa", icon: "🖥️" },
  { value: "unknown", label: "Unknown", color: "#6b7280", icon: "❓" },
];

export const RELATIONSHIP_TYPES = [
  "ASSOCIATED_WITH", "COMMUNICATES_WITH", "EMPLOYED_BY", "OWNS",
  "LOCATED_AT", "TRANSFERRED_TO", "MEMBER_OF", "RELATED_TO",
  "DIRECTED_BY", "FINANCED_BY", "ALIAS_OF", "WITNESSED_BY",
  "REPORTED_BY", "LINKED_TO",
];

// ─── Router ──────────────────────────────────────────────────────────────────
export const entityGraphRouter = router({

  // List all graphs for current user + shared graphs
  listGraphs: protectedProcedure.query(async ({ ctx }) => {
    const rows = await rawQuery<any[]>(
      `SELECT * FROM entity_graphs WHERE created_by = ? OR is_shared = 1 ORDER BY updated_at DESC`,
      [ctx.user.openId]
    );
    return rows;
  }),

  // Get a single graph with all nodes and edges
  getGraph: protectedProcedure
    .input(z.object({ graphId: z.string() }))
    .query(async ({ input }) => {
      const graphs = await rawQuery<any[]>(
        `SELECT * FROM entity_graphs WHERE id = ?`, [input.graphId]
      );
      if (!graphs.length) throw new TRPCError({ code: "NOT_FOUND", message: "Graph not found" });
      const graph = graphs[0];

      const nodes = await rawQuery<{ id: string; graph_id: string; label: string; entity_type: string; properties: string | null; x: number; y: number; color: string; notes: string | null; created_at: number }>(
        `SELECT * FROM graph_nodes WHERE graph_id = ? ORDER BY created_at ASC`, [input.graphId]
      );
      const edges = await rawQuery<{ id: string; graph_id: string; from_node_id: string; to_node_id: string; label: string | null; relationship_type: string; strength: number; notes: string | null; created_at: number }>(
        `SELECT * FROM graph_edges WHERE graph_id = ? ORDER BY created_at ASC`, [input.graphId]
      );
      const evidence = await rawQuery<{ id: string; graph_id: string; node_id: string; title: string; source_url: string | null; notes: string | null; added_by: string; added_at: number }>(
        `SELECT * FROM graph_node_evidence WHERE graph_id = ? ORDER BY added_at DESC`, [input.graphId]
      );

      return {
        ...graph,
        nodes: nodes.map(n => ({ ...n, properties: n.properties ? JSON.parse(n.properties) : {} })),
        edges,
        evidence,
      };
    }),

  // Create a new graph
  createGraph: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(255),
      description: z.string().optional(),
      caseId: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const id = require("crypto").randomUUID();
      const now = Date.now();
      await rawExecute(
        `INSERT INTO entity_graphs (id, name, description, created_by, created_by_name, case_id, is_shared, node_count, edge_count, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?)`,
        [id, input.name, input.description || null, ctx.user.openId, ctx.user.name || ctx.user.email, input.caseId || null, now, now]
      );
      return { id };
    }),

  // Update graph metadata
  updateGraph: protectedProcedure
    .input(z.object({
      graphId: z.string(),
      name: z.string().min(1).max(255).optional(),
      description: z.string().optional(),
      isShared: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const graphs = await rawQuery<{ created_by: string }>(`SELECT * FROM entity_graphs WHERE id = ?`, [input.graphId]);
      if (!graphs.length) throw new TRPCError({ code: "NOT_FOUND" });
      if (graphs[0].created_by !== ctx.user.openId) throw new TRPCError({ code: "FORBIDDEN" });

      const updates: string[] = [];
      const params: any[] = [];
      if (input.name !== undefined) { updates.push("name = ?"); params.push(input.name); }
      if (input.description !== undefined) { updates.push("description = ?"); params.push(input.description); }
      if (input.isShared !== undefined) { updates.push("is_shared = ?"); params.push(input.isShared ? 1 : 0); }
      updates.push("updated_at = ?"); params.push(Date.now());
      params.push(input.graphId);

      await rawExecute(`UPDATE entity_graphs SET ${updates.join(", ")} WHERE id = ?`, params);
      return { ok: true };
    }),

  // Delete a graph and all its nodes/edges
  deleteGraph: protectedProcedure
    .input(z.object({ graphId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const graphs = await rawQuery<{ created_by: string }>(`SELECT * FROM entity_graphs WHERE id = ?`, [input.graphId]);
      if (!graphs.length) throw new TRPCError({ code: "NOT_FOUND" });
      if (graphs[0].created_by !== ctx.user.openId) throw new TRPCError({ code: "FORBIDDEN" });

      // Transaction: cascade delete all related data atomically
      const pool = await getRawDb();
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.execute(`DELETE FROM graph_node_evidence WHERE graph_id = ?`, [input.graphId]);
        await conn.execute(`DELETE FROM graph_edges WHERE graph_id = ?`, [input.graphId]);
        await conn.execute(`DELETE FROM graph_nodes WHERE graph_id = ?`, [input.graphId]);
        await conn.execute(`DELETE FROM entity_graphs WHERE id = ?`, [input.graphId]);
        await conn.commit();
      } catch (txErr) {
        await conn.rollback();
        console.error('[EntityGraph] Delete transaction failed:', txErr);
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Failed to delete graph' });
      } finally {
        conn.release();
      }
      return { ok: true };
    }),

  // Add a node
  addNode: protectedProcedure
    .input(z.object({
      graphId: z.string(),
      label: z.string().min(1).max(255),
      entityType: z.string(),
      properties: z.record(z.string(), z.string()).optional(),
      x: z.number().optional(),
      y: z.number().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const id = require("crypto").randomUUID();
      const now = Date.now();
      const entityType = ENTITY_TYPES.find(e => e.value === input.entityType);
      await rawExecute(
        `INSERT INTO graph_nodes (id, graph_id, label, entity_type, properties, x, y, color, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, input.graphId, input.label, input.entityType,
          JSON.stringify(input.properties || {}),
          input.x || 0, input.y || 0,
          entityType?.color || "#6b7280",
          input.notes || null, now]
      );
      await rawExecute(
        `UPDATE entity_graphs SET node_count = node_count + 1, updated_at = ? WHERE id = ?`,
        [now, input.graphId]
      );
      return { id };
    }),

  // Update node position (called on drag)
  updateNodePosition: protectedProcedure
    .input(z.object({
      nodeId: z.string(),
      x: z.number(),
      y: z.number(),
    }))
    .mutation(async ({ input }) => {
      await rawExecute(
        `UPDATE graph_nodes SET x = ?, y = ? WHERE id = ?`,
        [input.x, input.y, input.nodeId]
      );
      return { ok: true };
    }),

  // Update node details
  updateNode: protectedProcedure
    .input(z.object({
      nodeId: z.string(),
      label: z.string().min(1).max(255).optional(),
      entityType: z.string().optional(),
      properties: z.record(z.string(), z.string()).optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const updates: string[] = [];
      const params: any[] = [];
      if (input.label !== undefined) { updates.push("label = ?"); params.push(input.label); }
      if (input.entityType !== undefined) {
        updates.push("entity_type = ?"); params.push(input.entityType);
        const et = ENTITY_TYPES.find(e => e.value === input.entityType);
        updates.push("color = ?"); params.push(et?.color || "#6b7280");
      }
      if (input.properties !== undefined) { updates.push("properties = ?"); params.push(JSON.stringify(input.properties)); }
      if (input.notes !== undefined) { updates.push("notes = ?"); params.push(input.notes); }
      if (!updates.length) return { ok: true };
      params.push(input.nodeId);
      await rawExecute(`UPDATE graph_nodes SET ${updates.join(", ")} WHERE id = ?`, params);
      return { ok: true };
    }),

  // Delete a node and its edges
  deleteNode: protectedProcedure
    .input(z.object({ nodeId: z.string(), graphId: z.string() }))
    .mutation(async ({ input }) => {
      await rawExecute(`DELETE FROM graph_node_evidence WHERE node_id = ?`, [input.nodeId]);
      await rawExecute(`DELETE FROM graph_edges WHERE from_node_id = ? OR to_node_id = ?`, [input.nodeId, input.nodeId]);
      await rawExecute(`DELETE FROM graph_nodes WHERE id = ?`, [input.nodeId]);
      await rawExecute(
        `UPDATE entity_graphs SET node_count = GREATEST(0, node_count - 1), updated_at = ? WHERE id = ?`,
        [Date.now(), input.graphId]
      );
      return { ok: true };
    }),

  // Add an edge
  addEdge: protectedProcedure
    .input(z.object({
      graphId: z.string(),
      fromNodeId: z.string(),
      toNodeId: z.string(),
      label: z.string().optional(),
      relationshipType: z.string().optional(),
      strength: z.enum(["weak", "medium", "strong"]).optional(),
      isDirected: z.boolean().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const id = require("crypto").randomUUID();
      const now = Date.now();
      await rawExecute(
        `INSERT INTO graph_edges (id, graph_id, from_node_id, to_node_id, label, relationship_type, strength, is_directed, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, input.graphId, input.fromNodeId, input.toNodeId,
          input.label || input.relationshipType || null,
          input.relationshipType || null,
          input.strength || "medium",
          input.isDirected !== false ? 1 : 0,
          input.notes || null, now]
      );
      await rawExecute(
        `UPDATE entity_graphs SET edge_count = edge_count + 1, updated_at = ? WHERE id = ?`,
        [now, input.graphId]
      );
      return { id };
    }),

  // Delete an edge
  deleteEdge: protectedProcedure
    .input(z.object({ edgeId: z.string(), graphId: z.string() }))
    .mutation(async ({ input }) => {
      await rawExecute(`DELETE FROM graph_edges WHERE id = ?`, [input.edgeId]);
      await rawExecute(
        `UPDATE entity_graphs SET edge_count = GREATEST(0, edge_count - 1), updated_at = ? WHERE id = ?`,
        [Date.now(), input.graphId]
      );
      return { ok: true };
    }),

  // Get entity type definitions
  getEntityTypes: protectedProcedure.query(() => ENTITY_TYPES),
  getRelationshipTypes: protectedProcedure.query(() => RELATIONSHIP_TYPES),

  // ─── Auto-detect relationships from case/entity data ─────────────────────
  suggestRelationships: protectedProcedure
    .input(z.object({ graphId: z.string() }))
    .query(async ({ input, ctx }) => {
      const tid = ctx.user?.tenantId ?? 1;
      // Get all nodes in this graph
      const nodes = await rawQuery(
        `SELECT id, label, entity_type, properties FROM graph_nodes WHERE graph_id = ?`,
        [input.graphId]
      ) as any[];
      // Get existing edges to avoid duplicates
      const edges = await rawQuery(
        `SELECT from_node_id, to_node_id FROM graph_edges WHERE graph_id = ?`,
        [input.graphId]
      ) as any[];
      const existingPairs = new Set(edges.map((e: any) => `${e.from_node_id}:${e.to_node_id}`));

      const suggestions: Array<{ fromId: string; toId: string; fromLabel: string; toLabel: string; relType: string; confidence: number; reason: string }> = [];

      // Cross-reference nodes with subject_entities table
      const personNodes = nodes.filter((n: any) => n.entity_type === 'person');
      const orgNodes = nodes.filter((n: any) => n.entity_type === 'organisation');

      for (const pNode of personNodes) {
        // Check if this person appears in subject_entities with linked cases
        const entities = await rawQuery(
          `SELECT * FROM subject_entities WHERE LOWER(name) LIKE LOWER(?) AND tenantId = ? LIMIT 5`,
          [`%${pNode.label}%`, tid]
        ) as any[];
        for (const entity of entities) {
          // If entity has linked case refs, suggest links to other nodes from same cases
          if (entity.linkedCaseRefs) {
            const caseRefs = entity.linkedCaseRefs.split(',').map((r: string) => r.trim());
            for (const otherNode of nodes) {
              if (otherNode.id === pNode.id) continue;
              if (existingPairs.has(`${pNode.id}:${otherNode.id}`)) continue;
              // Check if other node's label appears in same cases
              const caseMatches = await rawQuery(
                `SELECT COUNT(*) as cnt FROM cases WHERE caseRef IN (${caseRefs.map(() => '?').join(',')}) AND (title LIKE ? OR notes LIKE ?)`,
                [...caseRefs, `%${otherNode.label}%`, `%${otherNode.label}%`]
              ) as any[];
              if (caseMatches[0]?.cnt > 0) {
                suggestions.push({
                  fromId: pNode.id, toId: otherNode.id,
                  fromLabel: pNode.label, toLabel: otherNode.label,
                  relType: 'ASSOCIATED_WITH', confidence: 0.7,
                  reason: `Both appear in ${caseMatches[0].cnt} shared case(s)`
                });
              }
            }
          }
          // If entity has employer info, suggest EMPLOYED_BY
          if (entity.employer) {
            for (const oNode of orgNodes) {
              if (existingPairs.has(`${pNode.id}:${oNode.id}`)) continue;
              if (oNode.label.toLowerCase().includes(entity.employer.toLowerCase()) ||
                  entity.employer.toLowerCase().includes(oNode.label.toLowerCase())) {
                suggestions.push({
                  fromId: pNode.id, toId: oNode.id,
                  fromLabel: pNode.label, toLabel: oNode.label,
                  relType: 'EMPLOYED_BY', confidence: 0.85,
                  reason: `Entity register shows ${pNode.label} employed by ${entity.employer}`
                });
              }
            }
          }
        }
      }

      // Same-label matching across different entity types
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i] as any;
          const b = nodes[j] as any;
          if (existingPairs.has(`${a.id}:${b.id}`) || existingPairs.has(`${b.id}:${a.id}`)) continue;
          // Location matching
          if (a.entity_type === 'person' && b.entity_type === 'location') {
            const locEntities = await rawQuery(
              `SELECT COUNT(*) as cnt FROM subject_entities WHERE LOWER(name) LIKE LOWER(?) AND LOWER(nationality) LIKE LOWER(?)`,
              [`%${a.label}%`, `%${b.label}%`]
            ) as any[];
            if (locEntities[0]?.cnt > 0) {
              suggestions.push({
                fromId: a.id, toId: b.id,
                fromLabel: a.label, toLabel: b.label,
                relType: 'LOCATED_AT', confidence: 0.6,
                reason: `Entity register links ${a.label} to ${b.label}`
              });
            }
          }
        }
      }

      return suggestions.sort((a, b) => b.confidence - a.confidence).slice(0, 20);
    }),

  // ─── Import entities from case/entity register ─────────────────────────────
  importFromCase: protectedProcedure
    .input(z.object({ graphId: z.string(), caseRef: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const tid = ctx.user?.tenantId ?? 1;
      const caseRows = await rawQuery(
        `SELECT * FROM cases WHERE caseRef = ? AND tenantId = ? LIMIT 1`,
        [input.caseRef, tid]
      ) as any[];
      if (!caseRows.length) throw new TRPCError({ code: 'NOT_FOUND', message: 'Case not found' });
      const c = caseRows[0];
      const now = Date.now();
      const nodesAdded: string[] = [];

      // Add case subject as a node
      const subjectId = crypto.randomUUID();
      await rawExecute(
        `INSERT INTO graph_nodes (id, graph_id, label, entity_type, properties, x, y, notes, created_at)
         VALUES (?, ?, ?, 'person', ?, ?, ?, ?, ?)`,
        [subjectId, input.graphId, c.title?.split(' \u2014 ')[1] || c.title, JSON.stringify({ caseRef: c.caseRef, region: c.region }), 0, 0, `Imported from case ${c.caseRef}`, now]
      );
      nodesAdded.push(subjectId);

      // Add analyst as a node
      if (c.analyst) {
        const analystId = crypto.randomUUID();
        await rawExecute(
          `INSERT INTO graph_nodes (id, graph_id, label, entity_type, properties, x, y, notes, created_at)
           VALUES (?, ?, ?, 'person', ?, ?, ?, ?, ?)`,
          [analystId, input.graphId, c.analyst, JSON.stringify({ role: 'analyst', region: c.region }), 200, 0, 'Case analyst', now]
        );
        nodesAdded.push(analystId);
        // Add edge
        await rawExecute(
          `INSERT INTO graph_edges (id, graph_id, from_node_id, to_node_id, label, relationship_type, strength, is_directed, created_at)
           VALUES (?, ?, ?, ?, 'Investigated by', 'REPORTED_BY', 'strong', 1, ?)`,
          [crypto.randomUUID(), input.graphId, subjectId, analystId, now]
        );
      }

      // Check for linked entities in subject_entities
      const linked = await rawQuery(
        `SELECT * FROM subject_entities WHERE linkedCaseRefs LIKE ? AND tenantId = ?`,
        [`%${c.caseRef}%`, tid]
      ) as any[];
      for (const ent of linked) {
        const entNodeId = crypto.randomUUID();
        const entType = ent.entityType?.toLowerCase() === 'organisation' ? 'organisation' : 'person';
        await rawExecute(
          `INSERT INTO graph_nodes (id, graph_id, label, entity_type, properties, x, y, notes, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [entNodeId, input.graphId, ent.name, entType, JSON.stringify({ entityRef: ent.entityRef, riskRating: ent.riskRating }), Math.random() * 400 - 200, Math.random() * 400 - 200, ent.summary || '', now]
        );
        nodesAdded.push(entNodeId);
        await rawExecute(
          `INSERT INTO graph_edges (id, graph_id, from_node_id, to_node_id, label, relationship_type, strength, is_directed, created_at)
           VALUES (?, ?, ?, ?, 'Linked entity', 'ASSOCIATED_WITH', 'medium', 0, ?)`,
          [crypto.randomUUID(), input.graphId, subjectId, entNodeId, now]
        );
      }

      // Update graph counts
      await rawExecute(
        `UPDATE entity_graphs SET node_count = node_count + ?, edge_count = edge_count + ?, updated_at = ? WHERE id = ?`,
        [nodesAdded.length, Math.max(0, nodesAdded.length - 1), now, input.graphId]
      );

      return { nodesAdded: nodesAdded.length, edgesAdded: Math.max(0, nodesAdded.length - 1) };
    }),

  // Save full graph layout (bulk node position update)
  saveLayout: protectedProcedure
    .input(z.object({
      graphId: z.string(),
      positions: z.array(z.object({ id: z.string(), x: z.number(), y: z.number() })),
    }))
    .mutation(async ({ input }) => {
      for (const pos of input.positions) {
        await rawExecute(`UPDATE graph_nodes SET x = ?, y = ? WHERE id = ?`, [pos.x, pos.y, pos.id]);
      }
      await rawExecute(`UPDATE entity_graphs SET updated_at = ? WHERE id = ?`, [Date.now(), input.graphId]);
      return { ok: true };
    }),
});
