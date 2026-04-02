/**
 * Location Monitor Router
 * Manages monitored office locations, personnel, itineraries, and proximity alerts.
 * Integrates with RAZOR entries to trigger alerts when intel falls within configured radius.
 */

import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { notifyOwner } from "../_core/notification";
import mysql from "mysql2/promise";

async function getRawConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Haversine formula — returns distance in km between two lat/lng points */
function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ── Schemas ───────────────────────────────────────────────────────────────────

const LocationInput = z.object({
  name: z.string().min(1),
  type: z.enum(["office", "data_centre", "event_venue", "hotel", "airport", "custom"]).default("office"),
  lat: z.number(),
  lng: z.number(),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  region: z.string().optional(),
  alertRadiusKm: z.number().min(1).max(500).default(25),
  alertSeverityThreshold: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  notificationEmails: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  isOngoing: z.boolean().default(true),
  notes: z.string().optional(),
});

const PersonnelInput = z.object({
  name: z.string().min(1),
  role: z.string().optional(),
  email: z.string().optional(),
  currentLocationName: z.string().optional(),
  currentLocationLat: z.number().optional(),
  currentLocationLng: z.number().optional(),
  currentLocationCountry: z.string().optional(),
  alertRadiusKm: z.number().min(1).max(200).default(10),
  alertSeverityThreshold: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  travelDateFrom: z.string().optional(),
  travelDateTo: z.string().optional(),
  isOngoing: z.boolean().default(false),
  homeBaseLocationId: z.number().optional(),
  gdprComplianceRecordId: z.number().optional(),
  notes: z.string().optional(),
  itinerary: z.array(z.object({
    locationName: z.string(),
    lat: z.number().optional(),
    lng: z.number().optional(),
    country: z.string().optional(),
    dateFrom: z.string(),
    dateTo: z.string(),
    notes: z.string().optional(),
  })).optional(),
});

// ── Router ────────────────────────────────────────────────────────────────────

export const locationMonitorRouter = router({

  // ── Locations ──────────────────────────────────────────────────────────────

  getLocations: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) return [];
    const [rows] = await (db as any).execute(
      `SELECT l.*, 
        (SELECT COUNT(*) FROM location_alerts a WHERE a.location_id = l.id AND a.is_acknowledged = 0) as active_alerts
       FROM monitored_locations l 
       WHERE l.is_active = 1 
       ORDER BY l.created_at DESC`
    );
    return rows as any[];
  }),

  addLocation: protectedProcedure.input(LocationInput).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    const [result] = await (db as any).execute(
      `INSERT INTO monitored_locations 
        (name, type, lat, lng, address, city, country, region, alert_radius_km, alert_severity_threshold, notification_emails, date_from, date_to, is_ongoing, created_by, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.name, input.type, input.lat, input.lng,
        input.address ?? null, input.city ?? null, input.country ?? null, input.region ?? null,
        input.alertRadiusKm, input.alertSeverityThreshold,
        input.notificationEmails ?? null,
        input.dateFrom ? new Date(input.dateFrom) : null,
        input.dateTo ? new Date(input.dateTo) : null,
        input.isOngoing ? 1 : 0,
        ctx.user.name ?? ctx.user.openId,
        input.notes ?? null,
      ]
    );
    return { id: (result as any).insertId };
  }),

  updateLocation: protectedProcedure
    .input(LocationInput.extend({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await (db as any).execute(
        `UPDATE monitored_locations SET
          name=?, type=?, lat=?, lng=?, address=?, city=?, country=?, region=?,
          alert_radius_km=?, alert_severity_threshold=?, notification_emails=?,
          date_from=?, date_to=?, is_ongoing=?, notes=?, updated_at=NOW()
         WHERE id=?`,
        [
          input.name, input.type, input.lat, input.lng,
          input.address ?? null, input.city ?? null, input.country ?? null, input.region ?? null,
          input.alertRadiusKm, input.alertSeverityThreshold,
          input.notificationEmails ?? null,
          input.dateFrom ? new Date(input.dateFrom) : null,
          input.dateTo ? new Date(input.dateTo) : null,
          input.isOngoing ? 1 : 0,
          input.notes ?? null,
          input.id,
        ]
      );
      return { success: true };
    }),

  deleteLocation: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await (db as any).execute("UPDATE monitored_locations SET is_active=0 WHERE id=?", [input.id]);
      return { success: true };
    }),

  bulkUploadLocations: protectedProcedure
    .input(z.object({
      locations: z.array(z.object({
        name: z.string(),
        type: z.string().optional(),
        address: z.string().optional(),
        city: z.string().optional(),
        country: z.string().optional(),
        lat: z.number().optional(),
        lng: z.number().optional(),
        alertRadiusKm: z.number().optional(),
        notes: z.string().optional(),
      }))
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      let created = 0;
      let skipped = 0;
      for (const loc of input.locations) {
        if (!loc.lat || !loc.lng) { skipped++; continue; }
        await (db as any).execute(
          `INSERT INTO monitored_locations (name, type, lat, lng, address, city, country, alert_radius_km, is_ongoing, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
          [
            loc.name,
            loc.type ?? "office",
            loc.lat, loc.lng,
            loc.address ?? null,
            loc.city ?? null,
            loc.country ?? null,
            loc.alertRadiusKm ?? 25,
            ctx.user.name ?? ctx.user.openId,
          ]
        );
        created++;
      }
      return { created, skipped };
    }),

  // ── Personnel ──────────────────────────────────────────────────────────────

  getPersonnel: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) return [];
    const [rows] = await (db as any).execute(
      `SELECT p.*,
        (SELECT COUNT(*) FROM location_alerts a WHERE a.personnel_id = p.id AND a.is_acknowledged = 0) as active_alerts,
        (SELECT JSON_ARRAYAGG(JSON_OBJECT('id', i.id, 'locationName', i.location_name, 'country', i.country, 'dateFrom', i.date_from, 'dateTo', i.date_to))
         FROM personnel_itinerary i WHERE i.personnel_id = p.id) as itinerary
       FROM monitored_personnel p 
       WHERE p.is_active = 1 
       ORDER BY p.created_at DESC`
    );
    return rows as any[];
  }),

  addPersonnel: protectedProcedure.input(PersonnelInput).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    const [result] = await (db as any).execute(
      `INSERT INTO monitored_personnel 
        (name, role, email, current_location_name, current_location_lat, current_location_lng, current_location_country,
         alert_radius_km, alert_severity_threshold, travel_date_from, travel_date_to, is_ongoing,
         home_base_location_id, gdpr_compliance_record_id, created_by, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.name, input.role ?? null, input.email ?? null,
        input.currentLocationName ?? null,
        input.currentLocationLat ?? null, input.currentLocationLng ?? null,
        input.currentLocationCountry ?? null,
        input.alertRadiusKm, input.alertSeverityThreshold,
        input.travelDateFrom ? new Date(input.travelDateFrom) : null,
        input.travelDateTo ? new Date(input.travelDateTo) : null,
        input.isOngoing ? 1 : 0,
        input.homeBaseLocationId ?? null,
        input.gdprComplianceRecordId ?? null,
        ctx.user.name ?? ctx.user.openId,
        input.notes ?? null,
      ]
    );
    const personnelId = (result as any).insertId;
    // Insert itinerary entries if provided
    if (input.itinerary && input.itinerary.length > 0) {
      for (const stop of input.itinerary) {
        await (db as any).execute(
          `INSERT INTO personnel_itinerary (personnel_id, location_name, lat, lng, country, date_from, date_to, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            personnelId, stop.locationName,
            stop.lat ?? null, stop.lng ?? null, stop.country ?? null,
            new Date(stop.dateFrom), new Date(stop.dateTo),
            stop.notes ?? null,
          ]
        );
      }
    }
    return { id: personnelId };
  }),

  deletePersonnel: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await (db as any).execute("UPDATE monitored_personnel SET is_active=0 WHERE id=?", [input.id]);
      return { success: true };
    }),

  // ── Alerts ─────────────────────────────────────────────────────────────────

  getAlerts: protectedProcedure
    .input(z.object({
      locationId: z.number().optional(),
      personnelId: z.number().optional(),
      acknowledged: z.boolean().optional(),
      limit: z.number().default(50),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) return [];
      let where = "1=1";
      const params: any[] = [];
      if (input.locationId) { where += " AND a.location_id=?"; params.push(input.locationId); }
      if (input.personnelId) { where += " AND a.personnel_id=?"; params.push(input.personnelId); }
      if (input.acknowledged !== undefined) { where += " AND a.is_acknowledged=?"; params.push(input.acknowledged ? 1 : 0); }
      params.push(input.limit);
      const [rows] = await (db as any).execute(
        `SELECT a.*, l.name as location_name, p.name as personnel_name
         FROM location_alerts a
         LEFT JOIN monitored_locations l ON a.location_id = l.id
         LEFT JOIN monitored_personnel p ON a.personnel_id = p.id
         WHERE ${where}
         ORDER BY a.triggered_at DESC LIMIT ?`,
        params
      );
      return rows as any[];
    }),

  acknowledgeAlert: protectedProcedure
    .input(z.object({ id: z.number(), notes: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await (db as any).execute(
        `UPDATE location_alerts SET is_acknowledged=1, acknowledged_by=?, acknowledged_at=NOW(), notes=? WHERE id=?`,
        [ctx.user.name ?? ctx.user.openId, input.notes ?? null, input.id]
      );
      return { success: true };
    }),

  // ── Proximity Check (manual trigger) ──────────────────────────────────────

  runProximityCheck: protectedProcedure.mutation(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new Error("DB unavailable");
    return await runProximityAlertCheck(db);
  }),

  // ── Dashboard Stats ────────────────────────────────────────────────────────

  getStats: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) return { locations: 0, personnel: 0, activeAlerts: 0, acknowledgedToday: 0 };
    const [[locRow]] = await (db as any).execute("SELECT COUNT(*) as cnt FROM monitored_locations WHERE is_active=1") as [any[], any];
    const [[perRow]] = await (db as any).execute("SELECT COUNT(*) as cnt FROM monitored_personnel WHERE is_active=1") as [any[], any];
    const [[alertRow]] = await (db as any).execute("SELECT COUNT(*) as cnt FROM location_alerts WHERE is_acknowledged=0") as [any[], any];
    const [[ackRow]] = await (db as any).execute("SELECT COUNT(*) as cnt FROM location_alerts WHERE is_acknowledged=1 AND DATE(acknowledged_at)=CURDATE()") as [any[], any];
    return {
      locations: locRow.cnt,
      personnel: perRow.cnt,
      activeAlerts: alertRow.cnt,
      acknowledgedToday: ackRow.cnt,
    };
  }),
});

// ── Background Proximity Check ─────────────────────────────────────────────

export async function runProximityAlertCheck(_drizzleDb: any): Promise<{ checked: number; alerts: number }> {
  const conn = await getRawConn();
  try {
    const SEVERITY_ORDER = ["low", "medium", "high", "critical"];

    // Get all active monitored locations
    const [locations] = await conn.execute(
      `SELECT * FROM monitored_locations WHERE is_active=1 AND (is_ongoing=1 OR (date_from <= NOW() AND date_to >= NOW()))`
    ) as [any[], any];

    // Get all active monitored personnel with current location
    const [personnel] = await conn.execute(
      `SELECT * FROM monitored_personnel WHERE is_active=1 AND current_location_lat IS NOT NULL AND current_location_lng IS NOT NULL
       AND (is_ongoing=1 OR (travel_date_from <= NOW() AND travel_date_to >= NOW()))`
    ) as [any[], any];

    // Get recent RAZOR entries (last 24h) that have coordinates
    const [razorEntries] = await conn.execute(
      `SELECT id, title, severity, lat, lng FROM razor_osint_entries 
       WHERE lat IS NOT NULL AND lng IS NOT NULL AND created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
       ORDER BY created_at DESC LIMIT 200`
    ) as [any[], any];

    if (razorEntries.length === 0) { await conn.end(); return { checked: 0, alerts: 0 }; }

    let alertsCreated = 0;
    const checked = locations.length + personnel.length;

    for (const entry of razorEntries) {
      const entryLat = parseFloat(entry.lat);
      const entryLng = parseFloat(entry.lng);
      const entrySeverityIdx = SEVERITY_ORDER.indexOf(entry.severity ?? "low");

      // Check locations
      for (const loc of locations) {
        const thresholdIdx = SEVERITY_ORDER.indexOf(loc.alert_severity_threshold ?? "medium");
        if (entrySeverityIdx < thresholdIdx) continue;

        const distKm = haversineKm(parseFloat(loc.lat), parseFloat(loc.lng), entryLat, entryLng);
        if (distKm > loc.alert_radius_km) continue;

        // Check for duplicate
        const [existing] = await conn.execute(
          "SELECT id FROM location_alerts WHERE location_id=? AND razor_entry_id=?",
          [loc.id, entry.id]
        ) as [any[], any];
        if (existing.length > 0) continue;

        await conn.execute(
          `INSERT INTO location_alerts (location_id, razor_entry_id, razor_entry_title, razor_entry_severity, distance_km, alert_type)
           VALUES (?, ?, ?, ?, ?, 'proximity')`,
          [loc.id, entry.id, entry.title, entry.severity, distKm.toFixed(2)]
        );
        alertsCreated++;

        // Notify
        await notifyOwner({
          title: `📍 Location Alert: ${loc.name}`,
          content: `RAZOR entry "${entry.title}" (${entry.severity?.toUpperCase()}) detected ${distKm.toFixed(1)}km from ${loc.name}.\n\nThis exceeds your configured alert threshold of ${loc.alert_radius_km}km.`,
        }).catch(() => {});
      }

      // Check personnel
      for (const person of personnel) {
        const thresholdIdx = SEVERITY_ORDER.indexOf(person.alert_severity_threshold ?? "medium");
        if (entrySeverityIdx < thresholdIdx) continue;

        const distKm = haversineKm(
          parseFloat(person.current_location_lat),
          parseFloat(person.current_location_lng),
          entryLat, entryLng
        );
        if (distKm > person.alert_radius_km) continue;

        const [existing] = await conn.execute(
          "SELECT id FROM location_alerts WHERE personnel_id=? AND razor_entry_id=?",
          [person.id, entry.id]
        ) as [any[], any];
        if (existing.length > 0) continue;

        await conn.execute(
          `INSERT INTO location_alerts (personnel_id, razor_entry_id, razor_entry_title, razor_entry_severity, distance_km, alert_type)
           VALUES (?, ?, ?, ?, ?, 'proximity')`,
          [person.id, entry.id, entry.title, entry.severity, distKm.toFixed(2)]
        );
        alertsCreated++;

        await notifyOwner({
          title: `🧑 Personnel Alert: ${person.name}`,
          content: `RAZOR entry "${entry.title}" (${entry.severity?.toUpperCase()}) detected ${distKm.toFixed(1)}km from ${person.name}'s current location (${person.current_location_name ?? "unknown"}).\n\nThis exceeds your configured alert threshold of ${person.alert_radius_km}km.`,
        }).catch(() => {});
      }
    }

    return { checked, alerts: alertsCreated };
  } catch (err: any) {
    console.error("[Location Monitor] Proximity check error:", err.message);
    return { checked: 0, alerts: 0 };
  } finally {
    await conn.end().catch(() => {});
  }
}
