import { logger } from "../logger";
/**
 * Live Geospatial Data Layers Service
 * Fetches real-time data from free public APIs:
 * - USGS Earthquake Hazards Program (earthquakes)
 * - NASA FIRMS (fire/thermal hotspots)
 * - OpenSky Network (live aviation)
 * - Georgia Tech IODA (internet outages)
 */

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const FETCH_TIMEOUT_MS = 15_000;

interface GeoPoint {
  lat: number;
  lng: number;
  title: string;
  detail: string;
  magnitude?: number;
  timestamp?: number;
  extra?: Record<string, any>;
}

interface LayerData {
  layer: string;
  points: GeoPoint[];
  fetchedAt: number;
  source: string;
  sourceUrl: string;
}

// In-memory cache
const cache: Record<string, LayerData> = {};

function isCacheValid(key: string): boolean {
  return !!cache[key] && Date.now() - cache[key].fetchedAt < CACHE_TTL_MS;
}

async function fetchWithTimeout(url: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

// ─── USGS Earthquakes ────────────────────────────────────────────────
// API: https://earthquake.usgs.gov/fdsnws/event/1/
// Free, no key required. Returns GeoJSON.
export async function fetchEarthquakes(minMagnitude = 2.5, period: "hour" | "day" | "week" | "month" = "day"): Promise<LayerData> {
  const cacheKey = `earthquakes_${minMagnitude}_${period}`;
  if (isCacheValid(cacheKey)) return cache[cacheKey];

  const url = `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/${minMagnitude}_${period}.geojson`;

  try {
    const res = await fetchWithTimeout(url);
    if (!res.ok) throw new Error(`USGS API returned ${res.status}`);
    const data = await res.json();

    const points: GeoPoint[] = (data.features ?? []).map((f: any) => ({
      lat: f.geometry?.coordinates?.[1] ?? 0,
      lng: f.geometry?.coordinates?.[0] ?? 0,
      title: f.properties?.place ?? "Unknown location",
      detail: `M${f.properties?.mag ?? "?"} · Depth ${f.geometry?.coordinates?.[2] ?? "?"}km`,
      magnitude: f.properties?.mag ?? 0,
      timestamp: f.properties?.time ?? Date.now(),
      extra: {
        mag: f.properties?.mag,
        depth: f.geometry?.coordinates?.[2],
        type: f.properties?.type,
        status: f.properties?.status,
        tsunami: f.properties?.tsunami,
        felt: f.properties?.felt,
        alert: f.properties?.alert,
        url: f.properties?.url,
      },
    }));

    const result: LayerData = {
      layer: "earthquakes",
      points,
      fetchedAt: Date.now(),
      source: "USGS Earthquake Hazards Program",
      sourceUrl: "https://earthquake.usgs.gov",
    };
    cache[cacheKey] = result;
    return result;
  } catch (err: any) {
    logger.error({ err: err.message }, "[GeoLayers] USGS fetch error:");
    if (cache[cacheKey]) return cache[cacheKey]; // return stale
    return { layer: "earthquakes", points: [], fetchedAt: Date.now(), source: "USGS", sourceUrl: "https://earthquake.usgs.gov" };
  }
}

// ─── NASA FIRMS Fire Hotspots ────────────────────────────────────────
// API: https://firms.modaps.eosdis.nasa.gov/api/area/csv/
// Free with MAP_KEY (public key available). Returns CSV.
// Using the open FIRMS active fire data endpoint (no key needed for recent 24h).
export async function fetchFireHotspots(hours = 24): Promise<LayerData> {
  const cacheKey = `fires_${hours}`;
  if (isCacheValid(cacheKey)) return cache[cacheKey];

  // Use the open FIRMS GeoJSON endpoint for MODIS/VIIRS active fires
  const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/OPEN_KEY/VIIRS_SNPP_NRT/world/1`;

  try {
    const res = await fetchWithTimeout(url, 20000);
    if (!res.ok) throw new Error(`NASA FIRMS API returned ${res.status}`);
    const csvText = await res.text();

    const lines = csvText.trim().split("\n");
    if (lines.length < 2) {
      return { layer: "fires", points: [], fetchedAt: Date.now(), source: "NASA FIRMS", sourceUrl: "https://firms.modaps.eosdis.nasa.gov" };
    }

    const headers = lines[0].split(",");
    const latIdx = headers.indexOf("latitude");
    const lngIdx = headers.indexOf("longitude");
    const brightIdx = headers.indexOf("bright_ti4");
    const confIdx = headers.indexOf("confidence");
    const dateIdx = headers.indexOf("acq_date");
    const timeIdx = headers.indexOf("acq_time");
    const frpIdx = headers.indexOf("frp");

    // Sample to max 500 points to avoid overwhelming the map
    const dataLines = lines.slice(1);
    const step = Math.max(1, Math.floor(dataLines.length / 500));

    const points: GeoPoint[] = [];
    for (let i = 0; i < dataLines.length && points.length < 500; i += step) {
      const cols = dataLines[i].split(",");
      const lat = parseFloat(cols[latIdx]);
      const lng = parseFloat(cols[lngIdx]);
      if (isNaN(lat) || isNaN(lng)) continue;

      const brightness = cols[brightIdx] ?? "?";
      const confidence = cols[confIdx] ?? "?";
      const date = cols[dateIdx] ?? "";
      const time = cols[timeIdx] ?? "";
      const frp = cols[frpIdx] ?? "?";

      points.push({
        lat,
        lng,
        title: `Fire Hotspot · ${confidence} confidence`,
        detail: `Brightness: ${brightness}K · FRP: ${frp}MW · ${date} ${time}`,
        magnitude: parseFloat(frp) || 0,
        timestamp: new Date(`${date}T${String(time).padStart(4, "0").slice(0, 2)}:${String(time).padStart(4, "0").slice(2)}:00Z`).getTime() || Date.now(),
        extra: { brightness, confidence, frp, date, time },
      });
    }

    const result: LayerData = {
      layer: "fires",
      points,
      fetchedAt: Date.now(),
      source: "NASA FIRMS (VIIRS/SNPP)",
      sourceUrl: "https://firms.modaps.eosdis.nasa.gov",
    };
    cache[cacheKey] = result;
    return result;
  } catch (err: any) {
    logger.error({ err: err.message }, "[GeoLayers] NASA FIRMS fetch error:");
    if (cache[cacheKey]) return cache[cacheKey];
    return { layer: "fires", points: [], fetchedAt: Date.now(), source: "NASA FIRMS", sourceUrl: "https://firms.modaps.eosdis.nasa.gov" };
  }
}

// ─── OpenSky Network Aviation ────────────────────────────────────────
// API: https://opensky-network.org/api/states/all
// Free, no key required. Returns JSON with live flight positions.
export async function fetchAviationTraffic(bounds?: { lamin: number; lamax: number; lomin: number; lomax: number }): Promise<LayerData> {
  const cacheKey = bounds ? `aviation_${bounds.lamin}_${bounds.lamax}_${bounds.lomin}_${bounds.lomax}` : "aviation_global";
  if (isCacheValid(cacheKey)) return cache[cacheKey];

  let url = "https://opensky-network.org/api/states/all";
  if (bounds) {
    url += `?lamin=${bounds.lamin}&lomin=${bounds.lomin}&lamax=${bounds.lamax}&lomax=${bounds.lomax}`;
  }

  try {
    const res = await fetchWithTimeout(url, 20000);
    if (!res.ok) throw new Error(`OpenSky API returned ${res.status}`);
    const data = await res.json();

    const states: any[] = data.states ?? [];
    // Sample to max 300 to avoid map overload
    const step = Math.max(1, Math.floor(states.length / 300));

    const points: GeoPoint[] = [];
    for (let i = 0; i < states.length && points.length < 300; i += step) {
      const s = states[i];
      const lat = s[6];
      const lng = s[5];
      if (lat == null || lng == null) continue;

      const callsign = (s[1] ?? "").trim();
      const origin = s[2] ?? "?";
      const altitude = s[7] != null ? Math.round(s[7]) : null;
      const velocity = s[9] != null ? Math.round(s[9] * 3.6) : null; // m/s to km/h
      const heading = s[10] != null ? Math.round(s[10]) : null;
      const onGround = s[8] ?? false;

      points.push({
        lat,
        lng,
        title: callsign || "Unknown aircraft",
        detail: `${origin} · ${onGround ? "On ground" : `Alt: ${altitude ?? "?"}m · ${velocity ?? "?"}km/h`}`,
        timestamp: (s[3] ?? Math.floor(Date.now() / 1000)) * 1000,
        extra: {
          callsign,
          originCountry: origin,
          altitude,
          velocity,
          heading,
          onGround,
          icao24: s[0],
          verticalRate: s[11],
        },
      });
    }

    const result: LayerData = {
      layer: "aviation",
      points,
      fetchedAt: Date.now(),
      source: "OpenSky Network",
      sourceUrl: "https://opensky-network.org",
    };
    cache[cacheKey] = result;
    return result;
  } catch (err: any) {
    logger.error({ err: err.message }, "[GeoLayers] OpenSky fetch error:");
    if (cache[cacheKey]) return cache[cacheKey];
    return { layer: "aviation", points: [], fetchedAt: Date.now(), source: "OpenSky Network", sourceUrl: "https://opensky-network.org" };
  }
}

// ─── IODA Internet Outages ───────────────────────────────────────────
// API: https://api.ioda.inetintel.cc.gatech.edu/v2/
// Free, no key required. Returns JSON with country-level outage signals.
export async function fetchInternetOutages(): Promise<LayerData> {
  const cacheKey = "internet_outages";
  if (isCacheValid(cacheKey)) return cache[cacheKey];

  const now = Math.floor(Date.now() / 1000);
  const from = now - 86400; // last 24h
  const url = `https://api.ioda.inetintel.cc.gatech.edu/v2/signals/raw/country?from=${from}&until=${now}`;

  // Country code to lat/lng mapping for plotting
  const COUNTRY_COORDS: Record<string, { lat: number; lng: number; name: string }> = {
    AF: { lat: 33.9, lng: 67.7, name: "Afghanistan" }, AL: { lat: 41.2, lng: 20.2, name: "Albania" },
    DZ: { lat: 28.0, lng: 1.7, name: "Algeria" }, AO: { lat: -11.2, lng: 17.9, name: "Angola" },
    AR: { lat: -38.4, lng: -63.6, name: "Argentina" }, AU: { lat: -25.3, lng: 133.8, name: "Australia" },
    BD: { lat: 23.7, lng: 90.4, name: "Bangladesh" }, BR: { lat: -14.2, lng: -51.9, name: "Brazil" },
    CN: { lat: 35.9, lng: 104.2, name: "China" }, CO: { lat: 4.6, lng: -74.3, name: "Colombia" },
    CD: { lat: -4.0, lng: 21.8, name: "DR Congo" }, EG: { lat: 26.8, lng: 30.8, name: "Egypt" },
    ET: { lat: 9.1, lng: 40.5, name: "Ethiopia" }, FR: { lat: 46.2, lng: 2.2, name: "France" },
    DE: { lat: 51.2, lng: 10.5, name: "Germany" }, GH: { lat: 7.9, lng: -1.0, name: "Ghana" },
    IN: { lat: 20.6, lng: 79.0, name: "India" }, ID: { lat: -0.8, lng: 113.9, name: "Indonesia" },
    IR: { lat: 32.4, lng: 53.7, name: "Iran" }, IQ: { lat: 33.2, lng: 43.7, name: "Iraq" },
    IL: { lat: 31.0, lng: 34.9, name: "Israel" }, IT: { lat: 41.9, lng: 12.6, name: "Italy" },
    JP: { lat: 36.2, lng: 138.3, name: "Japan" }, KE: { lat: -0.0, lng: 37.9, name: "Kenya" },
    LY: { lat: 26.3, lng: 17.2, name: "Libya" }, MY: { lat: 4.2, lng: 101.9, name: "Malaysia" },
    MX: { lat: 23.6, lng: -102.6, name: "Mexico" }, MM: { lat: 21.9, lng: 96.0, name: "Myanmar" },
    NG: { lat: 9.1, lng: 8.7, name: "Nigeria" }, KP: { lat: 40.3, lng: 127.5, name: "North Korea" },
    PK: { lat: 30.4, lng: 69.3, name: "Pakistan" }, PH: { lat: 12.9, lng: 121.8, name: "Philippines" },
    RU: { lat: 61.5, lng: 105.3, name: "Russia" }, SA: { lat: 23.9, lng: 45.1, name: "Saudi Arabia" },
    ZA: { lat: -30.6, lng: 22.9, name: "South Africa" }, SD: { lat: 12.9, lng: 30.2, name: "Sudan" },
    SY: { lat: 34.8, lng: 39.0, name: "Syria" }, TH: { lat: 15.9, lng: 100.9, name: "Thailand" },
    TR: { lat: 38.9, lng: 35.2, name: "Turkey" }, UA: { lat: 48.4, lng: 31.2, name: "Ukraine" },
    AE: { lat: 23.4, lng: 53.8, name: "UAE" }, GB: { lat: 55.4, lng: -3.4, name: "UK" },
    US: { lat: 37.1, lng: -95.7, name: "USA" }, VE: { lat: 6.4, lng: -66.6, name: "Venezuela" },
    VN: { lat: 14.1, lng: 108.3, name: "Vietnam" }, YE: { lat: 15.6, lng: 48.5, name: "Yemen" },
  };

  try {
    const res = await fetchWithTimeout(url, 20000);
    if (!res.ok) throw new Error(`IODA API returned ${res.status}`);
    const data = await res.json();

    const points: GeoPoint[] = [];
    const entries = data?.data ?? [];

    for (const entry of entries) {
      const code = entry.entity?.code?.toUpperCase();
      const coords = COUNTRY_COORDS[code];
      if (!coords) continue;

      // Check if there's a significant outage signal
      const scores = entry.scores ?? {};
      const bgpScore = scores.bgp ?? 1;
      const activeScore = scores.active ?? 1;
      const darknetScore = scores.darknet ?? 1;

      // Only show countries with notable outage signals (score < 0.8 = significant drop)
      const minScore = Math.min(bgpScore, activeScore, darknetScore);
      if (minScore >= 0.8) continue;

      const severityLabel = minScore < 0.3 ? "Major outage" : minScore < 0.5 ? "Significant disruption" : "Partial disruption";

      points.push({
        lat: coords.lat,
        lng: coords.lng,
        title: `${coords.name} — ${severityLabel}`,
        detail: `BGP: ${(bgpScore * 100).toFixed(0)}% · Active: ${(activeScore * 100).toFixed(0)}% · Darknet: ${(darknetScore * 100).toFixed(0)}%`,
        magnitude: 1 - minScore,
        timestamp: Date.now(),
        extra: {
          country: coords.name,
          countryCode: code,
          bgpScore,
          activeScore,
          darknetScore,
          severity: severityLabel,
        },
      });
    }

    const result: LayerData = {
      layer: "outages",
      points,
      fetchedAt: Date.now(),
      source: "Georgia Tech IODA",
      sourceUrl: "https://ioda.inetintel.cc.gatech.edu",
    };
    cache[cacheKey] = result;
    return result;
  } catch (err: any) {
    logger.error({ err: err.message }, "[GeoLayers] IODA fetch error:");
    if (cache[cacheKey]) return cache[cacheKey];
    return { layer: "outages", points: [], fetchedAt: Date.now(), source: "Georgia Tech IODA", sourceUrl: "https://ioda.inetintel.cc.gatech.edu" };
  }
}

// ─── Aggregate all layers ────────────────────────────────────────────
export async function fetchAllLayers(): Promise<Record<string, LayerData>> {
  const [earthquakes, fires, aviation, outages] = await Promise.allSettled([
    fetchEarthquakes(2.5, "day"),
    fetchFireHotspots(24),
    fetchAviationTraffic(),
    fetchInternetOutages(),
  ]);

  return {
    earthquakes: earthquakes.status === "fulfilled" ? earthquakes.value : { layer: "earthquakes", points: [], fetchedAt: Date.now(), source: "USGS", sourceUrl: "" },
    fires: fires.status === "fulfilled" ? fires.value : { layer: "fires", points: [], fetchedAt: Date.now(), source: "NASA FIRMS", sourceUrl: "" },
    aviation: aviation.status === "fulfilled" ? aviation.value : { layer: "aviation", points: [], fetchedAt: Date.now(), source: "OpenSky", sourceUrl: "" },
    outages: outages.status === "fulfilled" ? outages.value : { layer: "outages", points: [], fetchedAt: Date.now(), source: "IODA", sourceUrl: "" },
  };
}

// ─── Clear cache (for testing) ───────────────────────────────────────
export function clearGeoLayerCache() {
  Object.keys(cache).forEach(k => delete cache[k]);
}
