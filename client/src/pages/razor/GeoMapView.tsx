import { useState, useRef, useCallback, useEffect } from "react";
import GeoAlertZonesPanel from "./GeoAlertZonesPanel";
import { trpc } from "@/lib/trpc";
import { MapView } from "@/components/Map";
import { MapPin, Filter, Globe, X, ExternalLink, AlertTriangle, Layers, Plane, Flame, Wifi, Activity, Map as MapIcon } from "lucide-react";
import { useRegions } from "@/hooks/useRegions";
import { SEVERITY_COLORS, REGION_COLORS } from "./constants";

const SEVERITY_MARKER_COLORS: Record<string, string> = {
  critical: "#ef4444",
  high: "#f97316",
  medium: "#eab308",
  low: "#6b7280",
};

// Layer marker colors
const LAYER_COLORS = {
  earthquakes: "#a855f7",  // purple
  fires: "#ef4444",        // red-orange
  aviation: "#38bdf8",     // sky blue
  outages: "#f59e0b",      // amber
};

// Map style presets
const MAP_STYLES: Record<string, { label: string; icon: string; styles: google.maps.MapTypeStyle[] }> = {
  dark: {
    label: "Dark",
    icon: "🌙",
    styles: [
      { elementType: "geometry", stylers: [{ color: "#1a1f2e" }] },
      { elementType: "labels.text.stroke", stylers: [{ color: "#1a1f2e" }] },
      { elementType: "labels.text.fill", stylers: [{ color: "#6b7280" }] },
      { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#374151" }] },
      { featureType: "road", elementType: "geometry", stylers: [{ color: "#2d3748" }] },
      { featureType: "water", elementType: "geometry", stylers: [{ color: "#0f172a" }] },
      { featureType: "poi", stylers: [{ visibility: "off" }] },
    ],
  },
  satellite: {
    label: "Satellite",
    icon: "🛰️",
    styles: [],
  },
  terrain: {
    label: "Terrain",
    icon: "🏔️",
    styles: [
      { featureType: "poi", stylers: [{ visibility: "off" }] },
      { elementType: "labels.text.fill", stylers: [{ color: "#4b5563" }] },
    ],
  },
  light: {
    label: "Light",
    icon: "☀️",
    styles: [
      { elementType: "geometry", stylers: [{ color: "#f3f4f6" }] },
      { elementType: "labels.text.fill", stylers: [{ color: "#374151" }] },
      { featureType: "water", elementType: "geometry", stylers: [{ color: "#dbeafe" }] },
      { featureType: "poi", stylers: [{ visibility: "off" }] },
    ],
  },
};

export default function GeoMapView({ feed }: { feed: any[] }) {
  const { regions: REGIONS } = useRegions();
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<any[]>([]);
  const layerMarkersRef = useRef<Record<string, any[]>>({ earthquakes: [], fires: [], aviation: [], outages: [] });
  const choroplethRef = useRef<google.maps.Polygon[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);

  // Filters
  const [filterSeverity, setFilterSeverity] = useState<string>("all");
  const [filterRegion, setFilterRegion] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [filterDateRange, setFilterDateRange] = useState<string>("all");

  // Overlays
  const [showChoropleth, setShowChoropleth] = useState(false);
  const [choroplethCountry, setChoroplethCountry] = useState<any>(null);
  const [selectedEntry, setSelectedEntry] = useState<any>(null);

  // Live data layers
  const [activeLayers, setActiveLayers] = useState<Record<string, boolean>>({
    earthquakes: false,
    fires: false,
    aviation: false,
    outages: false,
  });
  const [showLayerPanel, setShowLayerPanel] = useState(false);

  // Map style
  const [mapStyle, setMapStyle] = useState<string>("dark");

  // Alert zones
  const [showAlertZones, setShowAlertZones] = useState(false);
  const [drawingMode, setDrawingMode] = useState<"circle" | "rectangle" | "polygon" | null>(null);
  const [drawnGeometry, setDrawnGeometry] = useState<any | null>(null);
  const drawingManagerRef = useRef<google.maps.drawing.DrawingManager | null>(null);
  const drawnOverlayRef = useRef<google.maps.MVCObject | null>(null);
  const zoneOverlaysRef = useRef<google.maps.MVCObject[]>([]);

  // Data queries — only fetch when layer is active
  const { data: earthquakeData } = trpc.geoLayers.earthquakes.useQuery(
    { minMagnitude: 2.5, period: "day" },
    { enabled: activeLayers.earthquakes, staleTime: 300000, refetchInterval: 300000 }
  );
  const { data: fireData } = trpc.geoLayers.fires.useQuery(
    { hours: 24 },
    { enabled: activeLayers.fires, staleTime: 300000, refetchInterval: 300000 }
  );
  const { data: aviationData } = trpc.geoLayers.aviation.useQuery(
    {},
    { enabled: activeLayers.aviation, staleTime: 60000, refetchInterval: 60000 }
  );
  const { data: outageData } = trpc.geoLayers.outages.useQuery(
    undefined,
    { enabled: activeLayers.outages, staleTime: 300000, refetchInterval: 300000 }
  );

  const { data: countryRisks = [] } = trpc.countryRisk.list.useQuery({}, { staleTime: 300000 });

  const categories = Array.from(new Set(feed.filter(e => e.category).map(e => e.category))).sort();
  const geoEntries = feed.filter((e: any) => e.lat && e.lng);
  const noGeoCount = feed.length - geoEntries.length;
  const dateRangeMs: Record<string, number> = { "24h": 86400000, "7d": 604800000, "30d": 2592000000 };

  const filteredEntries = geoEntries.filter((e: any) => {
    if (filterSeverity !== "all" && e.severity !== filterSeverity) return false;
    if (filterRegion !== "all" && e.region !== filterRegion) return false;
    if (filterCategory !== "all" && e.category !== filterCategory) return false;
    if (filterDateRange !== "all" && e.created_at) {
      const age = Date.now() - Number(e.created_at);
      if (age > (dateRangeMs[filterDateRange] ?? Infinity)) return false;
    }
    return true;
  });

  const clearMarkers = () => {
    markersRef.current.forEach(m => { try { m.map = null; } catch {} });
    markersRef.current = [];
  };

  const clearLayerMarkers = (layer: string) => {
    (layerMarkersRef.current[layer] ?? []).forEach((m: any) => { try { m.map = null; } catch {} });
    layerMarkersRef.current[layer] = [];
  };

  // ── Plot OSINT markers ──────────────────────────────────────────────
  const plotMarkers = useCallback((map: google.maps.Map) => {
    clearMarkers();
    if (infoWindowRef.current) infoWindowRef.current.close();
    infoWindowRef.current = new google.maps.InfoWindow();

    filteredEntries.forEach((entry: any) => {
      const color = SEVERITY_MARKER_COLORS[entry.severity] ?? "#6b7280";
      const pinEl = document.createElement("div");
      pinEl.style.cssText = `
        width: 14px; height: 14px; border-radius: 50%;
        background: ${color};
        border: 2px solid rgba(255,255,255,0.7);
        box-shadow: 0 0 8px ${color}80;
        cursor: pointer;
      `;
      if (entry.severity === "critical") {
        pinEl.style.width = "18px";
        pinEl.style.height = "18px";
        pinEl.style.boxShadow = `0 0 14px ${color}`;
      }

      const marker = new google.maps.marker.AdvancedMarkerElement({
        map,
        position: { lat: Number(entry.lat), lng: Number(entry.lng) },
        title: entry.title,
        content: pinEl,
      });

      marker.addListener("click", () => {
        setSelectedEntry(entry);
        const timeStr = entry.created_at ? new Date(Number(entry.created_at)).toLocaleString() : "Unknown";
        infoWindowRef.current!.setContent(`
          <div style="font-family:sans-serif;max-width:260px;padding:4px">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:${color};margin-bottom:4px">${entry.severity?.toUpperCase() ?? ""} · ${entry.region ?? ""}</div>
            <div style="font-size:13px;font-weight:600;margin-bottom:4px">${entry.title}</div>
            <div style="font-size:11px;color:#666;margin-bottom:4px">${entry.summary?.slice(0, 120) ?? ""}${(entry.summary?.length ?? 0) > 120 ? "..." : ""}</div>
            <div style="font-size:10px;color:#999">${entry.location ?? ""} · ${timeStr}</div>
          </div>
        `);
        infoWindowRef.current!.open({ map, anchor: marker });
      });

      markersRef.current.push(marker);
    });
  }, [filteredEntries]);

  // ── Plot layer-specific markers ─────────────────────────────────────
  const plotLayerMarkers = useCallback((map: google.maps.Map, layer: string, points: any[], color: string) => {
    clearLayerMarkers(layer);

    points.forEach((pt: any) => {
      const pinEl = document.createElement("div");

      if (layer === "earthquakes") {
        const size = Math.max(8, Math.min(24, (pt.magnitude ?? 3) * 4));
        pinEl.style.cssText = `
          width: ${size}px; height: ${size}px; border-radius: 50%;
          background: ${color}; opacity: 0.7;
          border: 1.5px solid rgba(255,255,255,0.5);
          box-shadow: 0 0 ${size}px ${color}60;
          cursor: pointer;
        `;
      } else if (layer === "fires") {
        pinEl.style.cssText = `
          width: 8px; height: 8px; border-radius: 50%;
          background: #ff6b35; opacity: 0.8;
          box-shadow: 0 0 6px #ff6b3580;
          cursor: pointer;
        `;
      } else if (layer === "aviation") {
        const heading = pt.extra?.heading ?? 0;
        pinEl.style.cssText = `
          width: 10px; height: 10px;
          background: ${color};
          clip-path: polygon(50% 0%, 0% 100%, 100% 100%);
          transform: rotate(${heading}deg);
          opacity: 0.85;
          cursor: pointer;
        `;
      } else if (layer === "outages") {
        const severity = pt.magnitude ?? 0.5;
        const size = Math.max(16, Math.min(32, severity * 40));
        pinEl.style.cssText = `
          width: ${size}px; height: ${size}px; border-radius: 50%;
          background: ${color}; opacity: ${0.3 + severity * 0.5};
          border: 2px dashed rgba(255,255,255,0.4);
          cursor: pointer;
        `;
      }

      const marker = new google.maps.marker.AdvancedMarkerElement({
        map,
        position: { lat: pt.lat, lng: pt.lng },
        title: pt.title,
        content: pinEl,
      });

      marker.addListener("click", () => {
        if (!infoWindowRef.current) infoWindowRef.current = new google.maps.InfoWindow();
        const sourceLabel = layer === "earthquakes" ? "USGS" : layer === "fires" ? "NASA FIRMS" : layer === "aviation" ? "OpenSky" : "IODA";
        infoWindowRef.current.setContent(`
          <div style="font-family:sans-serif;max-width:280px;padding:4px">
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:${color};margin-bottom:3px;letter-spacing:0.5px">${sourceLabel} · ${layer.toUpperCase()}</div>
            <div style="font-size:13px;font-weight:600;margin-bottom:3px">${pt.title}</div>
            <div style="font-size:11px;color:#888;margin-bottom:3px">${pt.detail}</div>
            ${pt.timestamp ? `<div style="font-size:10px;color:#666">${new Date(pt.timestamp).toLocaleString()}</div>` : ""}
            ${pt.extra?.url ? `<a href="${pt.extra.url}" target="_blank" style="font-size:10px;color:${color}">View details →</a>` : ""}
          </div>
        `);
        infoWindowRef.current.open({ map, anchor: marker });
      });

      layerMarkersRef.current[layer].push(marker);
    });
  }, []);

  // ── Drawing helpers for alert zones ─────────────────────────────────
  const clearDrawing = useCallback(() => {
    setDrawingMode(null);
    setDrawnGeometry(null);
    if (drawnOverlayRef.current) {
      (drawnOverlayRef.current as any).setMap?.(null);
      drawnOverlayRef.current = null;
    }
    if (drawingManagerRef.current) {
      drawingManagerRef.current.setDrawingMode(null);
    }
  }, []);

  const startDrawing = useCallback((mode: "circle" | "rectangle" | "polygon") => {
    // Clear any previous drawing
    if (drawnOverlayRef.current) {
      (drawnOverlayRef.current as any).setMap?.(null);
      drawnOverlayRef.current = null;
    }
    setDrawnGeometry(null);
    setDrawingMode(mode);

    if (!mapRef.current) return;
    const map = mapRef.current;

    // Remove old drawing manager
    if (drawingManagerRef.current) {
      drawingManagerRef.current.setMap(null);
      drawingManagerRef.current = null;
    }

    const gmMode = mode === "circle" ? google.maps.drawing.OverlayType.CIRCLE
      : mode === "rectangle" ? google.maps.drawing.OverlayType.RECTANGLE
      : google.maps.drawing.OverlayType.POLYGON;

    const dm = new google.maps.drawing.DrawingManager({
      drawingMode: gmMode,
      drawingControl: false,
      circleOptions: { fillColor: "#3b82f6", fillOpacity: 0.15, strokeColor: "#3b82f6", strokeWeight: 2, editable: true },
      rectangleOptions: { fillColor: "#3b82f6", fillOpacity: 0.15, strokeColor: "#3b82f6", strokeWeight: 2, editable: true },
      polygonOptions: { fillColor: "#3b82f6", fillOpacity: 0.15, strokeColor: "#3b82f6", strokeWeight: 2, editable: true },
    });
    dm.setMap(map);
    drawingManagerRef.current = dm;

    google.maps.event.addListenerOnce(dm, "overlaycomplete", (e: any) => {
      dm.setDrawingMode(null);
      drawnOverlayRef.current = e.overlay;

      if (mode === "circle") {
        const circle = e.overlay as google.maps.Circle;
        const center = circle.getCenter()!;
        setDrawnGeometry({
          type: "circle",
          data: { center: { lat: center.lat(), lng: center.lng() }, radiusKm: Math.round(circle.getRadius() / 1000 * 100) / 100 },
        });
      } else if (mode === "rectangle") {
        const rect = e.overlay as google.maps.Rectangle;
        const bounds = rect.getBounds()!;
        setDrawnGeometry({
          type: "rectangle",
          data: {
            northEast: { lat: bounds.getNorthEast().lat(), lng: bounds.getNorthEast().lng() },
            southWest: { lat: bounds.getSouthWest().lat(), lng: bounds.getSouthWest().lng() },
          },
        });
      } else if (mode === "polygon") {
        const polygon = e.overlay as google.maps.Polygon;
        const path = polygon.getPath();
        const points: { lat: number; lng: number }[] = [];
        for (let i = 0; i < path.getLength(); i++) {
          const pt = path.getAt(i);
          points.push({ lat: pt.lat(), lng: pt.lng() });
        }
        setDrawnGeometry({ type: "polygon", data: { points } });
      }
      setDrawingMode(null);
    });
  }, []);

  // ── Map ready handler ───────────────────────────────────────────────
  const handleMapReady = useCallback((map: google.maps.Map) => {
    mapRef.current = map;
    const style = MAP_STYLES[mapStyle];
    if (mapStyle === "satellite") {
      map.setMapTypeId("hybrid");
    } else if (mapStyle === "terrain") {
      map.setMapTypeId("terrain");
      map.setOptions({ styles: style.styles });
    } else {
      map.setMapTypeId("roadmap");
      map.setOptions({ styles: style.styles });
    }
    plotMarkers(map);
  }, [plotMarkers, mapStyle]);

  // Re-plot OSINT markers on filter change
  useEffect(() => {
    if (mapRef.current) plotMarkers(mapRef.current);
  }, [filteredEntries.length, filterSeverity, filterRegion, filterCategory, filterDateRange, plotMarkers]);

  // Apply map style changes
  useEffect(() => {
    if (!mapRef.current) return;
    const style = MAP_STYLES[mapStyle];
    if (mapStyle === "satellite") {
      mapRef.current.setMapTypeId("hybrid");
    } else if (mapStyle === "terrain") {
      mapRef.current.setMapTypeId("terrain");
      mapRef.current.setOptions({ styles: style.styles });
    } else {
      mapRef.current.setMapTypeId("roadmap");
      mapRef.current.setOptions({ styles: style.styles });
    }
  }, [mapStyle]);

  // ── Layer data effects ──────────────────────────────────────────────
  useEffect(() => {
    if (!mapRef.current) return;
    if (activeLayers.earthquakes && earthquakeData?.points?.length) {
      plotLayerMarkers(mapRef.current, "earthquakes", earthquakeData.points, LAYER_COLORS.earthquakes);
    } else {
      clearLayerMarkers("earthquakes");
    }
  }, [activeLayers.earthquakes, earthquakeData, plotLayerMarkers]);

  useEffect(() => {
    if (!mapRef.current) return;
    if (activeLayers.fires && fireData?.points?.length) {
      plotLayerMarkers(mapRef.current, "fires", fireData.points, LAYER_COLORS.fires);
    } else {
      clearLayerMarkers("fires");
    }
  }, [activeLayers.fires, fireData, plotLayerMarkers]);

  useEffect(() => {
    if (!mapRef.current) return;
    if (activeLayers.aviation && aviationData?.points?.length) {
      plotLayerMarkers(mapRef.current, "aviation", aviationData.points, LAYER_COLORS.aviation);
    } else {
      clearLayerMarkers("aviation");
    }
  }, [activeLayers.aviation, aviationData, plotLayerMarkers]);

  useEffect(() => {
    if (!mapRef.current) return;
    if (activeLayers.outages && outageData?.points?.length) {
      plotLayerMarkers(mapRef.current, "outages", outageData.points, LAYER_COLORS.outages);
    } else {
      clearLayerMarkers("outages");
    }
  }, [activeLayers.outages, outageData, plotLayerMarkers]);

  // ── Country Risk Choropleth ─────────────────────────────────────────
  const RISK_COLORS: Record<string, string> = { Critical: "rgba(239,68,68,0.35)", High: "rgba(249,115,22,0.3)", Medium: "rgba(234,179,8,0.2)", Low: "rgba(34,197,94,0.12)" };
  const RISK_STROKE: Record<string, string> = { Critical: "#ef4444", High: "#f97316", Medium: "#eab308", Low: "#22c55e" };

  const clearChoropleth = useCallback(() => {
    choroplethRef.current.forEach(p => p.setMap(null));
    choroplethRef.current = [];
  }, []);

  useEffect(() => {
    if (!mapRef.current || !showChoropleth || countryRisks.length === 0) {
      clearChoropleth();
      return;
    }
    clearChoropleth();
    const COUNTRY_CENTROIDS: Record<string, { lat: number; lng: number }> = {
      AF: { lat: 33.9, lng: 67.7 }, AL: { lat: 41.2, lng: 20.2 }, DZ: { lat: 28.0, lng: 1.7 },
      AO: { lat: -11.2, lng: 17.9 }, AR: { lat: -38.4, lng: -63.6 }, AM: { lat: 40.1, lng: 45.0 },
      AU: { lat: -25.3, lng: 133.8 }, AT: { lat: 47.5, lng: 14.6 }, AZ: { lat: 40.1, lng: 47.6 },
      BH: { lat: 26.0, lng: 50.6 }, BD: { lat: 23.7, lng: 90.4 }, BY: { lat: 53.7, lng: 27.9 },
      BE: { lat: 50.5, lng: 4.5 }, BR: { lat: -14.2, lng: -51.9 }, BG: { lat: 42.7, lng: 25.5 },
      KH: { lat: 12.6, lng: 105.0 }, CA: { lat: 56.1, lng: -106.3 }, CL: { lat: -35.7, lng: -71.5 },
      CN: { lat: 35.9, lng: 104.2 }, CO: { lat: 4.6, lng: -74.3 }, HR: { lat: 45.1, lng: 15.2 },
      CY: { lat: 35.1, lng: 33.4 }, CZ: { lat: 49.8, lng: 15.5 }, DK: { lat: 56.3, lng: 9.5 },
      EG: { lat: 26.8, lng: 30.8 }, EE: { lat: 58.6, lng: 25.0 }, ET: { lat: 9.1, lng: 40.5 },
      FI: { lat: 61.9, lng: 25.7 }, FR: { lat: 46.2, lng: 2.2 }, GE: { lat: 42.3, lng: 43.4 },
      DE: { lat: 51.2, lng: 10.5 }, GH: { lat: 7.9, lng: -1.0 }, GR: { lat: 39.1, lng: 21.8 },
      HK: { lat: 22.4, lng: 114.1 }, HU: { lat: 47.2, lng: 19.5 }, IN: { lat: 20.6, lng: 79.0 },
      ID: { lat: -0.8, lng: 113.9 }, IR: { lat: 32.4, lng: 53.7 }, IQ: { lat: 33.2, lng: 43.7 },
      IE: { lat: 53.1, lng: -7.7 }, IL: { lat: 31.0, lng: 34.9 }, IT: { lat: 41.9, lng: 12.6 },
      JP: { lat: 36.2, lng: 138.3 }, JO: { lat: 30.6, lng: 36.2 }, KZ: { lat: 48.0, lng: 68.0 },
      KE: { lat: -0.0, lng: 37.9 }, KW: { lat: 29.3, lng: 47.5 }, LV: { lat: 56.9, lng: 24.1 },
      LB: { lat: 33.9, lng: 35.9 }, LY: { lat: 26.3, lng: 17.2 }, LT: { lat: 55.2, lng: 23.9 },
      MY: { lat: 4.2, lng: 101.9 }, MX: { lat: 23.6, lng: -102.6 }, MA: { lat: 31.8, lng: -7.1 },
      MM: { lat: 21.9, lng: 96.0 }, NL: { lat: 52.1, lng: 5.3 }, NZ: { lat: -40.9, lng: 174.9 },
      NG: { lat: 9.1, lng: 8.7 }, KP: { lat: 40.3, lng: 127.5 }, NO: { lat: 60.5, lng: 8.5 },
      OM: { lat: 21.5, lng: 55.9 }, PK: { lat: 30.4, lng: 69.3 }, PH: { lat: 12.9, lng: 121.8 },
      PL: { lat: 51.9, lng: 19.1 }, PT: { lat: 39.4, lng: -8.2 }, QA: { lat: 25.4, lng: 51.2 },
      RO: { lat: 45.9, lng: 25.0 }, RU: { lat: 61.5, lng: 105.3 }, SA: { lat: 23.9, lng: 45.1 },
      RS: { lat: 44.0, lng: 21.0 }, SG: { lat: 1.4, lng: 103.8 }, SK: { lat: 48.7, lng: 19.7 },
      ZA: { lat: -30.6, lng: 22.9 }, KR: { lat: 35.9, lng: 128.0 }, ES: { lat: 40.5, lng: -3.7 },
      LK: { lat: 7.9, lng: 80.8 }, SD: { lat: 12.9, lng: 30.2 }, SE: { lat: 60.1, lng: 18.6 },
      CH: { lat: 46.8, lng: 8.2 }, SY: { lat: 34.8, lng: 39.0 }, TW: { lat: 23.7, lng: 121.0 },
      TH: { lat: 15.9, lng: 100.9 }, TR: { lat: 38.9, lng: 35.2 }, UA: { lat: 48.4, lng: 31.2 },
      AE: { lat: 23.4, lng: 53.8 }, GB: { lat: 55.4, lng: -3.4 }, US: { lat: 37.1, lng: -95.7 },
      VE: { lat: 6.4, lng: -66.6 }, VN: { lat: 14.1, lng: 108.3 }, YE: { lat: 15.6, lng: 48.5 },
      ZM: { lat: -13.1, lng: 28.3 }, ZW: { lat: -19.0, lng: 29.2 },
    };

    countryRisks.forEach((cr: any) => {
      const code = cr.countryCode ?? cr.country_code;
      const rating = cr.riskRating ?? cr.risk_rating ?? "Medium";
      const centroid = COUNTRY_CENTROIDS[code];
      if (!centroid) return;

      const circle = new google.maps.Circle({
        map: mapRef.current!,
        center: centroid,
        radius: 350000,
        fillColor: RISK_COLORS[rating] ?? "rgba(100,100,100,0.1)",
        fillOpacity: 0.6,
        strokeColor: RISK_STROKE[rating] ?? "#666",
        strokeWeight: 1,
        strokeOpacity: 0.5,
        clickable: true,
      });

      circle.addListener("click", () => {
        setChoroplethCountry(cr);
        setSelectedEntry(null);
      });

      choroplethRef.current.push(circle as any);
    });
  }, [showChoropleth, countryRisks, clearChoropleth]);

  const severityCounts = { critical: 0, high: 0, medium: 0, low: 0 };
  geoEntries.forEach((e: any) => { if (e.severity in severityCounts) (severityCounts as any)[e.severity]++; });

  const toggleLayer = (layer: string) => {
    setActiveLayers(prev => ({ ...prev, [layer]: !prev[layer] }));
  };

  const activeLayerCount = Object.values(activeLayers).filter(Boolean).length;

  const LAYER_DEFS = [
    { key: "earthquakes", label: "Earthquakes", icon: <Activity size={12} />, color: LAYER_COLORS.earthquakes, source: "USGS", count: earthquakeData?.points?.length },
    { key: "fires", label: "Fire Hotspots", icon: <Flame size={12} />, color: LAYER_COLORS.fires, source: "NASA FIRMS", count: fireData?.points?.length },
    { key: "aviation", label: "Live Aviation", icon: <Plane size={12} />, color: LAYER_COLORS.aviation, source: "OpenSky", count: aviationData?.points?.length },
    { key: "outages", label: "Internet Outages", icon: <Wifi size={12} />, color: LAYER_COLORS.outages, source: "IODA", count: outageData?.points?.length },
  ];

  return (
    <div className="space-y-4">
      {/* Header row */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
            <MapPin size={16} className="text-primary" /> Geo-Intelligence Map
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {filteredEntries.length} of {geoEntries.length} geo-tagged entries plotted
            {noGeoCount > 0 && <span className="ml-1 text-muted-foreground">({noGeoCount} without coordinates)</span>}
            {activeLayerCount > 0 && <span className="ml-1 text-primary">· {activeLayerCount} live layer{activeLayerCount > 1 ? "s" : ""} active</span>}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Filter size={12} className="text-muted-foreground" />
          <select value={filterSeverity} onChange={e => setFilterSeverity(e.target.value)} className="bg-card border border-border text-foreground text-xs rounded px-2 py-1">
            <option value="all">All severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select value={filterRegion} onChange={e => setFilterRegion(e.target.value)} className="bg-card border border-border text-foreground text-xs rounded px-2 py-1">
            <option value="all">All regions</option>
            {REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
          {categories.length > 0 && (
            <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)} className="bg-card border border-border text-foreground text-xs rounded px-2 py-1">
              <option value="all">All categories</option>
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
          <select value={filterDateRange} onChange={e => setFilterDateRange(e.target.value)} className="bg-card border border-border text-foreground text-xs rounded px-2 py-1">
            <option value="all">All time</option>
            <option value="24h">Last 24h</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>
          <button onClick={() => setShowChoropleth(v => !v)} className={`flex items-center gap-1 text-xs px-2 py-1 rounded border transition-colors ${showChoropleth ? 'bg-primary/20 border-primary text-primary' : 'bg-card border-border text-muted-foreground hover:text-foreground'}`}>
            <Globe size={10} /> Risk Overlay
          </button>
          <button onClick={() => setShowLayerPanel(v => !v)} className={`flex items-center gap-1 text-xs px-2 py-1 rounded border transition-colors ${activeLayerCount > 0 ? 'bg-primary/20 border-primary text-primary' : 'bg-card border-border text-muted-foreground hover:text-foreground'}`}>
            <Layers size={10} /> Live Layers {activeLayerCount > 0 && `(${activeLayerCount})`}
          </button>
          <button onClick={() => setShowAlertZones(v => !v)} className={`flex items-center gap-1 text-xs px-2 py-1 rounded border transition-colors ${showAlertZones ? 'bg-primary/20 border-primary text-primary' : 'bg-card border-border text-muted-foreground hover:text-foreground'}`}>
            <MapPin size={10} /> Alert Zones
          </button>
        </div>
      </div>

      {/* Severity legend */}
      <div className="flex items-center gap-4 flex-wrap">
        {Object.entries(severityCounts).map(([sev, count]) => (
          <div key={sev} className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <div className="w-3 h-3 rounded-full" style={{ background: SEVERITY_MARKER_COLORS[sev] }} />
            <span className="capitalize">{sev}</span>
            <span className="text-muted-foreground">({count})</span>
          </div>
        ))}
      </div>

      {/* Choropleth legend */}
      {showChoropleth && (
        <div className="flex items-center gap-4 flex-wrap">
          <span className="text-[10px] text-muted-foreground font-medium">Country Risk:</span>
          {[{ label: 'Critical', color: '#ef4444' }, { label: 'High', color: '#f97316' }, { label: 'Medium', color: '#eab308' }, { label: 'Low', color: '#22c55e' }].map(r => (
            <div key={r.label} className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <div className="w-3 h-3 rounded-full opacity-60" style={{ background: r.color }} />
              <span>{r.label}</span>
            </div>
          ))}
          <span className="text-[10px] text-muted-foreground italic">({countryRisks.length} countries)</span>
        </div>
      )}

      {/* Live Layers panel */}
      {showLayerPanel && (
        <div className="bg-card border border-border rounded-lg p-3 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers size={14} className="text-primary" />
              <span className="text-xs font-semibold text-foreground">Live Data Layers</span>
            </div>
            <div className="flex items-center gap-2">
              {/* Map style switcher */}
              <div className="flex items-center gap-1 mr-2">
                <MapIcon size={10} className="text-muted-foreground" />
                {Object.entries(MAP_STYLES).map(([key, style]) => (
                  <button
                    key={key}
                    onClick={() => setMapStyle(key)}
                    className={`text-[10px] px-1.5 py-0.5 rounded transition-colors ${mapStyle === key ? 'bg-primary/20 text-primary' : 'text-muted-foreground hover:text-foreground'}`}
                    title={style.label}
                  >
                    {style.icon}
                  </button>
                ))}
              </div>
              <button onClick={() => setShowLayerPanel(false)} className="text-muted-foreground hover:text-foreground"><X size={12} /></button>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {LAYER_DEFS.map(layer => (
              <button
                key={layer.key}
                onClick={() => toggleLayer(layer.key)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-left transition-all ${
                  activeLayers[layer.key]
                    ? 'border-primary/50 bg-primary/10'
                    : 'border-border bg-background hover:border-border/80'
                }`}
              >
                <div className="flex items-center justify-center w-6 h-6 rounded-full" style={{ background: activeLayers[layer.key] ? `${layer.color}30` : 'transparent' }}>
                  <span style={{ color: activeLayers[layer.key] ? layer.color : undefined }} className={activeLayers[layer.key] ? '' : 'text-muted-foreground'}>
                    {layer.icon}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium text-foreground truncate">{layer.label}</div>
                  <div className="text-[10px] text-muted-foreground">
                    {activeLayers[layer.key] && layer.count != null ? `${layer.count} points · ` : ""}{layer.source}
                  </div>
                </div>
                <div className={`w-2 h-2 rounded-full ${activeLayers[layer.key] ? 'bg-green-500' : 'bg-muted'}`} />
              </button>
            ))}
          </div>
          {activeLayerCount > 0 && (
            <div className="flex items-center gap-3 flex-wrap pt-1">
              {LAYER_DEFS.filter(l => activeLayers[l.key]).map(l => (
                <div key={l.key} className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ background: l.color }} />
                  <span>{l.label}</span>
                  {l.count != null && <span className="text-muted-foreground">({l.count})</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Map + side panel */}
      <div className="flex gap-4">
        <div className="flex-1 rounded-xl overflow-hidden border border-border relative" style={{ minHeight: 520 }}>
          <MapView className="w-full h-[520px]" initialCenter={{ lat: 20, lng: 0 }} initialZoom={2} onMapReady={handleMapReady} />
          <GeoAlertZonesPanel
            isOpen={showAlertZones}
            onClose={() => setShowAlertZones(false)}
            onDrawCircle={() => startDrawing("circle")}
            onDrawRectangle={() => startDrawing("rectangle")}
            onDrawPolygon={() => startDrawing("polygon")}
            drawingMode={drawingMode}
            drawnGeometry={drawnGeometry}
            onClearDrawing={clearDrawing}
            mapRef={mapRef.current}
          />
        </div>

        {choroplethCountry && !selectedEntry && (
          <div className="w-80 shrink-0 bg-background border border-border rounded-xl p-4 space-y-3 overflow-y-auto" style={{ maxHeight: 520 }}>
            <div className="flex items-start justify-between">
              <div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                  (choroplethCountry.riskRating ?? choroplethCountry.risk_rating) === 'Critical' ? 'bg-red-600 text-foreground' :
                  (choroplethCountry.riskRating ?? choroplethCountry.risk_rating) === 'High' ? 'bg-orange-500 text-foreground' :
                  (choroplethCountry.riskRating ?? choroplethCountry.risk_rating) === 'Medium' ? 'bg-yellow-500 text-black' :
                  'bg-green-600 text-foreground'
                }`}>
                  {(choroplethCountry.riskRating ?? choroplethCountry.risk_rating)?.toUpperCase()} RISK
                </span>
                <div className="text-sm font-semibold text-foreground mt-2">{choroplethCountry.countryName ?? choroplethCountry.country_name}</div>
                <div className="text-[10px] text-muted-foreground">{choroplethCountry.countryCode ?? choroplethCountry.country_code} · {choroplethCountry.region}</div>
              </div>
              <button onClick={() => setChoroplethCountry(null)} className="text-muted-foreground hover:text-foreground"><X size={14} /></button>
            </div>
            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Threat Scores</div>
              {[
                { label: 'Terrorism', val: choroplethCountry.terrorismScore ?? choroplethCountry.terrorism_score },
                { label: 'Crime', val: choroplethCountry.crimeScore ?? choroplethCountry.crime_score },
                { label: 'Civil Unrest', val: choroplethCountry.civilUnrestScore ?? choroplethCountry.civil_unrest_score },
                { label: 'Health', val: choroplethCountry.healthScore ?? choroplethCountry.health_score },
                { label: 'Natural Disaster', val: choroplethCountry.naturalDisasterScore ?? choroplethCountry.natural_disaster_score },
                { label: 'Transport', val: choroplethCountry.transportScore ?? choroplethCountry.transport_score },
              ].map(({ label, val }) => (
                <div key={label} className="flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground w-24 shrink-0">{label}</span>
                  <div className="flex-1 h-1.5 bg-card rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${Math.min((val ?? 0) * 20, 100)}%`, background: (val ?? 0) >= 4 ? '#ef4444' : (val ?? 0) >= 3 ? '#f97316' : (val ?? 0) >= 2 ? '#eab308' : '#22c55e' }} />
                  </div>
                  <span className="text-[10px] font-mono text-foreground w-4 text-right">{val ?? 0}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted-foreground">Trend:</span>
              <span className={`font-medium ${choroplethCountry.trend === 'Deteriorating' ? 'text-red-400' : choroplethCountry.trend === 'Improving' ? 'text-green-400' : 'text-muted-foreground'}`}>{choroplethCountry.trend ?? 'Stable'}</span>
            </div>
            {choroplethCountry.summary && (
              <div>
                <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Summary</div>
                <p className="text-xs text-muted-foreground leading-relaxed">{choroplethCountry.summary}</p>
              </div>
            )}
            {(choroplethCountry.keyThreats ?? choroplethCountry.key_threats) && (
              <div>
                <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Key Threats</div>
                <p className="text-xs text-muted-foreground leading-relaxed">{choroplethCountry.keyThreats ?? choroplethCountry.key_threats}</p>
              </div>
            )}
            {(choroplethCountry.travelAdvice ?? choroplethCountry.travel_advice) && (
              <div>
                <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Travel Advisory</div>
                <p className="text-xs text-muted-foreground leading-relaxed">{choroplethCountry.travelAdvice ?? choroplethCountry.travel_advice}</p>
              </div>
            )}
            {(choroplethCountry.lastReviewedAt ?? choroplethCountry.last_reviewed_at) && (
              <div className="text-[10px] text-muted-foreground">
                Last reviewed: {new Date(choroplethCountry.lastReviewedAt ?? choroplethCountry.last_reviewed_at).toLocaleDateString()}
              </div>
            )}
          </div>
        )}

        {selectedEntry && (
          <div className="w-72 shrink-0 bg-background border border-border rounded-xl p-4 space-y-3">
            <div className="flex items-start justify-between">
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${SEVERITY_COLORS[selectedEntry.severity] ?? "bg-muted text-foreground"}`}>
                {selectedEntry.severity?.toUpperCase()}
              </span>
              <button onClick={() => setSelectedEntry(null)} className="text-muted-foreground hover:text-foreground"><X size={14} /></button>
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground leading-snug">{selectedEntry.title}</div>
              {selectedEntry.location && (
                <div className="flex items-center gap-1 text-xs text-primary mt-1"><MapPin size={10} /> {selectedEntry.location}</div>
              )}
            </div>
            {selectedEntry.summary && <p className="text-xs text-muted-foreground leading-relaxed">{selectedEntry.summary}</p>}
            <div className="space-y-1 text-[10px] text-muted-foreground">
              {selectedEntry.region && <div>Region: <span className={REGION_COLORS[selectedEntry.region] ?? "text-muted-foreground"}>{selectedEntry.region}</span></div>}
              {selectedEntry.monitor_id && <div>Monitor: <span className="text-muted-foreground">{selectedEntry.monitor_id}</span></div>}
              {selectedEntry.source && <div>Source: <span className="text-muted-foreground">{selectedEntry.source}</span></div>}
              {selectedEntry.created_at && <div>Time: <span className="text-muted-foreground">{new Date(Number(selectedEntry.created_at)).toLocaleString()}</span></div>}
            </div>
            {selectedEntry.source_url && (
              <a href={selectedEntry.source_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-primary hover:text-primary">
                <ExternalLink size={10} /> View source
              </a>
            )}
            {selectedEntry.escalated && (
              <div className="flex items-center gap-1.5 text-xs text-red-400"><AlertTriangle size={10} /> Escalated</div>
            )}
          </div>
        )}
      </div>

      {geoEntries.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <MapPin size={32} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">No geo-tagged entries yet.</p>
          <p className="text-xs mt-1">Add entries with a location field — coordinates are auto-resolved.</p>
        </div>
      )}
    </div>
  );
}
