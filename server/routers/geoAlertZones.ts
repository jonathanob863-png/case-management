/**
 * Geospatial Alert Zones — tRPC Router
 * CRUD for alert zones + event history + manual evaluation
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import { evaluateGeoEvent, type GeoEvent } from "../services/geoAlertZones";

const geoPointSchema = z.object({ lat: z.number(), lng: z.number() });

const geometrySchema = z.union([
  // Circle
  z.object({ center: geoPointSchema, radiusKm: z.number().positive() }),
  // Rectangle
  z.object({ northEast: geoPointSchema, southWest: geoPointSchema }),
  // Polygon
  z.object({ points: z.array(geoPointSchema).min(3) }),
]);

export const geoAlertZonesRouter = router({
  /** List all alert zones */
  listZones: protectedProcedure.query(async () => {
    const rows = await rawQuery(
      "SELECT * FROM geo_alert_zones ORDER BY created_at DESC"
    ) as any[];
    return rows.map(formatZone);
  }),

  /** Create a new alert zone */
  createZone: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(256),
      description: z.string().max(2000).optional(),
      zoneType: z.enum(["circle", "rectangle", "polygon"]),
      geometry: geometrySchema,
      layerTypes: z.array(z.string()).optional(),
      severityThreshold: z.enum(["any", "low", "medium", "high", "critical"]).default("medium"),
      magnitudeMin: z.number().min(0).default(0),
      notifyOwner: z.boolean().default(true),
    }))
    .mutation(async ({ input }) => {
      const result = await rawExecute(
        `INSERT INTO geo_alert_zones (name, description, zone_type, geometry, layer_types, severity_threshold, magnitude_min, notify_owner, enabled)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          input.name,
          input.description ?? null,
          input.zoneType,
          JSON.stringify(input.geometry),
          input.layerTypes ? JSON.stringify(input.layerTypes) : null,
          input.severityThreshold,
          input.magnitudeMin,
          input.notifyOwner ? 1 : 0,
        ]
      );
      return { id: result.insertId, success: true };
    }),

  /** Update an existing zone */
  updateZone: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(1).max(256).optional(),
      description: z.string().max(2000).optional(),
      zoneType: z.enum(["circle", "rectangle", "polygon"]).optional(),
      geometry: geometrySchema.optional(),
      layerTypes: z.array(z.string()).nullable().optional(),
      severityThreshold: z.enum(["any", "low", "medium", "high", "critical"]).optional(),
      magnitudeMin: z.number().min(0).optional(),
      notifyOwner: z.boolean().optional(),
      enabled: z.boolean().optional(),
    }))
    .mutation(async ({ input }) => {
      const sets: string[] = [];
      const params: any[] = [];
      if (input.name !== undefined) { sets.push("name = ?"); params.push(input.name); }
      if (input.description !== undefined) { sets.push("description = ?"); params.push(input.description); }
      if (input.zoneType !== undefined) { sets.push("zone_type = ?"); params.push(input.zoneType); }
      if (input.geometry !== undefined) { sets.push("geometry = ?"); params.push(JSON.stringify(input.geometry)); }
      if (input.layerTypes !== undefined) { sets.push("layer_types = ?"); params.push(input.layerTypes ? JSON.stringify(input.layerTypes) : null); }
      if (input.severityThreshold !== undefined) { sets.push("severity_threshold = ?"); params.push(input.severityThreshold); }
      if (input.magnitudeMin !== undefined) { sets.push("magnitude_min = ?"); params.push(input.magnitudeMin); }
      if (input.notifyOwner !== undefined) { sets.push("notify_owner = ?"); params.push(input.notifyOwner ? 1 : 0); }
      if (input.enabled !== undefined) { sets.push("enabled = ?"); params.push(input.enabled ? 1 : 0); }
      if (sets.length === 0) throw new TRPCError({ code: "BAD_REQUEST", message: "No fields to update" });
      params.push(input.id);
      await rawExecute(`UPDATE geo_alert_zones SET ${sets.join(", ")} WHERE id = ?`, params);
      return { success: true };
    }),

  /** Delete an alert zone */
  deleteZone: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute("DELETE FROM geo_alert_events WHERE zone_id = ?", [input.id]);
      await rawExecute("DELETE FROM geo_alert_zones WHERE id = ?", [input.id]);
      return { success: true };
    }),

  /** Toggle zone enabled/disabled */
  toggleZone: protectedProcedure
    .input(z.object({ id: z.number(), enabled: z.boolean() }))
    .mutation(async ({ input }) => {
      await rawExecute("UPDATE geo_alert_zones SET enabled = ? WHERE id = ?", [input.enabled ? 1 : 0, input.id]);
      return { success: true };
    }),

  /** Get alert events for a zone */
  getZoneEvents: protectedProcedure
    .input(z.object({
      zoneId: z.number().optional(),
      limit: z.number().min(1).max(200).default(50),
    }))
    .query(async ({ input }) => {
      let sql = "SELECT * FROM geo_alert_events";
      const params: any[] = [];
      if (input.zoneId) {
        sql += " WHERE zone_id = ?";
        params.push(input.zoneId);
      }
      sql += " ORDER BY created_at DESC LIMIT ?";
      params.push(input.limit);
      const rows = await rawQuery(sql, params) as any[];
      return rows.map(r => ({
        id: r.id,
        zoneId: r.zone_id,
        layerType: r.layer_type,
        eventTitle: r.event_title,
        eventDetail: r.event_detail,
        lat: Number(r.lat),
        lng: Number(r.lng),
        magnitude: r.magnitude ? Number(r.magnitude) : null,
        notified: !!r.notified,
        createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
      }));
    }),

  /** Get stats across all zones */
  getStats: protectedProcedure.query(async () => {
    const [totalZones] = await rawQuery("SELECT COUNT(*) as cnt FROM geo_alert_zones") as any[];
    const [activeZones] = await rawQuery("SELECT COUNT(*) as cnt FROM geo_alert_zones WHERE enabled = 1") as any[];
    const [totalAlerts] = await rawQuery("SELECT COALESCE(SUM(alert_count), 0) as cnt FROM geo_alert_zones") as any[];
    const [recentAlerts] = await rawQuery(
      "SELECT COUNT(*) as cnt FROM geo_alert_events WHERE created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)"
    ) as any[];
    const [lastAlert] = await rawQuery(
      "SELECT MAX(last_alert_at) as ts FROM geo_alert_zones"
    ) as any[];
    return {
      totalZones: Number(totalZones?.cnt ?? 0),
      activeZones: Number(activeZones?.cnt ?? 0),
      totalAlerts: Number(totalAlerts?.cnt ?? 0),
      recentAlerts24h: Number(recentAlerts?.cnt ?? 0),
      lastAlertAt: lastAlert?.ts ? new Date(lastAlert.ts).toISOString() : null,
    };
  }),

  /** Manually evaluate a geo event against all zones (for testing) */
  testEvent: protectedProcedure
    .input(z.object({
      layerType: z.string(),
      title: z.string(),
      detail: z.string(),
      lat: z.number(),
      lng: z.number(),
      magnitude: z.number().optional(),
    }))
    .mutation(async ({ input }) => {
      const triggered = await evaluateGeoEvent(input as GeoEvent);
      return { triggered, count: triggered.length };
    }),
});

function formatZone(row: any) {
  let geometry;
  try {
    geometry = typeof row.geometry === "string" ? JSON.parse(row.geometry) : row.geometry;
  } catch { geometry = null; }

  let layerTypes: string[] = [];
  try {
    const lt = typeof row.layer_types === "string" ? JSON.parse(row.layer_types) : row.layer_types;
    if (Array.isArray(lt)) layerTypes = lt;
  } catch { /* empty */ }

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    zoneType: row.zone_type,
    geometry,
    layerTypes,
    severityThreshold: row.severity_threshold,
    magnitudeMin: Number(row.magnitude_min || 0),
    enabled: !!row.enabled,
    notifyOwner: !!row.notify_owner,
    alertCount: row.alert_count,
    lastAlertAt: row.last_alert_at ? new Date(row.last_alert_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
  };
}
