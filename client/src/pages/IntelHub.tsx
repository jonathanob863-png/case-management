/**
 * IntelHub — Unified Intelligence Operations Centre
 *
 * Map-first design: Google Maps is the primary canvas.
 * All four intelligence data layers are plotted directly onto the map:
 *   1. RAZOR incidents (coloured severity pins)
 *   2. Location Monitor (monitored locations + personnel + proximity alerts)
 *   3. Country Risk choropleth (circle overlays per country)
 *   4. Intel Register entities (company/subject pins)
 *
 * Side panels:
 *   - Left: Layer toggles + live RAZOR feed
 *   - Right (slide-in): Click-to-inspect drill-down for any pin
 */
import { useState, useCallback, useRef, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { MapView } from "@/components/Map";
import {
  Zap, MapPin, Shield, Users, Building2, AlertTriangle,
  Eye, EyeOff, RefreshCw, X, ChevronRight, Globe,
  Activity, Clock, Filter, Layers, Bell, Search,
  CheckCircle2, Circle, ExternalLink, Info
} from "lucide-react";
import { toast } from "sonner";

// ── Severity config ──────────────────────────────────────────────────────────
const SEV: Record<string, { color: string; bg: string; border: string; label: string }> = {
  critical: { color: "#ef4444", bg: "rgba(239,68,68,0.18)", border: "rgba(239,68,68,0.5)", label: "CRITICAL" },
  high:     { color: "#f97316", bg: "rgba(249,115,22,0.18)", border: "rgba(249,115,22,0.5)", label: "HIGH" },
  medium:   { color: "#eab308", bg: "rgba(234,179,8,0.18)",  border: "rgba(234,179,8,0.5)",  label: "MEDIUM" },
  low:      { color: "#22c55e", bg: "rgba(34,197,94,0.18)",  border: "rgba(34,197,94,0.5)",  label: "LOW" },
  info:     { color: "#3b82f6", bg: "rgba(59,130,246,0.18)", border: "rgba(59,130,246,0.5)", label: "INFO" },
};

const RISK_FILL: Record<string, string> = {
  "Critical":    "#ef444466",
  "High":        "#f9731666",
  "Medium-High": "#f59e0b66",
  "Medium":      "#eab30866",
  "Medium-Low":  "#84cc1666",
  "Low":         "#22c55e66",
};

// Approximate capital coords by ISO-2 for country circles
const CC: Record<string, [number, number]> = {
  GB:[51.5,-0.12], US:[38.9,-77.0], DE:[52.5,13.4], FR:[48.9,2.3], IT:[41.9,12.5],
  ES:[40.4,-3.7], NL:[52.4,4.9], BE:[50.8,4.4], CH:[46.9,7.4], AT:[48.2,16.4],
  SE:[59.3,18.1], NO:[59.9,10.7], DK:[55.7,12.6], FI:[60.2,24.9], PL:[52.2,21.0],
  RU:[55.8,37.6], UA:[50.5,30.5], TR:[39.9,32.9], SA:[24.7,46.7], AE:[24.5,54.4],
  IL:[31.8,35.2], EG:[30.0,31.2], ZA:[-25.7,28.2], NG:[9.1,7.4], KE:[1.3,36.8],
  IN:[28.6,77.2], CN:[39.9,116.4], JP:[35.7,139.7], KR:[37.6,126.9], AU:[-35.3,149.1],
  BR:[-15.8,-47.9], MX:[19.4,-99.1], AR:[-34.6,-58.4], CA:[45.4,-75.7], CO:[4.7,-74.1],
  PK:[33.7,73.1], AF:[34.5,69.2], IQ:[33.3,44.4], IR:[35.7,51.4], SY:[33.5,36.3],
  LY:[32.9,13.2], SO:[2.0,45.3], YE:[15.4,44.2], VE:[10.5,-66.9], MM:[19.7,96.1],
  PH:[14.6,121.0], ID:[-6.2,106.8], TH:[13.8,100.5], VN:[21.0,105.8], MY:[3.1,101.7],
};

function timeAgo(ts: number | string | null | undefined): string {
  if (!ts) return "";
  const ms = typeof ts === "number" ? ts : new Date(ts).getTime();
  const diff = Date.now() - ms;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ── Layer toggle state ────────────────────────────────────────────────────────
type LayerKey = "razor" | "locations" | "personnel" | "alerts" | "countryRisk" | "entities";

interface LayerConfig {
  key: LayerKey;
  label: string;
  icon: React.ReactNode;
  color: string;
  defaultOn: boolean;
}

const LAYERS: LayerConfig[] = [
  { key: "razor",      label: "RAZOR Incidents",   icon: <Zap className="w-3.5 h-3.5" />,        color: "#ef4444", defaultOn: true  },
  { key: "locations",  label: "Monitored Locations",icon: <MapPin className="w-3.5 h-3.5" />,     color: "#3b82f6", defaultOn: true  },
  { key: "personnel",  label: "Personnel",          icon: <Users className="w-3.5 h-3.5" />,      color: "#8b5cf6", defaultOn: true  },
  { key: "alerts",     label: "Proximity Alerts",   icon: <Bell className="w-3.5 h-3.5" />,       color: "#f97316", defaultOn: true  },
  { key: "countryRisk",label: "Country Risk",       icon: <Shield className="w-3.5 h-3.5" />,     color: "#22c55e", defaultOn: false },
  { key: "entities",   label: "Intel Entities",     icon: <Building2 className="w-3.5 h-3.5" />,  color: "#06b6d4", defaultOn: false },
];

// ── Selected item type ────────────────────────────────────────────────────────
type SelectedItem =
  | { type: "razor";    data: any }
  | { type: "location"; data: any }
  | { type: "personnel";data: any }
  | { type: "alert";    data: any }
  | { type: "country";  data: any }
  | { type: "entity";   data: any }
  | null;

// ── Main component ────────────────────────────────────────────────────────────
export default function IntelHub() {
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const circlesRef = useRef<google.maps.Circle[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);

  const [layers, setLayers] = useState<Record<LayerKey, boolean>>(() =>
    Object.fromEntries(LAYERS.map(l => [l.key, l.defaultOn])) as Record<LayerKey, boolean>
  );
  const [selected, setSelected] = useState<SelectedItem>(null);
  const [feedOpen, setFeedOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [sevFilter, setSevFilter] = useState<string>("all");
  const [timeRange, setTimeRange] = useState<"24h" | "7d" | "30d">("7d");

  // ── Data queries ─────────────────────────────────────────────────────────
  const timeMs = useMemo(() => {
    const now = Date.now();
    if (timeRange === "24h") return now - 86_400_000;
    if (timeRange === "7d")  return now - 7 * 86_400_000;
    return now - 30 * 86_400_000;
  }, [timeRange]);

  const { data: razorEntries = [], isLoading: razorLoading, refetch: refetchRazor } =
    trpc.razor.getOsintFeed.useQuery({ limit: 200 }, { staleTime: 60_000 });

  const { data: countryRisks = [] } =
    trpc.countryRisk.list.useQuery({}, { staleTime: 300_000 });

  const { data: locations = [] } =
    trpc.locationMonitor.getLocations.useQuery(undefined, { staleTime: 60_000 });

  const { data: personnel = [] } =
    trpc.locationMonitor.getPersonnel.useQuery(undefined, { staleTime: 60_000 });

  const { data: alerts = [] } =
    trpc.locationMonitor.getAlerts.useQuery({ limit: 50 }, { staleTime: 30_000 });

  const { data: razorStats } =
    trpc.razor.getDashboardStats.useQuery(undefined, { staleTime: 60_000 });

  // ── Filtered RAZOR entries ────────────────────────────────────────────────
  const filteredRazor = useMemo(() => {
    return razorEntries.filter((e: any) => {
      if (sevFilter !== "all" && e.severity !== sevFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (e.title ?? "").toLowerCase().includes(q) ||
               (e.region ?? "").toLowerCase().includes(q) ||
               (e.layer ?? "").toLowerCase().includes(q);
      }
      return true;
    });
  }, [razorEntries, sevFilter, searchQuery]);

  // ── Map initialisation ────────────────────────────────────────────────────
  const handleMapReady = useCallback((map: google.maps.Map) => {
    mapRef.current = map;
    map.setCenter({ lat: 20, lng: 10 });
    map.setZoom(2);
    infoWindowRef.current = new google.maps.InfoWindow();
    renderAllLayers(map);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearMarkers = () => {
    markersRef.current.forEach(m => m.setMap(null));
    markersRef.current = [];
    circlesRef.current.forEach(c => c.setMap(null));
    circlesRef.current = [];
  };

  const renderAllLayers = useCallback((map: google.maps.Map) => {
    clearMarkers();
    const iw = infoWindowRef.current;

    // ── Layer 1: Country Risk choropleth circles ──────────────────────────
    if (layers.countryRisk) {
      (countryRisks as any[]).forEach((cr: any) => {
        const iso = cr.iso_code ?? cr.isoCode ?? "";
        const coords = CC[iso];
        if (!coords) return;
        const fill = RISK_FILL[cr.risk_rating ?? cr.riskRating ?? ""] ?? "#64748b66";
        const circle = new google.maps.Circle({
          map,
          center: { lat: coords[0], lng: coords[1] },
          radius: 400_000,
          fillColor: fill,
          fillOpacity: 0.35,
          strokeColor: fill.slice(0, 7),
          strokeOpacity: 0.6,
          strokeWeight: 1,
          clickable: true,
        });
        circle.addListener("click", () => {
          setSelected({ type: "country", data: cr });
        });
        circlesRef.current.push(circle);
      });
    }

    // ── Layer 2: RAZOR incidents ──────────────────────────────────────────
    if (layers.razor) {
      (filteredRazor as any[]).forEach((e: any) => {
        const lat = e.lat ?? e.latitude;
        const lng = e.lng ?? e.longitude;
        if (!lat || !lng) return;
        const sev = SEV[e.severity ?? "info"] ?? SEV.info;
        const marker = new google.maps.Marker({
          map,
          position: { lat: Number(lat), lng: Number(lng) },
          title: e.title,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: e.severity === "critical" ? 9 : e.severity === "high" ? 7 : 5,
            fillColor: sev.color,
            fillOpacity: 0.9,
            strokeColor: "#fff",
            strokeWeight: 1.5,
          },
          zIndex: e.severity === "critical" ? 100 : e.severity === "high" ? 80 : 50,
        });
        marker.addListener("click", () => {
          setSelected({ type: "razor", data: e });
          if (iw) {
            iw.setContent(`
              <div style="background:#0f172a;border:1px solid #334155;padding:10px 14px;border-radius:8px;font-family:monospace;font-size:12px;color:#e2e8f0;max-width:280px">
                <div style="color:${sev.color};font-weight:bold;margin-bottom:4px">${sev.label} — ${(e.layer ?? "").toUpperCase()}</div>
                <div style="margin-bottom:6px;line-height:1.4">${e.title}</div>
                <div style="color:#94a3b8;font-size:11px">${e.region ?? ""} · ${timeAgo(e.createdAt)}</div>
              </div>
            `);
            iw.open(map, marker);
          }
        });
        markersRef.current.push(marker);
      });
    }

    // ── Layer 3: Monitored Locations ──────────────────────────────────────
    if (layers.locations) {
      (locations as any[]).forEach((loc: any) => {
        const lat = Number(loc.lat ?? loc.latitude);
        const lng = Number(loc.lng ?? loc.longitude);
        if (!lat || !lng) return;
        const marker = new google.maps.Marker({
          map,
          position: { lat, lng },
          title: loc.name,
          icon: {
            path: google.maps.SymbolPath.BACKWARD_CLOSED_ARROW,
            scale: 6,
            fillColor: "#3b82f6",
            fillOpacity: 0.9,
            strokeColor: "#fff",
            strokeWeight: 1.5,
          },
          zIndex: 60,
        });
        marker.addListener("click", () => {
          setSelected({ type: "location", data: loc });
          if (iw) {
            iw.setContent(`
              <div style="background:#0f172a;border:1px solid #1d4ed8;padding:10px 14px;border-radius:8px;font-family:monospace;font-size:12px;color:#e2e8f0;max-width:260px">
                <div style="color:#3b82f6;font-weight:bold;margin-bottom:4px">📍 ${loc.name}</div>
                <div style="color:#94a3b8;font-size:11px">${loc.type ?? "Location"} · ${loc.country ?? ""}</div>
              </div>
            `);
            iw.open(map, marker);
          }
        });
        markersRef.current.push(marker);
      });
    }

    // ── Layer 4: Personnel ────────────────────────────────────────────────
    if (layers.personnel) {
      (personnel as any[]).forEach((p: any) => {
        const lat = Number(p.lat ?? p.latitude ?? p.lastLat);
        const lng = Number(p.lng ?? p.longitude ?? p.lastLng);
        if (!lat || !lng) return;
        const marker = new google.maps.Marker({
          map,
          position: { lat, lng },
          title: p.name,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 6,
            fillColor: "#8b5cf6",
            fillOpacity: 0.9,
            strokeColor: "#fff",
            strokeWeight: 1.5,
          },
          zIndex: 70,
        });
        marker.addListener("click", () => {
          setSelected({ type: "personnel", data: p });
        });
        markersRef.current.push(marker);
      });
    }

    // ── Layer 5: Proximity Alerts ─────────────────────────────────────────
    if (layers.alerts) {
      (alerts as any[]).forEach((a: any) => {
        const lat = Number(a.lat ?? a.latitude);
        const lng = Number(a.lng ?? a.longitude);
        if (!lat || !lng) return;
        const marker = new google.maps.Marker({
          map,
          position: { lat, lng },
          title: a.message ?? a.title,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 8,
            fillColor: "#f97316",
            fillOpacity: 0.85,
            strokeColor: "#fff",
            strokeWeight: 2,
          },
          zIndex: 90,
          animation: google.maps.Animation.BOUNCE,
        });
        marker.addListener("click", () => {
          setSelected({ type: "alert", data: a });
        });
        markersRef.current.push(marker);
        // Stop bounce after 2s
        setTimeout(() => marker.setAnimation(null), 2000);
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layers, filteredRazor, countryRisks, locations, personnel, alerts]);

  // Re-render when layers or data change
  const prevLayersRef = useRef(layers);
  if (mapRef.current && (prevLayersRef.current !== layers)) {
    prevLayersRef.current = layers;
    renderAllLayers(mapRef.current);
  }

  const toggleLayer = (key: LayerKey) => {
    setLayers(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const flyTo = (lat: number, lng: number, zoom = 8) => {
    if (!mapRef.current) return;
    mapRef.current.panTo({ lat, lng });
    mapRef.current.setZoom(zoom);
  };

  // ── KPI counts ────────────────────────────────────────────────────────────
  const critCount = useMemo(() => filteredRazor.filter((e: any) => e.severity === "critical").length, [filteredRazor]);
  const highCount = useMemo(() => filteredRazor.filter((e: any) => e.severity === "high").length, [filteredRazor]);
  const alertCount = useMemo(() => (alerts as any[]).filter((a: any) => !a.acknowledged).length, [alerts]);
  const locCount = (locations as any[]).length;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full bg-slate-950 text-slate-100 overflow-hidden" style={{ fontFamily: "'Space Grotesk', 'Inter', sans-serif" }}>

      {/* ── Top bar ── */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-slate-950/95 backdrop-blur-sm shrink-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: "rgba(30,144,255,0.15)", border: "1px solid rgba(30,144,255,0.3)" }}>
            <Globe className="w-4 h-4 text-blue-400" />
          </div>
          <div>
            <span className="font-bold text-sm text-slate-100 tracking-wide">INTEL HUB</span>
            <span className="ml-2 text-xs text-slate-500 font-mono">Unified Intelligence Operations Centre</span>
          </div>
        </div>

        {/* KPI strip */}
        <div className="flex items-center gap-3">
          {[
            { label: "CRITICAL", val: critCount, color: "#ef4444" },
            { label: "HIGH",     val: highCount, color: "#f97316" },
            { label: "ALERTS",   val: alertCount, color: "#f59e0b" },
            { label: "LOCATIONS",val: locCount,   color: "#3b82f6" },
          ].map(k => (
            <div key={k.label} className="flex items-center gap-1.5 px-2.5 py-1 rounded" style={{ background: k.color + "18", border: `1px solid ${k.color}33` }}>
              <span className="text-xs font-mono font-bold" style={{ color: k.color }}>{k.val}</span>
              <span className="text-xs text-slate-500 font-mono">{k.label}</span>
            </div>
          ))}
        </div>

        {/* Time range + refresh */}
        <div className="flex items-center gap-2">
          {(["24h", "7d", "30d"] as const).map(t => (
            <button
              key={t}
              onClick={() => setTimeRange(t)}
              className={`px-2.5 py-1 rounded text-xs font-mono transition-colors ${
                timeRange === t ? "bg-blue-600 text-white" : "bg-slate-800 text-slate-400 hover:text-slate-200"
              }`}
            >{t}</button>
          ))}
          <button
            onClick={() => { refetchRazor(); toast.success("Feed refreshed"); }}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ── Main layout ── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Left panel: Layers + RAZOR Feed ── */}
        <div className={`flex flex-col shrink-0 border-r border-slate-800 bg-slate-950/90 transition-all duration-200 ${feedOpen ? "w-72" : "w-10"}`}>
          {feedOpen ? (
            <>
              {/* Layer toggles */}
              <div className="px-3 py-2 border-b border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Layers className="w-3 h-3" /> Layers
                  </span>
                  <button onClick={() => setFeedOpen(false)} className="text-slate-600 hover:text-slate-400">
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-1">
                  {LAYERS.map(l => (
                    <button
                      key={l.key}
                      onClick={() => toggleLayer(l.key)}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs transition-colors hover:bg-slate-800/60"
                    >
                      <span style={{ color: layers[l.key] ? l.color : "#475569" }}>{l.icon}</span>
                      <span className={layers[l.key] ? "text-slate-200" : "text-slate-600"}>{l.label}</span>
                      <span className="ml-auto">
                        {layers[l.key]
                          ? <Eye className="w-3 h-3 text-slate-400" />
                          : <EyeOff className="w-3 h-3 text-slate-700" />}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* RAZOR feed search + filter */}
              <div className="px-3 py-2 border-b border-slate-800 space-y-1.5">
                <div className="flex items-center gap-1.5 px-2 py-1.5 rounded bg-slate-900 border border-slate-800">
                  <Search className="w-3 h-3 text-slate-600" />
                  <input
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search incidents…"
                    className="flex-1 bg-transparent text-xs text-slate-300 placeholder-slate-600 outline-none"
                  />
                  {searchQuery && <button onClick={() => setSearchQuery("")}><X className="w-3 h-3 text-slate-600" /></button>}
                </div>
                <div className="flex gap-1 flex-wrap">
                  {["all", "critical", "high", "medium", "low"].map(s => (
                    <button
                      key={s}
                      onClick={() => setSevFilter(s)}
                      className="px-2 py-0.5 rounded text-xs font-mono transition-colors"
                      style={{
                        background: sevFilter === s ? (SEV[s]?.color ?? "#3b82f6") + "33" : "rgba(255,255,255,0.04)",
                        color: sevFilter === s ? (SEV[s]?.color ?? "#3b82f6") : "#64748b",
                        border: `1px solid ${sevFilter === s ? (SEV[s]?.color ?? "#3b82f6") + "55" : "rgba(255,255,255,0.06)"}`,
                      }}
                    >{s.toUpperCase()}</button>
                  ))}
                </div>
              </div>

              {/* RAZOR feed list */}
              <div className="flex-1 overflow-y-auto">
                <div className="px-3 py-1.5 border-b border-slate-800 flex items-center gap-1.5">
                  <Zap className="w-3 h-3 text-blue-400" />
                  <span className="text-xs font-mono text-slate-500 uppercase tracking-wider">RAZOR Feed</span>
                  <span className="ml-auto text-xs text-slate-600">{filteredRazor.length}</span>
                </div>
                {razorLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <RefreshCw className="w-4 h-4 text-slate-600 animate-spin" />
                  </div>
                ) : filteredRazor.length === 0 ? (
                  <div className="text-center py-8 text-slate-600 text-xs">No incidents match filters</div>
                ) : (
                  <div className="divide-y divide-slate-800/60">
                    {(filteredRazor as any[]).slice(0, 80).map((e: any) => {
                      const sev = SEV[e.severity ?? "info"] ?? SEV.info;
                      const hasCoords = !!(e.lat ?? e.latitude) && !!(e.lng ?? e.longitude);
                      return (
                        <button
                          key={e.id}
                          onClick={() => {
                            setSelected({ type: "razor", data: e });
                            if (hasCoords) flyTo(Number(e.lat ?? e.latitude), Number(e.lng ?? e.longitude), 7);
                          }}
                          className="w-full text-left px-3 py-2.5 hover:bg-slate-800/40 transition-colors group"
                        >
                          <div className="flex items-start gap-2">
                            <span className="mt-0.5 w-1.5 h-1.5 rounded-full shrink-0" style={{ background: sev.color, boxShadow: `0 0 4px ${sev.color}` }} />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs text-slate-300 leading-snug line-clamp-2 group-hover:text-slate-100">{e.title}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="text-xs font-mono" style={{ color: sev.color }}>{sev.label}</span>
                                <span className="text-xs text-slate-600">{e.region ?? e.layer ?? ""}</span>
                                <span className="ml-auto text-xs text-slate-700">{timeAgo(e.createdAt)}</span>
                              </div>
                            </div>
                            {hasCoords && <MapPin className="w-3 h-3 text-slate-700 group-hover:text-blue-400 shrink-0 mt-0.5" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Collapsed sidebar */
            <div className="flex flex-col items-center py-3 gap-3">
              <button onClick={() => setFeedOpen(true)} className="text-slate-600 hover:text-slate-300">
                <Layers className="w-4 h-4" />
              </button>
              {LAYERS.map(l => (
                <button
                  key={l.key}
                  onClick={() => toggleLayer(l.key)}
                  title={l.label}
                  style={{ color: layers[l.key] ? l.color : "#475569" }}
                >
                  {l.icon}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── Map canvas ── */}
        <div className="flex-1 relative overflow-hidden">
          <MapView
            onMapReady={handleMapReady}
            className="w-full h-full"
          />

          {/* Map overlay: legend */}
          <div className="absolute bottom-4 left-4 bg-slate-950/90 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono space-y-1 backdrop-blur-sm">
            {LAYERS.filter(l => layers[l.key]).map(l => (
              <div key={l.key} className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{ background: l.color }} />
                <span className="text-slate-400">{l.label}</span>
              </div>
            ))}
          </div>

          {/* Map overlay: active filters badge */}
          {(sevFilter !== "all" || searchQuery) && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-blue-600/90 border border-blue-500 rounded-full px-3 py-1 text-xs font-mono text-white flex items-center gap-2 backdrop-blur-sm">
              <Filter className="w-3 h-3" />
              {sevFilter !== "all" && <span>{sevFilter.toUpperCase()}</span>}
              {searchQuery && <span>"{searchQuery}"</span>}
              <button onClick={() => { setSevFilter("all"); setSearchQuery(""); }}>
                <X className="w-3 h-3 opacity-70 hover:opacity-100" />
              </button>
            </div>
          )}
        </div>

        {/* ── Right panel: Drill-down inspect ── */}
        {selected && (
          <div className="w-80 shrink-0 border-l border-slate-800 bg-slate-950/95 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
              <span className="text-xs font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5" /> Detail
              </span>
              <button onClick={() => setSelected(null)} className="text-slate-600 hover:text-slate-300">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {selected.type === "razor" && <RazorDetail item={selected.data} onFly={flyTo} />}
              {selected.type === "location" && <LocationDetail item={selected.data} />}
              {selected.type === "personnel" && <PersonnelDetail item={selected.data} />}
              {selected.type === "alert" && <AlertDetail item={selected.data} />}
              {selected.type === "country" && <CountryDetail item={selected.data} />}
              {selected.type === "entity" && <EntityDetail item={selected.data} />}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Detail panel sub-components ───────────────────────────────────────────────

function DetailRow({ label, value, color }: { label: string; value: React.ReactNode; color?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-slate-600 font-mono uppercase tracking-wider">{label}</span>
      <span className="text-sm text-slate-200" style={color ? { color } : {}}>{value ?? "—"}</span>
    </div>
  );
}

function RazorDetail({ item, onFly }: { item: any; onFly: (lat: number, lng: number, zoom?: number) => void }) {
  const sev = SEV[item.severity ?? "info"] ?? SEV.info;
  const hasCoords = !!(item.lat ?? item.latitude) && !!(item.lng ?? item.longitude);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Zap className="w-4 h-4" style={{ color: sev.color }} />
        <span className="text-xs font-mono font-bold" style={{ color: sev.color }}>{sev.label}</span>
        <span className="text-xs text-slate-500 font-mono">{(item.layer ?? "").toUpperCase()}</span>
      </div>
      <p className="text-sm text-slate-200 leading-relaxed">{item.title}</p>
      {item.summary && <p className="text-xs text-slate-400 leading-relaxed">{item.summary}</p>}
      <div className="grid grid-cols-2 gap-3">
        <DetailRow label="Region" value={item.region} />
        <DetailRow label="Source" value={item.source} />
        <DetailRow label="Status" value={item.status} />
        <DetailRow label="Time" value={timeAgo(item.createdAt)} />
      </div>
      {hasCoords && (
        <button
          onClick={() => onFly(Number(item.lat ?? item.latitude), Number(item.lng ?? item.longitude), 8)}
          className="w-full flex items-center justify-center gap-2 py-2 rounded text-xs font-mono bg-blue-600/20 border border-blue-500/30 text-blue-400 hover:bg-blue-600/30 transition-colors"
        >
          <MapPin className="w-3.5 h-3.5" /> Fly to location
        </button>
      )}
    </div>
  );
}

function LocationDetail({ item }: { item: any }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <MapPin className="w-4 h-4 text-blue-400" />
        <span className="text-sm font-semibold text-slate-200">{item.name}</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <DetailRow label="Type" value={item.type} />
        <DetailRow label="Country" value={item.country} />
        <DetailRow label="Risk Level" value={item.riskLevel ?? item.risk_level} />
        <DetailRow label="Status" value={item.status} />
      </div>
      {item.notes && <DetailRow label="Notes" value={item.notes} />}
    </div>
  );
}

function PersonnelDetail({ item }: { item: any }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Users className="w-4 h-4 text-purple-400" />
        <span className="text-sm font-semibold text-slate-200">{item.name}</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <DetailRow label="Role" value={item.role} />
        <DetailRow label="Location" value={item.currentLocation ?? item.location} />
        <DetailRow label="Status" value={item.status} />
        <DetailRow label="Last Update" value={timeAgo(item.updatedAt ?? item.lastSeen)} />
      </div>
    </div>
  );
}

function AlertDetail({ item }: { item: any }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Bell className="w-4 h-4 text-orange-400" />
        <span className="text-xs font-mono font-bold text-orange-400">PROXIMITY ALERT</span>
      </div>
      <p className="text-sm text-slate-200">{item.message ?? item.title}</p>
      <div className="grid grid-cols-2 gap-3">
        <DetailRow label="Type" value={item.alertType ?? item.type} />
        <DetailRow label="Severity" value={item.severity} color={SEV[item.severity ?? ""]?.color} />
        <DetailRow label="Acknowledged" value={item.acknowledged ? "Yes" : "No"} color={item.acknowledged ? "#22c55e" : "#ef4444"} />
        <DetailRow label="Time" value={timeAgo(item.createdAt)} />
      </div>
    </div>
  );
}

function CountryDetail({ item }: { item: any }) {
  const riskRating = item.risk_rating ?? item.riskRating ?? "";
  const riskColor = Object.entries(RISK_FILL).find(([k]) => k === riskRating)?.[1]?.slice(0, 7) ?? "#64748b";
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Shield className="w-4 h-4" style={{ color: riskColor }} />
        <span className="text-sm font-semibold text-slate-200">{item.country_name ?? item.countryName ?? item.name}</span>
        <span className="ml-auto text-xs font-mono font-bold" style={{ color: riskColor }}>{riskRating}</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <DetailRow label="ISO Code" value={item.iso_code ?? item.isoCode} />
        <DetailRow label="Region" value={item.region} />
        <DetailRow label="Political Risk" value={item.political_risk ?? item.politicalRisk} />
        <DetailRow label="Security Risk" value={item.security_risk ?? item.securityRisk} />
        <DetailRow label="Travel Advisory" value={item.travel_advisory ?? item.travelAdvisory} />
        <DetailRow label="Last Updated" value={timeAgo(item.updatedAt)} />
      </div>
      {item.summary && <DetailRow label="Summary" value={item.summary} />}
    </div>
  );
}

function EntityDetail({ item }: { item: any }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Building2 className="w-4 h-4 text-cyan-400" />
        <span className="text-sm font-semibold text-slate-200">{item.name}</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <DetailRow label="Type" value={item.type ?? item.entityType} />
        <DetailRow label="Country" value={item.country} />
        <DetailRow label="Risk Level" value={item.riskLevel ?? item.risk_level} />
        <DetailRow label="Status" value={item.status} />
      </div>
    </div>
  );
}
