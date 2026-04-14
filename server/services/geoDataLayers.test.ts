/**
 * Tests for geoDataLayers service
 * Tests the data transformation and caching logic.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock global fetch
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

// Import after mocking
import {
  fetchEarthquakes,
  fetchFireHotspots,
  fetchAviationTraffic,
  fetchInternetOutages,
  clearGeoLayerCache,
} from "./geoDataLayers";

describe("geoDataLayers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearGeoLayerCache();
  });

  describe("fetchEarthquakes", () => {
    it("should parse USGS GeoJSON response into GeoPoint array", async () => {
      const mockGeoJSON = {
        features: [
          {
            geometry: { coordinates: [-122.5, 37.8, 10.5] },
            properties: {
              place: "5km NW of San Francisco, CA",
              mag: 3.2,
              time: 1700000000000,
              type: "earthquake",
              status: "reviewed",
              tsunami: 0,
              felt: 15,
              alert: null,
              url: "https://earthquake.usgs.gov/earthquakes/eventpage/test",
            },
          },
          {
            geometry: { coordinates: [139.7, 35.7, 30] },
            properties: {
              place: "10km S of Tokyo, Japan",
              mag: 5.1,
              time: 1700000100000,
              type: "earthquake",
              status: "automatic",
              tsunami: 1,
              felt: null,
              alert: "yellow",
              url: "https://earthquake.usgs.gov/earthquakes/eventpage/test2",
            },
          },
        ],
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockGeoJSON,
      });

      const result = await fetchEarthquakes(2.5, "day");

      expect(result.layer).toBe("earthquakes");
      expect(result.source).toBe("USGS Earthquake Hazards Program");
      expect(result.points).toHaveLength(2);

      const sf = result.points[0];
      expect(sf.lat).toBe(37.8);
      expect(sf.lng).toBe(-122.5);
      expect(sf.title).toBe("5km NW of San Francisco, CA");
      expect(sf.magnitude).toBe(3.2);
      expect(sf.extra?.depth).toBe(10.5);
      expect(sf.extra?.tsunami).toBe(0);

      const tokyo = result.points[1];
      expect(tokyo.lat).toBe(35.7);
      expect(tokyo.magnitude).toBe(5.1);
      expect(tokyo.extra?.alert).toBe("yellow");
    });

    it("should return empty points on API error", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      const result = await fetchEarthquakes(3.0, "week");

      expect(result.layer).toBe("earthquakes");
      expect(result.points).toEqual([]);
    });

    it("should handle non-200 response", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 503,
      });

      const result = await fetchEarthquakes(4.0, "month");

      expect(result.layer).toBe("earthquakes");
      expect(result.points).toEqual([]);
    });
  });

  describe("fetchFireHotspots", () => {
    it("should parse NASA FIRMS CSV response", async () => {
      const csvData = `latitude,longitude,bright_ti4,confidence,acq_date,acq_time,frp
34.5,-118.2,320.5,high,2024-01-15,0630,15.2
-2.5,28.8,310.0,nominal,2024-01-15,0645,8.7`;

      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () => csvData,
      });

      const result = await fetchFireHotspots(24);

      expect(result.layer).toBe("fires");
      expect(result.source).toContain("NASA FIRMS");
      expect(result.points.length).toBeGreaterThanOrEqual(1);

      const la = result.points[0];
      expect(la.lat).toBe(34.5);
      expect(la.lng).toBe(-118.2);
      expect(la.title).toContain("Fire Hotspot");
      expect(la.extra?.confidence).toBe("high");
    });

    it("should return empty on API error", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Timeout"));

      const result = await fetchFireHotspots(48);

      expect(result.layer).toBe("fires");
      expect(result.points).toEqual([]);
    });
  });

  describe("fetchAviationTraffic", () => {
    it("should parse OpenSky states array", async () => {
      const mockData = {
        time: 1700000000,
        states: [
          [
            "abc123",    // icao24
            "BAW123 ",   // callsign
            "United Kingdom", // origin
            1700000000,  // time_position
            1700000000,  // last_contact
            -0.46,       // longitude
            51.47,       // latitude
            10000,       // baro_altitude
            false,       // on_ground
            250,         // velocity (m/s)
            90,          // true_track
            5.0,         // vertical_rate
          ],
        ],
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockData,
      });

      const result = await fetchAviationTraffic();

      expect(result.layer).toBe("aviation");
      expect(result.source).toBe("OpenSky Network");
      expect(result.points).toHaveLength(1);

      const flight = result.points[0];
      expect(flight.lat).toBe(51.47);
      expect(flight.lng).toBe(-0.46);
      expect(flight.title).toBe("BAW123");
      expect(flight.extra?.originCountry).toBe("United Kingdom");
      expect(flight.extra?.altitude).toBe(10000);
      expect(flight.extra?.velocity).toBe(900); // 250 * 3.6
      expect(flight.extra?.onGround).toBe(false);
    });

    it("should support bounding box filter", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ states: [] }),
      });

      await fetchAviationTraffic({ lamin: 40, lamax: 60, lomin: -10, lomax: 30 });

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining("lamin=40"),
        expect.any(Object)
      );
    });

    it("should return empty on API error", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Rate limited"));

      const result = await fetchAviationTraffic({ lamin: 0, lamax: 1, lomin: 0, lomax: 1 });

      expect(result.layer).toBe("aviation");
      expect(result.points).toEqual([]);
    });
  });

  describe("fetchInternetOutages", () => {
    it("should return LayerData structure on API error", async () => {
      mockFetch.mockRejectedValueOnce(new Error("IODA unavailable"));

      const result = await fetchInternetOutages();

      expect(result.layer).toBe("outages");
      expect(result.source).toContain("IODA");
      expect(Array.isArray(result.points)).toBe(true);
    });

    it("should handle empty response", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: [] }),
      });

      const result = await fetchInternetOutages();

      expect(result.layer).toBe("outages");
      expect(result.points).toEqual([]);
    });
  });

  describe("general behavior", () => {
    it("all layer functions return consistent LayerData shape", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({ features: [], states: [], data: [] }),
        text: async () => "latitude,longitude\n",
      });

      const layers = await Promise.all([
        fetchEarthquakes(1, "hour"),
        fetchFireHotspots(1),
        fetchAviationTraffic(),
        fetchInternetOutages(),
      ]);

      for (const layer of layers) {
        expect(layer).toHaveProperty("layer");
        expect(layer).toHaveProperty("points");
        expect(layer).toHaveProperty("fetchedAt");
        expect(layer).toHaveProperty("source");
        expect(layer).toHaveProperty("sourceUrl");
        expect(Array.isArray(layer.points)).toBe(true);
        expect(typeof layer.fetchedAt).toBe("number");
      }
    });
  });
});
