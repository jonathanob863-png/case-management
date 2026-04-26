/**
 * SentinelGlobe — Reusable 3D globe component for the Intel Hub
 *
 * Uses globe.gl (same library as MonitorCore) with night-lights earth,
 * severity-coloured event points, animated arcs, country risk choropleth,
 * heatmap layer, and country drill-down click support.
 *
 * Props accept generic arrays so the parent can feed any data source.
 */
import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { Globe as GlobeIcon, Loader2, Flame } from "lucide-react";

// ── Public types ─────────────────────────────────────────────────────────────
export interface SentinelPoint {
  id: string | number;
  lat: number;
  lng: number;
  label: string;
  severity: string;        // critical | high | medium | low | info
  category?: string;       // e.g. "razor" | "location" | "personnel" | "alert"
  detail?: string;
  timestamp?: number;
  countryCode?: string;    // ISO-2 for drill-down matching
}

export interface SentinelArc {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  color: string;
  label: string;
}

export interface SentinelGlobeProps {
  points: SentinelPoint[];
  arcs?: SentinelArc[];
  showArcs?: boolean;
  corridorArc?: SentinelArc | null;  // highlighted corridor arc (thick, pulsing)
  choropleth?: Record<string, number>;  // ISO-2 → risk score 0-100
  showChoropleth?: boolean;
  showHeatmap?: boolean;
  onPointClick?: (pt: SentinelPoint) => void;
  onCountryClick?: (countryIso: string, countryName: string) => void;
  autoRotate?: boolean;
  className?: string;
}

// ── Severity palette ─────────────────────────────────────────────────────────
const SEV_COLOR: Record<string, string> = {
  critical: "#ef4444",
  high:     "#f97316",
  medium:   "#eab308",
  low:      "#22c55e",
  info:     "#3b82f6",
};

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ── Component ────────────────────────────────────────────────────────────────
export default function SentinelGlobe({
  points,
  arcs = [],
  showArcs = true,
  corridorArc = null,
  choropleth = {},
  showChoropleth = true,
  showHeatmap = false,
  onPointClick,
  onCountryClick,
  autoRotate = true,
  className = "",
}: SentinelGlobeProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const globeRef = useRef<any>(null);
  const geoJsonRef = useRef<any>(null);
  const [ready, setReady] = useState(false);

  // Transform points into globe.gl point data
  const pointsData = useMemo(() =>
    points.map(p => ({
      lat: p.lat,
      lng: p.lng,
      size: p.severity === "critical" ? 0.6 : p.severity === "high" ? 0.45 : 0.3,
      color: SEV_COLOR[p.severity] ?? "#3b82f6",
      point: p,
    })),
    [points]
  );

  // Heatmap data — aggregate points into weighted positions
  const heatmapData = useMemo(() => {
    if (!showHeatmap) return [];
    // Group by approximate grid cells (2° resolution)
    const grid: Record<string, { lat: number; lng: number; weight: number; count: number }> = {};
    points.forEach(p => {
      const key = `${Math.round(p.lat / 2) * 2}_${Math.round(p.lng / 2) * 2}`;
      if (!grid[key]) {
        grid[key] = { lat: p.lat, lng: p.lng, weight: 0, count: 0 };
      }
      const sevWeight = p.severity === "critical" ? 4 : p.severity === "high" ? 3 : p.severity === "medium" ? 2 : 1;
      grid[key].weight += sevWeight;
      grid[key].count += 1;
      // Average the position
      grid[key].lat = (grid[key].lat * (grid[key].count - 1) + p.lat) / grid[key].count;
      grid[key].lng = (grid[key].lng * (grid[key].count - 1) + p.lng) / grid[key].count;
    });
    return Object.values(grid);
  }, [points, showHeatmap]);

  // Initialise globe
  useEffect(() => {
    if (!wrapperRef.current) return;

    const innerDiv = document.createElement("div");
    innerDiv.style.width = "100%";
    innerDiv.style.height = "100%";
    wrapperRef.current.appendChild(innerDiv);
    containerRef.current = innerDiv;

    let globe: any;
    let destroyed = false;

    import("globe.gl").then(({ default: Globe }) => {
      if (destroyed || !innerDiv.isConnected) return;
      globe = new Globe(innerDiv);
      globeRef.current = globe;

      globe
        .globeImageUrl("//unpkg.com/three-globe/example/img/earth-night.jpg")
        .backgroundImageUrl("//unpkg.com/three-globe/example/img/night-sky.png")
        .atmosphereColor("#1e90ff")
        .atmosphereAltitude(0.18)
        // Points
        .pointsData([])
        .pointLat("lat")
        .pointLng("lng")
        .pointColor("color")
        .pointAltitude("size")
        .pointRadius(0.35)
        .pointsMerge(false)
        .onPointClick((pt: any) => {
          if (pt?.point && onPointClick) onPointClick(pt.point);
        })
        .pointLabel((pt: any) => {
          const p = pt?.point as SentinelPoint;
          if (!p) return "";
          const sevColor = SEV_COLOR[p.severity] ?? "#3b82f6";
          return `<div style="background:#0f172a;border:1px solid #334155;padding:8px 12px;border-radius:6px;max-width:280px;font-family:monospace;font-size:12px;color:#e2e8f0">
            <div style="color:${sevColor};font-weight:bold;margin-bottom:4px">${p.severity.toUpperCase()}${p.category ? ` — ${p.category.toUpperCase()}` : ""}</div>
            <div style="margin-bottom:4px">${p.label}</div>
            ${p.detail ? `<div style="color:#94a3b8;font-size:11px;margin-bottom:2px">${p.detail}</div>` : ""}
            ${p.timestamp ? `<div style="color:#64748b;font-size:10px">${timeAgo(p.timestamp)}</div>` : ""}
          </div>`;
        })
        // Polygons (choropleth) — initialise empty
        .polygonsData([])
        .polygonCapColor(() => "rgba(0,0,0,0)")
        .polygonSideColor(() => "rgba(0,0,0,0)")
        .polygonStrokeColor(() => "rgba(0,0,0,0)")
        // Heatmap (using hexBin layer) — initialise empty
        .hexBinPointsData([])
        .hexBinPointLat("lat")
        .hexBinPointLng("lng")
        .hexBinPointWeight("weight")
        .hexBinResolution(3)
        .hexAltitude((d: any) => Math.min(d.sumWeight * 0.015, 0.5))
        .hexTopColor((d: any) => {
          const w = d.sumWeight;
          if (w >= 12) return "rgba(239,68,68,0.85)";
          if (w >= 8)  return "rgba(249,115,22,0.75)";
          if (w >= 4)  return "rgba(234,179,8,0.65)";
          return "rgba(34,197,94,0.5)";
        })
        .hexSideColor((d: any) => {
          const w = d.sumWeight;
          if (w >= 12) return "rgba(239,68,68,0.4)";
          if (w >= 8)  return "rgba(249,115,22,0.3)";
          if (w >= 4)  return "rgba(234,179,8,0.25)";
          return "rgba(34,197,94,0.2)";
        })
        .hexLabel((d: any) => {
          return `<div style="background:#0f172a;border:1px solid #334155;padding:6px 10px;border-radius:5px;font-family:monospace;font-size:12px;color:#e2e8f0">
            <span style="color:#f97316;font-weight:bold">${d.points?.length ?? 0}</span> incidents · weight <span style="color:#eab308">${Math.round(d.sumWeight)}</span>
          </div>`;
        });

      // Rings layer for incident pulse animations
      globe
        .ringsData([])
        .ringLat("lat")
        .ringLng("lng")
        .ringColor("color")
        .ringMaxRadius("maxR")
        .ringPropagationSpeed("speed")
        .ringRepeatPeriod("period")
        .ringAltitude(0.002);

      globe.controls().autoRotate = autoRotate;
      globe.controls().autoRotateSpeed = 0.25;
      globe.controls().enableZoom = true;

      // Pre-fetch GeoJSON for choropleth + country click
      fetch("https://raw.githubusercontent.com/holtzy/D3-graph-gallery/master/DATA/world.geojson")
        .then(r => r.json())
        .then((geojson: any) => {
          geoJsonRef.current = geojson;
        })
        .catch(console.error);

      setReady(true);
    }).catch(console.error);

    return () => {
      destroyed = true;
      if (globe) {
        try {
          globe.controls()?.dispose?.();
          globe._destructor?.();
        } catch {}
        globeRef.current = null;
      }
      if (innerDiv.parentNode) {
        try { innerDiv.parentNode.removeChild(innerDiv); } catch {}
      }
      containerRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Pulse ring data for critical/high incidents
  const ringsData = useMemo(() => {
    return points
      .filter(p => p.severity === "critical" || p.severity === "high")
      .map(p => ({
        lat: p.lat,
        lng: p.lng,
        maxR: p.severity === "critical" ? 5 : 3,
        speed: p.severity === "critical" ? 3 : 2,
        period: p.severity === "critical" ? 1200 : 2000,
        color: () => p.severity === "critical"
          ? `rgba(239,68,68,${1 - Math.random() * 0.3})`
          : `rgba(249,115,22,${1 - Math.random() * 0.3})`,
      }));
  }, [points]);

  // Update points
  useEffect(() => {
    if (globeRef.current && ready) {
      globeRef.current.pointsData(pointsData);
    }
  }, [pointsData, ready]);

  // Update pulse rings
  useEffect(() => {
    if (globeRef.current && ready) {
      globeRef.current.ringsData(ringsData);
    }
  }, [ringsData, ready]);

  // Update arcs (including corridor arc)
  useEffect(() => {
    if (!globeRef.current || !ready) return;
    const allArcs: any[] = [];
    if (showArcs && arcs.length > 0) {
      allArcs.push(...arcs.map(a => ({ ...a, _corridor: false })));
    }
    if (corridorArc) {
      allArcs.push({ ...corridorArc, _corridor: true });
    }
    if (allArcs.length > 0) {
      globeRef.current
        .arcsData(allArcs)
        .arcStartLat("startLat")
        .arcStartLng("startLng")
        .arcEndLat("endLat")
        .arcEndLng("endLng")
        .arcColor((d: any) => d._corridor ? ["#10b981", "#06b6d4"] : d.color)
        .arcDashLength((d: any) => d._corridor ? 0.6 : 0.4)
        .arcDashGap((d: any) => d._corridor ? 0.15 : 0.2)
        .arcDashAnimateTime((d: any) => d._corridor ? 1200 : 1800)
        .arcStroke((d: any) => d._corridor ? 1.8 : 0.5)
        .arcAltitude((d: any) => d._corridor ? 0.35 : 0.15)
        .arcLabel("label");
    } else {
      globeRef.current.arcsData([]);
    }
  }, [arcs, showArcs, corridorArc, ready]);

  // Update heatmap
  useEffect(() => {
    if (!globeRef.current || !ready) return;
    if (showHeatmap && heatmapData.length > 0) {
      globeRef.current.hexBinPointsData(heatmapData);
    } else {
      globeRef.current.hexBinPointsData([]);
    }
  }, [heatmapData, showHeatmap, ready]);

  // Update choropleth with country click support
  useEffect(() => {
    if (!globeRef.current || !ready) return;
    if (!showChoropleth || Object.keys(choropleth).length === 0) {
      globeRef.current.polygonsData([]);
      return;
    }

    const applyGeoJson = (geojson: any) => {
      if (!globeRef.current) return;
      const features = geojson.features ?? [];
      globeRef.current
        .polygonsData(features)
        .polygonAltitude(0.006)
        .polygonCapColor((feat: any) => {
          const iso = feat.id ?? feat.properties?.iso_a2 ?? "";
          const score = choropleth[iso];
          if (!score) return "rgba(255,255,255,0.03)";
          if (score >= 90) return "rgba(239,68,68,0.30)";
          if (score >= 70) return "rgba(249,115,22,0.25)";
          if (score >= 45) return "rgba(234,179,8,0.20)";
          return "rgba(34,197,94,0.12)";
        })
        .polygonSideColor(() => "rgba(0,0,0,0)")
        .polygonStrokeColor(() => "rgba(255,255,255,0.05)")
        .onPolygonClick((feat: any) => {
          if (!onCountryClick) return;
          const iso = feat.id ?? feat.properties?.iso_a2 ?? "";
          const name = feat.properties?.name ?? iso;
          if (iso) onCountryClick(iso, name);
        })
        .polygonLabel((feat: any) => {
          const iso = feat.id ?? feat.properties?.iso_a2 ?? "";
          const score = choropleth[iso];
          const name = feat.properties?.name ?? iso;
          if (!score) return "";
          const level = score >= 90 ? "CRITICAL" : score >= 70 ? "HIGH" : score >= 45 ? "MEDIUM" : "LOW";
          const color = score >= 90 ? "#ef4444" : score >= 70 ? "#f97316" : score >= 45 ? "#eab308" : "#22c55e";
          return `<div style="background:#0f172a;border:1px solid #334155;padding:6px 10px;border-radius:5px;font-family:monospace;font-size:12px;color:#e2e8f0;cursor:pointer">
            <span style="color:${color};font-weight:bold">${level}</span> — ${name} (${score})
            <div style="color:#64748b;font-size:10px;margin-top:2px">Click for full risk profile</div>
          </div>`;
        });
    };

    if (geoJsonRef.current) {
      applyGeoJson(geoJsonRef.current);
    } else {
      fetch("https://raw.githubusercontent.com/holtzy/D3-graph-gallery/master/DATA/world.geojson")
        .then(r => r.json())
        .then((geojson: any) => {
          geoJsonRef.current = geojson;
          applyGeoJson(geojson);
        })
        .catch(console.error);
    }
  }, [choropleth, showChoropleth, ready, onCountryClick]);

  return (
    <div ref={wrapperRef} className={`relative ${className}`} style={{ background: "#020617" }}>
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center bg-background z-10">
          <div className="text-center">
            <GlobeIcon className="w-10 h-10 text-primary mx-auto mb-2 animate-pulse" />
            <p className="text-muted-foreground text-xs font-mono">Initialising Sentinel Globe...</p>
          </div>
        </div>
      )}

      {/* Stat overlay — top-left */}
      {ready && points.length > 0 && (
        <div className="absolute top-3 left-3 z-10 space-y-1">
          {[
            { label: "TOTAL", count: points.length, color: "#3b82f6" },
            { label: "CRITICAL", count: points.filter(p => p.severity === "critical").length, color: "#ef4444" },
            { label: "HIGH", count: points.filter(p => p.severity === "high").length, color: "#f97316" },
          ].filter(s => s.count > 0).map(s => (
            <div key={s.label} className="flex items-center gap-2 px-2.5 py-1 rounded-md backdrop-blur-sm" style={{ background: "rgba(15,23,42,0.85)", border: `1px solid ${s.color}33` }}>
              <span className="text-xs font-mono font-bold" style={{ color: s.color }}>{s.count}</span>
              <span className="text-xs font-mono text-slate-400">{s.label}</span>
            </div>
          ))}
        </div>
      )}

      {/* LIVE badge — top-right */}
      {ready && (
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-md backdrop-blur-sm" style={{ background: "rgba(15,23,42,0.85)", border: "1px solid rgba(34,197,94,0.3)" }}>
          <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          <span className="text-xs font-mono text-green-400">SENTINEL LIVE</span>
        </div>
      )}

      {/* Heatmap indicator */}
      {ready && showHeatmap && (
        <div className="absolute top-12 right-3 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-md backdrop-blur-sm" style={{ background: "rgba(15,23,42,0.85)", border: "1px solid rgba(249,115,22,0.3)" }}>
          <Flame className="w-3 h-3 text-orange-400" />
          <span className="text-xs font-mono text-orange-400">HEATMAP</span>
        </div>
      )}
    </div>
  );
}
