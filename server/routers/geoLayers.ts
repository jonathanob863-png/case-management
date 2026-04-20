/**
 * Live Geospatial Data Layers — tRPC Router
 * Provides real-time earthquake, fire, aviation, and internet outage data for the RAZOR GeoMapView.
 */
import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc";
import {
  fetchEarthquakes,
  fetchFireHotspots,
  fetchAviationTraffic,
  fetchInternetOutages,
  fetchAllLayers,
} from "../services/geoDataLayers";
import { evaluateGeoEvent } from "../services/geoAlertZones";
import { logger } from "../logger";

/**
 * Evaluate all points from fetched layers against active geo alert zones.
 * Only evaluates a sample to avoid excessive DB writes on every refresh.
 */
async function evaluateAllLayerEvents(layers: Record<string, any>): Promise<void> {
  const MAX_EVAL_PER_LAYER = 10; // limit to avoid flooding
  for (const [layerName, layerData] of Object.entries(layers)) {
    if (!layerData?.points?.length) continue;
    // Only evaluate the most significant points (highest magnitude first for earthquakes)
    const sorted = [...layerData.points].sort((a: any, b: any) => (b.magnitude ?? 0) - (a.magnitude ?? 0));
    const toEval = sorted.slice(0, MAX_EVAL_PER_LAYER);
    for (const pt of toEval) {
      await evaluateGeoEvent({
        layerType: layerName,
        title: pt.title,
        detail: pt.detail,
        lat: pt.lat,
        lng: pt.lng,
        magnitude: pt.magnitude,
      });
    }
  }
}

export const geoLayersRouter = router({
  /** Fetch USGS earthquake data */
  earthquakes: publicProcedure
    .input(
      z.object({
        minMagnitude: z.number().min(0).max(10).optional().default(2.5),
        period: z.enum(["hour", "day", "week", "month"]).optional().default("day"),
      }).optional()
    )
    .query(async ({ input }) => {
      const minMag = input?.minMagnitude ?? 2.5;
      const period = input?.period ?? "day";
      return fetchEarthquakes(minMag, period);
    }),

  /** Fetch NASA FIRMS fire hotspot data */
  fires: publicProcedure
    .input(
      z.object({
        hours: z.number().min(1).max(72).optional().default(24),
      }).optional()
    )
    .query(async ({ input }) => {
      return fetchFireHotspots(input?.hours ?? 24);
    }),

  /** Fetch OpenSky live aviation data */
  aviation: publicProcedure
    .input(
      z.object({
        bounds: z.object({
          lamin: z.number(),
          lamax: z.number(),
          lomin: z.number(),
          lomax: z.number(),
        }).optional(),
      }).optional()
    )
    .query(async ({ input }) => {
      return fetchAviationTraffic(input?.bounds);
    }),

  /** Fetch IODA internet outage data */
  outages: publicProcedure.query(async () => {
    return fetchInternetOutages();
  }),

  /** Fetch all layers at once (also evaluates geo alert zones) */
  all: publicProcedure.query(async () => {
    const layers = await fetchAllLayers();
    // Fire-and-forget: evaluate new events against alert zones
    evaluateAllLayerEvents(layers).catch(err =>
      logger.warn({ err: err }, "[GeoLayers] Alert zone evaluation error:")
    );
    return layers;
  }),
});
