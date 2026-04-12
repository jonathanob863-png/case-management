import SopDownloadButton from "@/components/SopDownloadButton";
import { useRegions } from "@/hooks/useRegions";
import { useState, useRef, useEffect, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import {
  Shield, AlertTriangle, Eye, Search, Bot, FileText, List,
  Plus, RefreshCw, ChevronRight, MapPin, Clock, Globe,
  TrendingUp, Zap, Target, Radio, X, ExternalLink, Send,
  Sparkles, BrainCircuit, Copy, CheckCheck, Filter, Rss, ToggleLeft, ToggleRight, Trash2, FolderOpen,
  Save, History, Play, Pause, Archive, Bookmark, Settings, Layers
} from "lucide-react";
import { MapView } from "@/components/Map";
import { useReportExport } from "@/hooks/useReportExport";

// ── Types ────────────────────────────────────────────────────────────────────
type View = "central" | "monitors" | "search" | "sentinel" | "escalations" | "brief" | "watchlist" | "map" | "feeds" | "monitoring";

const SEVERITY_COLORS: Record<string, string> = {
  critical: "bg-red-600 text-foreground",
  high: "bg-orange-500 text-foreground",
  medium: "bg-yellow-500 text-black",
  low: "bg-muted text-foreground",
};

const SEVERITY_DOT: Record<string, string> = {
  critical: "bg-red-500",
  high: "bg-orange-500",
  medium: "bg-yellow-500",
  low: "bg-muted",
};

const REGION_COLORS: Record<string, string> = {
  GLOBAL: "text-primary",
  APAC: "text-cyan-400",
  EMEA: "text-green-400",
  AMER: "text-purple-400",
};

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ── Sub-views ────────────────────────────────────────────────────────────────

/** Compact inline map for Central Command */
function CentralCommandMiniMap({ feed }: { feed: any[] }) {
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<any[]>([]);

  const geoEntries = feed.filter((e: any) => e.lat && e.lng);

  const plotMarkers = useCallback((map: google.maps.Map) => {
    markersRef.current.forEach(m => { try { m.map = null; } catch {} });
    markersRef.current = [];
    const COLORS: Record<string, string> = { critical: "#ef4444", high: "#f97316", medium: "#eab308", low: "#6b7280" };
    geoEntries.forEach((entry: any) => {
      const color = COLORS[entry.severity] ?? "#6b7280";
      const pinEl = document.createElement("div");
      pinEl.style.cssText = `width:${entry.severity === 'critical' ? 14 : 10}px;height:${entry.severity === 'critical' ? 14 : 10}px;border-radius:50%;background:${color};border:1.5px solid rgba(255,255,255,0.6);box-shadow:0 0 6px ${color}80;cursor:pointer;`;
      const marker = new google.maps.marker.AdvancedMarkerElement({ map, position: { lat: Number(entry.lat), lng: Number(entry.lng) }, content: pinEl });
      markersRef.current.push(marker);
    });
  }, [geoEntries]);

  const handleMapReady = useCallback((map: google.maps.Map) => {
    mapRef.current = map;
    map.setOptions({
      styles: [
        { elementType: "geometry", stylers: [{ color: "#1a1f2e" }] },
        { elementType: "labels.text.stroke", stylers: [{ color: "#1a1f2e" }] },
        { elementType: "labels.text.fill", stylers: [{ color: "#6b7280" }] },
        { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#374151" }] },
        { featureType: "road", stylers: [{ visibility: "off" }] },
        { featureType: "water", elementType: "geometry", stylers: [{ color: "#0f172a" }] },
        { featureType: "poi", stylers: [{ visibility: "off" }] },
      ],
      disableDefaultUI: true,
      zoomControl: true,
    });
    plotMarkers(map);
  }, [plotMarkers]);

  useEffect(() => { if (mapRef.current) plotMarkers(mapRef.current); }, [geoEntries.length, plotMarkers]);

  if (geoEntries.length === 0) {
    return (
      <div className="flex items-center justify-center h-[260px] text-muted-foreground text-xs">
        <MapPin size={16} className="mr-2 opacity-40" /> No geo-tagged entries to plot
      </div>
    );
  }

  return (
    <MapView className="w-full h-[260px]" initialCenter={{ lat: 20, lng: 0 }} initialZoom={2} onMapReady={handleMapReady} />
  );
}

/** Request Pipeline panel — shows approved service requests with one-click RAZOR entry creation */
function RequestPipelinePanel() {
  const { data: requests = [], isLoading } = trpc.razor.getLinkedRequests.useQuery({ limit: 10 });
  const createFromReq = trpc.razor.createFromRequest.useMutation();
  const utils = trpc.useUtils();

  const handleCreate = async (reqId: number) => {
    try {
      const result = await createFromReq.mutateAsync({ requestId: reqId });
      toast.success(`RAZOR entry #${result.caseId} created from request`);
      utils.razor.getLinkedRequests.invalidate();
      utils.razor.getOsintFeed.invalidate();
      utils.razor.getDashboardStats.invalidate();
    } catch { toast.error("Failed to create RAZOR entry"); }
  };

  const PRIORITY_COLORS: Record<string, string> = { critical: "text-red-400", high: "text-orange-400", medium: "text-yellow-400", low: "text-muted-foreground" };

  if (isLoading) return <div className="flex items-center justify-center h-[260px] text-muted-foreground text-xs"><RefreshCw size={14} className="animate-spin mr-2" /> Loading requests...</div>;
  if (requests.length === 0) return <div className="flex items-center justify-center h-[260px] text-muted-foreground text-xs"><Send size={16} className="mr-2 opacity-40" /> No approved requests pending</div>;

  return (
    <div className="divide-y divide-gray-800 max-h-[260px] overflow-y-auto">
      {requests.map((req: any) => (
        <div key={req.id} className="px-4 py-2.5 hover:bg-card/50 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-foreground truncate">{req.title || req.subjectName || req.requestRef}</span>
              <span className={`text-[10px] font-semibold uppercase ${PRIORITY_COLORS[req.priority] ?? 'text-muted-foreground'}`}>{req.priority}</span>
            </div>
            <div className="flex items-center gap-2 mt-0.5 text-[10px] text-muted-foreground">
              <span>{req.requestRef}</span>
              <span>{req.requestType}</span>
              {req.region && <span>{req.region}</span>}
            </div>
          </div>
          <Button
            size="sm"
            variant="ghost"
            className="h-6 text-[10px] text-cyan-400 hover:bg-cyan-900/20 px-2 shrink-0"
            disabled={createFromReq.isPending}
            onClick={() => handleCreate(req.id)}
          >
            <Zap size={9} className="mr-1" /> Plot
          </Button>
        </div>
      ))}
    </div>
  );
}

function CentralCommand({ stats, feed, onRefresh, onEscalate }: {
  stats: any;
  feed: any[];
  onRefresh: () => void;
  onEscalate?: (entry: any) => void;
}) {
  const { regions: REGIONS } = useRegions();
  const classifyMut = trpc.razor.aiClassifyThreat.useMutation();
  const patternMut = trpc.razor.aiAnalysePatterns.useMutation();
  const [classifyResults, setClassifyResults] = useState<Record<number, any>>({});
  const [patternAnalysis, setPatternAnalysis] = useState<any>(null);
  const [patternLoading, setPatternLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  // ── Multi-select & Bulk Import ──
  const [selectedEntryIds, setSelectedEntryIds] = useState<Set<number>>(new Set());
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string>("");
  const monGroupsQ = trpc.monitoringGroups.list.useQuery(undefined, { enabled: bulkImportOpen });
  const bulkImportMut = trpc.monitoringGroups.bulkImport.useMutation();
  const toggleEntry = (id: number) => {
    setSelectedEntryIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };
  const toggleAll = () => {
    if (selectedEntryIds.size === feed.length) setSelectedEntryIds(new Set());
    else setSelectedEntryIds(new Set(feed.map(e => e.id)));
  };
  const handleBulkImport = async () => {
    if (!selectedGroupId || selectedEntryIds.size === 0) return;
    try {
      const result = await bulkImportMut.mutateAsync({ groupId: Number(selectedGroupId), entryIds: Array.from(selectedEntryIds) });
      toast.success(`Imported ${result.imported} entries${result.skipped > 0 ? ` (${result.skipped} duplicates skipped)` : ""}`);
      setBulkImportOpen(false);
      setSelectedEntryIds(new Set());
      setSelectedGroupId("");
    } catch { toast.error("Bulk import failed"); }
  };
  const handleClassify = async (entry: any) => {
    try {
      const result = await classifyMut.mutateAsync({ entryId: entry.id, content: `${entry.title} ${entry.summary} ${entry.region}` });
      setClassifyResults(prev => ({ ...prev, [entry.id]: result }));
      toast.success("Threat classified by AI");
    } catch { toast.error("Classification failed"); }
  };
  const handlePatternAnalysis = async () => {
    setPatternLoading(true);
    try {
      const result = await patternMut.mutateAsync({ entries: [] });
      setPatternAnalysis(result);
      toast.success("Pattern analysis complete");
    } catch { toast.error("Pattern analysis failed"); }
    finally { setPatternLoading(false); }
  };
  const copyText = (t: string) => { navigator.clipboard.writeText(t); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  return (
    <div className="space-y-6">
      {/* Stats bar */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: "Total Entries", value: stats?.totalEntries ?? 0, icon: <List size={14} />, color: "text-primary" },
          { label: "Last 24h", value: stats?.entries24h ?? 0, icon: <Clock size={14} />, color: "text-cyan-400" },
          { label: "Critical (24h)", value: stats?.criticalAlerts24h ?? 0, icon: <AlertTriangle size={14} />, color: "text-red-400" },
          { label: "Critical", value: stats?.criticalCount ?? 0, icon: <Zap size={14} />, color: "text-red-500" },
          { label: "High", value: stats?.highCount ?? 0, icon: <TrendingUp size={14} />, color: "text-orange-400" },
          { label: "Watchlist Active", value: stats?.totalWatchlist ?? 0, icon: <Target size={14} />, color: "text-purple-400" },
        ].map((s, i) => (
          <div key={i} className="bg-background border border-border rounded-lg p-3">
            <div className={`flex items-center gap-1.5 text-xs mb-1 ${s.color}`}>{s.icon}{s.label}</div>
            <div className="text-2xl font-bold text-foreground">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Live OSINT feed */}
      <div className="bg-background border border-border rounded-lg overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <Radio size={14} className="text-green-400 animate-pulse" />
            <span className="text-sm font-semibold text-foreground">Live Intelligence Feed</span>
            <Badge className="bg-green-900 text-green-300 text-xs">LIVE</Badge>
          </div>
          <div className="flex items-center gap-2">
            {selectedEntryIds.size > 0 && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs border-primary/50 text-primary hover:bg-primary/10 bg-transparent"
                onClick={() => setBulkImportOpen(true)}
              >
                <Layers size={11} className="mr-1" /> Assign {selectedEntryIds.size} to Group
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs text-muted-foreground hover:text-foreground"
              onClick={toggleAll}
            >
              {selectedEntryIds.size === feed.length && feed.length > 0 ? "Deselect All" : "Select All"}
            </Button>
            <Button variant="ghost" size="sm" onClick={onRefresh} className="text-muted-foreground hover:text-foreground h-7">
              <RefreshCw size={13} className="mr-1" /> Refresh
            </Button>
          </div>
        </div>
        <div className="divide-y divide-gray-800 max-h-[500px] overflow-y-auto">
          {feed.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">No intelligence entries yet.</div>
          ) : feed.map((entry: any) => (
            <div key={entry.id} className={`px-4 py-3 hover:bg-card/50 ${entry.dismissed ? 'opacity-40' : ''} ${selectedEntryIds.has(entry.id) ? 'bg-primary/5 border-l-2 border-l-primary' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Checkbox checked={selectedEntryIds.has(entry.id)} onCheckedChange={() => toggleEntry(entry.id)} className="mt-1.5 flex-shrink-0" />
                  <div className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${SEVERITY_DOT[entry.severity] ?? 'bg-muted'}`} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-foreground">{entry.title}</span>
                      {entry.escalated ? <Badge className="bg-red-900 text-red-300 text-[10px] px-1.5">ESCALATED</Badge> : null}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{entry.summary}</p>
                    <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                      <span className={`text-[10px] font-semibold uppercase ${SEVERITY_COLORS[entry.severity]?.split(' ')[1] ?? 'text-muted-foreground'} ${SEVERITY_COLORS[entry.severity]?.split(' ')[0] ?? ''} px-1.5 py-0.5 rounded`}>
                        {entry.severity}
                      </span>
                      <span className="text-[10px] text-muted-foreground bg-card px-1.5 py-0.5 rounded">{entry.monitor_id}</span>
                      {entry.region && <span className={`text-[10px] ${REGION_COLORS[entry.region] ?? 'text-muted-foreground'}`}>{entry.region}</span>}
                      {entry.location && <span className="text-[10px] text-muted-foreground flex items-center gap-0.5"><MapPin size={9} />{entry.location}</span>}
                      <span className="text-[10px] text-muted-foreground">{timeAgo(Number(entry.created_at))}</span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-1.5 flex-shrink-0 mt-1">
                  {onEscalate && !entry.dismissed && !entry.escalated && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 text-[10px] text-red-400 hover:bg-red-900/20 px-1.5"
                      onClick={() => onEscalate(entry)}
                    >
                      <AlertTriangle size={9} className="mr-1" /> Escalate
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 text-[10px] text-purple-400 hover:bg-purple-900/20 px-1.5"
                    disabled={classifyMut.isPending && classifyMut.variables?.entryId === entry.id}
                    onClick={() => handleClassify(entry)}
                  >
                    {classifyMut.isPending && classifyMut.variables?.entryId === entry.id
                      ? <RefreshCw size={9} className="animate-spin mr-1" />
                      : <Sparkles size={9} className="mr-1" />}
                    AI Classify
                  </Button>
                </div>
              </div>
              {classifyResults[entry.id] && (
                <div className="mt-2 ml-4 rounded bg-purple-950/30 border border-purple-900/30 p-2">
                  <div className="flex items-center gap-2 flex-wrap text-[10px]">
                    <span className="text-purple-300 font-semibold">{classifyResults[entry.id].threatType}</span>
                    <span className={`px-1.5 py-0.5 rounded font-semibold ${SEVERITY_COLORS[classifyResults[entry.id].severity] ?? 'bg-muted text-foreground'}`}>{classifyResults[entry.id].severity}</span>
                    <span className="text-muted-foreground">Confidence: {classifyResults[entry.id].confidence}</span>
                    {classifyResults[entry.id].immediateRisk && <span className="text-red-400 font-semibold">⚠ IMMEDIATE RISK</span>}
                    {classifyResults[entry.id].escalateToSom && <span className="text-orange-400">↑ Escalate to SOM</span>}
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1">{classifyResults[entry.id].rationale}</p>
                  <p className="text-[10px] text-primary mt-0.5">Action: {classifyResults[entry.id].recommendedAction}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      {/* Inline Mini-Map + Request Pipeline — side by side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Mini Geo Map */}
        <div className="bg-background border border-border rounded-lg overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-border">
            <div className="flex items-center gap-2">
              <MapPin size={14} className="text-primary" />
              <span className="text-sm font-semibold text-foreground">Threat Map</span>
              <span className="text-[10px] text-muted-foreground">{feed.filter((e: any) => e.lat && e.lng).length} plotted</span>
            </div>
          </div>
          <CentralCommandMiniMap feed={feed} />
        </div>

        {/* Request Pipeline */}
        <div className="bg-background border border-border rounded-lg overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-border">
            <div className="flex items-center gap-2">
              <Send size={14} className="text-cyan-400" />
              <span className="text-sm font-semibold text-foreground">Request Pipeline</span>
            </div>
          </div>
          <RequestPipelinePanel />
        </div>
      </div>

      {/* AI Pattern Analysis Panel */}
      <div className="bg-background border border-border rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <BrainCircuit size={14} className="text-primary" />
            <span className="text-sm font-semibold text-foreground">AI Pattern Analysis</span>
            <span className="text-[10px] text-muted-foreground">Last 72 hours</span>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs border-blue-700/50 text-primary hover:bg-primary/10 bg-transparent"
            disabled={patternLoading}
            onClick={handlePatternAnalysis}
          >
            {patternLoading ? <RefreshCw size={11} className="animate-spin mr-1" /> : <Sparkles size={11} className="mr-1" />}
            Analyse Patterns
          </Button>
        </div>
        {patternAnalysis ? (
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground">Risk Score:</span>
              <span className={`text-sm font-bold ${patternAnalysis.riskScore >= 70 ? 'text-red-400' : patternAnalysis.riskScore >= 40 ? 'text-orange-400' : 'text-green-400'}`}>{patternAnalysis.riskScore}/100</span>
            </div>
            <div className="text-xs text-foreground bg-background rounded p-2 max-h-32 overflow-y-auto">{patternAnalysis.analysis}</div>
            {patternAnalysis.emergingThreats && <div className="text-xs text-orange-300 bg-orange-950/20 rounded p-2">⚠ {patternAnalysis.emergingThreats}</div>}
            {patternAnalysis.recommendedFocus && <div className="text-xs text-primary">Focus: {patternAnalysis.recommendedFocus}</div>}
            <Button size="sm" variant="ghost" className="h-5 text-[10px] text-muted-foreground hover:text-foreground px-1" onClick={() => copyText(patternAnalysis.analysis)}>
              {copied ? <CheckCheck size={9} className="mr-1" /> : <Copy size={9} className="mr-1" />} Copy
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Click "Analyse Patterns" to run AI pattern detection across the last 72 hours of intelligence data.</p>
        )}
      </div>

      {/* Feed Coverage Heatmap */}
      <FeedCoverageHeatmapWidget />

      {/* Cyber Recon Quick-Launch Panel */}
      <div className="bg-background border border-border rounded-lg overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-border">
          <div className="flex items-center gap-2">
            <Shield size={14} className="text-emerald-400" />
            <span className="text-sm font-semibold text-foreground">Cyber Recon Quick-Launch</span>
            <span className="text-[10px] text-muted-foreground">Domain · IP · Threat Intel</span>
          </div>
        </div>
        <CyberReconPanel />
      </div>

      {/* Bulk Import to Monitoring Group Dialog */}
      <Dialog open={bulkImportOpen} onOpenChange={setBulkImportOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Assign to Monitoring Group</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {selectedEntryIds.size} OSINT {selectedEntryIds.size === 1 ? "entry" : "entries"} selected. Choose a monitoring group to import them into.
          </p>
          <div className="space-y-3 mt-2">
            <div>
              <Label className="text-xs">Monitoring Group</Label>
              <Select value={selectedGroupId} onValueChange={setSelectedGroupId}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select a group..." />
                </SelectTrigger>
                <SelectContent>
                  {(monGroupsQ.data ?? []).map((g: any) => (
                    <SelectItem key={g.id} value={String(g.id)}>
                      {g.name} {g.linkedCaseRef ? `(${g.linkedCaseRef})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setBulkImportOpen(false)}>Cancel</Button>
              <Button
                size="sm"
                disabled={!selectedGroupId || bulkImportMut.isPending}
                onClick={handleBulkImport}
              >
                {bulkImportMut.isPending ? <RefreshCw size={12} className="animate-spin mr-1" /> : <Layers size={12} className="mr-1" />}
                Import {selectedEntryIds.size} Entries
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Cyber Recon Quick-Launch ────────────────────────────────────────────────────────
const RECON_TOOLS = [
  { name: "VirusTotal",      icon: "🛡️", color: "text-blue-400",    urlTemplate: (q: string) => `https://www.virustotal.com/gui/search/${encodeURIComponent(q)}`, types: ["domain", "ip", "hash"] },
  { name: "Shodan",          icon: "🔍", color: "text-red-400",     urlTemplate: (q: string) => `https://www.shodan.io/search?query=${encodeURIComponent(q)}`, types: ["ip", "domain"] },
  { name: "AbuseIPDB",       icon: "🚨", color: "text-orange-400",  urlTemplate: (q: string) => `https://www.abuseipdb.com/check/${encodeURIComponent(q)}`, types: ["ip"] },
  { name: "DNSDumpster",     icon: "🌐", color: "text-cyan-400",    urlTemplate: (q: string) => `https://dnsdumpster.com/?q=${encodeURIComponent(q)}`, types: ["domain"] },
  { name: "AlienVault OTX",  icon: "👽", color: "text-purple-400",  urlTemplate: (q: string) => `https://otx.alienvault.com/indicator/search/${encodeURIComponent(q)}`, types: ["domain", "ip", "hash"] },
  { name: "NVD (NIST)",      icon: "📚", color: "text-green-400",   urlTemplate: (q: string) => `https://nvd.nist.gov/vuln/search/results?query=${encodeURIComponent(q)}`, types: ["cve"] },
  { name: "Hybrid Analysis", icon: "🧪", color: "text-yellow-400",  urlTemplate: (q: string) => `https://hybrid-analysis.com/search?query=${encodeURIComponent(q)}`, types: ["hash", "domain", "ip"] },
  { name: "Censys",          icon: "📡", color: "text-indigo-400",  urlTemplate: (q: string) => `https://search.censys.io/search?resource=hosts&q=${encodeURIComponent(q)}`, types: ["ip", "domain"] },
  { name: "FOFA",            icon: "🎯", color: "text-teal-400",    urlTemplate: (q: string) => `https://en.fofa.info/result?qbase64=${btoa(q)}`, types: ["ip", "domain"] },
  { name: "MXToolbox",       icon: "📧", color: "text-sky-400",     urlTemplate: (q: string) => `https://mxtoolbox.com/SuperTool.aspx?action=mx%3a${encodeURIComponent(q)}&run=toolpage`, types: ["domain"] },
];

function CyberReconPanel() {
  const [query, setQuery] = useState("");
  const [queryType, setQueryType] = useState<"domain" | "ip" | "hash" | "cve">("domain");
  const [showHistory, setShowHistory] = useState(false);
  const filteredTools = RECON_TOOLS.filter(t => t.types.includes(queryType));
  const logMut = trpc.razor.logReconSearch.useMutation();
  const historyQ = trpc.razor.getReconHistory.useQuery({ limit: 30 }, { enabled: showHistory });
  const utils = trpc.useUtils();

  const doLaunch = (tools: typeof RECON_TOOLS, q: string, type: string) => {
    tools.forEach(t => window.open(t.urlTemplate(q), "_blank"));
    logMut.mutate(
      { queryType: type, queryValue: q, toolsLaunched: tools.map(t => t.name), toolCount: tools.length },
      { onSuccess: () => { if (showHistory) utils.razor.getReconHistory.invalidate(); } }
    );
  };

  const launchAll = () => {
    if (!query.trim()) { toast.error("Enter a search target"); return; }
    doLaunch(filteredTools, query.trim(), queryType);
    toast.success(`Launched ${filteredTools.length} tools`);
  };

  const launchSingle = (tool: typeof RECON_TOOLS[0]) => {
    if (!query.trim()) { toast.error("Enter a search target"); return; }
    doLaunch([tool], query.trim(), queryType);
  };

  const replaySearch = (entry: any) => {
    setQueryType(entry.queryType);
    setQuery(entry.queryValue);
    const tools = RECON_TOOLS.filter(t => (entry.toolsLaunched ?? []).includes(t.name));
    if (tools.length) {
      doLaunch(tools, entry.queryValue, entry.queryType);
      toast.success(`Replayed ${tools.length} tools for ${entry.queryValue}`);
    }
  };

  return (
    <div className="p-4 space-y-3">
      <div className="flex gap-2">
        <Select value={queryType} onValueChange={(v: any) => setQueryType(v)}>
          <SelectTrigger className="w-28 h-8 text-xs bg-card border-border">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-card border-border">
            <SelectItem value="domain">Domain</SelectItem>
            <SelectItem value="ip">IP Address</SelectItem>
            <SelectItem value="hash">File Hash</SelectItem>
            <SelectItem value="cve">CVE ID</SelectItem>
          </SelectContent>
        </Select>
        <Input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder={queryType === "domain" ? "e.g. example.com" : queryType === "ip" ? "e.g. 8.8.8.8" : queryType === "hash" ? "e.g. sha256..." : "e.g. CVE-2026-12345"}
          className="h-8 text-xs bg-card border-border flex-1"
          onKeyDown={e => e.key === "Enter" && launchAll()}
        />
        <Button size="sm" className="h-8 text-xs bg-emerald-700 hover:bg-emerald-600" onClick={launchAll}>
          <Zap size={11} className="mr-1" /> Launch All ({filteredTools.length})
        </Button>
        <Button size="sm" variant="ghost" className="h-8 text-xs text-muted-foreground hover:text-foreground" onClick={() => setShowHistory(!showHistory)}>
          <History size={11} className="mr-1" /> {showHistory ? "Hide" : "History"}
        </Button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
        {filteredTools.map(t => (
          <button
            key={t.name}
            onClick={() => launchSingle(t)}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded border border-border bg-card hover:bg-card/80 transition-colors text-left"
          >
            <span className="text-sm">{t.icon}</span>
            <span className={`text-[11px] font-medium ${t.color}`}>{t.name}</span>
            <ExternalLink size={9} className="ml-auto text-muted-foreground" />
          </button>
        ))}
      </div>
      {showHistory && (
        <div className="border-t border-border pt-3 mt-2">
          <div className="flex items-center gap-2 mb-2">
            <History size={12} className="text-muted-foreground" />
            <span className="text-xs font-semibold text-foreground">Recent Searches</span>
          </div>
          {historyQ.isLoading ? (
            <p className="text-xs text-muted-foreground">Loading...</p>
          ) : !historyQ.data?.length ? (
            <p className="text-xs text-muted-foreground">No search history yet.</p>
          ) : (
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {historyQ.data.map((entry: any) => (
                <div key={entry.id} className="flex items-center justify-between px-2 py-1.5 rounded bg-card/50 hover:bg-card">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[10px] text-muted-foreground uppercase bg-background px-1.5 py-0.5 rounded">{entry.queryType}</span>
                    <span className="text-xs text-foreground truncate">{entry.queryValue}</span>
                    <span className="text-[10px] text-muted-foreground">{entry.toolCount} tools</span>
                    {entry.userName && <span className="text-[10px] text-muted-foreground">by {entry.userName}</span>}
                    <span className="text-[10px] text-muted-foreground">{timeAgo(Number(entry.createdAt))}</span>
                  </div>
                  <Button size="sm" variant="ghost" className="h-5 text-[10px] text-primary hover:bg-primary/10 px-1.5" onClick={() => replaySearch(entry)}>
                    <Play size={8} className="mr-0.5" /> Replay
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MonitorGrid({ configs, feed, onSelectMonitor }: {
  configs: any[];
  feed: any[];
  onSelectMonitor: (id: string) => void;
}) {
  const customNamesQ = trpc.razor.getMonitorCustomNames.useQuery();
  const renameMut = trpc.razor.renameMonitor.useMutation();
  const utils = trpc.useUtils();
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const customNames = customNamesQ.data ?? {};

  const handleRename = async () => {
    if (!renameTarget || !renameValue.trim()) return;
    try {
      await renameMut.mutateAsync({ monitorId: renameTarget, customName: renameValue.trim() });
      utils.razor.getMonitorCustomNames.invalidate();
      toast.success("Monitor renamed");
      setRenameTarget(null);
      setRenameValue("");
    } catch { toast.error("Rename failed"); }
  };

  // Count entries per monitor
  const counts: Record<string, { total: number; critical: number; high: number; escalated: number }> = {};
  for (const e of feed) {
    if (!counts[e.monitor_id]) counts[e.monitor_id] = { total: 0, critical: 0, high: 0, escalated: 0 };
    counts[e.monitor_id].total++;
    if (e.severity === 'critical') counts[e.monitor_id].critical++;
    if (e.severity === 'high') counts[e.monitor_id].high++;
    if (e.escalated) counts[e.monitor_id].escalated++;
  }

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {configs.map((cfg: any) => {
          const c = counts[cfg.id] ?? { total: 0, critical: 0, high: 0, escalated: 0 };
          const hasAlert = c.critical > 0 || c.escalated > 0;
          const displayName = customNames[cfg.id]?.name ?? cfg.name;
          const displayIcon = customNames[cfg.id]?.icon ?? cfg.icon;
          return (
            <div
              key={cfg.id}
              className={`text-left bg-background border rounded-lg p-4 hover:border-blue-600 transition-colors ${hasAlert ? 'border-red-700' : 'border-border'}`}
            >
              <div className="flex items-center justify-between mb-3">
                <button onClick={() => onSelectMonitor(cfg.id)} className="flex items-center gap-2 min-w-0">
                  <span className="text-2xl">{displayIcon}</span>
                  <div>
                    <div className="text-sm font-semibold text-foreground">{displayName}</div>
                    <div className={`text-xs ${REGION_COLORS[cfg.region] ?? 'text-muted-foreground'}`}>{cfg.region} · {cfg.category}</div>
                  </div>
                </button>
                <div className="flex items-center gap-1">
                  {hasAlert && <AlertTriangle size={16} className="text-red-400" />}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                    onClick={(e) => { e.stopPropagation(); setRenameTarget(cfg.id); setRenameValue(displayName); }}
                  >
                    <Settings size={11} />
                  </Button>
                </div>
              </div>
              <button onClick={() => onSelectMonitor(cfg.id)} className="w-full text-left">
                <div className="flex gap-3 text-xs">
                  <span className="text-muted-foreground">{c.total} entries</span>
                  {c.critical > 0 && <span className="text-red-400 font-semibold">{c.critical} critical</span>}
                  {c.high > 0 && <span className="text-orange-400">{c.high} high</span>}
                  {c.escalated > 0 && <span className="text-red-300">🚨 {c.escalated} escalated</span>}
                </div>
                <div className="mt-2 flex items-center gap-1 text-xs text-primary">
                  <span>View feed</span><ChevronRight size={12} />
                </div>
              </button>
            </div>
          );
        })}
      </div>

      {/* Rename Dialog */}
      <Dialog open={!!renameTarget} onOpenChange={(open) => { if (!open) setRenameTarget(null); }}>
        <DialogContent className="bg-background border-border sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground">Rename Monitor Tile</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <div>
              <Label className="text-xs text-muted-foreground">Custom Name</Label>
              <Input
                value={renameValue}
                onChange={e => setRenameValue(e.target.value)}
                className="mt-1 bg-card border-border"
                placeholder="Enter custom name..."
                onKeyDown={e => e.key === "Enter" && handleRename()}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setRenameTarget(null)}>Cancel</Button>
              <Button size="sm" onClick={handleRename} disabled={renameMut.isPending || !renameValue.trim()}>
                {renameMut.isPending ? <RefreshCw size={11} className="animate-spin mr-1" /> : <Save size={11} className="mr-1" />}
                Save
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function MonitorDetail({ monitorId, configs, feed, onBack, onAddEntry }: {
  monitorId: string;
  configs: any[];
  feed: any[];
  onBack: () => void;
  onAddEntry: () => void;
}) {
  const { regions: REGIONS } = useRegions();
  const cfg = configs.find((c: any) => c.id === monitorId);
  const entries = feed.filter((e: any) => e.monitor_id === monitorId);
  const updateEntry = trpc.razor.updateOsintEntry.useMutation();
  const utils = trpc.useUtils();
  const [dismissTarget, setDismissTarget] = useState<number | null>(null);
  const [dismissReason, setDismissReason] = useState("");
  const [escalateEntry, setEscalateEntry] = useState<any | null>(null);
  const [escalateMessage, setEscalateMessage] = useState("");
  const escalateToRequesterMut = trpc.razor.escalateToRequester.useMutation();
  const DISMISS_REASONS = ["Duplicate", "Not relevant", "False positive", "Already actioned", "Low confidence source", "Other"];

  // Multi-select for bulk import to monitoring groups
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkGroupId, setBulkGroupId] = useState<number | null>(null);
  const { data: monGroups = [] } = trpc.monitoringGroups.list.useQuery({ status: "active" }, { enabled: showBulkImport });
  const bulkImportMut = trpc.monitoringGroups.bulkImport.useMutation();
  const toggleSelect = (id: number) => setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAll = () => { const nonDismissed = entries.filter((e: any) => !e.dismissed).map((e: any) => e.id); setSelectedIds(prev => prev.size === nonDismissed.length ? new Set() : new Set(nonDismissed)); };
  const handleBulkImport = async () => {
    if (!bulkGroupId || selectedIds.size === 0) return;
    try {
      const result = await bulkImportMut.mutateAsync({ groupId: bulkGroupId, entryIds: Array.from(selectedIds) });
      toast.success(`Imported ${result.imported} entries`, { description: result.skipped > 0 ? `${result.skipped} duplicates skipped` : undefined });
      setShowBulkImport(false); setSelectedIds(new Set()); setBulkGroupId(null);
    } catch (err: any) { toast.error("Bulk import failed", { description: err.message }); }
  };

  // Look up linked case when escalation dialog opens
  const { data: linkedCaseInfo } = trpc.razor.getLinkedCase.useQuery(
    { entryId: escalateEntry?.id ?? 0 },
    { enabled: !!escalateEntry }
  );

  const openEscalate = (entry: any) => {
    setEscalateMessage(`**Source:** RAZOR Intelligence Feed\n**Severity:** ${(entry.severity ?? "UNKNOWN").toUpperCase()}\n**Monitor:** ${entry.monitor_id}\n**Location:** ${entry.location ?? "N/A"}\n\n**Summary:**\n${entry.summary ?? ""}`);
    setEscalateEntry(entry);
  };
  const confirmEscalate = async () => {
    if (!escalateEntry || !escalateMessage.trim()) return;
    try {
      const result = await escalateToRequesterMut.mutateAsync({
        entryId: escalateEntry.id,
        message: escalateMessage,
        linkedCaseId: linkedCaseInfo?.id,
      });
      utils.razor.getOsintFeed.invalidate();
      utils.razor.getDashboardStats.invalidate();
      toast.success("Escalated to requester/team", { description: `Notified ${result.requesterName}${result.caseRef !== 'N/A' ? ` — Case ${result.caseRef}` : ''}` });
      setEscalateEntry(null);
    } catch (err: any) { toast.error("Failed to escalate", { description: err.message }); }
  };
  const confirmDismiss = async () => {
    if (dismissTarget === null || !dismissReason) return;
    await updateEntry.mutateAsync({ id: dismissTarget, dismissed: true, dismissReason });
    utils.razor.getOsintFeed.invalidate();
    setDismissTarget(null);
    setDismissReason("");
    toast.success("Entry dismissed", { description: dismissReason });
  };

  return (
    <div>
      {/* Escalate to Requester/Team dialog */}
      <Dialog open={escalateEntry !== null} onOpenChange={(o) => { if (!o) setEscalateEntry(null); }}>
        <DialogContent className="bg-background border-border text-foreground max-w-md">
          <DialogHeader><DialogTitle className="text-foreground text-sm flex items-center gap-2"><AlertTriangle size={14} className="text-red-400" /> Escalate to Requester / Team</DialogTitle></DialogHeader>
          <p className="text-xs text-muted-foreground mb-3">This will notify the requester/team who requested the monitoring and add an escalation note to the linked case.</p>
          {linkedCaseInfo && (
            <div className="bg-card border border-border rounded-lg p-3 mb-2">
              <div className="flex items-center gap-2 text-xs">
                <FileText size={12} className="text-primary" />
                <span className="font-semibold text-foreground">Linked Case: {linkedCaseInfo.caseRef}</span>
                <Badge className="bg-muted text-foreground text-[10px]">{linkedCaseInfo.status}</Badge>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">{linkedCaseInfo.title}</p>
              {linkedCaseInfo.requesterName && (
                <p className="text-[11px] text-primary mt-1">Requester: {linkedCaseInfo.requesterName}{linkedCaseInfo.requesterEmail ? ` (${linkedCaseInfo.requesterEmail})` : ''}</p>
              )}
              {!linkedCaseInfo.requesterName && linkedCaseInfo.analyst && (
                <p className="text-[11px] text-primary mt-1">Analyst: {linkedCaseInfo.analyst}</p>
              )}
              {linkedCaseInfo.isApproxMatch && (
                <p className="text-[10px] text-yellow-400 mt-1">Note: No direct link found — showing closest monitoring case match</p>
              )}
            </div>
          )}
          {!linkedCaseInfo && (
            <div className="bg-card border border-border rounded-lg p-3 mb-2 text-center">
              <p className="text-xs text-muted-foreground">No linked case found. Notification will be sent to the team.</p>
            </div>
          )}
          <div className="space-y-3">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Escalation Message</Label>
              <Textarea value={escalateMessage} onChange={e => setEscalateMessage(e.target.value)} className="bg-card border-border text-foreground text-xs" rows={5} placeholder="Describe the escalation..." />
            </div>
          </div>
          <div className="flex gap-2 mt-2">
            <Button size="sm" variant="ghost" onClick={() => setEscalateEntry(null)} className="flex-1 text-muted-foreground">Cancel</Button>
            <Button size="sm" disabled={!escalateMessage.trim() || escalateToRequesterMut.isPending} onClick={confirmEscalate} className="flex-1 bg-red-700 hover:bg-red-600 text-foreground">
              {escalateToRequesterMut.isPending ? "Escalating..." : "Escalate"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {/* Dismiss-with-reason dialog */}
      <Dialog open={dismissTarget !== null} onOpenChange={(o) => { if (!o) { setDismissTarget(null); setDismissReason(""); } }}>
        <DialogContent className="bg-background border-border text-foreground max-w-sm">
          <DialogHeader><DialogTitle className="text-foreground text-sm">Dismiss Entry — Select Reason</DialogTitle></DialogHeader>
          <p className="text-xs text-muted-foreground mb-3">This reason is recorded for audit purposes.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
            {DISMISS_REASONS.map(r => (
              <button key={r} onClick={() => setDismissReason(r)}
                className={`text-xs px-2 py-1.5 rounded border text-left transition-colors ${
                  dismissReason === r ? "border-blue-500 bg-blue-900/30 text-primary" : "border-border text-muted-foreground hover:border-border"
                }`}>{r}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => { setDismissTarget(null); setDismissReason(""); }} className="flex-1 text-muted-foreground">Cancel</Button>
            <Button size="sm" disabled={!dismissReason || updateEntry.isPending} onClick={confirmDismiss}
              className="flex-1 bg-red-800 hover:bg-red-700 text-foreground">
              {updateEntry.isPending ? "Dismissing..." : "Confirm Dismiss"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <div className="flex items-center gap-3 mb-4">
        <button onClick={onBack} className="text-muted-foreground hover:text-foreground text-sm flex items-center gap-1">
          ← Back
        </button>
        <span className="text-2xl">{cfg?.icon}</span>
        <div>
          <h2 className="text-lg font-bold text-foreground">{cfg?.name}</h2>
          <p className="text-xs text-muted-foreground">{cfg?.region} · {cfg?.category} · {entries.length} entries</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {selectedIds.size > 0 && (
            <Button size="sm" variant="outline" onClick={() => setShowBulkImport(true)} className="h-7 text-xs border-primary text-primary">
              <Layers size={12} className="mr-1" /> Assign {selectedIds.size} to Group
            </Button>
          )}
          <Button size="sm" onClick={onAddEntry} className="bg-blue-600 hover:bg-blue-700 text-foreground">
            <Plus size={14} className="mr-1" /> Add Entry
          </Button>
        </div>
      </div>
      {/* Bulk Import Dialog */}
      <Dialog open={showBulkImport} onOpenChange={setShowBulkImport}>
        <DialogContent className="bg-background border-border text-foreground max-w-sm">
          <DialogHeader><DialogTitle className="text-foreground text-sm">Assign to Monitoring Group</DialogTitle></DialogHeader>
          <p className="text-xs text-muted-foreground">{selectedIds.size} entries selected</p>
          <Select value={bulkGroupId?.toString() ?? ""} onValueChange={v => setBulkGroupId(Number(v))}>
            <SelectTrigger className="bg-card border-border text-foreground text-xs"><SelectValue placeholder="Select group..." /></SelectTrigger>
            <SelectContent className="bg-card border-border">
              {(monGroups as any[]).map((g: any) => <SelectItem key={g.id} value={g.id.toString()} className="text-foreground text-xs">{g.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="flex gap-2 mt-2">
            <Button size="sm" variant="ghost" onClick={() => setShowBulkImport(false)} className="flex-1 text-muted-foreground">Cancel</Button>
            <Button size="sm" disabled={!bulkGroupId || bulkImportMut.isPending} onClick={handleBulkImport} className="flex-1 bg-primary text-primary-foreground">
              {bulkImportMut.isPending ? "Importing..." : "Import"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {entries.length > 0 && (
        <div className="flex items-center gap-2 mb-1">
          <Checkbox checked={selectedIds.size === entries.filter((e: any) => !e.dismissed).length && entries.length > 0} onCheckedChange={toggleAll} className="border-muted-foreground" />
          <span className="text-[10px] text-muted-foreground">Select all ({entries.filter((e: any) => !e.dismissed).length})</span>
        </div>
      )}
      <div className="space-y-2">
        {entries.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">No entries for this monitor.</div>
        ) : entries.map((e: any) => (
          <div key={e.id} className={`bg-background border border-border rounded-lg p-3 ${e.dismissed ? 'opacity-40' : ''}`}>
            <div className="flex items-start justify-between gap-3">
              {!e.dismissed && <Checkbox checked={selectedIds.has(e.id)} onCheckedChange={() => toggleSelect(e.id)} className="border-muted-foreground mt-0.5 flex-shrink-0" />}
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${SEVERITY_COLORS[e.severity] ?? ''}`}>{e.severity}</span>
                  <span className="text-sm font-medium text-foreground">{e.title}</span>
                  {e.escalated && <Badge className="bg-red-900 text-red-300 text-[10px]">ESCALATED</Badge>}
                </div>
                <p className="text-xs text-muted-foreground mt-1">{e.summary}</p>
                <div className="flex items-center gap-3 mt-1.5 text-[10px] text-muted-foreground flex-wrap">
                  {e.source && <span>Source: {e.source}</span>}
                  {e.location && <span className="flex items-center gap-0.5"><MapPin size={9} />{e.location}</span>}
                  <span>{timeAgo(Number(e.created_at))}</span>
                  <span>by {e.analyst}</span>
                </div>
              </div>
              {!e.dismissed && (
                <div className="flex gap-1.5 flex-shrink-0 flex-wrap justify-end">
                  {!e.escalated && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => openEscalate(e)}
                        className="h-7 text-xs border-red-700 text-red-400 hover:bg-red-900/20" title="Escalate to requester/team">
                        <AlertTriangle size={11} className="mr-1" /> Escalate
                      </Button>
                    </>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => { setDismissTarget(e.id); setDismissReason(""); }}
                    className="h-7 text-xs text-muted-foreground hover:text-foreground" title="Dismiss with reason">
                    <X size={12} />
                  </Button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SearchBuilder() {
  const { regions: REGIONS } = useRegions();
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("ALL");
  const [severity, setSeverity] = useState("ALL");
  const [searchTab, setSearchTab] = useState<"search" | "saved" | "history">("search");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saveDesc, setSaveDesc] = useState("");
  const [saveCadence, setSaveCadence] = useState("manual");

  const { data: savedSearches = [], refetch: refetchSaved } = trpc.razor.listSavedSearches.useQuery();
  const { data: searchHistory = [], refetch: refetchHistory } = trpc.razor.listSavedSearches.useQuery();
  const executeSearch = trpc.razor.executeSearch.useMutation();
  const createSaved = trpc.razor.createSavedSearch.useMutation();
  const updateSaved = trpc.razor.updateSavedSearch.useMutation();
  const deleteSaved = trpc.razor.deleteSavedSearch.useMutation();

  const handleSearch = async (searchId?: number) => {
    setIsSearching(true);
    try {
      const result = await executeSearch.mutateAsync({
        searchId,
        query,
        region: region === "ALL" ? undefined : region,
        severity: severity === "ALL" ? undefined : severity,
      });
      setSearchResults(result.results);
      toast.success(`Found ${result.results?.length ?? 0} results — stored in database`);
      refetchHistory();
      if (searchId) refetchSaved();
    } catch {
      toast.error("Search failed");
    } finally {
      setIsSearching(false);
    }
  };

  const handleSave = async () => {
    if (!saveName.trim() || !query.trim()) return;
    try {
      await createSaved.mutateAsync({
        name: saveName, description: saveDesc, query,
        region: region === "ALL" ? undefined : region,
        severity: severity === "ALL" ? undefined : severity,
        cadence: saveCadence as any,
      });
      toast.success("Search saved");
      setShowSaveDialog(false);
      setSaveName(""); setSaveDesc("");
      refetchSaved();
    } catch { toast.error("Failed to save search"); }
  };

  const handleLoadSearch = (s: any) => {
    setQuery(s.query || "");
    setRegion(s.region || "ALL");
    setSeverity(s.severity || "ALL");
    setSearchTab("search");
    toast.info(`Loaded: ${s.name}`);
  };

  const handleToggleCadence = async (id: number, currentCadence: string) => {
    const next = currentCadence === "manual" ? "daily" : "manual";
    await updateSaved.mutateAsync({ id, cadence: next as any });
    refetchSaved();
    toast.success(next === "manual" ? "Scheduling disabled" : "Scheduled daily");
  };

  const handleDeleteSearch = async (id: number) => {
    await deleteSaved.mutateAsync({ id });
    refetchSaved();
    toast.success("Search deleted");
  };

  return (
    <div className="space-y-4">
      {/* Sub-tabs */}
      <div className="flex gap-1 bg-background border border-border rounded-lg p-1">
        {(["search", "saved", "history"] as const).map(t => (
          <button key={t} onClick={() => setSearchTab(t)}
            className={`flex-1 px-3 py-1.5 rounded text-xs font-medium flex items-center justify-center gap-1.5 ${searchTab === t ? "bg-blue-600 text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
            {t === "search" && <><Search size={12} /> Search</>}
            {t === "saved" && <><Bookmark size={12} /> Saved ({savedSearches.length})</>}
            {t === "history" && <><History size={12} /> History ({searchHistory.length})</>}
          </button>
        ))}
      </div>

      {/* Search Tab */}
      {searchTab === "search" && (
        <>
          <div className="bg-background border border-border rounded-lg p-4">
            <h2 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              <Search size={14} className="text-primary" /> RAZOR Search Builder
              <span className="text-[10px] text-green-400 ml-auto">Results stored in database</span>
            </h2>
            <div className="flex gap-3 flex-wrap">
              <Input placeholder="Search keyword, title, or summary\u2026" value={query}
                onChange={e => setQuery(e.target.value)}
                className="flex-1 min-w-48 bg-card border-border text-foreground"
                onKeyDown={e => e.key === "Enter" && handleSearch()} />
              <Select value={region} onValueChange={setRegion}>
                <SelectTrigger className="w-32 bg-card border-border text-foreground"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {["ALL", ...REGIONS].map(r => (
                    <SelectItem key={r} value={r} className="text-foreground">{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={severity} onValueChange={setSeverity}>
                <SelectTrigger className="w-32 bg-card border-border text-foreground"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {["ALL", "critical", "high", "medium", "low"].map(s => (
                    <SelectItem key={s} value={s} className="text-foreground capitalize">{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={() => handleSearch()} disabled={isSearching}
                className="bg-blue-600 hover:bg-blue-700 text-foreground">
                {isSearching ? <RefreshCw size={14} className="mr-1 animate-spin" /> : <Search size={14} className="mr-1" />}
                {isSearching ? "Searching\u2026" : "Search"}
              </Button>
              {query && (
                <Button variant="outline" onClick={() => setShowSaveDialog(true)}
                  className="border-border text-foreground hover:text-foreground">
                  <Save size={14} className="mr-1" /> Save
                </Button>
              )}
            </div>
          </div>

          {/* Save Dialog */}
          <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
            <DialogContent className="bg-background border-border text-foreground">
              <DialogHeader><DialogTitle>Save Search</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label className="text-foreground">Name</Label>
                  <Input value={saveName} onChange={e => setSaveName(e.target.value)}
                    placeholder="e.g. Critical EMEA Threats" className="bg-card border-border text-foreground" /></div>
                <div><Label className="text-foreground">Description</Label>
                  <Input value={saveDesc} onChange={e => setSaveDesc(e.target.value)}
                    placeholder="Optional description" className="bg-card border-border text-foreground" /></div>
                <div><Label className="text-foreground">Schedule</Label>
                  <Select value={saveCadence} onValueChange={setSaveCadence}>
                    <SelectTrigger className="bg-card border-border text-foreground"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      <SelectItem value="manual" className="text-foreground">Manual only</SelectItem>
                      <SelectItem value="hourly" className="text-foreground">Every hour</SelectItem>
                      <SelectItem value="daily" className="text-foreground">Daily</SelectItem>
                      <SelectItem value="weekly" className="text-foreground">Weekly</SelectItem>
                    </SelectContent>
                  </Select></div>
                <div className="text-[10px] text-muted-foreground">Query: "{query}" | Region: {region} | Severity: {severity}</div>
                <Button onClick={handleSave} disabled={!saveName.trim()} className="w-full bg-blue-600 hover:bg-blue-700">
                  <Save size={14} className="mr-1" /> Save Search
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          {/* Results */}
          {searchResults.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">{searchResults.length} results (stored in database)</p>
              {searchResults.map((e: any) => (
                <div key={e.id} className="bg-background border border-border rounded-lg p-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${SEVERITY_COLORS[e.severity] ?? ''}`}>{e.severity}</span>
                    <span className="text-sm font-medium text-foreground">{e.title}</span>
                    <span className="text-[10px] text-muted-foreground bg-card px-1.5 py-0.5 rounded">{e.monitor_id}</span>
                    {e.region && <span className={`text-[10px] ${REGION_COLORS[e.region] ?? 'text-muted-foreground'}`}>{e.region}</span>}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{e.summary}</p>
                  <div className="text-[10px] text-muted-foreground mt-1">{timeAgo(Number(e.created_at))}</div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Saved Searches Tab */}
      {searchTab === "saved" && (
        <div className="space-y-2">
          {savedSearches.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">No saved searches yet. Run a search and click Save.</div>
          ) : savedSearches.map((s: any) => (
            <div key={s.id} className="bg-background border border-border rounded-lg p-3">
              <div className="flex items-center gap-2">
                <Bookmark size={14} className="text-primary" />
                <span className="text-sm font-medium text-foreground flex-1">{s.name}</span>
                <Badge className={`text-[10px] ${s.cadence === 'manual' ? 'bg-muted text-foreground' : 'bg-green-900 text-green-300'}`}>
                  {s.cadence === 'manual' ? 'Manual' : s.cadence}
                </Badge>
                {s.isActive && <span className="w-2 h-2 rounded-full bg-green-500" />}
              </div>
              {s.description && <p className="text-xs text-muted-foreground mt-1">{s.description}</p>}
              <div className="text-[10px] text-muted-foreground mt-1">
                Query: "{s.query}" | Region: {s.region || 'ALL'} | Severity: {s.severity || 'ALL'}
                {s.lastRunAt && <> | Last run: {timeAgo(Number(s.lastRunAt))}</>}
              </div>
              <div className="flex gap-2 mt-2">
                <Button size="sm" variant="outline" onClick={() => handleLoadSearch(s)}
                  className="text-xs border-border text-foreground hover:text-foreground h-7">
                  <FolderOpen size={12} className="mr-1" /> Load
                </Button>
                <Button size="sm" onClick={() => { handleLoadSearch(s); setTimeout(() => handleSearch(s.id), 100); }}
                  className="text-xs bg-blue-600 hover:bg-blue-700 h-7">
                  <Play size={12} className="mr-1" /> Run Now
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleToggleCadence(s.id, s.cadence)}
                  className="text-xs border-border text-foreground hover:text-foreground h-7">
                  {s.cadence === 'manual' ? <><Clock size={12} className="mr-1" /> Schedule</> : <><Pause size={12} className="mr-1" /> Unschedule</>}
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleDeleteSearch(s.id)}
                  className="text-xs border-red-800 text-red-400 hover:text-red-300 hover:bg-red-900/20 h-7 ml-auto">
                  <Trash2 size={12} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* History Tab */}
      {searchTab === "history" && (
        <div className="space-y-2">
          {searchHistory.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">No search history yet. Execute a search to see results here.</div>
          ) : searchHistory.map((h: any) => (
            <div key={h.id} className="bg-background border border-border rounded-lg p-3">
              <div className="flex items-center gap-2">
                <History size={14} className="text-muted-foreground" />
                <span className="text-sm text-foreground flex-1">"{h.query}"</span>
                <Badge className="bg-blue-900 text-primary text-[10px]">{h.resultCount} results</Badge>
              </div>
              <div className="text-[10px] text-muted-foreground mt-1">
                {h.region && <>Region: {h.region} | </>}
                {h.severity && <>Severity: {h.severity} | </>}
                By: {h.executedBy} | {timeAgo(Number(h.executedAt))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RazorAI() {
  const [messages, setMessages] = useState<Array<{ role: "user" | "assistant"; content: string }>>([
    { role: "assistant", content: "RAZOR Sentinel online. I'm your AI intelligence analyst. Ask me to assess threats, analyse patterns, or synthesise intelligence from the feed." }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const askSentinel = trpc.razor.askSentinel.useMutation();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;
    const question = input.trim();
    setInput("");
    setMessages(prev => [...prev, { role: "user" as const, content: question }]);
    setIsLoading(true);
    try {
      const result = await askSentinel.mutateAsync({ question });
      setMessages(prev => [...prev, { role: "assistant" as const, content: String(result.answer) }]);
    } catch {
      setMessages(prev => [...prev, { role: "assistant" as const, content: "Sentinel encountered an error. Please try again." }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-background border border-border rounded-lg flex flex-col" style={{ minHeight: 500 }}>
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
        <Bot size={16} className="text-primary" />
        <span className="text-sm font-semibold text-foreground">RAZOR Sentinel — AI Intelligence Analyst</span>
        <Badge className="bg-blue-900 text-primary text-[10px] ml-auto">ONLINE</Badge>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3" style={{ maxHeight: 420 }}>
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${m.role === "user" ? "bg-blue-600 text-foreground" : "bg-card text-foreground"}`}>
              {m.role === "assistant" && <div className="text-[10px] text-primary font-semibold mb-1">SENTINEL</div>}
              <p className="whitespace-pre-wrap">{m.content}</p>
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-card rounded-lg px-3 py-2 text-sm text-muted-foreground">
              <div className="text-[10px] text-primary font-semibold mb-1">SENTINEL</div>
              Analysing…
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      <div className="p-3 border-t border-border flex gap-2">
        <Input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === "Enter" && !e.shiftKey && handleSend()}
          placeholder="Ask Sentinel about threats, patterns, or intelligence…"
          className="flex-1 bg-card border-border text-foreground text-sm"
          disabled={isLoading}
        />
        <Button onClick={handleSend} disabled={isLoading || !input.trim()} className="bg-blue-600 hover:bg-blue-700 text-foreground">
          <Send size={14} />
        </Button>
      </div>
    </div>
  );
}

function EscalationsView({ feed, onRefresh }: { feed: any[]; onRefresh: () => void }) {
  const escalated = feed.filter((e: any) => e.escalated && !e.dismissed);
  const updateEntry = trpc.razor.updateOsintEntry.useMutation();
  const utils = trpc.useUtils();

  const handleDismiss = async (id: number) => {
    await updateEntry.mutateAsync({ id, dismissed: true });
    utils.razor.getOsintFeed.invalidate();
    utils.razor.getDashboardStats.invalidate();
  };

  return (
    <div className="space-y-3">
      {escalated.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <AlertTriangle size={32} className="mx-auto mb-2 opacity-30" />
          No active escalations.
        </div>
      ) : escalated.map((e: any) => (
        <div key={e.id} className="bg-background border border-red-800/50 rounded-lg p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${SEVERITY_COLORS[e.severity] ?? ''}`}>{e.severity?.toUpperCase()}</span>
                <span className="text-sm font-bold text-foreground">{e.title}</span>
              </div>
              <p className="text-xs text-foreground">{e.summary}</p>
              <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground flex-wrap">
                <span className="bg-card px-1.5 py-0.5 rounded">{e.monitor_id}</span>
                {e.region && <span className={REGION_COLORS[e.region] ?? 'text-muted-foreground'}>{e.region}</span>}
                {e.location && <span className="flex items-center gap-0.5"><MapPin size={9} />{e.location}</span>}
                <span>{timeAgo(Number(e.created_at))}</span>
                <span>Logged by {e.analyst}</span>
              </div>
            </div>
            <Button size="sm" variant="outline" onClick={() => handleDismiss(e.id)}
              className="flex-shrink-0 h-7 text-xs border-border text-muted-foreground hover:bg-card">
              Close
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

function ShiftBriefView() {
  const { data: briefs = [], refetch } = trpc.razor.getShiftBriefs.useQuery();
  const generateBrief = trpc.razor.generateShiftBrief.useMutation();
  const exportToSlides = trpc.razor.exportBriefToSlides.useMutation();
  const { exportShiftBrief } = useReportExport();
  const [shiftType, setShiftType] = useState("Day Shift");
  const [isGenerating, setIsGenerating] = useState(false);
  const [exportingId, setExportingId] = useState<number | null>(null);
  const [pdfExportingId, setPdfExportingId] = useState<number | null>(null);
  const handleExportToSlides = async (briefId: number) => {
    setExportingId(briefId);
    try {
      const result = await exportToSlides.mutateAsync({ briefId });
      toast.success("Exported to Google Slides!", { description: "Opening presentation in a new tab…" });
      window.open(result.url, "_blank");
    } catch {
      toast.error("Export failed. Ensure Google Workspace is connected.");
    } finally {
      setExportingId(null);
    }
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      await generateBrief.mutateAsync({ shiftType });
      await refetch();
      toast.success("Shift brief generated", { description: `${shiftType} brief is ready.` });
    } catch {
      toast.error("Failed to generate brief.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-background border border-border rounded-lg p-4">
        <div className="flex items-center gap-3 flex-wrap">
          <Select value={shiftType} onValueChange={setShiftType}>
            <SelectTrigger className="w-40 bg-card border-border text-foreground">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-card border-border">
              {["Day Shift", "Night Shift", "Morning Shift", "Evening Shift"].map(s => (
                <SelectItem key={s} value={s} className="text-foreground">{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={handleGenerate} disabled={isGenerating} className="bg-blue-600 hover:bg-blue-700 text-foreground">
            {isGenerating ? <><RefreshCw size={14} className="mr-1 animate-spin" />Generating…</> : <><FileText size={14} className="mr-1" />Generate Shift Brief</>}
          </Button>
        </div>
      </div>
      {briefs.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">No shift briefs generated yet. Click "Generate Shift Brief" to create one.</div>
      ) : briefs.map((b: any) => (
        <div key={b.id} className="bg-background border border-border rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <FileText size={14} className="text-primary" />
              <span className="text-sm font-semibold text-foreground">{b.shift_type}</span>
            </div>
            <div className="text-xs text-muted-foreground">{timeAgo(Number(b.created_at))} · by {b.generated_by}</div>
          </div>
          <pre className="text-xs text-foreground whitespace-pre-wrap font-mono bg-card/50 rounded p-3 max-h-80 overflow-y-auto">{b.content}</pre>
          <div className="flex justify-end mt-3">
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs border-purple-700/50 text-purple-300 hover:bg-purple-900/30 bg-transparent"
              disabled={pdfExportingId === b.id}
              onClick={async () => {
                setPdfExportingId(b.id);
                try {
                  await exportShiftBrief.mutateAsync({ id: b.id });
                } finally {
                  setPdfExportingId(null);
                }
              }}
            >
              {pdfExportingId === b.id ? <RefreshCw size={11} className="animate-spin mr-1" /> : <FileText size={11} className="mr-1" />}
              Download Report PDF
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs border-green-700/50 text-green-300 hover:bg-green-900/30 bg-transparent"
              disabled={exportingId === b.id}
              onClick={() => handleExportToSlides(b.id)}
            >
              {exportingId === b.id ? <RefreshCw size={11} className="animate-spin mr-1" /> : <ExternalLink size={11} className="mr-1" />}
              Export to Google Slides
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

function WatchlistView() {
  const { data: watchlist = [], refetch } = trpc.razor.getWatchlist.useQuery({});
  const createEntry = trpc.razor.createWatchlistEntry.useMutation();
  const updateEntry = trpc.razor.updateWatchlistEntry.useMutation();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ subject: "", category: "person" as any, description: "", region: "", priority: "medium" as any });

  const handleAdd = async () => {
    if (!form.subject.trim()) return;
    try {
      await createEntry.mutateAsync(form);
      await refetch();
      setShowAdd(false);
      setForm({ subject: "", category: "person", description: "", region: "", priority: "medium" });
      toast.success("Watchlist entry added");
    } catch {
      toast.error("Failed to add entry.");
    }
  };

  const handleArchive = async (id: number) => {
    await updateEntry.mutateAsync({ id, status: "archived" });
    await refetch();
  };

  const CATEGORY_ICONS: Record<string, string> = {
    person: "👤", location: "📍", organisation: "🏢", keyword: "🔑", vessel: "⚓", vehicle: "🚗"
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target size={16} className="text-purple-400" />
          <h2 className="text-sm font-semibold text-foreground">Watchlist</h2>
          <Badge className="bg-purple-900 text-purple-300">{watchlist.filter((w: any) => w.status === 'active').length} active</Badge>
        </div>
        <Button size="sm" onClick={() => setShowAdd(!showAdd)} className="bg-purple-600 hover:bg-purple-700 text-foreground">
          <Plus size={14} className="mr-1" /> Add Entry
        </Button>
      </div>

      {showAdd && (
        <div className="bg-background border border-purple-800/50 rounded-lg p-4 space-y-3">
          <h3 className="text-sm font-semibold text-foreground">New Watchlist Entry</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Input placeholder="Subject name *" value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} className="bg-card border-border text-foreground" />
            <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
              <SelectTrigger className="bg-card border-border text-foreground"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-card border-border">
                {["person", "location", "organisation", "keyword", "vessel", "vehicle"].map(c => (
                  <SelectItem key={c} value={c} className="text-foreground capitalize">{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}>
              <SelectTrigger className="bg-card border-border text-foreground"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-card border-border">
                {["low", "medium", "high", "critical"].map(p => (
                  <SelectItem key={p} value={p} className="text-foreground capitalize">{p}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input placeholder="Region (optional)" value={form.region} onChange={e => setForm(f => ({ ...f, region: e.target.value }))} className="bg-card border-border text-foreground" />
          </div>
          <Textarea placeholder="Description (optional)" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="bg-card border-border text-foreground text-sm" rows={2} />
          <div className="flex gap-2">
            <Button onClick={handleAdd} className="bg-purple-600 hover:bg-purple-700 text-foreground">Add to Watchlist</Button>
            <Button variant="ghost" onClick={() => setShowAdd(false)} className="text-muted-foreground">Cancel</Button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {watchlist.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">No watchlist entries.</div>
        ) : watchlist.map((w: any) => (
          <div key={w.id} className={`bg-background border border-border rounded-lg p-3 ${w.status !== 'active' ? 'opacity-50' : ''}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-base">{CATEGORY_ICONS[w.category] ?? '📌'}</span>
                  <span className="text-sm font-semibold text-foreground">{w.subject}</span>
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${SEVERITY_COLORS[w.priority] ?? ''}`}>{w.priority}</span>
                  <span className="text-[10px] text-muted-foreground capitalize">{w.category}</span>
                  {w.region && <span className={`text-[10px] ${REGION_COLORS[w.region] ?? 'text-muted-foreground'}`}>{w.region}</span>}
                </div>
                {w.description && <p className="text-xs text-muted-foreground mt-1">{w.description}</p>}
                {w.linked_monitors && <p className="text-[10px] text-primary mt-1">Monitors: {w.linked_monitors}</p>}
                <div className="text-[10px] text-muted-foreground mt-1">Added by {w.created_by} · {timeAgo(Number(w.created_at))}</div>
              </div>
              {w.status === 'active' && (
                <Button size="sm" variant="ghost" onClick={() => handleArchive(w.id)} className="h-7 text-xs text-muted-foreground hover:text-foreground flex-shrink-0">
                  Archive
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Geo Map View ─────────────────────────────────────────────────────────────
const SEVERITY_MARKER_COLORS: Record<string, string> = {
  critical: "#ef4444",
  high: "#f97316",
  medium: "#eab308",
  low: "#6b7280",
};

function GeoMapView({ feed }: { feed: any[] }) {
  const { regions: REGIONS } = useRegions();
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<any[]>([]);
  const choroplethRef = useRef<google.maps.Polygon[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const [filterSeverity, setFilterSeverity] = useState<string>("all");
  const [filterRegion, setFilterRegion] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [filterDateRange, setFilterDateRange] = useState<string>("all");
  const [showChoropleth, setShowChoropleth] = useState(false);
  const [choroplethCountry, setChoroplethCountry] = useState<any>(null);
  const [selectedEntry, setSelectedEntry] = useState<any>(null);

  // Country risk data for choropleth
  const { data: countryRisks = [] } = trpc.countryRisk.list.useQuery({}, { staleTime: 300000 });

  // Extract unique categories from feed
  const categories = Array.from(new Set(feed.filter(e => e.category).map(e => e.category))).sort();

  // Entries with coordinates
  const geoEntries = feed.filter((e: any) => e.lat && e.lng);
  const noGeoCount = feed.length - geoEntries.length;

  // Date range filter helper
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

  const handleMapReady = useCallback((map: google.maps.Map) => {
    mapRef.current = map;
    // Dark map style
    map.setOptions({
      styles: [
        { elementType: "geometry", stylers: [{ color: "#1a1f2e" }] },
        { elementType: "labels.text.stroke", stylers: [{ color: "#1a1f2e" }] },
        { elementType: "labels.text.fill", stylers: [{ color: "#6b7280" }] },
        { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#374151" }] },
        { featureType: "road", elementType: "geometry", stylers: [{ color: "#2d3748" }] },
        { featureType: "water", elementType: "geometry", stylers: [{ color: "#0f172a" }] },
        { featureType: "poi", stylers: [{ visibility: "off" }] },
      ],
    });
    plotMarkers(map);
  }, [plotMarkers]);

  // Re-plot when filters change
  useEffect(() => {
    if (mapRef.current) plotMarkers(mapRef.current);
  }, [filteredEntries.length, filterSeverity, filterRegion, filterCategory, filterDateRange, plotMarkers]);

  // ── Country Risk Choropleth ──────────────────────────────────────────────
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
    // Use Google Maps Data layer to load GeoJSON boundaries
    // For simplicity, we'll use circle overlays centered on approximate country centroids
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
        radius: 350000, // ~350km radius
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
          </p>
        </div>
        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          <Filter size={12} className="text-muted-foreground" />
          <select
            value={filterSeverity}
            onChange={e => setFilterSeverity(e.target.value)}
            className="bg-card border border-border text-foreground text-xs rounded px-2 py-1"
          >
            <option value="all">All severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select
            value={filterRegion}
            onChange={e => setFilterRegion(e.target.value)}
            className="bg-card border border-border text-foreground text-xs rounded px-2 py-1"
          >
            <option value="all">All regions</option>
            {REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
          {categories.length > 0 && (
            <select
              value={filterCategory}
              onChange={e => setFilterCategory(e.target.value)}
              className="bg-card border border-border text-foreground text-xs rounded px-2 py-1"
            >
              <option value="all">All types</option>
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
          <select
            value={filterDateRange}
            onChange={e => setFilterDateRange(e.target.value)}
            className="bg-card border border-border text-foreground text-xs rounded px-2 py-1"
          >
            <option value="all">All time</option>
            <option value="24h">Last 24h</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>
          <button
            onClick={() => setShowChoropleth(v => !v)}
            className={`flex items-center gap-1 text-xs px-2 py-1 rounded border transition-colors ${
              showChoropleth ? 'bg-primary/20 border-primary text-primary' : 'bg-card border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            <Globe size={10} /> Risk Overlay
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

      {/* Map + side panel */}
      <div className="flex gap-4">
        {/* Map */}
        <div className="flex-1 rounded-xl overflow-hidden border border-border" style={{ minHeight: 520 }}>
          <MapView
            className="w-full h-[520px]"
            initialCenter={{ lat: 20, lng: 0 }}
            initialZoom={2}
            onMapReady={handleMapReady}
          />
        </div>

        {/* Country risk drill-down panel */}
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
              <button onClick={() => setChoroplethCountry(null)} className="text-muted-foreground hover:text-foreground">
                <X size={14} />
              </button>
            </div>

            {/* Risk scores */}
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
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min((val ?? 0) * 20, 100)}%`,
                        background: (val ?? 0) >= 4 ? '#ef4444' : (val ?? 0) >= 3 ? '#f97316' : (val ?? 0) >= 2 ? '#eab308' : '#22c55e',
                      }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-foreground w-4 text-right">{val ?? 0}</span>
                </div>
              ))}
            </div>

            {/* Trend */}
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted-foreground">Trend:</span>
              <span className={`font-medium ${
                choroplethCountry.trend === 'Deteriorating' ? 'text-red-400' :
                choroplethCountry.trend === 'Improving' ? 'text-green-400' : 'text-muted-foreground'
              }`}>{choroplethCountry.trend ?? 'Stable'}</span>
            </div>

            {/* Summary */}
            {(choroplethCountry.summary) && (
              <div>
                <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Summary</div>
                <p className="text-xs text-muted-foreground leading-relaxed">{choroplethCountry.summary}</p>
              </div>
            )}

            {/* Key Threats */}
            {(choroplethCountry.keyThreats ?? choroplethCountry.key_threats) && (
              <div>
                <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Key Threats</div>
                <p className="text-xs text-muted-foreground leading-relaxed">{choroplethCountry.keyThreats ?? choroplethCountry.key_threats}</p>
              </div>
            )}

            {/* Travel Advice */}
            {(choroplethCountry.travelAdvice ?? choroplethCountry.travel_advice) && (
              <div>
                <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Travel Advisory</div>
                <p className="text-xs text-muted-foreground leading-relaxed">{choroplethCountry.travelAdvice ?? choroplethCountry.travel_advice}</p>
              </div>
            )}

            {/* Last reviewed */}
            {(choroplethCountry.lastReviewedAt ?? choroplethCountry.last_reviewed_at) && (
              <div className="text-[10px] text-muted-foreground">
                Last reviewed: {new Date(choroplethCountry.lastReviewedAt ?? choroplethCountry.last_reviewed_at).toLocaleDateString()}
              </div>
            )}
          </div>
        )}

        {/* Selected entry detail panel */}
        {selectedEntry && (
          <div className="w-72 shrink-0 bg-background border border-border rounded-xl p-4 space-y-3">
            <div className="flex items-start justify-between">
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${SEVERITY_COLORS[selectedEntry.severity] ?? "bg-muted text-foreground"}`}>
                {selectedEntry.severity?.toUpperCase()}
              </span>
              <button onClick={() => setSelectedEntry(null)} className="text-muted-foreground hover:text-foreground">
                <X size={14} />
              </button>
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground leading-snug">{selectedEntry.title}</div>
              {selectedEntry.location && (
                <div className="flex items-center gap-1 text-xs text-primary mt-1">
                  <MapPin size={10} /> {selectedEntry.location}
                </div>
              )}
            </div>
            {selectedEntry.summary && (
              <p className="text-xs text-muted-foreground leading-relaxed">{selectedEntry.summary}</p>
            )}
            <div className="space-y-1 text-[10px] text-muted-foreground">
              {selectedEntry.region && <div>Region: <span className={REGION_COLORS[selectedEntry.region] ?? "text-muted-foreground"}>{selectedEntry.region}</span></div>}
              {selectedEntry.monitor_id && <div>Monitor: <span className="text-muted-foreground">{selectedEntry.monitor_id}</span></div>}
              {selectedEntry.source && <div>Source: <span className="text-muted-foreground">{selectedEntry.source}</span></div>}
              {selectedEntry.created_at && <div>Time: <span className="text-muted-foreground">{new Date(Number(selectedEntry.created_at)).toLocaleString()}</span></div>}
            </div>
            {selectedEntry.source_url && (
              <a href={selectedEntry.source_url} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-1 text-xs text-primary hover:text-primary">
                <ExternalLink size={10} /> View source
              </a>
            )}
            {selectedEntry.escalated && (
              <div className="flex items-center gap-1.5 text-xs text-red-400">
                <AlertTriangle size={10} /> Escalated
              </div>
            )}
          </div>
        )}
      </div>

      {/* No geo data notice */}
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

// ── Add OSINT Entry Dialog ────────────────────────────────────────────────────
function AddEntryDialog({ monitorId, configs, onSuccess }: { monitorId?: string; configs: any[]; onSuccess: () => void }) {
  const { regions: REGIONS } = useRegions();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    monitorId: monitorId ?? "",
    title: "", summary: "", source: "", sourceUrl: "",
    region: "GLOBAL", severity: "low" as any,
    category: "", location: "", escalated: false,
  });
  const createEntry = trpc.razor.createOsintEntry.useMutation();

  const handleSubmit = async () => {
    if (!form.title.trim() || !form.monitorId) return;
    try {
      await createEntry.mutateAsync(form);
      setOpen(false);
      onSuccess();
      toast.success(form.escalated ? "Entry added — escalation notification sent." : "Entry added");
    } catch {
      toast.error("Failed to add entry.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-foreground">
          <Plus size={14} className="mr-1" /> Add Entry
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-background border-border text-foreground max-w-lg">
        <DialogHeader>
          <DialogTitle>New OSINT Entry</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <Select value={form.monitorId} onValueChange={v => setForm(f => ({ ...f, monitorId: v }))}>
            <SelectTrigger className="bg-card border-border text-foreground"><SelectValue placeholder="Select monitor *" /></SelectTrigger>
            <SelectContent className="bg-card border-border">
              {configs.map((c: any) => (
                <SelectItem key={c.id} value={c.id} className="text-foreground">{c.icon} {c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input placeholder="Title *" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} className="bg-card border-border text-foreground" />
          <Textarea placeholder="Summary" value={form.summary} onChange={e => setForm(f => ({ ...f, summary: e.target.value }))} className="bg-card border-border text-foreground text-sm" rows={3} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Input placeholder="Source" value={form.source} onChange={e => setForm(f => ({ ...f, source: e.target.value }))} className="bg-card border-border text-foreground text-sm" />
            <Select value={form.region} onValueChange={v => setForm(f => ({ ...f, region: v }))}>
              <SelectTrigger className="bg-card border-border text-foreground text-sm"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-card border-border">
                {REGIONS.map(r => <SelectItem key={r} value={r} className="text-foreground">{r}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={form.severity} onValueChange={v => setForm(f => ({ ...f, severity: v }))}>
              <SelectTrigger className="bg-card border-border text-foreground text-sm"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-card border-border">
                {["low", "medium", "high", "critical"].map(s => <SelectItem key={s} value={s} className="text-foreground capitalize">{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input placeholder="Location" value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} className="bg-card border-border text-foreground text-sm" />
          </div>
          <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
            <input type="checkbox" checked={form.escalated} onChange={e => setForm(f => ({ ...f, escalated: e.target.checked }))} className="rounded" />
            Escalate immediately (sends notification)
          </label>
          <Button onClick={handleSubmit} className="w-full bg-blue-600 hover:bg-blue-700 text-foreground">Add Entry</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Feed Sources View ───────────────────────────────────────────────────────
function FeedSourcesView() {
  const { regions: FEED_REGIONS } = useRegions();
  const utils = trpc.useUtils();
  const { data: feeds = [], isLoading, refetch } = trpc.rssFeeds.list.useQuery();
  const [newFeed, setNewFeed] = useState({ monitorId: "", name: "", feedUrl: "", region: "GLOBAL" });
  const [showAdd, setShowAdd] = useState(false);

  const toggleMut = trpc.rssFeeds.toggle.useMutation({
    onSuccess: () => { utils.rssFeeds.list.invalidate(); },
  });
  const deleteMut = trpc.rssFeeds.delete.useMutation({
    onSuccess: () => { utils.rssFeeds.list.invalidate(); toast.success("Feed removed"); },
  });
  const createMut = trpc.rssFeeds.create.useMutation({
    onSuccess: () => { utils.rssFeeds.list.invalidate(); setShowAdd(false); setNewFeed({ monitorId: "", name: "", feedUrl: "", region: "GLOBAL" }); toast.success("Feed source added"); },
    onError: (e) => toast.error(e.message),
  });
  const pollMut = trpc.rssFeeds.pollNow.useMutation({
    onSuccess: (r) => { utils.rssFeeds.list.invalidate(); toast.success(`Poll complete — ${r.created} new entries`); },
    onError: (e) => toast.error(e.message),
  });

  const MONITOR_IDS = ["cyber", "protest", "worldleaders", "elections", "naval", "idc", "insider", "custom"];
  const REGIONS = FEED_REGIONS;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">RSS Feed Sources</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Manage intelligence feed sources — toggle, add, or remove feeds</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="h-8 text-xs bg-transparent border-border text-foreground" onClick={() => refetch()} disabled={isLoading}>
            <RefreshCw size={12} className={`mr-1 ${isLoading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
          <Button size="sm" variant="outline" className="h-8 text-xs bg-transparent border-blue-700/50 text-primary" onClick={() => pollMut.mutate()} disabled={pollMut.isPending}>
            {pollMut.isPending ? <RefreshCw size={12} className="animate-spin mr-1" /> : <Rss size={12} className="mr-1" />}
            Poll All Now
          </Button>
          <Button size="sm" className="h-8 text-xs bg-blue-600 hover:bg-blue-700" onClick={() => setShowAdd(v => !v)}>
            <Plus size={12} className="mr-1" /> Add Feed
          </Button>
        </div>
      </div>

      {showAdd && (
        <div className="bg-background border border-border rounded-lg p-4 space-y-3">
          <h3 className="text-sm font-semibold text-foreground">New Feed Source</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Feed Name</label>
              <Input value={newFeed.name} onChange={e => setNewFeed(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Krebs on Security" className="h-8 text-xs bg-card border-border" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Feed URL</label>
              <Input value={newFeed.feedUrl} onChange={e => setNewFeed(p => ({ ...p, feedUrl: e.target.value }))} placeholder="https://example.com/feed/" className="h-8 text-xs bg-card border-border" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Monitor Category</label>
              <Select value={newFeed.monitorId} onValueChange={v => setNewFeed(p => ({ ...p, monitorId: v }))}>
                <SelectTrigger className="h-8 text-xs bg-card border-border"><SelectValue placeholder="Select monitor" /></SelectTrigger>
                <SelectContent>{MONITOR_IDS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Region</label>
              <Select value={newFeed.region} onValueChange={v => setNewFeed(p => ({ ...p, region: v }))}>
                <SelectTrigger className="h-8 text-xs bg-card border-border"><SelectValue /></SelectTrigger>
                <SelectContent>{REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button size="sm" className="h-8 text-xs bg-blue-600 hover:bg-blue-700" disabled={createMut.isPending || !newFeed.name || !newFeed.feedUrl || !newFeed.monitorId} onClick={() => createMut.mutate(newFeed)}>
              {createMut.isPending ? <RefreshCw size={11} className="animate-spin mr-1" /> : null} Add Feed
            </Button>
          </div>
        </div>
      )}

      <div className="bg-background border border-border rounded-lg overflow-hidden">
        {isLoading ? (
          <div className="py-10 text-center text-muted-foreground">Loading feed sources...</div>
        ) : feeds.length === 0 ? (
          <div className="py-10 text-center text-muted-foreground"><Rss size={28} className="mx-auto mb-2 opacity-30" /><div>No feed sources configured</div></div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                {["Status", "Name", "Monitor", "Region", "Last Polled", "Entries", "Errors", "Actions"].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {feeds.map((feed: any) => (
                <tr key={feed.id} className={`hover:bg-card/40 ${!feed.is_active ? 'opacity-50' : ''}`}>
                  <td className="px-4 py-2.5">
                    <button onClick={() => toggleMut.mutate({ id: feed.id, isActive: !feed.is_active })} className="text-muted-foreground hover:text-foreground">
                      {feed.is_active ? <ToggleRight size={18} className="text-green-400" /> : <ToggleLeft size={18} />}
                    </button>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="text-xs font-medium text-foreground">{feed.name}</div>
                    <div className="text-[10px] text-muted-foreground truncate max-w-[200px]">{feed.feed_url}</div>
                  </td>
                  <td className="px-4 py-2.5"><span className="text-[10px] bg-card text-foreground px-2 py-0.5 rounded">{feed.monitor_id}</span></td>
                  <td className="px-4 py-2.5"><span className={`text-[10px] font-medium ${REGION_COLORS[feed.region] ?? 'text-muted-foreground'}`}>{feed.region}</span></td>
                  <td className="px-4 py-2.5 text-[11px] text-muted-foreground">{feed.last_polled_at ? new Date(feed.last_polled_at).toLocaleString() : 'Never'}</td>
                  <td className="px-4 py-2.5 text-[11px] text-foreground">{feed.total_entries_created ?? 0}</td>
                  <td className="px-4 py-2.5">
                    {feed.error_count > 0 ? (
                      <div>
                        <span className="text-[10px] text-red-400 font-semibold">{feed.error_count} errors</span>
                        {feed.last_error && <div className="text-[9px] text-red-500 truncate max-w-[150px]" title={feed.last_error}>{feed.last_error}</div>}
                      </div>
                    ) : <span className="text-[10px] text-green-400">OK</span>}
                  </td>
                  <td className="px-4 py-2.5">
                    <button onClick={() => { if (confirm(`Remove "${feed.name}"?`)) deleteMut.mutate({ id: feed.id }); }} className="text-muted-foreground hover:text-red-400">
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

const REFRESH_OPTIONS = [
  { label: "Off", value: 0 },
  { label: "1 min", value: 60000 },
  { label: "2 min", value: 120000 },
  { label: "5 min", value: 300000 },
  { label: "10 min", value: 600000 },
];

// ── Main Component ────────────────────────────────────────────────────────────
export default function Razor() {
  const { regions: REGIONS } = useRegions();
  const [activeView, setActiveView] = useState<View>("central");
  const [selectedMonitor, setSelectedMonitor] = useState<string | null>(null);
  const [refreshInterval, setRefreshInterval] = useState(300000);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());

  // Lifted escalate-to-case state so both CentralCommand and MonitorDetail can share the dialog
  const [globalEscalateEntry, setGlobalEscalateEntry] = useState<any | null>(null);
  const [globalEscalateMessage, setGlobalEscalateMessage] = useState('');
  const globalEscalateToRequesterMut = trpc.razor.escalateToRequester.useMutation();
  const globalUtils = trpc.useUtils();

  // Look up linked case when global escalation dialog opens
  const { data: globalLinkedCaseInfo } = trpc.razor.getLinkedCase.useQuery(
    { entryId: globalEscalateEntry?.id ?? 0 },
    { enabled: !!globalEscalateEntry }
  );

  const openGlobalEscalate = (entry: any) => {
    setGlobalEscalateMessage(`RAZOR Entry #${entry.id}\nMonitor: ${entry.monitor_id ?? 'N/A'}\nSeverity: ${entry.severity}\nLocation: ${entry.location ?? 'N/A'}\n\n${entry.summary ?? ''}`);
    setGlobalEscalateEntry(entry);
  };

  const confirmGlobalEscalate = async () => {
    if (!globalEscalateEntry || !globalEscalateMessage.trim()) return;
    try {
      const result = await globalEscalateToRequesterMut.mutateAsync({
        entryId: globalEscalateEntry.id,
        message: globalEscalateMessage,
        linkedCaseId: globalLinkedCaseInfo?.id,
      });
      globalUtils.razor.getOsintFeed.invalidate();
      globalUtils.razor.getDashboardStats.invalidate();
      toast.success('Escalated to requester/team', { description: `Notified ${result.requesterName}${result.caseRef !== 'N/A' ? ` \u2014 Case ${result.caseRef}` : ''}` });
      setGlobalEscalateEntry(null);
    } catch { toast.error('Failed to escalate'); }
  };

  const { data: stats, refetch: refetchStats } = trpc.razor.getDashboardStats.useQuery(
    undefined,
    { refetchInterval: refreshInterval > 0 ? refreshInterval : false }
  );
  const { data: configs = [] } = trpc.razor.getMonitorConfigs.useQuery();
  const { data: feed = [], refetch: refetchFeed } = trpc.razor.getOsintFeed.useQuery(
    { limit: 100 },
    { refetchInterval: refreshInterval > 0 ? refreshInterval : false }
  );

  const handleRefresh = () => {
    refetchFeed();
    refetchStats();
    setLastRefreshed(new Date());
  };

  const utils = trpc.useUtils();
  const onEntryAdded = () => {
    utils.razor.getOsintFeed.invalidate();
    utils.razor.getDashboardStats.invalidate();
    setLastRefreshed(new Date());
  };

  const NAV_ITEMS: Array<{ id: View; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: "central", label: "Central Command", icon: <Globe size={14} /> },
    { id: "monitors", label: "Monitors", icon: <Eye size={14} />, badge: configs.length },
    { id: "map", label: "Geo Map", icon: <MapPin size={14} /> },
    { id: "search", label: "Search Builder", icon: <Search size={14} /> },
    { id: "sentinel", label: "RAZOR AI", icon: <Bot size={14} /> },
    { id: "escalations", label: "Escalations", icon: <AlertTriangle size={14} />, badge: stats?.criticalAlerts24h },
    { id: "brief", label: "Shift Brief", icon: <FileText size={14} /> },
    { id: "watchlist", label: "Watchlist", icon: <Target size={14} />, badge: stats?.totalWatchlist },
    { id: "feeds", label: "Feed Sources", icon: <Rss size={14} /> },
    { id: "monitoring", label: "Monitoring Groups", icon: <Layers size={14} /> },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <div className="bg-background border-b border-border px-6 py-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <Shield className="text-primary" size={22} />
            <div>
              <h1 className="text-xl font-bold text-foreground tracking-wide">RAZOR Intelligence</h1>
            <SopDownloadButton sopKey="razor-intelligence" label="SOP & Working Instructions" variant="compact" />
              <p className="text-xs text-muted-foreground">Threat Monitoring & Analysis Platform</p>
            </div>
            <Badge className="bg-green-900 text-green-300 text-[10px] ml-2">OPERATIONAL</Badge>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Auto-refresh controls */}
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <RefreshCw size={12} className={refreshInterval > 0 ? "text-green-400 animate-spin" : ""} style={refreshInterval > 0 ? { animationDuration: '3s' } : {}} />
              <span className="hidden sm:inline">Auto:</span>
              <select
                value={refreshInterval}
                onChange={e => setRefreshInterval(Number(e.target.value))}
                className="bg-card border border-border text-foreground text-xs rounded px-1.5 py-0.5 cursor-pointer"
              >
                {REFRESH_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <span className="text-[10px] text-muted-foreground hidden sm:inline">
              Updated {lastRefreshed.toLocaleTimeString()}
            </span>
            <Button variant="ghost" size="sm" onClick={handleRefresh} className="text-muted-foreground hover:text-foreground h-7 text-xs">
              <RefreshCw size={12} className="mr-1" /> Refresh
            </Button>
            <AddEntryDialog configs={configs} onSuccess={onEntryAdded} />
          </div>
        </div>
        {/* Nav tabs */}
        <div className="flex gap-1 mt-3 overflow-x-auto pb-1">
          {NAV_ITEMS.map(item => (
            <button
              key={item.id}
              onClick={() => { setActiveView(item.id); setSelectedMonitor(null); }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap transition-colors ${activeView === item.id ? 'bg-blue-600 text-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-card'}`}
            >
              {item.icon}
              {item.label}
              {item.badge !== undefined && item.badge > 0 && (
                <span className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${item.id === 'escalations' ? 'bg-red-600 text-foreground' : 'bg-muted text-foreground'}`}>
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="p-3 sm:p-6">
        {activeView === "central" && (
          <CentralCommand stats={stats} feed={feed} onRefresh={handleRefresh} onEscalate={openGlobalEscalate} />
        )}
        {activeView === "monitors" && !selectedMonitor && (
          <MonitorGrid configs={configs} feed={feed} onSelectMonitor={id => setSelectedMonitor(id)} />
        )}
        {activeView === "monitors" && selectedMonitor && (
          <MonitorDetail
            monitorId={selectedMonitor}
            configs={configs}
            feed={feed}
            onBack={() => setSelectedMonitor(null)}
            onAddEntry={() => {}}
          />
        )}
        {activeView === "map" && <GeoMapView feed={feed} />}
        {activeView === "search" && <SearchBuilder />}
        {activeView === "sentinel" && <RazorAI />}
        {activeView === "escalations" && <EscalationsView feed={feed} onRefresh={handleRefresh} />}
        {activeView === "brief" && <ShiftBriefView />}
        {activeView === "watchlist" && <WatchlistView />}
        {activeView === "feeds" && <FeedSourcesView />}
        {activeView === "monitoring" && <MonitoringGroupsView />}
      </div>

      {/* Global Escalate to Requester/Team Dialog */}
      <Dialog open={globalEscalateEntry !== null} onOpenChange={(o) => { if (!o) setGlobalEscalateEntry(null); }}>
        <DialogContent className="bg-background border-border text-foreground max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground flex items-center gap-2">
              <AlertTriangle size={16} className="text-red-400" /> Escalate to Requester / Team
            </DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">This will notify the requester/team who requested the monitoring and add an escalation note to the linked case.</p>
          {globalLinkedCaseInfo && (
            <div className="bg-card border border-border rounded-lg p-3">
              <div className="flex items-center gap-2 text-xs">
                <FileText size={12} className="text-primary" />
                <span className="font-semibold text-foreground">Linked Case: {globalLinkedCaseInfo.caseRef}</span>
                <Badge className="bg-muted text-foreground text-[10px]">{globalLinkedCaseInfo.status}</Badge>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">{globalLinkedCaseInfo.title}</p>
              {globalLinkedCaseInfo.requesterName && (
                <p className="text-[11px] text-primary mt-1">Requester: {globalLinkedCaseInfo.requesterName}{globalLinkedCaseInfo.requesterEmail ? ` (${globalLinkedCaseInfo.requesterEmail})` : ''}</p>
              )}
              {!globalLinkedCaseInfo.requesterName && globalLinkedCaseInfo.analyst && (
                <p className="text-[11px] text-primary mt-1">Analyst: {globalLinkedCaseInfo.analyst}</p>
              )}
              {globalLinkedCaseInfo.isApproxMatch && (
                <p className="text-[10px] text-yellow-400 mt-1">Note: No direct link found — showing closest monitoring case match</p>
              )}
            </div>
          )}
          {!globalLinkedCaseInfo && (
            <div className="bg-card border border-border rounded-lg p-3 text-center">
              <p className="text-xs text-muted-foreground">No linked case found. Notification will be sent to the team.</p>
            </div>
          )}
          <div className="space-y-3 pt-1">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Escalation Message</Label>
              <Textarea
                value={globalEscalateMessage}
                onChange={e => setGlobalEscalateMessage(e.target.value)}
                className="bg-card border-border text-foreground text-xs min-h-[80px]"
                rows={4}
                placeholder="Describe the escalation..."
              />
            </div>
            <div className="flex gap-2 pt-1">
              <Button size="sm" variant="ghost" onClick={() => setGlobalEscalateEntry(null)} className="flex-1 text-muted-foreground">Cancel</Button>
              <Button
                size="sm"
                disabled={!globalEscalateMessage.trim() || globalEscalateToRequesterMut.isPending}
                onClick={confirmGlobalEscalate}
                className="flex-1 bg-red-700 hover:bg-red-600 text-foreground"
              >
                {globalEscalateToRequesterMut.isPending ? 'Escalating...' : 'Escalate'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Feed Coverage Heatmap Widget ────────────────────────────────────────────
const HEATMAP_MONITOR_LABELS: Record<string, string> = {
  cyber: "Cyber", financial: "Financial", geopolitical: "Geopolitical",
  physical: "Physical", insider: "Insider", reputational: "Reputational",
  sanctions: "Sanctions", supply_chain: "Supply Chain", darkweb: "Dark Web",
  elections: "Elections", worldleaders: "World Leaders", protest: "Protests",
  naval: "Naval", idc: "IDC",
};

function FeedCoverageHeatmapWidget() {
  const { data, isLoading } = trpc.rssFeeds.coverageHeatmap.useQuery();

  if (isLoading || !data) {
    return (
      <div className="bg-background border border-border rounded-lg p-4">
        <div className="flex items-center gap-2 mb-3">
          <Rss size={14} className="text-primary" />
          <span className="text-sm font-semibold text-foreground">Feed Coverage Heatmap</span>
        </div>
        <div className="flex items-center justify-center h-32">
          <RefreshCw size={16} className="animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  const { monitors, regions, cells, maxArticles, totalArticles24h, regionTotals, monitorTotals } = data;

  // Filter to only monitors that have at least 1 article or 1 feed
  const activeMonitors = monitors.filter(m =>
    cells.some(c => c.monitorId === m && (c.articles24h > 0 || c.feedCount > 0))
  );

  const getCell = (monitorId: string, region: string) =>
    cells.find(c => c.monitorId === monitorId && c.region === region);

  const getHeatColor = (count: number) => {
    if (count === 0) return "rgba(255,255,255,0.02)";
    const intensity = Math.min(count / Math.max(maxArticles, 1), 1);
    if (intensity > 0.7) return "rgba(46,213,115,0.5)";
    if (intensity > 0.4) return "rgba(30,144,255,0.4)";
    if (intensity > 0.15) return "rgba(156,95,255,0.3)";
    return "rgba(255,165,2,0.2)";
  };

  return (
    <div className="bg-background border border-border rounded-lg overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border">
        <div className="flex items-center gap-2">
          <Rss size={14} className="text-primary" />
          <span className="text-sm font-semibold text-foreground">Feed Coverage Heatmap</span>
          <span className="text-[10px] text-muted-foreground">Last 24h</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">{totalArticles24h} articles</span>
        </div>
      </div>
      <div className="p-3 overflow-x-auto">
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
          <thead>
            <tr>
              <th style={{ padding: "6px 8px", textAlign: "left", fontSize: 10, color: "#888", fontWeight: 600 }}>Monitor</th>
              {regions.map(r => (
                <th key={r} style={{ padding: "6px 8px", textAlign: "center", fontSize: 10, color: "#888", fontWeight: 600, minWidth: 60 }}>
                  {r}
                </th>
              ))}
              <th style={{ padding: "6px 8px", textAlign: "center", fontSize: 10, color: "#888", fontWeight: 600 }}>Total</th>
            </tr>
          </thead>
          <tbody>
            {activeMonitors.map(monitorId => (
              <tr key={monitorId}>
                <td style={{ padding: "5px 8px", fontSize: 11, fontWeight: 500, whiteSpace: "nowrap" }}>
                  {HEATMAP_MONITOR_LABELS[monitorId] || monitorId}
                </td>
                {regions.map(region => {
                  const cell = getCell(monitorId, region);
                  const articles = cell?.articles24h ?? 0;
                  const feeds = cell?.feedCount ?? 0;
                  return (
                    <td key={region} style={{
                      padding: "4px 6px", textAlign: "center",
                      background: getHeatColor(articles),
                      borderRadius: 4, position: "relative",
                    }}>
                      <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.2 }}>
                        {articles}
                      </div>
                      <div style={{ fontSize: 9, color: "#888" }}>
                        {feeds}f
                      </div>
                    </td>
                  );
                })}
                <td style={{ padding: "5px 8px", textAlign: "center", fontWeight: 700, fontSize: 12 }}>
                  {monitorTotals[monitorId] ?? 0}
                </td>
              </tr>
            ))}
            {/* Region totals row */}
            <tr style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}>
              <td style={{ padding: "5px 8px", fontSize: 10, fontWeight: 700, color: "#888" }}>Total</td>
              {regions.map(r => (
                <td key={r} style={{ padding: "5px 8px", textAlign: "center", fontWeight: 700, fontSize: 12 }}>
                  {regionTotals[r] ?? 0}
                </td>
              ))}
              <td style={{ padding: "5px 8px", textAlign: "center", fontWeight: 800, fontSize: 13, color: "#1e90ff" }}>
                {totalArticles24h}
              </td>
            </tr>
          </tbody>
        </table>
        {/* Legend */}
        <div className="flex items-center gap-4 mt-3 pt-2 border-t border-border">
          <span style={{ fontSize: 10, color: "#888" }}>Intensity:</span>
          {[
            { label: "None", bg: "rgba(255,255,255,0.02)" },
            { label: "Low", bg: "rgba(255,165,2,0.2)" },
            { label: "Medium", bg: "rgba(156,95,255,0.3)" },
            { label: "High", bg: "rgba(30,144,255,0.4)" },
            { label: "Very High", bg: "rgba(46,213,115,0.5)" },
          ].map(l => (
            <div key={l.label} className="flex items-center gap-1">
              <div style={{ width: 12, height: 12, borderRadius: 2, background: l.bg, border: "1px solid rgba(255,255,255,0.06)" }} />
              <span style={{ fontSize: 9, color: "#888" }}>{l.label}</span>
            </div>
          ))}
          <span style={{ fontSize: 9, color: "#666", marginLeft: 8 }}>Cell: articles (top) / feeds (bottom)</span>
        </div>
      </div>
    </div>
  );
}


// ── Monitoring Groups View ──────────────────────────────────────────────────
function MonitoringGroupsView() {
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showAddEntry, setShowAddEntry] = useState(false);
  const [editingGroup, setEditingGroup] = useState<any>(null);
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [filterMonitor, setFilterMonitor] = useState<string>("");
  const [viewTab, setViewTab] = useState<"groups" | "analytics">("groups");
  const [analyticsDays, setAnalyticsDays] = useState(30);

  const { data: groups = [], refetch: refetchGroups } = trpc.monitoringGroups.list.useQuery(
    { ...(filterStatus ? { status: filterStatus as any } : {}), ...(filterMonitor ? { monitorId: filterMonitor } : {}) },
  );
  const { data: statsData } = trpc.monitoringGroups.stats.useQuery();
  const { data: analyticsData, isLoading: analyticsLoading } = trpc.monitoringGroups.getGroupAnalytics.useQuery(
    { days: analyticsDays },
    { enabled: viewTab === "analytics" }
  );
  const { data: selectedGroup, refetch: refetchSelected } = trpc.monitoringGroups.get.useQuery(
    { id: selectedGroupId! },
    { enabled: !!selectedGroupId }
  );

  const createMut = trpc.monitoringGroups.create.useMutation({ onSuccess: () => { refetchGroups(); setShowCreate(false); toast.success("Monitoring group created"); } });
  const updateMut = trpc.monitoringGroups.update.useMutation({ onSuccess: () => { refetchGroups(); refetchSelected(); setEditingGroup(null); toast.success("Updated"); } });
  const deleteMut = trpc.monitoringGroups.delete.useMutation({ onSuccess: () => { refetchGroups(); setSelectedGroupId(null); toast.success("Deleted"); } });
  const addEntryMut = trpc.monitoringGroups.addEntry.useMutation({ onSuccess: () => { refetchSelected(); setShowAddEntry(false); toast.success("Entry added"); } });
  const escalateEntryMut = trpc.monitoringGroups.escalateEntry.useMutation({ onSuccess: () => { refetchSelected(); toast.success("Escalated to requester/team"); } });
  const dismissEntryMut = trpc.monitoringGroups.dismissEntry.useMutation({ onSuccess: () => { refetchSelected(); toast.success("Dismissed"); } });
  const markReviewedMut = trpc.monitoringGroups.markReviewed.useMutation({ onSuccess: () => { refetchGroups(); refetchSelected(); toast.success("Marked as reviewed"); } });

  // ── Create form state ──
  const [createForm, setCreateForm] = useState({
    name: "", description: "", monitorId: "", assignedAnalystName: "",
    linkedCaseRef: "", requesterName: "", requesterEmail: "", requesterDepartment: "",
    cadence: "continuous" as const, region: "", priority: "medium" as const, keywords: "", notes: "",
  });

  // ── Add entry form state ──
  const [entryForm, setEntryForm] = useState({
    title: "", content: "", source: "", sentiment: "neutral" as const, severity: "medium" as const, analystNotes: "",
  });

  // ── Escalation dialog state ──
  const [escalateEntryId, setEscalateEntryId] = useState<number | null>(null);
  const [escalateNotes, setEscalateNotes] = useState("");

  const MONITOR_OPTIONS = [
    { id: "cyber", label: "Cyber" }, { id: "financial", label: "Financial" },
    { id: "geopolitical", label: "Geopolitical" }, { id: "physical", label: "Physical" },
    { id: "insider", label: "Insider" }, { id: "reputational", label: "Reputational" },
    { id: "sanctions", label: "Sanctions" }, { id: "supply_chain", label: "Supply Chain" },
    { id: "darkweb", label: "Dark Web" },
  ];

  const PRIORITY_COLORS: Record<string, string> = {
    low: "bg-gray-600 text-gray-200", medium: "bg-blue-600 text-blue-100",
    high: "bg-orange-600 text-orange-100", critical: "bg-red-600 text-red-100",
  };

  const STATUS_COLORS: Record<string, string> = {
    active: "bg-green-600 text-green-100", paused: "bg-yellow-600 text-yellow-100",
    completed: "bg-blue-600 text-blue-100", cancelled: "bg-gray-600 text-gray-200",
  };

  // ── Detail view ──
  if (selectedGroupId && selectedGroup) {
    return (
      <div className="space-y-4">
        {/* Back + header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <Button size="sm" variant="ghost" onClick={() => setSelectedGroupId(null)} className="text-muted-foreground">
              <ChevronRight size={14} className="rotate-180 mr-1" /> Back
            </Button>
            <div>
              <h2 className="text-lg font-bold text-foreground">{selectedGroup.name}</h2>
              <p className="text-xs text-muted-foreground">{selectedGroup.description || "No description"}</p>
            </div>
            <Badge className={STATUS_COLORS[selectedGroup.mg_status] || "bg-muted text-foreground"} >{selectedGroup.mg_status}</Badge>
            <Badge className={PRIORITY_COLORS[selectedGroup.mg_priority] || "bg-muted text-foreground"} >{selectedGroup.mg_priority}</Badge>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => markReviewedMut.mutate({ id: selectedGroupId })} className="text-xs">
              <CheckCheck size={12} className="mr-1" /> Mark Reviewed
            </Button>
            <Button size="sm" onClick={() => setShowAddEntry(true)} className="bg-blue-600 hover:bg-blue-500 text-foreground text-xs">
              <Plus size={12} className="mr-1" /> Add Entry
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditingGroup(selectedGroup)} className="text-xs text-muted-foreground">
              <Settings size={12} className="mr-1" /> Edit
            </Button>
          </div>
        </div>

        {/* Group info cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-card border border-border rounded-lg p-3">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Requester</p>
            <p className="text-sm font-semibold text-foreground mt-1">{selectedGroup.requesterName || "—"}</p>
            {selectedGroup.requesterEmail && <p className="text-[10px] text-muted-foreground">{selectedGroup.requesterEmail}</p>}
          </div>
          <div className="bg-card border border-border rounded-lg p-3">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Analyst</p>
            <p className="text-sm font-semibold text-foreground mt-1">{selectedGroup.assignedAnalystName || "Unassigned"}</p>
          </div>
          <div className="bg-card border border-border rounded-lg p-3">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Linked Case</p>
            <p className="text-sm font-semibold text-foreground mt-1">{selectedGroup.linkedCaseRef || "None"}</p>
          </div>
          <div className="bg-card border border-border rounded-lg p-3">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Last Reviewed</p>
            <p className="text-sm font-semibold text-foreground mt-1">{selectedGroup.lastReviewedAt ? new Date(selectedGroup.lastReviewedAt).toLocaleDateString() : "Never"}</p>
          </div>
        </div>

        {/* Keywords */}
        {selectedGroup.keywords && (
          <div className="bg-card border border-border rounded-lg p-3">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2">Keywords</p>
            <div className="flex flex-wrap gap-1.5">
              {selectedGroup.keywords.split(",").map((kw: string, i: number) => (
                <Badge key={i} className="bg-muted text-foreground text-[10px]">{kw.trim()}</Badge>
              ))}
            </div>
          </div>
        )}

        {/* Entries list */}
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-3">Entries ({(selectedGroup.entries || []).length})</h3>
          {(selectedGroup.entries || []).length === 0 ? (
            <div className="bg-card border border-border rounded-lg p-8 text-center">
              <Layers size={24} className="mx-auto text-muted-foreground mb-2 opacity-40" />
              <p className="text-sm text-muted-foreground">No entries yet. Add your first monitoring entry.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {(selectedGroup.entries || []).map((entry: any) => (
                <div key={entry.id} className={`bg-card border rounded-lg p-3 ${entry.mge_escalated ? 'border-red-500/30' : entry.mge_dismissed ? 'border-border opacity-60' : 'border-border'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium text-foreground">{entry.mge_title}</p>
                        <Badge className={`text-[9px] ${PRIORITY_COLORS[entry.mge_severity] || 'bg-muted text-foreground'}`}>{entry.mge_severity}</Badge>
                        <Badge className={`text-[9px] ${entry.mge_sentiment === 'negative' ? 'bg-red-900 text-red-200' : entry.mge_sentiment === 'positive' ? 'bg-green-900 text-green-200' : 'bg-muted text-foreground'}`}>{entry.mge_sentiment}</Badge>
                        {entry.mge_escalated && <Badge className="bg-red-600 text-red-100 text-[9px]">ESCALATED</Badge>}
                        {entry.mge_dismissed && <Badge className="bg-gray-700 text-gray-300 text-[9px]">DISMISSED</Badge>}
                      </div>
                      {entry.mge_content && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{entry.mge_content}</p>}
                      {entry.mge_source && (
                        <a href={entry.mge_source} target="_blank" rel="noopener noreferrer" className="text-[10px] text-blue-400 hover:underline mt-1 inline-flex items-center gap-1">
                          <ExternalLink size={9} /> {entry.mge_source.length > 60 ? entry.mge_source.slice(0, 60) + "..." : entry.mge_source}
                        </a>
                      )}
                      {entry.escalationNotes && (
                        <div className="mt-2 bg-red-900/20 border border-red-500/20 rounded p-2">
                          <p className="text-[10px] text-red-400 font-semibold">Escalation Notes:</p>
                          <p className="text-[11px] text-red-200">{entry.escalationNotes}</p>
                          {entry.escalatedTo && <p className="text-[10px] text-red-400 mt-1">To: {entry.escalatedTo}</p>}
                        </div>
                      )}
                      <p className="text-[10px] text-muted-foreground mt-1">{new Date(entry.mge_createdAt).toLocaleString()}</p>
                    </div>
                    {!entry.mge_escalated && !entry.mge_dismissed && (
                      <div className="flex gap-1 flex-shrink-0">
                        <Button size="sm" variant="ghost" className="h-6 text-[10px] text-red-400 hover:bg-red-900/20 px-1.5"
                          onClick={() => { setEscalateEntryId(entry.id); setEscalateNotes(""); }}>
                          <AlertTriangle size={10} className="mr-1" /> Escalate
                        </Button>
                        <Button size="sm" variant="ghost" className="h-6 text-[10px] text-muted-foreground hover:bg-muted px-1.5"
                          onClick={() => {
                            const reason = prompt("Dismiss reason:");
                            if (reason) dismissEntryMut.mutate({ entryId: entry.id, reason });
                          }}>
                          <X size={10} className="mr-1" /> Dismiss
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add Entry Dialog */}
        <Dialog open={showAddEntry} onOpenChange={setShowAddEntry}>
          <DialogContent className="bg-background border-border text-foreground max-w-lg">
            <DialogHeader>
              <DialogTitle className="text-foreground flex items-center gap-2">
                <Plus size={16} className="text-primary" /> Add Monitoring Entry
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3 pt-1">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Title</Label>
                <Input value={entryForm.title} onChange={e => setEntryForm(f => ({ ...f, title: e.target.value }))}
                  className="bg-card border-border text-foreground text-sm" placeholder="Entry title..." />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Content / Summary</Label>
                <Textarea value={entryForm.content} onChange={e => setEntryForm(f => ({ ...f, content: e.target.value }))}
                  className="bg-card border-border text-foreground text-xs min-h-[60px]" rows={3} placeholder="Details..." />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Source URL</Label>
                <Input value={entryForm.source} onChange={e => setEntryForm(f => ({ ...f, source: e.target.value }))}
                  className="bg-card border-border text-foreground text-sm" placeholder="https://..." />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Sentiment</Label>
                  <Select value={entryForm.sentiment} onValueChange={(v: any) => setEntryForm(f => ({ ...f, sentiment: v }))}>
                    <SelectTrigger className="bg-card border-border text-foreground text-sm h-8"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      {["positive", "neutral", "negative", "mixed"].map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Severity</Label>
                  <Select value={entryForm.severity} onValueChange={(v: any) => setEntryForm(f => ({ ...f, severity: v }))}>
                    <SelectTrigger className="bg-card border-border text-foreground text-sm h-8"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      {["low", "medium", "high", "critical"].map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Analyst Notes</Label>
                <Textarea value={entryForm.analystNotes} onChange={e => setEntryForm(f => ({ ...f, analystNotes: e.target.value }))}
                  className="bg-card border-border text-foreground text-xs min-h-[40px]" rows={2} placeholder="Notes..." />
              </div>
              <div className="flex gap-2 pt-1">
                <Button size="sm" variant="ghost" onClick={() => setShowAddEntry(false)} className="flex-1 text-muted-foreground">Cancel</Button>
                <Button size="sm" disabled={!entryForm.title.trim() || addEntryMut.isPending}
                  onClick={() => addEntryMut.mutate({ groupId: selectedGroupId!, ...entryForm })}
                  className="flex-1 bg-blue-700 hover:bg-blue-600 text-foreground">
                  {addEntryMut.isPending ? "Adding..." : "Add Entry"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Escalate Entry Dialog */}
        <Dialog open={escalateEntryId !== null} onOpenChange={(o) => { if (!o) setEscalateEntryId(null); }}>
          <DialogContent className="bg-background border-border text-foreground max-w-md">
            <DialogHeader>
              <DialogTitle className="text-foreground flex items-center gap-2">
                <AlertTriangle size={16} className="text-red-400" /> Escalate Entry
              </DialogTitle>
            </DialogHeader>
            <p className="text-xs text-muted-foreground">This will escalate to {selectedGroup.requesterName || selectedGroup.assignedAnalystName || "the team"} and add a note to the linked case.</p>
            <div className="space-y-3 pt-1">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Escalation Notes</Label>
                <Textarea value={escalateNotes} onChange={e => setEscalateNotes(e.target.value)}
                  className="bg-card border-border text-foreground text-xs min-h-[80px]" rows={4} placeholder="Describe the escalation..." />
              </div>
              <div className="flex gap-2 pt-1">
                <Button size="sm" variant="ghost" onClick={() => setEscalateEntryId(null)} className="flex-1 text-muted-foreground">Cancel</Button>
                <Button size="sm" disabled={!escalateNotes.trim() || escalateEntryMut.isPending}
                  onClick={() => { escalateEntryMut.mutate({ entryId: escalateEntryId!, escalationNotes: escalateNotes }); setEscalateEntryId(null); }}
                  className="flex-1 bg-red-700 hover:bg-red-600 text-foreground">
                  {escalateEntryMut.isPending ? "Escalating..." : "Escalate"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Edit Group Dialog */}
        <Dialog open={editingGroup !== null} onOpenChange={(o) => { if (!o) setEditingGroup(null); }}>
          <DialogContent className="bg-background border-border text-foreground max-w-lg max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-foreground">Edit Monitoring Group</DialogTitle>
            </DialogHeader>
            {editingGroup && (
              <div className="space-y-3 pt-1">
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Name</Label>
                  <Input value={editingGroup.name} onChange={e => setEditingGroup((g: any) => ({ ...g, name: e.target.value }))}
                    className="bg-card border-border text-foreground text-sm" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Description</Label>
                  <Textarea value={editingGroup.description || ""} onChange={e => setEditingGroup((g: any) => ({ ...g, description: e.target.value }))}
                    className="bg-card border-border text-foreground text-xs" rows={2} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1 block">Status</Label>
                    <Select value={editingGroup.mg_status} onValueChange={(v: any) => setEditingGroup((g: any) => ({ ...g, mg_status: v }))}>
                      <SelectTrigger className="bg-card border-border text-foreground text-sm h-8"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-card border-border">
                        {["active", "paused", "completed", "cancelled"].map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1 block">Priority</Label>
                    <Select value={editingGroup.mg_priority} onValueChange={(v: any) => setEditingGroup((g: any) => ({ ...g, mg_priority: v }))}>
                      <SelectTrigger className="bg-card border-border text-foreground text-sm h-8"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-card border-border">
                        {["low", "medium", "high", "critical"].map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Assigned Analyst</Label>
                  <Input value={editingGroup.assignedAnalystName || ""} onChange={e => setEditingGroup((g: any) => ({ ...g, assignedAnalystName: e.target.value }))}
                    className="bg-card border-border text-foreground text-sm" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Keywords</Label>
                  <Input value={editingGroup.keywords || ""} onChange={e => setEditingGroup((g: any) => ({ ...g, keywords: e.target.value }))}
                    className="bg-card border-border text-foreground text-sm" placeholder="keyword1, keyword2, ..." />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Notes</Label>
                  <Textarea value={editingGroup.notes || ""} onChange={e => setEditingGroup((g: any) => ({ ...g, notes: e.target.value }))}
                    className="bg-card border-border text-foreground text-xs" rows={2} />
                </div>
                {/* Digest Settings */}
                <div className="border-t border-border pt-3 mt-2">
                  <p className="text-xs font-semibold text-foreground mb-2">Digest Report Settings</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs text-muted-foreground mb-1 block">Digest Cadence</Label>
                      <Select value={editingGroup.digestCadence || "none"} onValueChange={(v: any) => setEditingGroup((g: any) => ({ ...g, digestCadence: v }))}>
                        <SelectTrigger className="bg-card border-border text-foreground text-sm h-8"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-card border-border">
                          {["none", "daily", "weekly", "monthly"].map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground mb-1 block">Analyst Email</Label>
                      <Input value={editingGroup.assignedAnalystEmail || ""} onChange={e => setEditingGroup((g: any) => ({ ...g, assignedAnalystEmail: e.target.value }))}
                        className="bg-card border-border text-foreground text-sm" placeholder="analyst@example.com" />
                    </div>
                  </div>
                  <div className="mt-2">
                    <Label className="text-xs text-muted-foreground mb-1 block">Additional Recipients (comma-separated emails)</Label>
                    <Input value={editingGroup.digestRecipients || ""} onChange={e => setEditingGroup((g: any) => ({ ...g, digestRecipients: e.target.value }))}
                      className="bg-card border-border text-foreground text-sm" placeholder="manager@example.com, team@example.com" />
                  </div>
                  {editingGroup.lastDigestSentAt && (
                    <p className="text-[10px] text-muted-foreground mt-2">Last digest sent: {new Date(editingGroup.lastDigestSentAt).toLocaleString()}</p>
                  )}
                </div>
                <div className="flex gap-2 pt-2">
                  <Button size="sm" variant="ghost" onClick={() => setEditingGroup(null)} className="flex-1 text-muted-foreground">Cancel</Button>
                  <Button size="sm" variant="destructive" className="text-xs"
                    onClick={() => { if (confirm("Delete this monitoring group and all entries?")) deleteMut.mutate({ id: editingGroup.id }); }}>
                    Delete
                  </Button>
                  <Button size="sm" disabled={updateMut.isPending}
                    onClick={() => updateMut.mutate({
                      id: editingGroup.id, name: editingGroup.name, description: editingGroup.description,
                      status: editingGroup.mg_status, priority: editingGroup.mg_priority,
                      assignedAnalystName: editingGroup.assignedAnalystName, keywords: editingGroup.keywords, notes: editingGroup.notes,
                      digestCadence: editingGroup.digestCadence, digestRecipients: editingGroup.digestRecipients, assignedAnalystEmail: editingGroup.assignedAnalystEmail,
                    })}
                    className="flex-1 bg-blue-700 hover:bg-blue-600 text-foreground">
                    {updateMut.isPending ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ── List view ──
  return (
    <div className="space-y-4">
      {/* Stats bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: "Total Groups", value: statsData?.totalGroups ?? 0, color: "text-foreground" },
          { label: "Active", value: statsData?.activeGroups ?? 0, color: "text-green-400" },
          { label: "Paused", value: statsData?.pausedGroups ?? 0, color: "text-yellow-400" },
          { label: "Critical", value: statsData?.criticalGroups ?? 0, color: "text-red-400" },
          { label: "Total Entries", value: statsData?.totalEntries ?? 0, color: "text-blue-400" },
          { label: "Escalated", value: statsData?.totalEscalated ?? 0, color: "text-orange-400" },
          { label: "Last 24h", value: statsData?.entries24h ?? 0, color: "text-purple-400" },
        ].map(s => (
          <div key={s.label} className="bg-card border border-border rounded-lg p-3 text-center">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{s.label}</p>
            <p className={`text-xl font-bold mt-1 ${s.color}`}>{Number(s.value).toLocaleString()}</p>
          </div>
        ))}
      </div>

      {/* Tab switcher */}
      <div className="flex items-center gap-4 border-b border-border pb-2">
        <button onClick={() => setViewTab("groups")} className={`text-sm font-medium pb-1 border-b-2 transition-colors ${viewTab === "groups" ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>Groups</button>
        <button onClick={() => setViewTab("analytics")} className={`text-sm font-medium pb-1 border-b-2 transition-colors ${viewTab === "analytics" ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>Analytics</button>
      </div>

      {viewTab === "analytics" ? (
        <div className="space-y-4">
          {/* Period selector */}
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground">Period:</span>
            {[7, 14, 30, 90, 180, 365].map(d => (
              <button key={d} onClick={() => setAnalyticsDays(d)}
                className={`text-xs px-2 py-1 rounded ${analyticsDays === d ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:text-foreground border border-border'}`}>
                {d <= 30 ? `${d}d` : d <= 90 ? `${Math.round(d/30)}mo` : d <= 180 ? '6mo' : '1y'}
              </button>
            ))}
          </div>

          {analyticsLoading ? (
            <div className="text-center py-10 text-muted-foreground">Loading analytics...</div>
          ) : analyticsData ? (
            <>
              {/* Sentiment & Severity Distribution */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-card border border-border rounded-lg p-4">
                  <h4 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wider">Sentiment Distribution</h4>
                  <div className="space-y-2">
                    {(analyticsData.sentimentDistribution || []).map((s: any) => {
                      const total = (analyticsData.sentimentDistribution || []).reduce((a: number, b: any) => a + Number(b.count), 0) || 1;
                      const pct = Math.round((Number(s.count) / total) * 100);
                      const colors: Record<string, string> = { positive: 'bg-green-500', neutral: 'bg-blue-500', negative: 'bg-red-500', mixed: 'bg-yellow-500' };
                      return (
                        <div key={s.sentiment} className="flex items-center gap-3">
                          <span className="text-xs text-muted-foreground w-16 capitalize">{s.sentiment || 'N/A'}</span>
                          <div className="flex-1 bg-muted rounded-full h-2 overflow-hidden">
                            <div className={`h-full rounded-full ${colors[s.sentiment] || 'bg-muted-foreground'}`} style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-xs text-foreground w-12 text-right">{Number(s.count)} ({pct}%)</span>
                        </div>
                      );
                    })}
                    {(analyticsData.sentimentDistribution || []).length === 0 && <p className="text-xs text-muted-foreground">No data</p>}
                  </div>
                </div>
                <div className="bg-card border border-border rounded-lg p-4">
                  <h4 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wider">Severity Distribution</h4>
                  <div className="space-y-2">
                    {(analyticsData.severityDistribution || []).map((s: any) => {
                      const total = (analyticsData.severityDistribution || []).reduce((a: number, b: any) => a + Number(b.count), 0) || 1;
                      const pct = Math.round((Number(s.count) / total) * 100);
                      const colors: Record<string, string> = { critical: 'bg-red-500', high: 'bg-orange-500', medium: 'bg-blue-500', low: 'bg-gray-500' };
                      return (
                        <div key={s.severity} className="flex items-center gap-3">
                          <span className="text-xs text-muted-foreground w-16 capitalize">{s.severity || 'N/A'}</span>
                          <div className="flex-1 bg-muted rounded-full h-2 overflow-hidden">
                            <div className={`h-full rounded-full ${colors[s.severity] || 'bg-muted-foreground'}`} style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-xs text-foreground w-12 text-right">{Number(s.count)} ({pct}%)</span>
                        </div>
                      );
                    })}
                    {(analyticsData.severityDistribution || []).length === 0 && <p className="text-xs text-muted-foreground">No data</p>}
                  </div>
                </div>
              </div>

              {/* Entry Volume Trend */}
              <div className="bg-card border border-border rounded-lg p-4">
                <h4 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wider">Entry Volume ({analyticsDays}d)</h4>
                {(analyticsData.volumeByDay || []).length > 0 ? (
                  <div className="flex items-end gap-1 h-24">
                    {(() => {
                      const vols = analyticsData.volumeByDay || [];
                      const maxCount = Math.max(...vols.map((v: any) => Number(v.count)), 1);
                      return vols.map((v: any, i: number) => (
                        <div key={i} className="flex-1 flex flex-col items-center" title={`${v.date}: ${v.count}`}>
                          <div className="w-full bg-primary/80 rounded-t" style={{ height: `${Math.max((Number(v.count) / maxCount) * 80, 2)}px` }} />
                        </div>
                      ));
                    })()}
                  </div>
                ) : <p className="text-xs text-muted-foreground">No entries in this period</p>}
              </div>

              {/* Escalation Rate Trend */}
              <div className="bg-card border border-border rounded-lg p-4">
                <h4 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wider">Escalation Rate ({analyticsDays}d)</h4>
                {(analyticsData.escalationByDay || []).length > 0 ? (
                  <div className="flex items-end gap-1 h-24">
                    {(() => {
                      const escs = analyticsData.escalationByDay || [];
                      const maxTotal = Math.max(...escs.map((e: any) => Number(e.total)), 1);
                      return escs.map((e: any, i: number) => {
                        const total = Number(e.total) || 1;
                        const escalated = Number(e.escalated) || 0;
                        const escPct = Math.round((escalated / total) * 100);
                        return (
                          <div key={i} className="flex-1 flex flex-col items-center" title={`${e.date}: ${escalated}/${total} (${escPct}%)`}>
                            <div className="w-full rounded-t relative" style={{ height: `${Math.max((total / maxTotal) * 80, 2)}px` }}>
                              <div className="absolute bottom-0 w-full bg-muted rounded-t" style={{ height: '100%' }} />
                              <div className="absolute bottom-0 w-full bg-red-500/80 rounded-t" style={{ height: `${escPct}%` }} />
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                ) : <p className="text-xs text-muted-foreground">No entries in this period</p>}
                <div className="flex items-center gap-4 mt-2 text-[10px] text-muted-foreground">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-muted inline-block" /> Total</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> Escalated</span>
                </div>
              </div>

              {/* Group Breakdown Table */}
              {(analyticsData.groupBreakdown || []).length > 0 && (
                <div className="bg-card border border-border rounded-lg p-4">
                  <h4 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wider">Group Breakdown</h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="text-left py-2 text-muted-foreground font-medium">Group</th>
                          <th className="text-center py-2 text-muted-foreground font-medium">Status</th>
                          <th className="text-center py-2 text-muted-foreground font-medium">Priority</th>
                          <th className="text-right py-2 text-muted-foreground font-medium">Entries</th>
                          <th className="text-right py-2 text-muted-foreground font-medium">Escalated</th>
                          <th className="text-right py-2 text-muted-foreground font-medium">Negative</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(analyticsData.groupBreakdown || []).map((g: any) => (
                          <tr key={g.id} className="border-b border-border/50 hover:bg-muted/30 cursor-pointer" onClick={() => { setSelectedGroupId(g.id); setViewTab("groups"); }}>
                            <td className="py-2 text-foreground font-medium">{g.name}</td>
                            <td className="py-2 text-center"><Badge className={`text-[9px] ${STATUS_COLORS[g.status] || 'bg-muted text-foreground'}`}>{g.status}</Badge></td>
                            <td className="py-2 text-center"><Badge className={`text-[9px] ${PRIORITY_COLORS[g.priority] || 'bg-muted text-foreground'}`}>{g.priority}</Badge></td>
                            <td className="py-2 text-right text-foreground">{Number(g.entryCount)}</td>
                            <td className="py-2 text-right text-red-400">{Number(g.escalatedCount)}</td>
                            <td className="py-2 text-right text-orange-400">{Number(g.negativeCount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : <p className="text-xs text-muted-foreground">No analytics data available.</p>}
        </div>
      ) : (
        <>

      {/* Filters + Create */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <Select value={filterStatus || "all"} onValueChange={v => setFilterStatus(v === "all" ? "" : v)}>
            <SelectTrigger className="bg-card border-border text-foreground text-xs h-8 w-[120px]"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent className="bg-card border-border">
              <SelectItem value="all">All Status</SelectItem>
              {["active", "paused", "completed", "cancelled"].map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterMonitor || "all"} onValueChange={v => setFilterMonitor(v === "all" ? "" : v)}>
            <SelectTrigger className="bg-card border-border text-foreground text-xs h-8 w-[140px]"><SelectValue placeholder="Monitor" /></SelectTrigger>
            <SelectContent className="bg-card border-border">
              <SelectItem value="all">All Monitors</SelectItem>
              {MONITOR_OPTIONS.map(m => <SelectItem key={m.id} value={m.id}>{m.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Button size="sm" onClick={() => setShowCreate(true)} className="bg-blue-600 hover:bg-blue-500 text-foreground text-xs">
          <Plus size={12} className="mr-1" /> New Monitoring Group
        </Button>
      </div>

      {/* Groups grid */}
      {groups.length === 0 ? (
        <div className="bg-card border border-border rounded-lg p-12 text-center">
          <Layers size={32} className="mx-auto text-muted-foreground mb-3 opacity-40" />
          <p className="text-sm text-muted-foreground">No monitoring groups yet.</p>
          <p className="text-xs text-muted-foreground mt-1">Create your first monitoring group to start tracking.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {groups.map((g: any) => (
            <div key={g.id} onClick={() => setSelectedGroupId(g.id)}
              className="bg-card border border-border rounded-lg p-4 cursor-pointer hover:border-primary/40 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-foreground truncate">{g.name}</h3>
                    <Badge className={`text-[9px] ${STATUS_COLORS[g.mg_status] || 'bg-muted text-foreground'}`}>{g.mg_status}</Badge>
                    <Badge className={`text-[9px] ${PRIORITY_COLORS[g.mg_priority] || 'bg-muted text-foreground'}`}>{g.mg_priority}</Badge>
                  </div>
                  {g.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{g.description}</p>}
                </div>
                {g.monitorId && (
                  <Badge className="bg-muted text-foreground text-[9px] flex-shrink-0">
                    {MONITOR_OPTIONS.find(m => m.id === g.monitorId)?.label || g.monitorId}
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-4 mt-3 text-[10px] text-muted-foreground">
                <span>{g.entryCount ?? 0} entries</span>
                {Number(g.escalatedCount) > 0 && <span className="text-red-400">{g.escalatedCount} escalated</span>}
                {g.requesterName && <span>Req: {g.requesterName}</span>}
                {g.assignedAnalystName && <span>Analyst: {g.assignedAnalystName}</span>}
              </div>
              <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground">
                {g.linkedCaseRef && <span className="text-primary">Case: {g.linkedCaseRef}</span>}
                {g.lastEntryAt && <span>Last: {new Date(g.lastEntryAt).toLocaleDateString()}</span>}
                {g.mg_cadence && <span>Cadence: {g.mg_cadence}</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      </>)}

      {/* Create Group Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="bg-background border-border text-foreground max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-foreground flex items-center gap-2">
              <Plus size={16} className="text-primary" /> New Monitoring Group
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-1">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Group Name *</Label>
              <Input value={createForm.name} onChange={e => setCreateForm(f => ({ ...f, name: e.target.value }))}
                className="bg-card border-border text-foreground text-sm" placeholder="e.g. Client X Social Media Monitoring" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Description</Label>
              <Textarea value={createForm.description} onChange={e => setCreateForm(f => ({ ...f, description: e.target.value }))}
                className="bg-card border-border text-foreground text-xs" rows={2} placeholder="What is being monitored and why..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Monitor Category</Label>
                <Select value={createForm.monitorId || "none"} onValueChange={v => setCreateForm(f => ({ ...f, monitorId: v === "none" ? "" : v }))}>
                  <SelectTrigger className="bg-card border-border text-foreground text-sm h-8"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    <SelectItem value="none">None</SelectItem>
                    {MONITOR_OPTIONS.map(m => <SelectItem key={m.id} value={m.id}>{m.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Cadence</Label>
                <Select value={createForm.cadence} onValueChange={(v: any) => setCreateForm(f => ({ ...f, cadence: v }))}>
                  <SelectTrigger className="bg-card border-border text-foreground text-sm h-8"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {["continuous", "daily", "weekly", "monthly"].map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Priority</Label>
                <Select value={createForm.priority} onValueChange={(v: any) => setCreateForm(f => ({ ...f, priority: v }))}>
                  <SelectTrigger className="bg-card border-border text-foreground text-sm h-8"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {["low", "medium", "high", "critical"].map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Region</Label>
                <Input value={createForm.region} onChange={e => setCreateForm(f => ({ ...f, region: e.target.value }))}
                  className="bg-card border-border text-foreground text-sm" placeholder="EMEA / APAC / AMER" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Requester Name</Label>
                <Input value={createForm.requesterName} onChange={e => setCreateForm(f => ({ ...f, requesterName: e.target.value }))}
                  className="bg-card border-border text-foreground text-sm" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Requester Email</Label>
                <Input value={createForm.requesterEmail} onChange={e => setCreateForm(f => ({ ...f, requesterEmail: e.target.value }))}
                  className="bg-card border-border text-foreground text-sm" />
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Assigned Analyst</Label>
              <Input value={createForm.assignedAnalystName} onChange={e => setCreateForm(f => ({ ...f, assignedAnalystName: e.target.value }))}
                className="bg-card border-border text-foreground text-sm" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Linked Case Reference</Label>
              <Input value={createForm.linkedCaseRef} onChange={e => setCreateForm(f => ({ ...f, linkedCaseRef: e.target.value }))}
                className="bg-card border-border text-foreground text-sm" placeholder="e.g. CASE-2024-0042" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Keywords (comma-separated)</Label>
              <Input value={createForm.keywords} onChange={e => setCreateForm(f => ({ ...f, keywords: e.target.value }))}
                className="bg-card border-border text-foreground text-sm" placeholder="keyword1, keyword2, ..." />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Notes</Label>
              <Textarea value={createForm.notes} onChange={e => setCreateForm(f => ({ ...f, notes: e.target.value }))}
                className="bg-card border-border text-foreground text-xs" rows={2} />
            </div>
            <div className="flex gap-2 pt-2">
              <Button size="sm" variant="ghost" onClick={() => setShowCreate(false)} className="flex-1 text-muted-foreground">Cancel</Button>
              <Button size="sm" disabled={!createForm.name.trim() || createMut.isPending}
                onClick={() => createMut.mutate(createForm)}
                className="flex-1 bg-blue-700 hover:bg-blue-600 text-foreground">
                {createMut.isPending ? "Creating..." : "Create Group"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
