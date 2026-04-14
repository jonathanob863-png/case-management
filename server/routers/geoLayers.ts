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

  /** Fetch all layers at once */
  all: publicProcedure.query(async () => {
    return fetchAllLayers();
  }),
});
