/**
 * IntelHub — Unified Intelligence Operations Centre
 *
 * Enhancements:
 *   - MarkerClusterer for RAZOR + location pins
 *   - Proximity radius rings when a location is selected
 *   - RAZOR deep-link: ?incident=<id> pre-selects and flies to an incident
 *   - Bulk location upload (CSV / Excel) with map plotting
 */
import { useState, useCallback, useRef, useMemo, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { MapView } from "@/components/Map";
import { MarkerClusterer } from "@googlemaps/markerclusterer";
import ExcelJS from "exceljs";
import {
  Zap, MapPin, Shield, Users, Building2,
  Eye, EyeOff, RefreshCw, X, ChevronRight, Globe,
  Filter, Layers, Bell, Search,
  Info, Upload, Download, CheckCircle2, AlertTriangle,
  Save, FolderOpen, ChevronDown, Trash2, Loader2, Navigation2, Crosshair,
  Sparkles, Pencil, Check,
} from "lucide-react";
import { toast } from "sonner";
import { lazy, Suspense } from "react";
import { InfoTooltip, type TooltipDescriptor } from "@/components/InfoTooltip";

// ── Tooltip descriptions for Intel Hub sections ──
const INTEL_HUB_TOOLTIP: TooltipDescriptor = {
  title: "Intel Hub — Unified Intelligence Operations Centre",
  summary: "Real-time geospatial intelligence combining RAZOR threat feeds, personnel tracking, and country risk analysis on an interactive globe.",
  details: "Overlay RAZOR incidents, monitored locations, personnel positions, proximity alerts, and country risk ratings on a 2D Google Map or 3D Sentinel Globe. Filter by severity, time range, and layer. Upload bulk locations via CSV/Excel, search OSINT news feeds, and generate Threat Corridor Reports between any two countries.",
};

const LAYER_TOOLTIPS: Record<string, TooltipDescriptor> = {
  razor: {
    title: "RAZOR Incidents",
    summary: "Live threat intelligence entries from the RAZOR OSINT engine.",
    details: "Each pin represents a geo-located security incident collected from open-source intelligence feeds. Colour-coded by severity (Critical, High, Medium, Low, Info). Click a pin for full details including source, description, and recommended actions.",
  },
  locations: {
    title: "Monitored Locations",
    summary: "Facilities, offices, and sites under active security monitoring.",
    details: "Blue pins mark locations from your Monitoring Groups. Each location tracks physical security status, assigned personnel, and proximity alert radius. Click to view location details, assigned staff, and recent incidents within the alert perimeter.",
  },
  personnel: {
    title: "Personnel",
    summary: "Tracked individuals including executives, travellers, and field operatives.",
    details: "Purple pins show the last-known positions of personnel registered in the Executive Protection module. Useful for duty-of-care tracking, travel risk management, and emergency response coordination.",
  },
  alerts: {
    title: "Proximity Alerts",
    summary: "Automated alerts when RAZOR incidents occur near monitored locations or personnel.",
    details: "Orange markers indicate active proximity alerts — triggered when a threat incident falls within the configured radius of a monitored location. Alerts include distance calculation, threat severity, and recommended protective actions.",
  },
  countryRisk: {
    title: "Country Risk Overlay",
    summary: "Choropleth layer showing country-level risk ratings from the Country Risk Register.",
    details: "Colour-coded circles over each country represent overall risk ratings from Critical (red) to Low (green). Based on aggregated scores across political stability, terrorism, crime, cyber threats, and natural hazards. Toggle on to see global risk exposure at a glance.",
  },
  uploaded: {
    title: "Uploaded Locations",
    summary: "Ad-hoc locations imported via CSV or Excel file upload.",
    details: "Cyan pins represent temporary locations uploaded for one-off analysis — e.g. event venues, travel itineraries, or client sites. Upload a CSV/Excel with latitude, longitude, and name columns. These locations are session-only and not persisted to the database.",
  },
};

const SentinelGlobe = lazy(() => import("@/components/SentinelGlobe"));

// ── Severity config ──────────────────────────────────────────────────────────
const SEV: Record<string, { color: string; label: string }> = {
  critical: { color: "#ef4444", label: "CRITICAL" },
  high:     { color: "#f97316", label: "HIGH"     },
  medium:   { color: "#eab308", label: "MEDIUM"   },
  low:      { color: "#22c55e", label: "LOW"       },
  info:     { color: "#3b82f6", label: "INFO"      },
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

// ── Layer config ──────────────────────────────────────────────────────────────
type LayerKey = "razor" | "locations" | "personnel" | "alerts" | "countryRisk" | "uploaded";

const LAYERS = [
  { key: "razor"      as LayerKey, label: "RAZOR Incidents",    icon: <Zap className="w-3.5 h-3.5" />,       color: "#ef4444", defaultOn: true  },
  { key: "locations"  as LayerKey, label: "Monitored Locations", icon: <MapPin className="w-3.5 h-3.5" />,    color: "#3b82f6", defaultOn: true  },
  { key: "personnel"  as LayerKey, label: "Personnel",           icon: <Users className="w-3.5 h-3.5" />,     color: "#8b5cf6", defaultOn: true  },
  { key: "alerts"     as LayerKey, label: "Proximity Alerts",    icon: <Bell className="w-3.5 h-3.5" />,      color: "#f97316", defaultOn: true  },
  { key: "countryRisk"as LayerKey, label: "Country Risk",        icon: <Shield className="w-3.5 h-3.5" />,    color: "#22c55e", defaultOn: false },
  { key: "uploaded"   as LayerKey, label: "Uploaded Locations",  icon: <Upload className="w-3.5 h-3.5" />,    color: "#06b6d4", defaultOn: true  },
];

// ── Bulk-upload location row ──────────────────────────────────────────────────
interface UploadedLocation {
  id: string;
  name: string;
  lat: number;
  lng: number;
  type?: string;
  country?: string;
  notes?: string;
  riskLevel?: string;
}

// ── Selected item type ────────────────────────────────────────────────────────
type SelectedItem =
  | { type: "razor";    data: any }
  | { type: "location"; data: any }
  | { type: "personnel";data: any }
  | { type: "alert";    data: any }
  | { type: "country";  data: any }
  | { type: "uploaded"; data: UploadedLocation }
  | null;

// ── CSV template ──────────────────────────────────────────────────────────────
const CSV_TEMPLATE = `name,lat,lng,type,country,notes,riskLevel
Headquarters,51.5074,-0.1278,Office,United Kingdom,Main HQ,Low
Dubai Office,25.2048,55.2708,Office,UAE,Regional hub,Medium
Executive Residence,48.8566,2.3522,Residence,France,CEO Paris residence,High
`;

function downloadTemplate() {
  const blob = new Blob([CSV_TEMPLATE], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "intel-hub-locations-template.csv";
  a.click();
  URL.revokeObjectURL(url);
}

// ── Main component ────────────────────────────────────────────────────────────
export default function IntelHub() {
  const mapRef = useRef<google.maps.Map | null>(null);
  const clustererRef = useRef<MarkerClusterer | null>(null);
  const locationClustererRef = useRef<MarkerClusterer | null>(null);
  const uploadedClustererRef = useRef<MarkerClusterer | null>(null);
  const circlesRef = useRef<google.maps.Circle[]>([]);
  const proximityRingRef = useRef<google.maps.Circle | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const nonClusteredMarkersRef = useRef<google.maps.Marker[]>([]);
  const heatmapRef = useRef<google.maps.visualization.HeatmapLayer | null>(null);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showNewsPanel, setShowNewsPanel] = useState(false);
  const [mapView, setMapView] = useState<"2d" | "3d">("2d");

  const [layers, setLayers] = useState<Record<LayerKey, boolean>>(() =>
    Object.fromEntries(LAYERS.map(l => [l.key, l.defaultOn])) as Record<LayerKey, boolean>
  );
  const [selected, setSelected] = useState<SelectedItem>(null);
  const [corridorArc, setCorridorArc] = useState<import("@/components/SentinelGlobe").SentinelArc | null>(null);
  const [feedOpen, setFeedOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [sevFilter, setSevFilter] = useState<string>("all");
  const [timeRange, setTimeRange] = useState<"24h" | "7d" | "30d">("7d");
  const [uploadedLocations, setUploadedLocations] = useState<UploadedLocation[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadDragging, setUploadDragging] = useState(false);
  const [proximityKm, setProximityKm] = useState(5);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Saved Location Sets state ──────────────────────────────────────────────
  const [savedSetsOpen, setSavedSetsOpen] = useState(false);
  const [teamSetsOpen, setTeamSetsOpen] = useState(false);
  const [saveSetName, setSaveSetName] = useState("");
  const [saveSetDesc, setSaveSetDesc] = useState("");
  const [saveSetShared, setSaveSetShared] = useState(false);
  const [savingSet, setSavingSet] = useState(false);
  const [loadingSetId, setLoadingSetId] = useState<number | null>(null);

  // ── Deep-link: ?incident=<id> ─────────────────────────────────────────────
  const deepLinkId = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("incident");
  }, []);

  // ── Data queries ─────────────────────────────────────────────────────────
  const osintQuery = trpc.razor.getOsintFeed.useQuery({ limit: 200 }, { staleTime: 60_000 });
  const razorEntries = osintQuery.data?.items ?? (Array.isArray(osintQuery.data) ? osintQuery.data as any[] : []);
  const razorLoading = osintQuery.isLoading;
  const refetchRazor = osintQuery.refetch;

  const { data: countryRisks = [] } =
    trpc.countryRisk.list.useQuery({}, { staleTime: 300_000 });

  const { data: locations = [] } =
    trpc.locationMonitor.getLocations.useQuery(undefined, { staleTime: 60_000 });

  const { data: personnel = [] } =
    trpc.locationMonitor.getPersonnel.useQuery(undefined, { staleTime: 60_000 });

  const { data: alerts = [] } =
    trpc.locationMonitor.getAlerts.useQuery({ limit: 50 }, { staleTime: 30_000 });

  const { data: savedSets = [], refetch: refetchSavedSets } =
    trpc.locationMonitor.getSavedLocationSets.useQuery(undefined, { staleTime: 30_000 });

  const { data: teamSets = [], refetch: refetchTeamSets } =
    trpc.locationMonitor.getTeamLocationSets.useQuery(undefined, { staleTime: 60_000 });

  const saveLocationSetMutation = trpc.locationMonitor.saveLocationSet.useMutation({
    onSuccess: () => {
      toast.success('Location set saved successfully!');
      setSaveSetName('');
      setSaveSetDesc('');
      setSaveSetShared(false);
      setSavingSet(false);
      refetchSavedSets();
      refetchTeamSets();
    },
    onError: (e) => { toast.error(e.message); setSavingSet(false); },
  });

  const shareLocationSetMutation = trpc.locationMonitor.shareLocationSet.useMutation({
    onSuccess: () => { refetchSavedSets(); refetchTeamSets(); },
  });

  const toggleLocationSetMutation = trpc.locationMonitor.toggleLocationSet.useMutation({
    onSuccess: () => refetchSavedSets(),
  });

  const deleteLocationSetMutation = trpc.locationMonitor.deleteLocationSet.useMutation({
    onSuccess: () => { toast.success('Set deleted'); refetchSavedSets(); },
  });

  const loadLocationSetMutation = trpc.locationMonitor.loadLocationSet.useMutation();
  const loadTeamLocationSetMutation = trpc.locationMonitor.loadTeamLocationSet.useMutation();

  const utils = trpc.useUtils();

  const handleLoadSet = async (id: number) => {
    setLoadingSetId(id);
    try {
      const result = await loadLocationSetMutation.mutateAsync({ id });
      if (result && result.locations) {
        const locs: UploadedLocation[] = (result.locations as any[]).map((l: any, i: number) => ({
          id: `saved-${id}-${i}`,
          name: l.name ?? `Location ${i + 1}`,
          lat: Number(l.lat),
          lng: Number(l.lng),
          type: l.type ?? '',
          country: l.country ?? '',
          notes: '',
          riskLevel: '',
        }));
        setUploadedLocations(prev => [...prev, ...locs]);
        setLayers(prev => ({ ...prev, uploaded: true }));
        toast.success(`Loaded ${locs.length} locations from "${result.name}"`);
        if (locs.length > 0) {
          const avgLat = locs.reduce((s, l) => s + l.lat, 0) / locs.length;
          const avgLng = locs.reduce((s, l) => s + l.lng, 0) / locs.length;
          flyTo(avgLat, avgLng, locs.length === 1 ? 12 : 4);
        }
      }
    } catch (e) {
      toast.error('Failed to load location set');
    } finally {
      setLoadingSetId(null);
    }
  };

  // ── Handle deep-link after data loads ────────────────────────────────────
  useEffect(() => {
    if (!deepLinkId || !razorEntries.length) return;
    const entry = (razorEntries as any[]).find((e: any) => String(e.id) === deepLinkId);
    if (!entry) return;
    setSelected({ type: "razor", data: entry });
    const lat = entry.lat ?? entry.latitude;
    const lng = entry.lng ?? entry.longitude;
    if (lat && lng && mapRef.current) {
      mapRef.current.panTo({ lat: Number(lat), lng: Number(lng) });
      mapRef.current.setZoom(8);
    }
  }, [deepLinkId, razorEntries]);

  // ── Filtered RAZOR entries ────────────────────────────────────────────────
  const filteredRazor = useMemo(() => {
    return (razorEntries as any[]).filter((e: any) => {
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

  // ── Proximity ring helpers ────────────────────────────────────────────────
  const showProximityRing = useCallback((lat: number, lng: number, radiusKm: number) => {
    if (!mapRef.current) return;
    if (proximityRingRef.current) {
      proximityRingRef.current.setMap(null);
      proximityRingRef.current = null;
    }
    proximityRingRef.current = new google.maps.Circle({
      map: mapRef.current,
      center: { lat, lng },
      radius: radiusKm * 1000,
      fillColor: "#3b82f6",
      fillOpacity: 0.08,
      strokeColor: "#3b82f6",
      strokeOpacity: 0.6,
      strokeWeight: 2,
      clickable: false,
    });
  }, []);

  const clearProximityRing = useCallback(() => {
    if (proximityRingRef.current) {
      proximityRingRef.current.setMap(null);
      proximityRingRef.current = null;
    }
  }, []);

  // ── Clear all map overlays ────────────────────────────────────────────────
  const clearAllOverlays = useCallback(() => {
    if (clustererRef.current) { clustererRef.current.clearMarkers(); }
    if (locationClustererRef.current) { locationClustererRef.current.clearMarkers(); }
    if (uploadedClustererRef.current) { uploadedClustererRef.current.clearMarkers(); }
    nonClusteredMarkersRef.current.forEach(m => m.setMap(null));
    nonClusteredMarkersRef.current = [];
    circlesRef.current.forEach(c => c.setMap(null));
    circlesRef.current = [];
  }, []);

  // ── Render all layers ─────────────────────────────────────────────────────
  const renderAllLayers = useCallback((map: google.maps.Map) => {
    clearAllOverlays();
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
          fillOpacity: 0.3,
          strokeColor: fill.slice(0, 7),
          strokeOpacity: 0.5,
          strokeWeight: 1,
          clickable: true,
        });
        circle.addListener("click", () => setSelected({ type: "country", data: cr }));
        circlesRef.current.push(circle);
      });
    }

    // ── Layer 2: RAZOR incidents (clustered) ─────────────────────────────
    if (layers.razor) {
      const razorMarkers: google.maps.Marker[] = [];
      (filteredRazor as any[]).forEach((e: any) => {
        const lat = e.lat ?? e.latitude;
        const lng = e.lng ?? e.longitude;
        if (!lat || !lng) return;
        const sev = SEV[e.severity ?? "info"] ?? SEV.info;
        const marker = new google.maps.Marker({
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
        razorMarkers.push(marker);
      });
      if (clustererRef.current) clustererRef.current.clearMarkers();
      clustererRef.current = new MarkerClusterer({
        map,
        markers: razorMarkers,
        renderer: {
          render({ count, position }) {
            return new google.maps.Marker({
              position,
              icon: {
                path: google.maps.SymbolPath.CIRCLE,
                scale: Math.min(22, 14 + Math.log2(count) * 2),
                fillColor: "#ef4444",
                fillOpacity: 0.85,
                strokeColor: "#fff",
                strokeWeight: 2,
              },
              label: { text: String(count), color: "#fff", fontSize: "11px", fontWeight: "bold" },
              zIndex: 200,
            });
          },
        },
      });
    }

    // ── Layer 3: Monitored Locations (clustered) ──────────────────────────
    if (layers.locations) {
      const locMarkers: google.maps.Marker[] = [];
      (locations as any[]).forEach((loc: any) => {
        const lat = Number(loc.lat ?? loc.latitude);
        const lng = Number(loc.lng ?? loc.longitude);
        if (!lat || !lng) return;
        const marker = new google.maps.Marker({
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
        locMarkers.push(marker);
      });
      if (locationClustererRef.current) locationClustererRef.current.clearMarkers();
      locationClustererRef.current = new MarkerClusterer({
        map,
        markers: locMarkers,
        renderer: {
          render({ count, position }) {
            return new google.maps.Marker({
              position,
              icon: {
                path: google.maps.SymbolPath.CIRCLE,
                scale: Math.min(20, 12 + Math.log2(count) * 2),
                fillColor: "#3b82f6",
                fillOpacity: 0.85,
                strokeColor: "#fff",
                strokeWeight: 2,
              },
              label: { text: String(count), color: "#fff", fontSize: "11px", fontWeight: "bold" },
              zIndex: 150,
            });
          },
        },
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
        marker.addListener("click", () => setSelected({ type: "personnel", data: p }));
        nonClusteredMarkersRef.current.push(marker);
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
        marker.addListener("click", () => setSelected({ type: "alert", data: a }));
        nonClusteredMarkersRef.current.push(marker);
        setTimeout(() => marker.setAnimation(null), 2000);
      });
    }

    // ── Layer 6: Uploaded Locations (clustered) ───────────────────────────
    if (layers.uploaded && uploadedLocations.length > 0) {
      const uploadMarkers: google.maps.Marker[] = [];
      uploadedLocations.forEach(loc => {
        const marker = new google.maps.Marker({
          position: { lat: loc.lat, lng: loc.lng },
          title: loc.name,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 7,
            fillColor: "#06b6d4",
            fillOpacity: 0.9,
            strokeColor: "#fff",
            strokeWeight: 2,
          },
          zIndex: 65,
        });
        marker.addListener("click", () => {
          setSelected({ type: "uploaded", data: loc });
          if (iw) {
            iw.setContent(`
              <div style="background:#0f172a;border:1px solid #0891b2;padding:10px 14px;border-radius:8px;font-family:monospace;font-size:12px;color:#e2e8f0;max-width:260px">
                <div style="color:#06b6d4;font-weight:bold;margin-bottom:4px">📤 ${loc.name}</div>
                <div style="color:#94a3b8;font-size:11px">${loc.type ?? "Uploaded"} · ${loc.country ?? ""}</div>
                ${loc.riskLevel ? `<div style="color:#f59e0b;font-size:11px;margin-top:4px">Risk: ${loc.riskLevel}</div>` : ""}
              </div>
            `);
            iw.open(map, marker);
          }
        });
        uploadMarkers.push(marker);
      });
      if (uploadedClustererRef.current) uploadedClustererRef.current.clearMarkers();
      uploadedClustererRef.current = new MarkerClusterer({
        map,
        markers: uploadMarkers,
        renderer: {
          render({ count, position }) {
            return new google.maps.Marker({
              position,
              icon: {
                path: google.maps.SymbolPath.CIRCLE,
                scale: Math.min(20, 12 + Math.log2(count) * 2),
                fillColor: "#06b6d4",
                fillOpacity: 0.85,
                strokeColor: "#fff",
                strokeWeight: 2,
              },
              label: { text: String(count), color: "#fff", fontSize: "11px", fontWeight: "bold" },
              zIndex: 140,
            });
          },
        },
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layers, filteredRazor, countryRisks, locations, personnel, alerts, uploadedLocations]);

  // ── Map init ──────────────────────────────────────────────────────────────
  const handleMapReady = useCallback((map: google.maps.Map) => {
    mapRef.current = map;
    map.setCenter({ lat: 20, lng: 10 });
    map.setZoom(2);
    infoWindowRef.current = new google.maps.InfoWindow();
    renderAllLayers(map);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-render when layers or data change
  const prevLayersRef = useRef(layers);
  if (mapRef.current && prevLayersRef.current !== layers) {
    prevLayersRef.current = layers;
    renderAllLayers(mapRef.current);
  }

  // ── When selected location changes, show/hide proximity ring ─────────────
  useEffect(() => {
    if (selected?.type === "location" || selected?.type === "uploaded") {
      const d = selected.data;
      const lat = Number(d.lat ?? d.latitude);
      const lng = Number(d.lng ?? d.longitude);
      if (lat && lng) showProximityRing(lat, lng, proximityKm);
    } else {
      clearProximityRing();
    }
  }, [selected, proximityKm, showProximityRing, clearProximityRing]);

  const toggleLayer = (key: LayerKey) => {
    setLayers(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // ── Heatmap toggle ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!mapRef.current) return;
    if (showHeatmap) {
      const points = (filteredRazor as any[]).map((r: any) => {
        const lat = Number(r.lat ?? r.latitude);
        const lng = Number(r.lng ?? r.longitude);
        if (!lat || !lng) return null;
        return new google.maps.LatLng(lat, lng);
      }).filter(Boolean) as google.maps.LatLng[];
      if (heatmapRef.current) {
        heatmapRef.current.setData(points);
        heatmapRef.current.setMap(mapRef.current);
      } else {
        heatmapRef.current = new google.maps.visualization.HeatmapLayer({
          data: points,
          map: mapRef.current,
          radius: 40,
          opacity: 0.7,
          gradient: [
            'rgba(0,0,0,0)',
            'rgba(0,255,255,0.4)',
            'rgba(0,191,255,0.6)',
            'rgba(0,127,255,0.7)',
            'rgba(0,63,255,0.8)',
            'rgba(255,165,0,0.85)',
            'rgba(255,80,0,0.9)',
            'rgba(255,0,0,1)',
          ],
        });
      }
    } else {
      if (heatmapRef.current) heatmapRef.current.setMap(null);
    }
  }, [showHeatmap, filteredRazor]);

  const flyTo = (lat: number, lng: number, zoom = 8) => {
    if (!mapRef.current) return;
    mapRef.current.panTo({ lat, lng });
    mapRef.current.setZoom(zoom);
  };

  // ── KPI counts ────────────────────────────────────────────────────────────
  const critCount = useMemo(() => filteredRazor.filter((e: any) => e.severity === "critical").length, [filteredRazor]);
  const highCount = useMemo(() => filteredRazor.filter((e: any) => e.severity === "high").length, [filteredRazor]);
  const alertCount = useMemo(() => (alerts as any[]).filter((a: any) => !a.acknowledged).length, [alerts]);
  const locCount = (locations as any[]).length + uploadedLocations.length;

  // ── Sentinel Globe data transforms ──────────────────────────────────────
  const sentinelPoints = useMemo(() => {
    const pts: import("@/components/SentinelGlobe").SentinelPoint[] = [];
    // RAZOR incidents with coordinates
    if (layers.razor) {
      (filteredRazor as any[]).forEach((e: any) => {
        const lat = Number(e.lat ?? e.latitude);
        const lng = Number(e.lng ?? e.longitude);
        if (!lat || !lng || isNaN(lat) || isNaN(lng)) return;
        pts.push({
          id: e.id,
          lat, lng,
          label: e.title ?? "Untitled",
          severity: e.severity ?? "info",
          category: "razor",
          detail: e.region ?? e.layer ?? "",
          timestamp: typeof e.createdAt === "number" ? e.createdAt : new Date(e.createdAt).getTime(),
        });
      });
    }
    // Monitored locations
    if (layers.locations) {
      (locations as any[]).forEach((loc: any) => {
        const lat = Number(loc.lat ?? loc.latitude);
        const lng = Number(loc.lng ?? loc.longitude);
        if (!lat || !lng || isNaN(lat) || isNaN(lng)) return;
        pts.push({
          id: `loc-${loc.id}`,
          lat, lng,
          label: loc.name ?? loc.label ?? "Location",
          severity: "info",
          category: "location",
          detail: loc.type ?? loc.country ?? "",
        });
      });
    }
    // Personnel
    if (layers.personnel) {
      (personnel as any[]).forEach((p: any) => {
        const lat = Number(p.lat ?? p.latitude);
        const lng = Number(p.lng ?? p.longitude);
        if (!lat || !lng || isNaN(lat) || isNaN(lng)) return;
        pts.push({
          id: `per-${p.id}`,
          lat, lng,
          label: p.name ?? "Personnel",
          severity: "low",
          category: "personnel",
          detail: p.role ?? p.department ?? "",
        });
      });
    }
    // Uploaded locations
    if (layers.uploaded) {
      uploadedLocations.forEach((u) => {
        pts.push({
          id: u.id,
          lat: u.lat,
          lng: u.lng,
          label: u.name ?? "Uploaded",
          severity: "info",
          category: "uploaded",
          detail: u.country ?? u.type ?? "",
        });
      });
    }
    return pts;
  }, [filteredRazor, locations, personnel, uploadedLocations, layers]);

  const sentinelArcs = useMemo(() => {
    // Create arcs between critical RAZOR entries to show threat corridors
    const crits = sentinelPoints.filter(p => p.severity === "critical" && p.category === "razor");
    const arcs: import("@/components/SentinelGlobe").SentinelArc[] = [];
    for (let i = 0; i < crits.length - 1 && i < 20; i++) {
      arcs.push({
        startLat: crits[i].lat,
        startLng: crits[i].lng,
        endLat: crits[i + 1].lat,
        endLng: crits[i + 1].lng,
        color: "#ef4444",
        label: `${crits[i].label} → ${crits[i + 1].label}`,
      });
    }
    return arcs;
  }, [sentinelPoints]);

  const sentinelChoropleth = useMemo(() => {
    const map: Record<string, number> = {};
    (countryRisks as any[]).forEach((cr: any) => {
      const iso = cr.iso_code ?? cr.isoCode ?? cr.country_code ?? cr.countryCode ?? "";
      if (!iso) return;
      const rating = cr.risk_rating ?? cr.riskRating ?? "";
      // Map risk rating text to a numeric score for the choropleth
      const scoreMap: Record<string, number> = {
        "Critical": 95, "High": 80, "Medium-High": 65, "Medium": 50, "Medium-Low": 35, "Low": 20,
      };
      map[iso] = scoreMap[rating] ?? 30;
    });
    return map;
  }, [countryRisks]);

  // ── Bulk upload parser ────────────────────────────────────────────────────
  const parseFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = e.target?.result;
        let rows: any[] = [];

        if (file.name.endsWith(".csv") || file.type === "text/csv") {
          const text = typeof data === "string" ? data : new TextDecoder().decode(data as ArrayBuffer);
          const lines = text.trim().split("\n");
          const headers = lines[0].split(",").map(h => h.trim().replace(/"/g, "").toLowerCase());
          rows = lines.slice(1).map(line => {
            const vals = line.split(",").map(v => v.trim().replace(/"/g, ""));
            return Object.fromEntries(headers.map((h, i) => [h, vals[i] ?? ""]));
          });
        } else {
          const wb = new ExcelJS.Workbook();
          await wb.xlsx.load(data as ArrayBuffer);
          const ws = wb.worksheets[0];
          if (ws && ws.rowCount > 0) {
            const headers: string[] = [];
            ws.getRow(1).eachCell((cell, colNum) => {
              headers[colNum - 1] = String(cell.value ?? "").trim().toLowerCase();
            });
            ws.eachRow((row, rowNum) => {
              if (rowNum === 1) return;
              const obj: Record<string, string> = {};
              row.eachCell((cell, colNum) => {
                obj[headers[colNum - 1] ?? `col${colNum}`] = String(cell.value ?? "");
              });
              rows.push(obj);
            });
          }
        }

        const parsed: UploadedLocation[] = rows
          .filter(r => r.lat && r.lng && !isNaN(Number(r.lat)) && !isNaN(Number(r.lng)))
          .map((r, i) => ({
            id: `upload-${Date.now()}-${i}`,
            name: r.name ?? r.Name ?? `Location ${i + 1}`,
            lat: Number(r.lat ?? r.Lat ?? r.latitude ?? r.Latitude),
            lng: Number(r.lng ?? r.Lng ?? r.longitude ?? r.Longitude ?? r.lon ?? r.Long),
            type: r.type ?? r.Type ?? "",
            country: r.country ?? r.Country ?? "",
            notes: r.notes ?? r.Notes ?? "",
            riskLevel: r.risklevel ?? r.riskLevel ?? r.RiskLevel ?? r.risk_level ?? "",
          }));

        if (parsed.length === 0) {
          toast.error("No valid locations found. Ensure lat/lng columns are present.");
          return;
        }

        setUploadedLocations(prev => [...prev, ...parsed]);
        setLayers(prev => ({ ...prev, uploaded: true }));
        setUploadOpen(false);
        toast.success(`${parsed.length} locations uploaded and plotted on map`);

        // Fly to centroid
        const avgLat = parsed.reduce((s, l) => s + l.lat, 0) / parsed.length;
        const avgLng = parsed.reduce((s, l) => s + l.lng, 0) / parsed.length;
        flyTo(avgLat, avgLng, parsed.length === 1 ? 12 : 4);
      } catch (err) {
        toast.error("Failed to parse file. Please use the CSV template.");
      }
    };
    if (file.name.endsWith(".csv") || file.type === "text/csv") {
      reader.readAsText(file);
    } else {
      reader.readAsArrayBuffer(file);
    }
  }, []);

  const handleFileDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setUploadDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) parseFile(file);
  }, [parseFile]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) parseFile(file);
    e.target.value = "";
  }, [parseFile]);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full bg-background text-foreground overflow-hidden" style={{ fontFamily: "'Inter', sans-serif" }}>

      {/* ── Top bar ── */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-background/95 backdrop-blur-sm shrink-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: "rgba(30,144,255,0.15)", border: "1px solid rgba(30,144,255,0.3)" }}>
            <Globe className="w-4 h-4 text-primary" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-sm text-foreground tracking-wide">INTEL HUB</span>
            <InfoTooltip descriptor={INTEL_HUB_TOOLTIP} />
            <span className="ml-1 text-xs text-muted-foreground font-mono">Unified Intelligence Operations Centre</span>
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
              <span className="text-xs text-muted-foreground font-mono">{k.label}</span>
            </div>
          ))}
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2">
          {(["24h", "7d", "30d"] as const).map(t => (
            <button
              key={t}
              onClick={() => setTimeRange(t)}
              className={`px-2.5 py-1 rounded text-xs font-mono transition-colors ${
                timeRange === t ? "bg-blue-600 text-foreground" : "bg-card text-muted-foreground hover:text-foreground"
              }`}
            >{t}</button>
          ))}
          <button
            onClick={() => setShowHeatmap(h => !h)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono border transition-colors ${
              showHeatmap
                ? "bg-orange-600/30 border-orange-500/50 text-orange-300"
                : "bg-card border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            <Layers className="w-3 h-3" /> {showHeatmap ? "Heatmap ON" : "Heatmap"}
          </button>
          <button
            onClick={() => setUploadOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono bg-cyan-600/20 border border-cyan-500/30 text-cyan-400 hover:bg-cyan-600/30 transition-colors"
          >
            <Upload className="w-3 h-3" /> Upload Locations
          </button>
          <button
            onClick={() => { refetchRazor(); toast.success("Feed refreshed"); }}
            className="p-1.5 rounded bg-card hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setShowNewsPanel(p => !p)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono border transition-colors ${
              showNewsPanel
                ? "bg-emerald-600/30 border-emerald-500/50 text-emerald-300"
                : "bg-card border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            <Globe className="w-3 h-3" /> News Search
          </button>
          <div className="flex bg-card rounded-md p-0.5 border border-border">
            <button
              onClick={() => setMapView("2d")}
              className={`px-2.5 py-1 rounded text-xs font-mono transition-colors ${
                mapView === "2d" ? "bg-blue-600 text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >2D Map</button>
            <button
              onClick={() => setMapView("3d")}
              className={`px-2.5 py-1 rounded text-xs font-mono transition-colors ${
                mapView === "3d" ? "bg-indigo-600 text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >3D Sentinel</button>
          </div>
        </div>
      </div>

      {/* ── Main layout ── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Left panel ── */}
        <div className={`flex flex-col shrink-0 border-r border-border bg-background/90 transition-all duration-200 ${feedOpen ? "w-72" : "w-10"}`}>
          {feedOpen ? (
            <>
              {/* Layer toggles */}
              <div className="px-3 py-2 border-b border-border">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Layers className="w-3 h-3" /> Layers
                  </span>
                  <button onClick={() => setFeedOpen(false)} className="text-muted-foreground hover:text-muted-foreground">
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-1">
                  {LAYERS.map(l => (
                    <button
                      key={l.key}
                      onClick={() => toggleLayer(l.key)}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs transition-colors hover:bg-card/60"
                    >
                      <span style={{ color: layers[l.key] ? l.color : "#475569" }}>{l.icon}</span>
                      <span className={layers[l.key] ? "text-foreground" : "text-muted-foreground"}>{l.label}</span>
                      {LAYER_TOOLTIPS[l.key] && <InfoTooltip descriptor={LAYER_TOOLTIPS[l.key]} />}
                      {l.key === "uploaded" && uploadedLocations.length > 0 && (
                        <span className="text-xs font-mono text-cyan-500">({uploadedLocations.length})</span>
                      )}
                      <span className="ml-auto">
                        {layers[l.key] ? <Eye className="w-3 h-3 text-muted-foreground" /> : <EyeOff className="w-3 h-3 text-foreground" />}
                      </span>
                    </button>
                  ))}
                </div>
                {uploadedLocations.length > 0 && (
                  <button
                    onClick={() => setUploadedLocations([])}
                    className="mt-2 w-full text-xs text-muted-foreground hover:text-red-400 transition-colors text-left px-2"
                  >
                    × Clear uploaded locations
                  </button>
                )}
              </div>

              {/* RAZOR feed search + filter */}
              <div className="px-3 py-2 border-b border-border space-y-1.5">
                <div className="flex items-center gap-1.5 px-2 py-1.5 rounded bg-background border border-border">
                  <Search className="w-3 h-3 text-muted-foreground" />
                  <input
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search incidents…"
                    className="flex-1 bg-transparent text-xs text-foreground placeholder-slate-600 outline-none"
                  />
                  {searchQuery && <button onClick={() => setSearchQuery("")}><X className="w-3 h-3 text-muted-foreground" /></button>}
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
                <div className="px-3 py-1.5 border-b border-border flex items-center gap-1.5">
                  <Zap className="w-3 h-3 text-primary" />
                  <span className="text-xs font-mono text-muted-foreground uppercase tracking-wider">RAZOR Feed</span>
                  <span className="ml-auto text-xs text-muted-foreground">{filteredRazor.length}</span>
                </div>
                {razorLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <RefreshCw className="w-4 h-4 text-muted-foreground animate-spin" />
                  </div>
                ) : filteredRazor.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground text-xs">No incidents match filters</div>
                ) : (
                  <div className="divide-y divide-slate-800/60">
                    {filteredRazor.slice(0, 100).map((e: any) => {
                      const sev = SEV[e.severity ?? "info"] ?? SEV.info;
                      const hasCoords = !!(e.lat ?? e.latitude) && !!(e.lng ?? e.longitude);
                      return (
                        <button
                          key={e.id}
                          onClick={() => {
                            setSelected({ type: "razor", data: e });
                            if (hasCoords) flyTo(Number(e.lat ?? e.latitude), Number(e.lng ?? e.longitude), 7);
                          }}
                          className="w-full text-left px-3 py-2.5 hover:bg-card/40 transition-colors group"
                        >
                          <div className="flex items-start gap-2">
                            <span className="mt-0.5 w-1.5 h-1.5 rounded-full shrink-0" style={{ background: sev.color, boxShadow: `0 0 4px ${sev.color}` }} />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs text-foreground leading-snug line-clamp-2 group-hover:text-foreground">{e.title}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="text-xs font-mono" style={{ color: sev.color }}>{sev.label}</span>
                                <span className="text-xs text-muted-foreground">{e.region ?? e.layer ?? ""}</span>
                                <span className="ml-auto text-xs text-foreground">{timeAgo(e.createdAt)}</span>
                              </div>
                            </div>
                            {hasCoords && <MapPin className="w-3 h-3 text-foreground group-hover:text-primary shrink-0 mt-0.5" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center py-3 gap-3">
              <button onClick={() => setFeedOpen(true)} className="text-muted-foreground hover:text-foreground">
                <Layers className="w-4 h-4" />
              </button>
              {LAYERS.map(l => (
                <button key={l.key} onClick={() => toggleLayer(l.key)} title={l.label} style={{ color: layers[l.key] ? l.color : "#475569" }}>
                  {l.icon}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── Map canvas ── */}
        <div className="flex-1 relative overflow-hidden">
          {mapView === "2d" ? (
            <MapView onMapReady={handleMapReady} className="w-full h-full" />
          ) : (
            <Suspense fallback={
              <div className="w-full h-full flex items-center justify-center bg-background">
                <div className="text-center">
                  <Globe className="w-10 h-10 text-primary mx-auto mb-2 animate-pulse" />
                  <p className="text-muted-foreground text-xs font-mono">Loading Sentinel Globe...</p>
                </div>
              </div>
            }>
              <SentinelGlobe
                className="w-full h-full"
                points={sentinelPoints}
                arcs={sentinelArcs}
                showArcs={true}
                choropleth={sentinelChoropleth}
                showChoropleth={layers.countryRisk}
                showHeatmap={showHeatmap}
                corridorArc={corridorArc}
                onPointClick={(pt) => {
                  const entry = (razorEntries as any[]).find((e: any) => String(e.id) === String(pt.id));
                  if (entry) setSelected({ type: "razor", data: entry });
                }}
                onCountryClick={(iso, name) => {
                  // Find the matching country risk entry and open the drill-down panel
                  const cr = (countryRisks as any[]).find((c: any) => {
                    const crIso = c.iso_code ?? c.isoCode ?? c.country_code ?? c.countryCode ?? "";
                    const crName = c.country_name ?? c.countryName ?? c.name ?? "";
                    return crIso === iso || crName === name;
                  });
                  if (cr) {
                    setSelected({ type: "country", data: cr });
                  } else {
                    // Create a minimal country object for display
                    setSelected({ type: "country", data: { countryName: name, isoCode: iso, riskRating: "UNASSESSED" } });
                  }
                }}
              />
            </Suspense>
          )}

          {/* Legend */}
          <div className="absolute bottom-4 left-4 bg-background/90 border border-border rounded-lg px-3 py-2 text-xs font-mono space-y-1 backdrop-blur-sm">
            {LAYERS.filter(l => layers[l.key]).map(l => (
              <div key={l.key} className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{ background: l.color }} />
                <span className="text-muted-foreground">{l.label}</span>
              </div>
            ))}
          </div>

          {/* Active filters badge */}
          {(sevFilter !== "all" || searchQuery) && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-blue-600/90 border border-blue-500 rounded-full px-3 py-1 text-xs font-mono text-foreground flex items-center gap-2 backdrop-blur-sm">
              <Filter className="w-3 h-3" />
              {sevFilter !== "all" && <span>{sevFilter.toUpperCase()}</span>}
              {searchQuery && <span>"{searchQuery}"</span>}
              <button onClick={() => { setSevFilter("all"); setSearchQuery(""); }}>
                <X className="w-3 h-3 opacity-70 hover:opacity-100" />
              </button>
            </div>
          )}

          {/* Deep-link banner */}
          {deepLinkId && (
            <div className="absolute top-3 right-4 bg-amber-600/90 border border-amber-500 rounded-lg px-3 py-1.5 text-xs font-mono text-foreground flex items-center gap-2 backdrop-blur-sm">
              <AlertTriangle className="w-3.5 h-3.5" />
              Viewing incident #{deepLinkId}
            </div>
          )}
        </div>

        {/* ── Right panel: Drill-down ── */}
        {selected && (
          <div className="w-80 shrink-0 border-l border-border bg-background/95 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5" /> Detail
              </span>
              <button onClick={() => { setSelected(null); clearProximityRing(); }} className="text-muted-foreground hover:text-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {selected.type === "razor"    && <RazorDetail    item={selected.data} onFly={flyTo} />}
              {selected.type === "location" && <LocationDetail item={selected.data} proximityKm={proximityKm} onProximityChange={setProximityKm} onFly={flyTo} />}
              {selected.type === "personnel"&& <PersonnelDetail item={selected.data} />}
              {selected.type === "alert"    && <AlertDetail    item={selected.data} />}
              {selected.type === "country"  && <CountryDetail  item={selected.data} razorEntries={razorEntries as any[]} countryRisks={countryRisks as any[]} onFly={flyTo} mapView={mapView} onCorridorArc={setCorridorArc} />}
              {selected.type === "uploaded" && <UploadedDetail item={selected.data} proximityKm={proximityKm} onProximityChange={setProximityKm} onFly={flyTo} />}
            </div>
          </div>
         )}
        {/* ── News Search Panel ── */}
        {showNewsPanel && (
          <div className="w-80 shrink-0 border-l border-border bg-background/95 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" /> News Search
              </span>
              <button onClick={() => setShowNewsPanel(false)} className="text-muted-foreground hover:text-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <IntelNewsPanel />
            </div>
          </div>
        )}
      </div>
      {/* ── Bulk Upload Modal ── */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-background border border-border rounded-2xl w-full max-w-lg mx-4 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <div className="flex items-center gap-2">
                <Upload className="w-5 h-5 text-cyan-400" />
                <span className="font-semibold text-foreground">Upload Locations</span>
              </div>
              <button onClick={() => setUploadOpen(false)} className="text-muted-foreground hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-muted-foreground leading-relaxed">
                Upload a CSV or Excel file with your locations — offices, residences, executive sites, event venues. They'll be plotted instantly on the map.
              </p>

              {/* Drop zone */}
              <div
                onDragOver={e => { e.preventDefault(); setUploadDragging(true); }}
                onDragLeave={() => setUploadDragging(false)}
                onDrop={handleFileDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                  uploadDragging ? "border-cyan-400 bg-cyan-400/10" : "border-border hover:border-border hover:bg-card/40"
                }`}
              >
                <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">Drop CSV or Excel file here</p>
                <p className="text-xs text-muted-foreground mt-1">or click to browse</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  className="hidden"
                  onChange={handleFileInput}
                />
              </div>

              {/* Required columns */}
              <div className="bg-card/50 rounded-lg p-3 space-y-1">
                <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-2">Required columns</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs font-mono">
                  {[
                    ["name", "Location name"],
                    ["lat", "Latitude (decimal)"],
                    ["lng", "Longitude (decimal)"],
                    ["type", "e.g. Office, Residence"],
                    ["country", "Country name"],
                    ["riskLevel", "Low / Medium / High"],
                    ["notes", "Optional notes"],
                  ].map(([col, desc]) => (
                    <div key={col} className="flex items-center gap-1.5">
                      <span className="text-cyan-400">{col}</span>
                      <span className="text-muted-foreground">— {desc}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Template download */}
              <button
                onClick={downloadTemplate}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-mono bg-card border border-border text-foreground hover:bg-muted transition-colors"
              >
                <Download className="w-4 h-4" /> Download CSV Template
              </button>

              {/* Existing uploaded count */}
              {uploadedLocations.length > 0 && (
                <div className="flex items-center gap-2 text-xs text-cyan-400 font-mono">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {uploadedLocations.length} locations currently plotted
                </div>
              )}

              {/* Save current set button */}
              {uploadedLocations.length > 0 && (
                <div className="mt-3 pt-3 border-t border-white/10">
                  {!savingSet ? (
                    <button
                      onClick={() => setSavingSet(true)}
                      className="w-full flex items-center justify-center gap-2 text-xs font-semibold py-2 px-3 rounded-lg"
                      style={{ background: 'rgba(30,144,255,0.15)', border: '1px solid rgba(30,144,255,0.3)', color: '#60a5fa' }}
                    >
                      <Save className="w-3.5 h-3.5" /> Save as Named Set
                    </button>
                  ) : (
                    <div className="space-y-2">
                      <input
                        type="text"
                        placeholder="Set name (e.g. EMEA Offices Q2)"
                        value={saveSetName}
                        onChange={e => setSaveSetName(e.target.value)}
                        className="w-full text-xs px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-foreground placeholder-slate-600 focus:outline-none focus:border-blue-500/50"
                      />
                      <input
                        type="text"
                        placeholder="Description (optional)"
                        value={saveSetDesc}
                        onChange={e => setSaveSetDesc(e.target.value)}
                        className="w-full text-xs px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-foreground placeholder-slate-600 focus:outline-none focus:border-blue-500/50"
                      />
                      {/* Share with Team toggle */}
                      <label className="flex items-center gap-2 cursor-pointer py-1">
                        <input
                          type="checkbox"
                          checked={saveSetShared}
                          onChange={e => setSaveSetShared(e.target.checked)}
                          className="w-3.5 h-3.5 accent-blue-500"
                        />
                        <span className="text-xs text-muted-foreground">Share with team (visible to all users)</span>
                      </label>
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            if (!saveSetName.trim()) { toast.error('Please enter a name'); return; }
                            saveLocationSetMutation.mutate({
                              name: saveSetName.trim(),
                              description: saveSetDesc.trim() || undefined,
                              locations: uploadedLocations.map(l => ({ id: 0, name: l.name })),
                            });
                          }}
                          disabled={saveLocationSetMutation.isPending}
                          className="flex-1 text-xs font-semibold py-1.5 rounded-lg"
                          style={{ background: '#1e90ff', color: '#fff' }}
                        >
                          {saveLocationSetMutation.isPending ? 'Saving...' : 'Save'}
                        </button>
                        <button
                          onClick={() => { setSavingSet(false); setSaveSetName(''); setSaveSetDesc(''); setSaveSetShared(false); }}
                          className="flex-1 text-xs font-semibold py-1.5 rounded-lg bg-white/5 border border-white/10 text-muted-foreground"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── My Saved Sets Panel ─────────────────────────────────────────────── */}
      <div className="border-b border-white/5">
        <button
          onClick={() => setSavedSetsOpen(v => !v)}
          className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          <div className="flex items-center gap-2">
            <FolderOpen className="w-3.5 h-3.5" />
            My Saved Sets
            {(savedSets as any[]).length > 0 && (
              <span className="text-xs font-mono text-primary">({(savedSets as any[]).length})</span>
            )}
          </div>
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${savedSetsOpen ? 'rotate-180' : ''}`} />
        </button>
        {savedSetsOpen && (
          <div className="px-4 pb-4 space-y-2">
            {(savedSets as any[]).length === 0 ? (
              <p className="text-xs text-muted-foreground italic">No saved sets yet. Upload a CSV and save it as a named set.</p>
            ) : (
              (savedSets as any[]).map((set: any) => (
                <div
                  key={set.id}
                  className="rounded-lg p-3 space-y-2"
                  style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground truncate">{set.name}</p>
                      {set.description && <p className="text-xs text-muted-foreground truncate">{set.description}</p>}
                      <p className="text-xs text-muted-foreground font-mono">{set.location_count} locations</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => toggleLocationSetMutation.mutate({ id: set.id, active: !set.is_active })}
                        className={`text-xs px-2 py-0.5 rounded font-mono ${
                          set.is_active
                            ? 'text-emerald-400 bg-emerald-400/10 border border-emerald-400/20'
                            : 'text-muted-foreground bg-white/5 border border-white/10'
                        }`}
                      >
                        {set.is_active ? 'ON' : 'OFF'}
                      </button>
                      <button
                        onClick={() => deleteLocationSetMutation.mutate({ id: set.id })}
                        className="text-muted-foreground hover:text-red-400 transition-colors p-1"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleLoadSet(set.id)}
                      disabled={loadingSetId === set.id}
                      className="flex-1 text-xs font-semibold py-1.5 rounded-lg flex items-center justify-center gap-1.5"
                      style={{ background: 'rgba(30,144,255,0.12)', border: '1px solid rgba(30,144,255,0.25)', color: '#60a5fa' }}
                    >
                      {loadingSetId === set.id ? (
                        <><Loader2 className="w-3 h-3 animate-spin" /> Loading...</>
                      ) : (
                        <><MapPin className="w-3 h-3" /> Load</>
                      )}
                    </button>
                    <button
                      onClick={() => shareLocationSetMutation.mutate({ id: set.id })}
                      className={`text-xs px-2 py-1.5 rounded-lg font-semibold flex items-center gap-1 ${
                        set.is_shared
                          ? 'text-purple-400 bg-purple-400/10 border border-purple-400/20'
                          : 'text-muted-foreground bg-white/5 border border-white/10'
                      }`}
                      title={set.is_shared ? 'Unshare from team' : 'Share with team'}
                    >
                      <Users className="w-3 h-3" />
                      {set.is_shared ? 'Shared' : 'Share'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* ── Team Sets Panel ─────────────────────────────────────────────── */}
      <div className="border-b border-white/5">
        <button
          onClick={() => setTeamSetsOpen(v => !v)}
          className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          <div className="flex items-center gap-2">
            <Users className="w-3.5 h-3.5" />
            Team Sets
            {(teamSets as any[]).length > 0 && (
              <span className="text-xs font-mono text-purple-400">({(teamSets as any[]).length})</span>
            )}
          </div>
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${teamSetsOpen ? 'rotate-180' : ''}`} />
        </button>
        {teamSetsOpen && (
          <div className="px-4 pb-4 space-y-2">
            {(teamSets as any[]).length === 0 ? (
              <p className="text-xs text-muted-foreground italic">No team-shared sets yet. Save a set and tick "Share with team".</p>
            ) : (
              (teamSets as any[]).map((set: any) => (
                <div
                  key={set.id}
                  className="rounded-lg p-3 space-y-2"
                  style={{ background: 'rgba(168,85,247,0.05)', border: '1px solid rgba(168,85,247,0.15)' }}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">{set.name}</p>
                    {set.description && <p className="text-xs text-muted-foreground truncate">{set.description}</p>}
                    <p className="text-xs text-muted-foreground font-mono">
                      {set.location_count} locations
                      {set.shared_by_name && <span className="text-purple-500"> · by {set.shared_by_name}</span>}
                    </p>
                  </div>
                  <button
                    onClick={async () => {
                      setLoadingSetId(set.id);
                      try {
                        const result = await loadTeamLocationSetMutation.mutateAsync({ id: set.id });
                        if (result && result.locations) {
                          const locs: UploadedLocation[] = (result.locations as any[]).map((l: any, i: number) => ({
                            id: `team-${set.id}-${i}`,
                            name: l.name ?? `Location ${i + 1}`,
                            lat: Number(l.lat),
                            lng: Number(l.lng),
                            type: l.type ?? '',
                            country: l.country ?? '',
                            city: l.city ?? '',
                          }));
                          setUploadedLocations(locs);
                          setLayers(prev => ({ ...prev, uploaded: true }));
                          toast.success(`Loaded "${set.name}" — ${locs.length} locations`);
                        }
                      } catch (e: any) {
                        toast.error('Failed to load team set');
                      } finally {
                        setLoadingSetId(null);
                      }
                    }}
                    disabled={loadingSetId === set.id}
                    className="w-full text-xs font-semibold py-1.5 rounded-lg flex items-center justify-center gap-1.5"
                    style={{ background: 'rgba(168,85,247,0.12)', border: '1px solid rgba(168,85,247,0.25)', color: '#c084fc' }}
                  >
                    {loadingSetId === set.id ? (
                      <><Loader2 className="w-3 h-3 animate-spin" /> Loading...</>
                    ) : (
                      <><MapPin className="w-3 h-3" /> Load onto Map</>
                    )}
                  </button>
                </div>
              ))
            )}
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
      <span className="text-xs text-muted-foreground font-mono uppercase tracking-wider">{label}</span>
      <span className="text-sm text-foreground" style={color ? { color } : {}}>{value ?? "—"}</span>
    </div>
  );
}

function ProximityControl({ km, onChange }: { km: number; onChange: (v: number) => void }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground font-mono uppercase tracking-wider">Proximity Ring</span>
        <span className="text-xs font-mono text-primary">{km} km</span>
      </div>
      <input
        type="range" min={1} max={100} step={1} value={km}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full accent-blue-500"
      />
      <div className="flex justify-between text-xs text-foreground font-mono">
        <span>1km</span><span>50km</span><span>100km</span>
      </div>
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
        <span className="text-xs text-muted-foreground font-mono">{(item.layer ?? "").toUpperCase()}</span>
      </div>
      <p className="text-sm text-foreground leading-relaxed">{item.title}</p>
      {item.summary && <p className="text-xs text-muted-foreground leading-relaxed">{item.summary}</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <DetailRow label="Region" value={item.region} />
        <DetailRow label="Source" value={item.source} />
        <DetailRow label="Status" value={item.status} />
        <DetailRow label="Time" value={timeAgo(item.createdAt)} />
      </div>
      {hasCoords && (
        <button
          onClick={() => onFly(Number(item.lat ?? item.latitude), Number(item.lng ?? item.longitude), 8)}
          className="w-full flex items-center justify-center gap-2 py-2 rounded text-xs font-mono bg-blue-600/20 border border-blue-500/30 text-primary hover:bg-blue-600/30 transition-colors"
        >
          <MapPin className="w-3.5 h-3.5" /> Fly to location
        </button>
      )}
    </div>
  );
}

function LocationDetail({ item, proximityKm, onProximityChange, onFly }: {
  item: any; proximityKm: number; onProximityChange: (v: number) => void;
  onFly: (lat: number, lng: number, zoom?: number) => void;
}) {
  const lat = Number(item.lat ?? item.latitude);
  const lng = Number(item.lng ?? item.longitude);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <MapPin className="w-4 h-4 text-primary" />
        <span className="text-sm font-semibold text-foreground">{item.name}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <DetailRow label="Type" value={item.type} />
        <DetailRow label="Country" value={item.country} />
        <DetailRow label="Risk Level" value={item.riskLevel ?? item.risk_level} />
        <DetailRow label="Status" value={item.status} />
      </div>
      {item.notes && <DetailRow label="Notes" value={item.notes} />}
      <ProximityControl km={proximityKm} onChange={onProximityChange} />
      {lat && lng && (
        <button
          onClick={() => onFly(lat, lng, 10)}
          className="w-full flex items-center justify-center gap-2 py-2 rounded text-xs font-mono bg-blue-600/20 border border-blue-500/30 text-primary hover:bg-blue-600/30 transition-colors"
        >
          <MapPin className="w-3.5 h-3.5" /> Fly to location
        </button>
      )}
    </div>
  );
}

function UploadedDetail({ item, proximityKm, onProximityChange, onFly }: {
  item: any; proximityKm: number; onProximityChange: (v: number) => void;
  onFly: (lat: number, lng: number, zoom?: number) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Upload className="w-4 h-4 text-cyan-400" />
        <span className="text-sm font-semibold text-foreground">{item.name}</span>
        <span className="ml-auto text-xs font-mono text-cyan-500">UPLOADED</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <DetailRow label="Type" value={item.type} />
        <DetailRow label="Country" value={item.country} />
        <DetailRow label="Risk Level" value={item.riskLevel} color={item.riskLevel === "High" ? "#ef4444" : item.riskLevel === "Medium" ? "#f59e0b" : "#22c55e"} />
        <DetailRow label="Coordinates" value={`${item.lat.toFixed(4)}, ${item.lng.toFixed(4)}`} />
      </div>
      {item.notes && <DetailRow label="Notes" value={item.notes} />}
      <ProximityControl km={proximityKm} onChange={onProximityChange} />
      <button
        onClick={() => onFly(item.lat, item.lng, 12)}
        className="w-full flex items-center justify-center gap-2 py-2 rounded text-xs font-mono bg-cyan-600/20 border border-cyan-500/30 text-cyan-400 hover:bg-cyan-600/30 transition-colors"
      >
        <MapPin className="w-3.5 h-3.5" /> Fly to location
      </button>
    </div>
  );
}

function PersonnelDetail({ item }: { item: any }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Users className="w-4 h-4 text-purple-400" />
        <span className="text-sm font-semibold text-foreground">{item.name}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
      <p className="text-sm text-foreground">{item.message ?? item.title}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <DetailRow label="Type" value={item.alertType ?? item.type} />
        <DetailRow label="Severity" value={item.severity} color={SEV[item.severity ?? ""]?.color} />
        <DetailRow label="Acknowledged" value={item.acknowledged ? "Yes" : "No"} color={item.acknowledged ? "#22c55e" : "#ef4444"} />
        <DetailRow label="Time" value={timeAgo(item.createdAt)} />
      </div>
    </div>
  );
}

function CountryDetail({ item, razorEntries = [], countryRisks = [], onFly, mapView, onCorridorArc }: { item: any; razorEntries?: any[]; countryRisks?: any[]; onFly?: (lat: number, lng: number, zoom?: number) => void; mapView?: "2d" | "3d"; onCorridorArc?: (arc: import("@/components/SentinelGlobe").SentinelArc | null) => void }) {
  const riskRating = item.risk_rating ?? item.riskRating ?? "";
  const riskColor = RISK_FILL[riskRating]?.slice(0, 7) ?? "#64748b";
  const countryName = item.country_name ?? item.countryName ?? item.name ?? "";
  const isoCode = item.iso_code ?? item.isoCode ?? item.country_code ?? item.countryCode ?? "";
  const trend = item.trend ?? "Stable";
  const trendColor = trend === "Improving" ? "#22c55e" : trend === "Deteriorating" ? "#ef4444" : "#eab308";

  // Sub-scores
  const subScores = [
    { label: "Terrorism", value: item.terrorism_score ?? item.terrorismScore, max: 100 },
    { label: "Crime", value: item.crime_score ?? item.crimeScore, max: 100 },
    { label: "Civil Unrest", value: item.civil_unrest_score ?? item.civilUnrestScore, max: 100 },
    { label: "Health", value: item.health_score ?? item.healthScore, max: 100 },
    { label: "Natural Disaster", value: item.natural_disaster_score ?? item.naturalDisasterScore, max: 100 },
    { label: "Transport", value: item.transport_score ?? item.transportScore, max: 100 },
  ].filter(s => s.value != null && s.value !== undefined);

  // Match RAZOR incidents to this country by region or location
  const countryIncidents = useMemo(() => {
    const nameLC = countryName.toLowerCase();
    const isoLC = isoCode.toLowerCase();
    return razorEntries.filter((e: any) => {
      const loc = (e.location ?? "").toLowerCase();
      const reg = (e.region ?? "").toLowerCase();
      return loc.includes(nameLC) || reg.includes(nameLC) || loc.includes(isoLC);
    }).slice(0, 10);
  }, [razorEntries, countryName, isoCode]);

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Shield className="w-4 h-4" style={{ color: riskColor }} />
        <span className="text-sm font-semibold text-foreground">{countryName}</span>
        <span className="ml-auto text-xs font-mono font-bold" style={{ color: riskColor }}>{riskRating}</span>
      </div>

      {/* Fly To + Trend row */}
      <div className="flex items-center gap-2">
        <span className="text-xs font-mono text-muted-foreground">Trend:</span>
        <span className="text-xs font-mono font-bold" style={{ color: trendColor }}>{trend}</span>
        {onFly && isoCode && CC[isoCode] && (
          <button
            onClick={() => onFly(CC[isoCode][0], CC[isoCode][1], 5)}
            className="ml-auto flex items-center gap-1 px-2 py-1 rounded text-xs font-mono font-semibold transition-colors hover:bg-white/10"
            style={{ color: "#3b82f6", border: "1px solid rgba(59,130,246,0.3)" }}
            title={`Fly to ${countryName}`}
          >
            <Navigation2 className="w-3 h-3" />
            Fly To
          </button>
        )}
      </div>

      {/* Basic info */}
      <div className="grid grid-cols-2 gap-2">
        <DetailRow label="ISO Code" value={isoCode} />
        <DetailRow label="Region" value={item.region} />
        <DetailRow label="Travel Advisory" value={item.travel_advisory ?? item.travelAdvisory} />
        <DetailRow label="Last Reviewed" value={item.last_reviewed_at ? new Date(item.last_reviewed_at).toLocaleDateString() : (item.updatedAt ? timeAgo(item.updatedAt) : "—")} />
      </div>

      {/* Sub-scores */}
      {subScores.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Risk Sub-Scores</span>
          {subScores.map(s => {
            const pct = Math.min((s.value / s.max) * 100, 100);
            const barColor = pct >= 70 ? "#ef4444" : pct >= 40 ? "#eab308" : "#22c55e";
            return (
              <div key={s.label} className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground w-24 shrink-0">{s.label}</span>
                <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: barColor }} />
                </div>
                <span className="text-xs font-mono w-8 text-right" style={{ color: barColor }}>{s.value}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Summary */}
      {item.summary && (
        <div className="space-y-1">
          <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Summary</span>
          <p className="text-xs text-foreground/80 leading-relaxed">{item.summary}</p>
        </div>
      )}

      {/* Threat summary */}
      {(item.threat_summary ?? item.threatSummary) && (
        <div className="space-y-1">
          <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Threat Summary</span>
          <p className="text-xs text-foreground/80 leading-relaxed">{item.threat_summary ?? item.threatSummary}</p>
        </div>
      )}

      {/* Travel advice */}
      {(item.travel_advice ?? item.travelAdvice) && (
        <div className="space-y-1">
          <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Travel Advice</span>
          <p className="text-xs text-foreground/80 leading-relaxed">{item.travel_advice ?? item.travelAdvice}</p>
        </div>
      )}

      {/* RAZOR incidents for this country */}
      {countryIncidents.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">RAZOR Incidents ({countryIncidents.length})</span>
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {countryIncidents.map((e: any) => {
              const sev = e.severity ?? "low";
              const sevColor = SEV[sev]?.color ?? "#3b82f6";
              return (
                <div key={e.id} className="flex items-start gap-2 p-1.5 rounded bg-white/5 border border-white/5">
                  <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{ background: sevColor }} />
                  <div className="min-w-0">
                    <div className="text-xs text-foreground truncate">{e.title}</div>
                    <div className="text-[10px] text-muted-foreground">{e.source} · {timeAgo(e.created_at ?? e.createdAt)}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Political stability */}
      {(item.political_stability ?? item.politicalStability) && (
        <div className="space-y-1">
          <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Political Stability</span>
          <p className="text-xs text-foreground/80 leading-relaxed">{item.political_stability ?? item.politicalStability}</p>
        </div>
      )}

      {/* Security environment */}
      {(item.security_environment ?? item.securityEnvironment) && (
        <div className="space-y-1">
          <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Security Environment</span>
          <p className="text-xs text-foreground/80 leading-relaxed">{item.security_environment ?? item.securityEnvironment}</p>
        </div>
      )}      {/* Analyst */}
      {item.analyst && (
        <div className="pt-2 border-t border-border">
          <DetailRow label="Analyst" value={item.analyst} />
          {item.reviewed_by && <DetailRow label="Reviewed By" value={item.reviewed_by ?? item.reviewedBy} />}
        </div>
      )}

      {/* Threat Corridor Report */}
      <ThreatCorridorSection countryName={countryName} countryRisks={countryRisks} onCorridorArc={onCorridorArc} />
    </div>
  );
}

//* ─── Threat Corridor Section ─────────────────────────────────────────────────────────────── */
/* ─── Editable text field with AI polish ─────────────────────────────── */
function EditableField({ value, onSave, label, multiline }: { value: string; onSave: (v: string) => void; label: string; multiline?: boolean }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [polishing, setPolishing] = useState(false);
  const polishMut = trpc.countryRisk.corridorAiPolish.useMutation();

  useEffect(() => { setDraft(value); }, [value]);

  const handlePolish = async () => {
    setPolishing(true);
    try {
      const res = await polishMut.mutateAsync({ text: draft });
      setDraft(res.polished);
      toast.success(`${label} polished`);
    } catch { toast.error("AI polish failed"); }
    setPolishing(false);
  };

  if (!editing) {
    return (
      <div className="group relative">
        <button onClick={() => setEditing(true)} className="absolute -right-1 -top-1 opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded bg-white/10 hover:bg-white/20" title="Edit">
          <Pencil className="w-2.5 h-2.5 text-muted-foreground" />
        </button>
        {multiline ? (
          <p className="text-xs text-foreground/80 leading-relaxed cursor-pointer hover:bg-white/5 rounded px-1 -mx-1 transition-colors" onClick={() => setEditing(true)}>{value}</p>
        ) : (
          <span className="text-xs text-foreground/70 italic leading-relaxed cursor-pointer hover:bg-white/5 rounded px-1 -mx-1 transition-colors" role="button" tabIndex={0} onClick={() => setEditing(true)}>{value}</span>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {multiline ? (
        <textarea value={draft} onChange={e => setDraft(e.target.value)} rows={4} className="w-full text-xs px-2 py-1.5 rounded bg-white/5 border border-purple-500/30 text-foreground focus:outline-none focus:border-purple-500/60 resize-y" />
      ) : (
        <input value={draft} onChange={e => setDraft(e.target.value)} className="w-full text-xs px-2 py-1.5 rounded bg-white/5 border border-purple-500/30 text-foreground focus:outline-none focus:border-purple-500/60" />
      )}
      <div className="flex gap-1">
        <button onClick={() => { onSave(draft); setEditing(false); }} className="flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25">
          <Check className="w-2.5 h-2.5" /> Save
        </button>
        <button onClick={handlePolish} disabled={polishing} className="flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono bg-purple-500/15 text-purple-400 border border-purple-500/30 hover:bg-purple-500/25 disabled:opacity-40">
          {polishing ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Sparkles className="w-2.5 h-2.5" />} AI Polish
        </button>
        <button onClick={() => { setDraft(value); setEditing(false); }} className="px-1.5 py-0.5 rounded text-[10px] font-mono text-muted-foreground hover:text-foreground border border-white/10">
          Cancel
        </button>
      </div>
    </div>
  );
}

/* ─── Editable list field with AI polish, add, delete ────────────────── */
function EditableListField({ items, onSave, label, dotColor }: { items: string[]; onSave: (v: string[]) => void; label: string; dotColor: string }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string[]>(items);
  const [polishing, setPolishing] = useState(false);
  const polishMut = trpc.countryRisk.corridorAiPolish.useMutation();

  useEffect(() => { setDraft(items); }, [items]);

  const handlePolish = async () => {
    setPolishing(true);
    try {
      const joined = draft.join("\n");
      const res = await polishMut.mutateAsync({ text: joined, instruction: "Fix grammar and spelling in each bullet point. Return each point on a separate line. Keep the same meaning." });
      setDraft(res.polished.split("\n").map(s => s.replace(/^[-•*]\s*/, "").trim()).filter(Boolean));
      toast.success(`${label} polished`);
    } catch { toast.error("AI polish failed"); }
    setPolishing(false);
  };

  if (!editing) {
    return (
      <div className="group relative">
        <button onClick={() => setEditing(true)} className="absolute -right-1 -top-1 opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded bg-white/10 hover:bg-white/20" title="Edit">
          <Pencil className="w-2.5 h-2.5 text-muted-foreground" />
        </button>
        {items.map((t, i) => (
          <div key={i} className="flex items-start gap-1.5 cursor-pointer hover:bg-white/5 rounded px-1 -mx-1 transition-colors" role="button" tabIndex={0} onClick={() => setEditing(true)}>
            <span className="w-1 h-1 rounded-full mt-1.5 shrink-0" style={{ background: dotColor }} />
            <span className="text-xs text-foreground/80">{t}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {draft.map((item, i) => (
        <div key={i} className="flex gap-1 items-center">
          <input value={item} onChange={e => { const n = [...draft]; n[i] = e.target.value; setDraft(n); }} className="flex-1 text-xs px-2 py-1 rounded bg-white/5 border border-purple-500/30 text-foreground focus:outline-none" />
          <button onClick={() => setDraft(draft.filter((_, j) => j !== i))} className="text-red-400 hover:text-red-300 p-0.5"><Trash2 className="w-2.5 h-2.5" /></button>
        </div>
      ))}
      <button onClick={() => setDraft([...draft, ""])} className="text-[10px] font-mono text-purple-400 hover:text-purple-300">+ Add item</button>
      <div className="flex gap-1">
        <button onClick={() => { onSave(draft.filter(Boolean)); setEditing(false); }} className="flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25">
          <Check className="w-2.5 h-2.5" /> Save
        </button>
        <button onClick={handlePolish} disabled={polishing} className="flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono bg-purple-500/15 text-purple-400 border border-purple-500/30 hover:bg-purple-500/25 disabled:opacity-40">
          {polishing ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Sparkles className="w-2.5 h-2.5" />} AI Polish
        </button>
        <button onClick={() => { setDraft(items); setEditing(false); }} className="px-1.5 py-0.5 rounded text-[10px] font-mono text-muted-foreground hover:text-foreground border border-white/10">
          Cancel
        </button>
      </div>
    </div>
  );
}

function ThreatCorridorSection({ countryName, countryRisks, onCorridorArc }: { countryName: string; countryRisks: any[]; onCorridorArc?: (arc: import("@/components/SentinelGlobe").SentinelArc | null) => void }) {
  const [compareCountry, setCompareCountry] = useState("");
  const [showPicker, setShowPicker] = useState(false);
  const [report, setReport] = useState<any>(null);
  const [showReport, setShowReport] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const utils = trpc.useUtils();
  const historyQ = trpc.countryRisk.corridorHistory.useQuery(
    { limit: 10, countryFilter: countryName },
    { enabled: showHistory }
  );
  const deleteMutation = trpc.countryRisk.corridorDelete.useMutation({
    onSuccess: () => { historyQ.refetch(); toast.success("Report deleted"); },
    onError: (e) => toast.error(e.message),
  });
  const updateMutation = trpc.countryRisk.corridorUpdate.useMutation({
    onSuccess: () => { toast.success("Report saved"); utils.countryRisk.corridorHistory.invalidate(); },
    onError: (e) => toast.error(e.message),
  });

  // Helper to update a field in the local report state AND persist to DB
  const updateField = useCallback((field: string, value: any) => {
    setReport((prev: any) => prev ? { ...prev, [field]: value } : prev);
    if (report?.id) {
      updateMutation.mutate({ id: report.id, [field]: value });
    }
  }, [report?.id]);

  // Build arc between the two countries when a report is generated
  const buildCorridorArc = useCallback((reportData: any) => {
    if (!onCorridorArc || !reportData) return;
    const ccA = CC[reportData.countryCodeA];
    const ccB = CC[reportData.countryCodeB];
    if (ccA && ccB) {
      onCorridorArc({
        startLat: ccA[0], startLng: ccA[1],
        endLat: ccB[0], endLng: ccB[1],
        color: "#8b5cf6",
        label: `${reportData.countryA} ↔ ${reportData.countryB} Corridor`,
      });
    }
  }, [onCorridorArc]);

  const corridorMutation = trpc.countryRisk.threatCorridor.useMutation({
    onSuccess: (data) => {
      setReport(data);
      setShowReport(true);
      setShowPicker(false);
      buildCorridorArc(data);
    },
    onError: (e) => toast.error(e.message),
  });

  const otherCountries = useMemo(() =>
    countryRisks
      .map((c: any) => c.country_name ?? c.countryName ?? "")
      .filter((n: string) => n && n !== countryName)
      .sort(),
    [countryRisks, countryName]
  );

  const handleGenerate = () => {
    if (!compareCountry) return;
    corridorMutation.mutate({ countryA: countryName, countryB: compareCountry });
  };

  const CORRIDOR_RISK_COLOR: Record<string, string> = {
    Critical: "#ef4444", High: "#f97316", Medium: "#eab308", Low: "#22c55e",
  };

  return (
    <div className="pt-2 border-t border-border space-y-2">
      <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Threat Corridor Report</span>

      {!showPicker && !showReport && (
        <button
          onClick={() => setShowPicker(true)}
          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded text-xs font-mono font-semibold transition-colors hover:bg-white/10"
          style={{ color: "#8b5cf6", border: "1px solid rgba(139,92,246,0.3)" }}
        >
          <Crosshair className="w-3.5 h-3.5" />
          Generate Corridor Report
        </button>
      )}

      {showPicker && (
        <div className="space-y-2">
          <select
            value={compareCountry}
            onChange={(e) => setCompareCountry(e.target.value)}
            className="w-full text-xs px-2.5 py-1.5 rounded bg-white/5 border border-white/10 text-foreground focus:outline-none focus:border-purple-500/50"
          >
            <option value="">Select comparison country...</option>
            {otherCountries.map((c: string) => <option key={c} value={c}>{c}</option>)}
          </select>
          <div className="flex gap-1.5">
            <button
              onClick={handleGenerate}
              disabled={!compareCountry || corridorMutation.isPending}
              className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded text-xs font-mono font-semibold disabled:opacity-40"
              style={{ background: "rgba(139,92,246,0.15)", color: "#a78bfa", border: "1px solid rgba(139,92,246,0.3)" }}
            >
              {corridorMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Crosshair className="w-3 h-3" />}
              {corridorMutation.isPending ? "Generating..." : "Generate"}
            </button>
            <button
              onClick={() => { setShowPicker(false); setCompareCountry(""); }}
              className="px-2 py-1.5 rounded text-xs font-mono text-muted-foreground hover:text-foreground border border-white/10"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {showReport && report && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold" style={{ color: CORRIDOR_RISK_COLOR[report.corridorRiskRating] ?? "#64748b" }}>
              {report.corridorRiskRating} CORRIDOR ({report.corridorRiskScore}/100)
            </span>
            <button onClick={() => { setShowReport(false); setReport(null); setShowPicker(false); }} className="text-muted-foreground hover:text-foreground">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Executive Summary</span>
            <EditableField value={report.executiveSummary || ""} label="Executive Summary" multiline onSave={(v) => updateField("executiveSummary", v)} />
          </div>

          {/* Comparison table */}
          {report.comparisonTable?.length > 0 && (
            <div className="space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Comparison</span>
              <div className="text-[10px] font-mono">
                <div className="grid grid-cols-4 gap-1 py-1 border-b border-white/10 text-muted-foreground">
                  <span>Dimension</span>
                  <span>{report.countryA?.slice(0, 10)}</span>
                  <span>{report.countryB?.slice(0, 10)}</span>
                  <span>Delta</span>
                </div>
                {report.comparisonTable.map((row: any, i: number) => (
                  <div key={i} className="grid grid-cols-4 gap-1 py-0.5 border-b border-white/5">
                    <span className="text-foreground/70">{row.dimension}</span>
                    <span className="text-foreground/80">{row.countryA}</span>
                    <span className="text-foreground/80">{row.countryB}</span>
                    <span className="text-foreground/60">{row.delta}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Shared threats */}
          {report.sharedThreats?.length > 0 && (
            <div className="space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Shared Threats</span>
              <EditableListField items={report.sharedThreats} label="Shared Threats" dotColor="#f87171" onSave={(v) => updateField("sharedThreats", v)} />
            </div>
          )}

          {/* Unique threats */}
          {report.uniqueThreatsA?.length > 0 && (
            <div className="space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Unique to {report.countryA}</span>
              <EditableListField items={report.uniqueThreatsA} label={`Unique to ${report.countryA}`} dotColor="#fb923c" onSave={(v) => updateField("uniqueThreatsA", v)} />
            </div>
          )}
          {report.uniqueThreatsB?.length > 0 && (
            <div className="space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Unique to {report.countryB}</span>
              <EditableListField items={report.uniqueThreatsB} label={`Unique to ${report.countryB}`} dotColor="#fbbf24" onSave={(v) => updateField("uniqueThreatsB", v)} />
            </div>
          )}

          {/* Travel recommendations */}
          {report.travelRecommendations?.length > 0 && (
            <div className="space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Travel Recommendations</span>
              <EditableListField items={report.travelRecommendations} label="Travel Recommendations" dotColor="#60a5fa" onSave={(v) => updateField("travelRecommendations", v)} />
            </div>
          )}

          {/* Mitigations */}
          {report.mitigations?.length > 0 && (
            <div className="space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Mitigations</span>
              <EditableListField items={report.mitigations} label="Mitigations" dotColor="#4ade80" onSave={(v) => updateField("mitigations", v)} />
            </div>
          )}

          {/* Analyst notes */}
          {report.analystNotes && (
            <div className="space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Analyst Notes</span>
              <EditableField value={report.analystNotes || ""} label="Analyst Notes" multiline onSave={(v) => updateField("analystNotes", v)} />
            </div>
          )}

          {/* Meta */}
          <div className="pt-1 border-t border-white/5 flex items-center justify-between">
            <span className="text-[10px] text-muted-foreground">
              Generated {new Date(report.generatedAt).toLocaleString()} by {report.generatedBy}
            </span>
            <span className="text-[10px] text-muted-foreground">
              OSINT: {report.osintCountA}+{report.osintCountB}
            </span>
          </div>

          {/* Actions */}
          <div className="flex gap-1.5">
            <button
              onClick={async () => {
                const { generateCorridorPdf } = await import("@/utils/corridorPdfExport");
                generateCorridorPdf(report);
                toast.success("PDF downloaded");
              }}
              className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded text-xs font-mono font-semibold"
              style={{ background: "rgba(16,185,129,0.15)", color: "#34d399", border: "1px solid rgba(16,185,129,0.3)" }}
            >
              <Download className="w-3 h-3" /> PDF
            </button>
            <button
              onClick={() => { setShowReport(false); setShowPicker(true); onCorridorArc?.(null); }}
              className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded text-xs font-mono text-muted-foreground hover:text-foreground border border-white/10"
            >
              <RefreshCw className="w-3 h-3" /> New
            </button>
            <button
              onClick={() => { setShowReport(false); setShowHistory(true); onCorridorArc?.(null); }}
              className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded text-xs font-mono text-muted-foreground hover:text-foreground border border-white/10"
            >
              <FolderOpen className="w-3 h-3" /> History
            </button>
          </div>
        </div>
      )}

      {/* History panel */}
      {showHistory && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold text-foreground/80">Previous Reports</span>
            <button onClick={() => { setShowHistory(false); }} className="text-muted-foreground hover:text-foreground">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {historyQ.isLoading && <div className="flex justify-center py-4"><Loader2 className="w-4 h-4 animate-spin text-muted-foreground" /></div>}
          {historyQ.data?.length === 0 && <p className="text-xs text-muted-foreground text-center py-3">No saved reports for this country.</p>}
          {historyQ.data?.map((h: any) => (
            <div key={h.id} className="p-2 rounded border border-white/10 space-y-1 hover:bg-white/5 transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-semibold text-foreground/80">
                  {h.countryA} ↔ {h.countryB}
                </span>
                <span className="text-[10px] font-mono" style={{ color: CORRIDOR_RISK_COLOR[h.corridorRiskRating] ?? "#64748b" }}>
                  {h.corridorRiskRating}
                </span>
              </div>
              <p className="text-[10px] text-foreground/60 line-clamp-2">{h.executiveSummary}</p>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground">
                  {new Date(h.createdAt).toLocaleDateString()} • {h.createdByName}
                </span>
                <div className="flex gap-1">
                  <button
                    onClick={() => {
                      setReport(h);
                      setShowHistory(false);
                      setShowReport(true);
                      buildCorridorArc(h);
                    }}
                    className="text-[10px] font-mono text-blue-400 hover:text-blue-300"
                  >
                    View
                  </button>
                  <button
                    onClick={async () => {
                      const { generateCorridorPdf } = await import("@/utils/corridorPdfExport");
                      generateCorridorPdf(h);
                    }}
                    className="text-[10px] font-mono text-emerald-400 hover:text-emerald-300"
                  >
                    PDF
                  </button>
                  <button
                    onClick={() => { if (confirm("Delete this report?")) deleteMutation.mutate({ id: h.id }); }}
                    className="text-[10px] font-mono text-red-400 hover:text-red-300"
                  >
                    Del
                  </button>
                </div>
              </div>
            </div>
          ))}
          <button
            onClick={() => { setShowHistory(false); setShowPicker(false); }}
            className="w-full flex items-center justify-center gap-1 px-2 py-1.5 rounded text-xs font-mono text-muted-foreground hover:text-foreground border border-white/10"
          >
            Back
          </button>
        </div>
      )}
    </div>
  );
}

/* ─── News Search Panel ─────────────────────────────────────────────────────────────────────────── */
function IntelNewsPanel() {
  const [query, setQuery] = useState("");
  const [enabled, setEnabled] = useState(false);

  const gnewsQ = trpc.publicApis.searchGNews.useQuery(
    { query: query.trim() },
    { enabled: enabled && !!query.trim() }
  );
  const guardianQ = trpc.publicApis.searchGuardian.useQuery(
    { query: query.trim() },
    { enabled: enabled && !!query.trim() }
  );

  const handleSearch = () => {
    if (!query.trim()) return;
    setEnabled(true);
  };

  const allArticles = [
    ...((gnewsQ.data as any)?.articles ?? gnewsQ.data?.results ?? []).map((a: any) => ({ ...a, source: "GNews" })),
    ...(guardianQ.data?.results ?? []).map((a: any) => ({
      title: a.webTitle ?? a.title,
      url: a.webUrl ?? a.url,
      publishedAt: a.webPublicationDate ?? a.publishedAt,
      source: "Guardian",
    })),
  ].sort((a, b) => new Date(b.publishedAt ?? 0).getTime() - new Date(a.publishedAt ?? 0).getTime());

  return (
    <div className="p-3 space-y-3">
      <div className="flex gap-1.5">
        <input
          type="text"
          placeholder="Search news..."
          value={query}
          onChange={(e) => { setQuery(e.target.value); setEnabled(false); }}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          className="flex-1 text-xs px-2.5 py-1.5 rounded bg-white/5 border border-white/10 text-foreground placeholder-slate-600 focus:outline-none focus:border-blue-500/50"
        />
        <button
          onClick={handleSearch}
          className="px-2.5 py-1.5 rounded text-xs font-mono bg-emerald-600 text-foreground hover:bg-emerald-700 transition-colors"
        >
          <Search className="w-3 h-3" />
        </button>
      </div>
      {enabled && (gnewsQ.isLoading || guardianQ.isLoading) && (
        <div className="text-center py-4 text-muted-foreground text-xs flex items-center justify-center gap-1.5">
          <RefreshCw className="w-3 h-3 animate-spin" /> Searching news sources...
        </div>
      )}
      {enabled && allArticles.length > 0 && (
        <div className="space-y-1">
          <div className="text-xs text-muted-foreground mb-1">{allArticles.length} results from GNews + Guardian</div>
          {allArticles.slice(0, 30).map((article, i) => (
            <a
              key={i}
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block px-2.5 py-2 rounded hover:bg-white/5 transition-colors group"
            >
              <p className="text-xs text-foreground leading-snug line-clamp-2 group-hover:text-primary">{article.title}</p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs font-mono text-emerald-500">{article.source}</span>
                {article.publishedAt && (
                  <span className="text-xs text-muted-foreground">
                    {new Date(article.publishedAt).toLocaleDateString()}
                  </span>
                )}
              </div>
            </a>
          ))}
        </div>
      )}
      {enabled && !gnewsQ.isLoading && !guardianQ.isLoading && allArticles.length === 0 && (
        <div className="text-center py-4 text-muted-foreground text-xs">No articles found</div>
      )}
    </div>
  );
}
