/**
 * Location Monitor Router
 * Manages monitored office locations, personnel, itineraries, and proximity alerts.
 * Integrates with RAZOR entries to trigger alerts when intel falls within configured radius.
 */

import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { notifyOwner } from "../_core/notification";
import mysql from "mysql2/promise";

async function getRawConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

// ── Table Initialization ─────────────────────────────────────────────────────
async function ensureLocationTables(): Promise<void> {
  const conn = await getRawConn();
  try {
    await conn.execute(`CREATE TABLE IF NOT EXISTS monitored_locations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(256) NOT NULL,
      type VARCHAR(64) DEFAULT 'office',
      lat DECIMAL(10,7) NOT NULL,
      lng DECIMAL(10,7) NOT NULL,
      address TEXT, city VARCHAR(128), country VARCHAR(128), region VARCHAR(64),
      alert_radius_km INT DEFAULT 25,
      alert_severity_threshold VARCHAR(32) DEFAULT 'medium',
      notification_emails TEXT,
      date_from DATETIME, date_to DATETIME,
      is_ongoing TINYINT(1) DEFAULT 1,
      is_active TINYINT(1) DEFAULT 1,
      created_by VARCHAR(256), notes TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )`);
    await conn.execute(`CREATE TABLE IF NOT EXISTS monitored_personnel (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(256) NOT NULL,
      email VARCHAR(256), department VARCHAR(128), role VARCHAR(128),
      current_location_lat DECIMAL(10,7), current_location_lng DECIMAL(10,7),
      current_location_name VARCHAR(256), current_location_country VARCHAR(128),
      alert_radius_km INT DEFAULT 10,
      alert_severity_threshold VARCHAR(32) DEFAULT 'medium',
      travel_date_from DATETIME, travel_date_to DATETIME,
      is_ongoing TINYINT(1) DEFAULT 0,
      home_base_location_id INT, gdpr_compliance_record_id INT,
      is_active TINYINT(1) DEFAULT 1,
      created_by VARCHAR(256), notes TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )`);
    await conn.execute(`CREATE TABLE IF NOT EXISTS location_alerts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      location_id INT, personnel_id INT,
      razor_entry_id INT, razor_entry_title TEXT, razor_entry_severity VARCHAR(32),
      distance_km DECIMAL(8,2), alert_type VARCHAR(32) DEFAULT 'proximity',
      is_acknowledged TINYINT(1) DEFAULT 0,
      acknowledged_by VARCHAR(256), acknowledged_at TIMESTAMP, notes TEXT,
      triggered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`);
    await conn.execute(`CREATE TABLE IF NOT EXISTS personnel_itinerary (
      id INT AUTO_INCREMENT PRIMARY KEY,
      personnel_id INT NOT NULL,
      location_name VARCHAR(256), lat DECIMAL(10,7), lng DECIMAL(10,7), country VARCHAR(128),
      date_from DATETIME, date_to DATETIME, notes TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`);
    await conn.execute(`CREATE TABLE IF NOT EXISTS saved_location_sets (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      name VARCHAR(256) NOT NULL,
      description TEXT,
      locations JSON NOT NULL,
      location_count INT DEFAULT 0,
      is_active TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_user_id (user_id)
    )`);
  } finally {
    await conn.end();
  }
}
// Run table init on module load
ensureLocationTables().catch(e => console.error('[Location Monitor] Table init error:', e?.message));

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
  address: z.string().max(1024).optional(),
  city: z.string().max(1024).optional(),
  country: z.string().max(1024).optional(),
  region: z.string().max(1024).optional(),
  alertRadiusKm: z.number().min(1).max(500).default(25),
  alertSeverityThreshold: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  notificationEmails: z.string().max(1024).optional(),
  dateFrom: z.string().max(1024).optional(),
  dateTo: z.string().max(1024).optional(),
  isOngoing: z.boolean().default(true),
  notes: z.string().max(100000).optional(),
});

const PersonnelInput = z.object({
  name: z.string().min(1),
  role: z.string().max(1024).optional(),
  email: z.string().max(320).optional(),
  currentLocationName: z.string().max(1024).optional(),
  currentLocationLat: z.number().optional(),
  currentLocationLng: z.number().optional(),
  currentLocationCountry: z.string().max(1024).optional(),
  alertRadiusKm: z.number().min(1).max(200).default(10),
  alertSeverityThreshold: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  travelDateFrom: z.string().max(1024).optional(),
  travelDateTo: z.string().max(1024).optional(),
  isOngoing: z.boolean().default(false),
  homeBaseLocationId: z.number().optional(),
  gdprComplianceRecordId: z.number().optional(),
  notes: z.string().max(100000).optional(),
  itinerary: z.array(z.object({
    locationName: z.string().max(1024),
    lat: z.number().optional(),
    lng: z.number().optional(),
    country: z.string().max(1024).optional(),
    dateFrom: z.string().max(1024),
    dateTo: z.string().max(1024),
    notes: z.string().max(100000).optional(),
  })).optional(),
});

// ── Router ────────────────────────────────────────────────────────────────────

export const locationMonitorRouter = router({

  // ── Locations ──────────────────────────────────────────────────────────────

  getLocations: protectedProcedure.query(async () => {
    const rows = await rawQuery(
      `SELECT l.*, 
        (SELECT COUNT(*) FROM location_alerts a WHERE a.location_id = l.id AND a.is_acknowledged = 0) as active_alerts
       FROM monitored_locations l 
       WHERE l.is_active = 1 
       ORDER BY l.created_at DESC`
    );
    return rows as any[];
  }),

  addLocation: protectedProcedure.input(LocationInput).mutation(async ({ ctx, input }) => {
    const result = await rawExecute(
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
    return { id: result.insertId };
  }),

  updateLocation: protectedProcedure
    .input(LocationInput.extend({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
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
    .mutation(async ({ input, ctx }) => {
      await rawExecuteScoped("UPDATE monitored_locations SET is_active=0 WHERE id=?", [input.id], ctx.user!.tenantId ?? 1);
      return { success: true };
    }),

  bulkUploadLocations: protectedProcedure
    .input(z.object({
      locations: z.array(z.object({
        name: z.string().max(512),
        type: z.string().max(1024).optional(),
        address: z.string().max(1024).optional(),
        city: z.string().max(1024).optional(),
        country: z.string().max(1024).optional(),
        lat: z.number().optional(),
        lng: z.number().optional(),
        alertRadiusKm: z.number().optional(),
        notes: z.string().max(100000).optional(),
      }))
    }))
    .mutation(async ({ ctx, input }) => {
      let created = 0;
      let skipped = 0;
      for (const loc of input.locations) {
        if (!loc.lat || !loc.lng) { skipped++; continue; }
        await rawExecute(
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

  getPersonnel: protectedProcedure.query(async () => {
    const rows = await rawQuery(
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
    const result = await rawExecute(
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
    const personnelId = result.insertId;
    if (input.itinerary && input.itinerary.length > 0) {
      for (const stop of input.itinerary) {
        await rawExecute(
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
    .mutation(async ({ input, ctx }) => {
      await rawExecuteScoped("UPDATE monitored_personnel SET is_active=0 WHERE id=?", [input.id], ctx.user!.tenantId ?? 1);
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
    .query(async ({ input, ctx }) => {
      let where = "1=1";
      const params: any[] = [];
      if (input.locationId) { where += " AND a.location_id=?"; params.push(input.locationId); }
      if (input.personnelId) { where += " AND a.personnel_id=?"; params.push(input.personnelId); }
      if (input.acknowledged !== undefined) { where += " AND a.is_acknowledged=?"; params.push(input.acknowledged ? 1 : 0); }
      params.push(input.limit);
      const rows = await rawQuery(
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
      await rawExecute(
        `UPDATE location_alerts SET is_acknowledged=1, acknowledged_by=?, acknowledged_at=NOW(), notes=? WHERE id=?`,
        [ctx.user.name ?? ctx.user.openId, input.notes ?? null, input.id]
      );
      return { success: true };
    }),

  // ── Proximity Check (manual trigger) ──────────────────────────────────────

  runProximityCheck: protectedProcedure.mutation(async () => {
    return await runProximityAlertCheck();
  }),

  // ── Dashboard Stats ────────────────────────────────────────────────────────

  getStats: protectedProcedure.query(async ({ ctx }) => {
    const locRows = await rawQueryScoped("SELECT COUNT(*) as cnt FROM monitored_locations WHERE is_active=1", [], ctx.user!.tenantId ?? 1);
    const perRows = await rawQueryScoped("SELECT COUNT(*) as cnt FROM monitored_personnel WHERE is_active=1", [], ctx.user!.tenantId ?? 1);
    const alertRows = await rawQueryScoped("SELECT COUNT(*) as cnt FROM location_alerts WHERE is_acknowledged=0", [], ctx.user!.tenantId ?? 1);
    const ackRows = await rawQueryScoped("SELECT COUNT(*) as cnt FROM location_alerts WHERE is_acknowledged=1 AND DATE(acknowledged_at)=CURDATE()", [], ctx.user!.tenantId ?? 1);
    return {
      locations: locRows[0]?.cnt ?? 0,
      personnel: perRows[0]?.cnt ?? 0,
      activeAlerts: alertRows[0]?.cnt ?? 0,
      acknowledgedToday: ackRows[0]?.cnt ?? 0,
    };
  }),

  // ─── SAVED LOCATION SETS ────────────────────────────────────────────────────────────────────────────────────

  /** List all saved location sets for the current user */
  getSavedLocationSets: protectedProcedure.query(async ({ ctx }) => {
    const rows = await rawQuery<any>(
      "SELECT id, name, description, location_count, is_active, is_shared, shared_by_name, created_at, updated_at FROM saved_location_sets WHERE user_id = ? ORDER BY updated_at DESC",
      [ctx.user.id]
    );
    return rows;
  }),

  /** List all team-shared location sets (from all users) */
  getTeamLocationSets: protectedProcedure.query(async ({ ctx }) => {
    const rows = await rawQuery<any>(
      "SELECT id, user_id, name, description, location_count, is_active, shared_by_name, created_at, updated_at FROM saved_location_sets WHERE is_shared = 1 AND user_id != ? ORDER BY updated_at DESC",
      [ctx.user.id]
    );
    return rows;
  }),

  /** Save a new location set (from CSV upload) */
  saveLocationSet: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(256),
      description: z.string().max(512).optional(),
      isShared: z.boolean().optional(),
      locations: z.array(z.object({
        name: z.string(),
        lat: z.number(),
        lng: z.number(),
        type: z.string().optional(),
        country: z.string().optional(),
        city: z.string().optional(),
      })).min(1).max(5000),
    }))
    .mutation(async ({ input, ctx }) => {
      const sharedByName = input.isShared ? (ctx.user.name ?? ctx.user.email ?? 'Team Member') : null;
      await rawExecute(
        `INSERT INTO saved_location_sets (user_id, name, description, locations, location_count, is_shared, shared_by_name)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [ctx.user.id, input.name, input.description ?? null, JSON.stringify(input.locations), input.locations.length, input.isShared ? 1 : 0, sharedByName]
      );
      const [row] = await rawQuery<any>("SELECT LAST_INSERT_ID() as id");
      return { success: true, id: row?.id };
    }),

  /** Toggle team sharing for a saved set */
  shareLocationSet: protectedProcedure
    .input(z.object({ id: z.number(), isShared: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
      const sharedByName = input.isShared ? (ctx.user.name ?? ctx.user.email ?? 'Team Member') : null;
      await rawExecute(
        "UPDATE saved_location_sets SET is_shared = ?, shared_by_name = ? WHERE id = ? AND user_id = ?",
        [input.isShared ? 1 : 0, sharedByName, input.id, ctx.user.id]
      );
      return { success: true };
    }),

  /** Load a team-shared location set (any user can load) */
  loadTeamLocationSet: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery<any>(
        "SELECT * FROM saved_location_sets WHERE id = ? AND is_shared = 1",
        [input.id]
      );
      if (rows.length === 0) return null;
      const row = rows[0];
      return {
        id: row.id,
        name: row.name,
        description: row.description,
        locations: typeof row.locations === 'string' ? JSON.parse(row.locations) : row.locations,
        location_count: row.location_count,
        shared_by_name: row.shared_by_name,
      };
    }),

  /** Load a saved location set (returns full location data) */
  loadLocationSet: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const rows = await rawQuery<any>(
        "SELECT * FROM saved_location_sets WHERE id = ? AND user_id = ?",
        [input.id, ctx.user.id]
      );
      if (rows.length === 0) return null;
      const row = rows[0];
      return {
        id: row.id,
        name: row.name,
        description: row.description,
        locations: typeof row.locations === 'string' ? JSON.parse(row.locations) : row.locations,
        location_count: row.location_count,
        is_active: row.is_active,
        created_at: row.created_at,
        updated_at: row.updated_at,
      };
    }),

  /** Toggle active/inactive for a saved set */
  toggleLocationSet: protectedProcedure
    .input(z.object({ id: z.number(), isActive: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        "UPDATE saved_location_sets SET is_active = ? WHERE id = ? AND user_id = ?",
        [input.isActive ? 1 : 0, input.id, ctx.user.id]
      );
      return { success: true };
    }),

  /** Delete a saved location set */
  deleteLocationSet: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        "DELETE FROM saved_location_sets WHERE id = ? AND user_id = ?",
        [input.id, ctx.user.id]
      );
      return { success: true };
    }),

  /** Rename a saved location set */
  renameLocationSet: protectedProcedure
    .input(z.object({ id: z.number(), name: z.string().min(1).max(256), description: z.string().max(512).optional() }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        "UPDATE saved_location_sets SET name = ?, description = ? WHERE id = ? AND user_id = ?",
        [input.name, input.description ?? null, input.id, ctx.user.id]
      );
      return { success: true };
    }),
});

// ── Background Proximity Check ─────────────────────────────────────────────

export async function runProximityAlertCheck(): Promise<{ checked: number; alerts: number }> {
  const conn = await getRawConn();
  try {
    const SEVERITY_ORDER = ["low", "medium", "high", "critical"];

    const [locations] = await conn.execute(
      `SELECT * FROM monitored_locations WHERE is_active=1 AND (is_ongoing=1 OR (date_from <= NOW() AND date_to >= NOW()))`
    ) as any[];

    const [personnel] = await conn.execute(
      `SELECT * FROM monitored_personnel WHERE is_active=1 AND current_location_lat IS NOT NULL AND current_location_lng IS NOT NULL
       AND (is_ongoing=1 OR (travel_date_from <= NOW() AND travel_date_to >= NOW()))`
    ) as any[];

    const [razorEntries] = await conn.execute(
      `SELECT id, title, severity, lat, lng FROM razor_osint_entries 
       WHERE lat IS NOT NULL AND lng IS NOT NULL AND created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
       ORDER BY created_at DESC LIMIT 200`
    ) as any[];

    if (!razorEntries || razorEntries.length === 0) { return { checked: 0, alerts: 0 }; }

    let alertsCreated = 0;
    const checked = (locations?.length ?? 0) + (personnel?.length ?? 0);

    for (const entry of razorEntries) {
      const entryLat = parseFloat(entry.lat);
      const entryLng = parseFloat(entry.lng);
      const entrySeverityIdx = SEVERITY_ORDER.indexOf(entry.severity ?? "low");

      for (const loc of (locations ?? [])) {
        const thresholdIdx = SEVERITY_ORDER.indexOf(loc.alert_severity_threshold ?? "medium");
        if (entrySeverityIdx < thresholdIdx) continue;

        const distKm = haversineKm(parseFloat(loc.lat), parseFloat(loc.lng), entryLat, entryLng);
        if (distKm > loc.alert_radius_km) continue;

        const [existingRows] = await conn.execute(
          "SELECT id FROM location_alerts WHERE location_id=? AND razor_entry_id=?",
          [loc.id, entry.id]
        ) as any[];
        if (existingRows && existingRows.length > 0) continue;

        await conn.execute(
          `INSERT INTO location_alerts (location_id, razor_entry_id, razor_entry_title, razor_entry_severity, distance_km, alert_type)
           VALUES (?, ?, ?, ?, ?, 'proximity')`,
          [loc.id, entry.id, entry.title, entry.severity, distKm.toFixed(2)]
        );
        alertsCreated++;

        await notifyOwner({
          title: `📍 Location Alert: ${loc.name}`,
          content: `RAZOR entry "${entry.title}" (${entry.severity?.toUpperCase()}) detected ${distKm.toFixed(1)}km from ${loc.name}.\n\nThis exceeds your configured alert threshold of ${loc.alert_radius_km}km.`,
        }).catch(() => {});
      }

      for (const person of (personnel ?? [])) {
        const thresholdIdx = SEVERITY_ORDER.indexOf(person.alert_severity_threshold ?? "medium");
        if (entrySeverityIdx < thresholdIdx) continue;

        const distKm = haversineKm(
          parseFloat(person.current_location_lat),
          parseFloat(person.current_location_lng),
          entryLat, entryLng
        );
        if (distKm > person.alert_radius_km) continue;

        const [existingRows2] = await conn.execute(
          "SELECT id FROM location_alerts WHERE personnel_id=? AND razor_entry_id=?",
          [person.id, entry.id]
        ) as any[];
        if (existingRows2 && existingRows2.length > 0) continue;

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
