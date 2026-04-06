/**
 * GlobalCore Monitoring — MonitorCore
 * Full 3D globe interface with conflict layers, RAZOR intelligence feed,
 * critical watchlist, breaking news panel, and layer controls.
 */
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Globe, Radio, AlertTriangle, Shield, Zap, Activity,
  ChevronRight, RefreshCw, Clock, MapPin, Eye, EyeOff,
  TrendingUp, Layers, Crosshair, Wifi, WifiOff, X,
  Flame, Swords, DollarSign, Cpu, CloudLightning, Anchor,
  BarChart2, ExternalLink, GitMerge, LocateFixed
} from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";

// ── Types ──────────────────────────────────────────────────────────────────────
interface GlobeArc {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  color: string;
  label: string;
}

interface GlobeEvent {
  id: number;
  title: string;
  summary: string;
  severity: string;
  region: string;
  lat: number;
  lng: number;
  source: string;
  monitorId: string;
  layer: string;
  createdAt: number;
}

interface WatchlistEntry {
  country: string;
  riskScore: number;
  riskLevel: string;
}

interface FeedEntry {
  id: number;
  monitor_id: string;
  title: string;
  summary: string;
  severity: string;
  region: string;
  source: string;
  created_at: number;
}

// ── Layer config ───────────────────────────────────────────────────────────────
const LAYERS = [
  { id: "conflicts",  label: "Conflicts",      icon: Swords,        color: "#ef4444", glow: "rgba(239,68,68,0.6)" },
  { id: "hotspots",   label: "Hotspots",       icon: Flame,         color: "#f97316", glow: "rgba(249,115,22,0.6)" },
  { id: "cyber",      label: "Cyber",          icon: Cpu,           color: "#06b6d4", glow: "rgba(6,182,212,0.6)" },
  { id: "sanctions",  label: "Sanctions",      icon: DollarSign,    color: "#a855f7", glow: "rgba(168,85,247,0.6)" },
  { id: "military",   label: "Military",       icon: Anchor,        color: "#3b82f6", glow: "rgba(59,130,246,0.6)" },
  { id: "natural",    label: "Natural Events", icon: CloudLightning, color: "#eab308", glow: "rgba(234,179,8,0.6)" },
];

const SEVERITY_COLORS: Record<string, string> = {
  critical: "#ef4444",
  high:     "#f97316",
  severe:   "#f97316",
  medium:   "#eab308",
  low:      "#22c55e",
};

const TIME_RANGES = [
  { value: "24h", label: "24H" },
  { value: "7d",  label: "7D"  },
  { value: "30d", label: "30D" },
  { value: "90d", label: "90D" },
];

const MONITOR_LAYER: Record<string,string> = {
  "cyber": "cyber", "insider": "cyber", "darkweb": "cyber",
  "financial": "sanctions", "sanctions": "sanctions",
  "geopolitical": "conflicts", "idc": "conflicts",
  "physical": "hotspots", "protest": "hotspots",
  "reputational": "hotspots", "supply_chain": "hotspots",
  "naval": "military", "worldleaders": "hotspots",
  "elections": "hotspots", "weather": "natural",
};

function severityColor(s: string) {
  return SEVERITY_COLORS[(s || "low").toLowerCase()] ?? "#22c55e";
}

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60_000) return "just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return `${Math.floor(diff / 86_400_000)}d ago`;
}

// ── Globe component ────────────────────────────────────────────────────────────
function GlobeVisualization({
  events,
  activeLayers,
  onEventClick,
  arcs,
  showArcs,
  choropleth,
  showChoropleth,
  onArcClick,
}: {
  events: GlobeEvent[];
  activeLayers: Set<string>;
  onEventClick: (e: GlobeEvent) => void;
  arcs: GlobeArc[];
  showArcs: boolean;
  choropleth: Record<string, number>;
  showChoropleth: boolean;
  onArcClick: (arc: GlobeArc) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const globeWrapperRef = useRef<HTMLDivElement>(null);
  const globeRef = useRef<any>(null);
  const [ready, setReady] = useState(false);

  const visibleEvents = useMemo(
    () => events.filter(e => activeLayers.has(e.layer)),
    [events, activeLayers]
  );

  const pointsData = useMemo(() =>
    visibleEvents.map(e => ({
      lat: e.lat,
      lng: e.lng,
      size: e.severity === "critical" ? 0.6 : (e.severity === "high" || e.severity === "severe") ? 0.45 : 0.3,
      color: LAYERS.find(l => l.id === e.layer)?.color ?? "#ffffff",
      event: e,
    })),
    [visibleEvents]
  );

  useEffect(() => {
    if (!globeWrapperRef.current) return;
    // Create a fresh inner div each mount to avoid React removeChild conflicts
    const innerDiv = document.createElement('div');
    innerDiv.style.width = '100%';
    innerDiv.style.height = '100%';
    globeWrapperRef.current.appendChild(innerDiv);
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
        .atmosphereColor("#1e40af")
        .atmosphereAltitude(0.18)
        .pointsData([])
        .pointLat("lat")
        .pointLng("lng")
        .pointColor("color")
        .pointAltitude("size")
        .pointRadius(0.4)
        .pointsMerge(false)
        .onPointClick((pt: any) => { if (pt?.event) onEventClick(pt.event); })
        .pointLabel((pt: any) => {
          const e = pt?.event as GlobeEvent;
          if (!e) return "";
          return `<div style="background:#0f172a;border:1px solid #334155;padding:8px 12px;border-radius:6px;max-width:260px;font-family:monospace;font-size:12px;color:#e2e8f0">
            <div style="color:${severityColor(e.severity)};font-weight:bold;margin-bottom:4px">${(e.severity ?? "unknown").toUpperCase()} — ${e.layer.toUpperCase()}</div>
            <div style="margin-bottom:4px">${e.title}</div>
            <div style="color:#94a3b8;font-size:11px">${e.region ?? ""} · ${timeAgo(e.createdAt)}</div>
          </div>`;
        })
        // Polygon (choropleth) layer — initialise empty, updated via separate effect
        .polygonsData([])
        .polygonCapColor(() => 'rgba(0,0,0,0)')
        .polygonSideColor(() => 'rgba(0,0,0,0)')
        .polygonStrokeColor(() => 'rgba(0,0,0,0)');

      globe.controls().autoRotate = true;
      globe.controls().autoRotateSpeed = 0.3;
      globe.controls().enableZoom = true;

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
      // Remove the inner div we created (not managed by React, so safe)
      if (innerDiv.parentNode) {
        try { innerDiv.parentNode.removeChild(innerDiv); } catch {}
      }
      containerRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (globeRef.current && ready) {
      globeRef.current.pointsData(pointsData);
    }
  }, [pointsData, ready]);

  useEffect(() => {
    if (globeRef.current && ready) {
      if (showArcs && arcs.length > 0) {
        globeRef.current
          .arcsData(arcs)
          .arcStartLat('startLat')
          .arcStartLng('startLng')
          .arcEndLat('endLat')
          .arcEndLng('endLng')
          .arcColor('color')
          .arcDashLength(0.4)
          .arcDashGap(0.2)
          .arcDashAnimateTime(1800)
          .arcStroke(0.5)
          .arcLabel('label')
          .onArcClick((arc: any) => { if (arc) onArcClick(arc as GlobeArc); });
      } else {
        globeRef.current.arcsData([]);
      }
    }
  }, [arcs, showArcs, ready, onArcClick]);

  // Choropleth polygon layer — loads world GeoJSON and colours by risk score
  useEffect(() => {
    if (!globeRef.current || !ready) return;
    if (!showChoropleth || Object.keys(choropleth).length === 0) {
      globeRef.current.polygonsData([]);
      return;
    }
    // Fetch world GeoJSON (Natural Earth 110m)
    fetch('https://raw.githubusercontent.com/holtzy/D3-graph-gallery/master/DATA/world.geojson')
      .then(r => r.json())
      .then((geojson: any) => {
        if (!globeRef.current) return;
        const features = geojson.features ?? [];
        globeRef.current
          .polygonsData(features)
          .polygonAltitude(0.006)
          .polygonCapColor((feat: any) => {
            const iso = feat.id ?? feat.properties?.iso_a2 ?? '';
            const score = choropleth[iso];
            if (!score) return 'rgba(255,255,255,0.03)';
            if (score >= 90) return 'rgba(239,68,68,0.30)';
            if (score >= 70) return 'rgba(249,115,22,0.25)';
            if (score >= 45) return 'rgba(234,179,8,0.20)';
            return 'rgba(34,197,94,0.12)';
          })
          .polygonSideColor(() => 'rgba(0,0,0,0)')
          .polygonStrokeColor(() => 'rgba(255,255,255,0.05)')
          .polygonLabel((feat: any) => {
            const iso = feat.id ?? feat.properties?.iso_a2 ?? '';
            const score = choropleth[iso];
            const name = feat.properties?.name ?? iso;
            if (!score) return '';
            const level = score >= 90 ? 'CRITICAL' : score >= 70 ? 'HIGH' : score >= 45 ? 'MEDIUM' : 'LOW';
            const color = score >= 90 ? '#ef4444' : score >= 70 ? '#f97316' : score >= 45 ? '#eab308' : '#22c55e';
            return `<div style="background:#0f172a;border:1px solid #334155;padding:6px 10px;border-radius:5px;font-family:monospace;font-size:12px;color:#e2e8f0">
              <span style="color:${color};font-weight:bold">${level}</span> — ${name}
            </div>`;
          });
      })
      .catch(console.error);
  }, [choropleth, showChoropleth, ready]);

  return (
    <div ref={globeWrapperRef} className="w-full h-full relative" style={{ background: "#020617" }}>
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center bg-background">
          <div className="text-center">
            <Globe className="w-12 h-12 text-primary mx-auto mb-3 animate-pulse" />
            <p className="text-muted-foreground text-sm font-mono">Initialising GlobalCore...</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function GlobeIntel() {
  const [activeLayers, setActiveLayers] = useState<Set<string>>(
    new Set(LAYERS.map(l => l.id))
  );
  const [timeRange, setTimeRange] = useState<"24h" | "7d" | "30d" | "90d">("7d");
  const [selectedEvent, setSelectedEvent] = useState<GlobeEvent | null>(null);
  const [activeTab, setActiveTab] = useState<"feed" | "watchlist">("feed");
  const [lastRefresh, setLastRefresh] = useState(Date.now());
  const [showArcs, setShowArcs] = useState(true);
  const [showChoropleth, setShowChoropleth] = useState(true);
  const [selectedArc, setSelectedArc] = useState<{ arc: GlobeArc } | null>(null);

  const { data, isLoading, refetch } = trpc.razor.getGlobeData.useQuery(
    { layers: Array.from(activeLayers), timeRange },
    { refetchInterval: 60_000, staleTime: 30_000 }
  );

  const { data: arcData } = trpc.razor.getGlobeArcs.useQuery(undefined, {
    refetchInterval: 120_000, staleTime: 60_000,
  });

  const geocodeMut = trpc.razor.backfillGeocode.useMutation({
    onSuccess: (res) => {
      toast.success(`Geocoded ${res.updated} entries · ${res.failed} failed · ${res.remaining} remaining`);
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const handleRefresh = useCallback(() => {
    refetch();
    setLastRefresh(Date.now());
  }, [refetch]);

  const toggleLayer = (layerId: string) => {
    setActiveLayers(prev => {
      const next = new Set(prev);
      if (next.has(layerId)) next.delete(layerId);
      else next.add(layerId);
      return next;
    });
  };

  const events: GlobeEvent[] = data?.events ?? [];
  const watchlist: WatchlistEntry[] = data?.watchlist ?? [];
  const feed: FeedEntry[] = data?.recentFeed ?? [];
  const counts = data?.counts ?? { critical: 0, high: 0, severe: 0, medium: 0, low: 0, total: 0 };
  const arcs: GlobeArc[] = (arcData as any) ?? [];
  const choropleth: Record<string, number> = (data as any)?.choropleth ?? {};

  const handleArcClick = useCallback((arc: GlobeArc) => {
    setSelectedArc({ arc });
  }, []);

  return (
    <div className="flex flex-col bg-background text-foreground overflow-hidden" style={{ height: "calc(100vh - 0px)", fontFamily: "'Inter', sans-serif" }}>

      {/* ── Top bar ── */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-background/90 backdrop-blur-sm z-20 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-primary" />
            <span className="font-bold text-sm tracking-widest text-primary uppercase">MonitorCore</span>
            <span className="text-muted-foreground text-xs">|</span>
            <span className="text-muted-foreground text-xs font-mono">GlobalCore Monitoring</span>
          </div>
          <div className="flex items-center gap-1 ml-2">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse inline-block" />
            <span className="text-green-400 text-xs font-mono">LIVE</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex gap-1 bg-background rounded-md p-0.5 border border-border">
            {TIME_RANGES.map(tr => (
              <button
                key={tr.value}
                onClick={() => setTimeRange(tr.value as any)}
                className={`px-2.5 py-1 rounded text-xs font-mono transition-colors ${
                  timeRange === tr.value
                    ? "bg-blue-600 text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tr.label}
              </button>
            ))}
          </div>

          {/* Choropleth toggle */}
          <button
            onClick={() => setShowChoropleth(v => !v)}
            title={showChoropleth ? "Hide risk choropleth" : "Show risk choropleth"}
            className={`flex items-center gap-1 text-xs font-mono px-2 py-1 rounded border transition-colors ${
              showChoropleth
                ? "border-purple-700 text-purple-400 bg-purple-900/20"
                : "border-border text-muted-foreground hover:text-muted-foreground"
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Risk Map {showChoropleth ? "ON" : "OFF"}</span>
          </button>

          {/* Arc toggle */}
          <button
            onClick={() => setShowArcs(v => !v)}
            title={showArcs ? "Hide threat arcs" : "Show threat arcs"}
            className={`flex items-center gap-1 text-xs font-mono px-2 py-1 rounded border transition-colors ${
              showArcs
                ? "border-orange-700 text-orange-400 bg-orange-900/20"
                : "border-border text-muted-foreground hover:text-muted-foreground"
            }`}
          >
            <GitMerge className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Arcs {showArcs ? "ON" : "OFF"}</span>
          </button>

          {/* Geocode trigger */}
          <button
            onClick={() => geocodeMut.mutate()}
            disabled={geocodeMut.isPending}
            title="Geocode unresolved RAZOR entries (50 at a time)"
            className="flex items-center gap-1 text-xs font-mono px-2 py-1 rounded border border-border text-muted-foreground hover:text-foreground hover:border-border transition-colors disabled:opacity-40"
          >
            {geocodeMut.isPending
              ? <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              : <LocateFixed className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Geocode</span>
          </button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            className="text-muted-foreground hover:text-foreground h-7 px-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
          </Button>

          <span className="text-muted-foreground text-xs font-mono hidden sm:block">
            {timeAgo(lastRefresh)}
          </span>
        </div>
      </div>

      {/* ── Severity KPI strip ── */}
      <div className="flex items-center gap-3 px-4 py-1.5 border-b border-border/60 bg-background/40 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1.5 shrink-0">
          <Activity className="w-3.5 h-3.5 text-muted-foreground" />
          <span className="text-muted-foreground text-xs font-mono">EVENTS:</span>
          <span className="text-foreground text-xs font-mono font-bold">{counts.total}</span>
        </div>
        <span className="text-foreground">|</span>
        {[
          { label: "CRITICAL", val: counts.critical, color: "#ef4444" },
          { label: "HIGH",     val: (counts.high ?? 0) + (counts.severe ?? 0), color: "#f97316" },
          { label: "MEDIUM",   val: counts.medium, color: "#eab308" },
          { label: "LOW",      val: counts.low, color: "#22c55e" },
        ].map(item => (
          <div key={item.label} className="flex items-center gap-1 shrink-0">
            <span className="w-2 h-2 rounded-full inline-block" style={{ background: item.color }} />
            <span className="text-xs font-mono" style={{ color: item.color }}>{item.label}</span>
            <span className="text-xs font-mono text-foreground font-bold">{item.val}</span>
          </div>
        ))}
        <span className="text-foreground hidden sm:block">|</span>
        <Link href="/razor" className="hidden sm:flex items-center gap-1 text-primary hover:text-primary text-xs font-mono shrink-0">
          <ExternalLink className="w-3 h-3" />
          RAZOR Dashboard
        </Link>
      </div>

      {/* ── Main layout ── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Left panel: Layer controls ── */}
        <div className="w-44 shrink-0 border-r border-border bg-background/80 flex flex-col overflow-hidden">
          <div className="px-3 py-2 border-b border-border">
            <div className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-muted-foreground text-xs font-mono uppercase tracking-wider">Layers</span>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto py-2 px-2 space-y-1">
            {LAYERS.map(layer => {
              const Icon = layer.icon;
              const active = activeLayers.has(layer.id);
              const count = events.filter(e => e.layer === layer.id).length;
              return (
                <button
                  key={layer.id}
                  onClick={() => toggleLayer(layer.id)}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs transition-all ${
                    active
                      ? "bg-card text-foreground"
                      : "text-muted-foreground hover:text-muted-foreground hover:bg-background"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: active ? layer.color : undefined }} />
                  <span className="flex-1 text-left font-mono">{layer.label}</span>
                  {active && count > 0 && (
                    <span
                      className="text-xs font-bold px-1 rounded"
                      style={{ background: layer.color + "33", color: layer.color }}
                    >
                      {count}
                    </span>
                  )}
                  {active
                    ? <Eye className="w-3 h-3 text-muted-foreground shrink-0" />
                    : <EyeOff className="w-3 h-3 text-foreground shrink-0" />
                  }
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="border-t border-border px-3 py-2">
            <p className="text-muted-foreground text-xs font-mono mb-1.5 uppercase tracking-wider">Severity</p>
            {[
              { label: "Critical", color: "#ef4444" },
              { label: "High",     color: "#f97316" },
              { label: "Medium",   color: "#eab308" },
              { label: "Low",      color: "#22c55e" },
            ].map(s => (
              <div key={s.label} className="flex items-center gap-1.5 mb-1">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: s.color }} />
                <span className="text-xs font-mono text-muted-foreground">{s.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── Globe ── */}
        <div className="flex-1 relative overflow-hidden">
          <GlobeVisualization
            events={events}
            activeLayers={activeLayers}
            onEventClick={setSelectedEvent}
            arcs={arcs}
            showArcs={showArcs}
            choropleth={choropleth}
            showChoropleth={showChoropleth}
            onArcClick={handleArcClick}
          />

          {/* Arc click-to-inspect overlay */}
          {selectedArc && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 w-96 bg-background/95 border border-orange-800/60 rounded-lg p-4 shadow-2xl backdrop-blur-sm z-10">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <GitMerge className="w-4 h-4 text-orange-400" />
                  <span className="text-xs font-mono font-bold text-orange-400 uppercase">Threat Vector Arc</span>
                </div>
                <button onClick={() => setSelectedArc(null)} className="text-muted-foreground hover:text-foreground">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-foreground font-semibold leading-snug mb-2 line-clamp-3">{selectedArc.arc.label}</p>
              <div className="flex items-center gap-3 text-xs text-muted-foreground font-mono">
                <span>Origin: {selectedArc.arc.startLat.toFixed(2)}°, {selectedArc.arc.startLng.toFixed(2)}°</span>
                <span>→</span>
                <span>Target: {selectedArc.arc.endLat.toFixed(2)}°, {selectedArc.arc.endLng.toFixed(2)}°</span>
              </div>
            </div>
          )}

          {/* Selected event detail overlay */}
          {selectedEvent && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-80 bg-background/95 border border-border rounded-lg p-4 shadow-2xl backdrop-blur-sm z-10">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 mt-0.5"
                    style={{ background: severityColor(selectedEvent.severity) }}
                  />
                  <span className="text-xs font-mono font-bold uppercase" style={{ color: severityColor(selectedEvent.severity) }}>
                    {selectedEvent.severity} — {selectedEvent.layer}
                  </span>
                </div>
                <button onClick={() => setSelectedEvent(null)} className="text-muted-foreground hover:text-foreground">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm font-semibold text-foreground mb-1">{selectedEvent.title}</p>
              <p className="text-xs text-muted-foreground mb-2 line-clamp-3">{selectedEvent.summary}</p>
              <div className="flex items-center gap-3 text-xs text-muted-foreground font-mono">
                <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{selectedEvent.region ?? "—"}</span>
                <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{timeAgo(selectedEvent.createdAt)}</span>
              </div>
            </div>
          )}

          {isLoading && (
            <div className="absolute top-3 right-3 flex items-center gap-2 bg-background/80 rounded-md px-3 py-1.5 text-xs font-mono text-muted-foreground">
              <RefreshCw className="w-3 h-3 animate-spin" />
              Syncing...
            </div>
          )}

          <div className="absolute top-3 left-3 flex items-center gap-1.5 text-xs font-mono text-muted-foreground">
            <Crosshair className="w-3.5 h-3.5" />
            <span>Click a point to inspect</span>
          </div>
        </div>

        {/* ── Right panel: Feed + Watchlist ── */}
        <div className="w-72 shrink-0 border-l border-border bg-background/80 flex flex-col overflow-hidden">

          {/* Tab switcher */}
          <div className="flex border-b border-border shrink-0">
            <button
              onClick={() => setActiveTab("feed")}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-mono transition-colors ${
                activeTab === "feed"
                  ? "text-primary border-b-2 border-blue-500 bg-background/40"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              RAZOR FEED
            </button>
            <button
              onClick={() => setActiveTab("watchlist")}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-mono transition-colors ${
                activeTab === "watchlist"
                  ? "text-red-400 border-b-2 border-red-500 bg-background/40"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              WATCHLIST
            </button>
          </div>

          {/* Feed tab */}
          {activeTab === "feed" && (
            <ScrollArea className="flex-1">
              <div className="p-2 space-y-1.5">
                {feed.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground text-xs font-mono">
                    <Wifi className="w-6 h-6 mx-auto mb-2 opacity-30" />
                    No recent intelligence
                  </div>
                )}
                {feed.map(entry => {
                  const layerCfg = LAYERS.find(l => l.id === (MONITOR_LAYER[entry.monitor_id] ?? "hotspots"));
                  return (
                    <div
                      key={entry.id}
                      className="bg-background/60 border border-border rounded-md p-2.5 hover:border-border transition-colors cursor-default"
                    >
                      <div className="flex items-start justify-between gap-1 mb-1">
                        <span
                          className="text-xs font-mono font-bold uppercase"
                          style={{ color: severityColor(entry.severity) }}
                        >
                          {entry.severity}
                        </span>
                        <span className="text-xs font-mono text-muted-foreground shrink-0">
                          {timeAgo(entry.created_at)}
                        </span>
                      </div>
                      <p className="text-xs text-foreground font-semibold leading-snug mb-1 line-clamp-2">
                        {entry.title}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono">
                        <span>{entry.region ?? "GLOBAL"}</span>
                        {layerCfg && (
                          <span style={{ color: layerCfg.color + "aa" }}>{layerCfg.label}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="px-3 pb-3">
                <Link href="/razor">
                  <Button variant="outline" size="sm" className="w-full text-xs font-mono border-border text-muted-foreground hover:text-foreground hover:border-border">
                    Open RAZOR Dashboard <ChevronRight className="w-3 h-3 ml-1" />
                  </Button>
                </Link>
              </div>
            </ScrollArea>
          )}

          {/* Watchlist tab */}
          {activeTab === "watchlist" && (
            <ScrollArea className="flex-1">
              <div className="p-2 space-y-1.5">
                <div className="flex items-center gap-1.5 px-1 py-1 mb-1">
                  <Shield className="w-3.5 h-3.5 text-red-400" />
                  <span className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Critical Risk Countries</span>
                </div>
                {watchlist.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground text-xs font-mono">
                    <WifiOff className="w-6 h-6 mx-auto mb-2 opacity-30" />
                    No high-risk entries
                  </div>
                )}
                {watchlist.map((entry, i) => {
                  const score = entry.riskScore ?? 0;
                  const pct = Math.min(100, score);
                  const color = score >= 90 ? "#ef4444" : score >= 75 ? "#f97316" : score >= 60 ? "#eab308" : "#22c55e";
                  return (
                    <div
                      key={entry.country + i}
                      className="bg-background/60 border border-border rounded-md p-2.5 hover:border-border transition-colors"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-semibold text-foreground">{entry.country}</span>
                        <span className="text-xs font-mono font-bold" style={{ color }}>{score}</span>
                      </div>
                      <div className="w-full bg-card rounded-full h-1 mb-1.5">
                        <div
                          className="h-1 rounded-full transition-all"
                          style={{ width: `${pct}%`, background: color }}
                        />
                      </div>
                      <span className="text-xs font-mono uppercase" style={{ color }}>
                        {entry.riskLevel ?? "—"}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="px-3 pb-3">
                <Link href="/country-risk">
                  <Button variant="outline" size="sm" className="w-full text-xs font-mono border-border text-muted-foreground hover:text-foreground hover:border-border">
                    Country Risk Register <ChevronRight className="w-3 h-3 ml-1" />
                  </Button>
                </Link>
              </div>
            </ScrollArea>
          )}

          {/* Bottom status bar */}
          <div className="border-t border-border px-3 py-2 shrink-0">
            <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
              <span className="flex items-center gap-1">
                <BarChart2 className="w-3 h-3" />
                {events.length} plotted
              </span>
              <span className="flex items-center gap-1">
                <TrendingUp className="w-3 h-3" />
                {watchlist.length} at risk
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
