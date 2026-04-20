/**
 * Geospatial Alert Zones Service
 * 
 * Allows analysts to define geographic regions (circles, rectangles, polygons)
 * and receive notifications when new geo events (earthquakes, fires, outages, aviation)
 * appear within those boundaries.
 */

import { rawQuery, rawExecute } from "../rawDb";
import { notifyOwner } from "../_core/notification";
import { logger } from "../logger";

// ─── Types ──────────────────────────────────────────────────────────────

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface CircleGeometry {
  center: GeoPoint;
  radiusKm: number;
}

export interface RectangleGeometry {
  northEast: GeoPoint;
  southWest: GeoPoint;
}

export interface PolygonGeometry {
  points: GeoPoint[];
}

export type ZoneGeometry = CircleGeometry | RectangleGeometry | PolygonGeometry;

export interface GeoAlertZone {
  id: number;
  name: string;
  description: string | null;
  zoneType: "circle" | "rectangle" | "polygon";
  geometry: ZoneGeometry;
  layerTypes: string[];
  severityThreshold: string;
  magnitudeMin: number;
  enabled: boolean;
  notifyOwner: boolean;
  alertCount: number;
  lastAlertAt: string | null;
  createdAt: string;
}

export interface GeoEvent {
  id?: string;
  layerType: string; // "earthquakes" | "fires" | "aviation" | "outages"
  title: string;
  detail: string;
  lat: number;
  lng: number;
  magnitude?: number;
  severity?: string;
}

// ─── Geometry Math ──────────────────────────────────────────────────────

const EARTH_RADIUS_KM = 6371;

/** Haversine distance between two points in km */
export function haversineDistance(a: GeoPoint, b: GeoPoint): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** Check if a point is inside a circle */
export function pointInCircle(point: GeoPoint, circle: CircleGeometry): boolean {
  return haversineDistance(point, circle.center) <= circle.radiusKm;
}

/** Check if a point is inside a rectangle (bounding box) */
export function pointInRectangle(point: GeoPoint, rect: RectangleGeometry): boolean {
  return (
    point.lat >= rect.southWest.lat &&
    point.lat <= rect.northEast.lat &&
    point.lng >= rect.southWest.lng &&
    point.lng <= rect.northEast.lng
  );
}

/** Ray-casting algorithm for point-in-polygon */
export function pointInPolygon(point: GeoPoint, polygon: PolygonGeometry): boolean {
  const pts = polygon.points;
  if (pts.length < 3) return false;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].lng, yi = pts[i].lat;
    const xj = pts[j].lng, yj = pts[j].lat;
    const intersect = ((yi > point.lat) !== (yj > point.lat)) &&
      (point.lng < (xj - xi) * (point.lat - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

/** Check if a point is inside any zone geometry */
export function pointInZone(point: GeoPoint, zone: { zoneType: string; geometry: ZoneGeometry }): boolean {
  switch (zone.zoneType) {
    case "circle":
      return pointInCircle(point, zone.geometry as CircleGeometry);
    case "rectangle":
      return pointInRectangle(point, zone.geometry as RectangleGeometry);
    case "polygon":
      return pointInPolygon(point, zone.geometry as PolygonGeometry);
    default:
      return false;
  }
}

// ─── Zone Evaluation Pipeline ───────────────────────────────────────────

/**
 * Evaluate a new geo event against all active alert zones.
 * If the event falls within a zone and meets the zone's criteria,
 * log the alert and notify.
 */
export async function evaluateGeoEvent(event: GeoEvent): Promise<string[]> {
  try {
    const zones = await rawQuery(
      "SELECT * FROM geo_alert_zones WHERE enabled = 1"
    ) as any[];

    if (!zones || zones.length === 0) return [];

    const triggeredZones: string[] = [];
    const point: GeoPoint = { lat: event.lat, lng: event.lng };

    for (const row of zones) {
      const zone = parseZoneRow(row);

      // Check layer type filter
      if (zone.layerTypes.length > 0 && !zone.layerTypes.includes(event.layerType)) continue;

      // Check magnitude threshold
      if (event.magnitude !== undefined && zone.magnitudeMin > 0 && event.magnitude < zone.magnitudeMin) continue;

      // Check if point is in zone
      if (!pointInZone(point, zone)) continue;

      // Check for duplicate alert (same zone + similar event in last 30 min)
      const recentDup = await rawQuery(
        "SELECT id FROM geo_alert_events WHERE zone_id = ? AND layer_type = ? AND event_title = ? AND created_at > DATE_SUB(NOW(), INTERVAL 30 MINUTE) LIMIT 1",
        [zone.id, event.layerType, event.title]
      ) as any[];
      if (recentDup.length > 0) continue;

      triggeredZones.push(zone.name);

      // Log the alert event
      await rawExecute(
        "INSERT INTO geo_alert_events (zone_id, layer_type, event_title, event_detail, lat, lng, magnitude, notified) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [zone.id, event.layerType, event.title, event.detail, event.lat, event.lng, event.magnitude ?? null, zone.notifyOwner ? 1 : 0]
      );

      // Update zone stats
      await rawExecute(
        "UPDATE geo_alert_zones SET alert_count = alert_count + 1, last_alert_at = NOW() WHERE id = ?",
        [zone.id]
      );

      // Notify owner
      if (zone.notifyOwner) {
        await notifyOwner({
          title: `📍 Geo Alert: ${event.title}`.slice(0, 128),
          content: [
            `**Zone:** ${zone.name}`,
            `**Layer:** ${event.layerType}`,
            `**Location:** ${event.lat.toFixed(4)}, ${event.lng.toFixed(4)}`,
            event.magnitude !== undefined ? `**Magnitude:** ${event.magnitude}` : "",
            `**Detail:** ${event.detail}`,
          ].filter(Boolean).join("\n"),
        });
      }
    }

    if (triggeredZones.length > 0) {
      logger.info(`[GeoAlertZones] Event "${event.title}" triggered ${triggeredZones.length} zone(s): ${triggeredZones.join(", ")}`);
    }

    return triggeredZones;
  } catch (err: any) {
    logger.error({ err: err.message }, "[GeoAlertZones] Evaluation error:");
    return [];
  }
}

// ─── Helpers ────────────────────────────────────────────────────────────

function parseZoneRow(row: any): GeoAlertZone {
  let geometry: ZoneGeometry;
  try {
    geometry = typeof row.geometry === "string" ? JSON.parse(row.geometry) : row.geometry;
  } catch {
    geometry = { center: { lat: 0, lng: 0 }, radiusKm: 0 };
  }

  let layerTypes: string[] = [];
  try {
    const lt = typeof row.layer_types === "string" ? JSON.parse(row.layer_types) : row.layer_types;
    if (Array.isArray(lt)) layerTypes = lt;
  } catch { /* empty = all layers */ }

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
