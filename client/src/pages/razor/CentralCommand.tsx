import { useRegions } from "@/hooks/useRegions";
import { useState, useRef, useEffect, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import {
  AlertTriangle, List, Plus, RefreshCw, MapPin, Clock, ArrowUpRight,
  TrendingUp, Zap, Target, Radio, Send, Sparkles, BrainCircuit,
  Copy, CheckCheck, Shield, Layers
} from "lucide-react";
import { MapView } from "@/components/Map";
import { SEVERITY_COLORS, SEVERITY_DOT, REGION_COLORS, timeAgo } from "./constants";
import { Rss } from "lucide-react";
import { FeedCoverageHeatmapWidget } from "./FeedViews";
import { CyberReconPanel } from "./CyberReconPanel";
import { STALE_REALTIME } from "../../lib/queryConfig";

// ── Sub-components ──────────────────────────────────────────────────────────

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

/** Request Pipeline panel */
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

// ── Cyber Recon Quick-Launch ─────────────────────────────────────────────────
export { CyberReconPanel } from "./CyberReconPanel";

// ── Feed Coverage Heatmap Widget (imported) ──────────────────────────────────
export { FeedCoverageHeatmapWidget } from "./FeedViews";

// ── Main Component ──────────────────────────────────────────────────────────
export default function CentralCommand({ stats, feed, onRefresh, onEscalate }: {
  stats: any;
  feed: any[];
  onRefresh: () => void;
  onEscalate?: (entry: any) => void;
}) {
  const { regions: REGIONS } = useRegions();
  const classifyMut = trpc.razor.aiClassifyThreat.useMutation();
  const patternMut = trpc.razor.aiAnalysePatterns.useMutation();
  const escalationMut = trpc.razor.aiSuggestEscalation.useMutation();
  const [classifyResults, setClassifyResults] = useState<Record<number, any>>({});
  const [escalationResults, setEscalationResults] = useState<Record<number, any>>({});
  const [patternAnalysis, setPatternAnalysis] = useState<any>(null);
  const [patternLoading, setPatternLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  // ── AI Classification ──
  const [workspaceFilter, setWorkspaceFilter] = useState<string>("all");
  const batchClassifyMut = trpc.razor.batchClassify.useMutation();
  const classStatsQ = trpc.razor.classificationStats.useQuery(undefined, { staleTime: STALE_REALTIME, refetchInterval: 60000 });
  const reclassifyMut = trpc.razor.reclassifyEntry.useMutation();
  const WORKSPACE_OPTIONS = [
    { value: "all", label: "All Workspaces" },
    { value: "razor", label: "RAZOR Intel" },
    { value: "exec-protection", label: "Exec Protection" },
    { value: "financial-intelligence", label: "Financial Intel" },
    { value: "compliance", label: "Compliance" },
    { value: "cyber-security", label: "Cyber Security" },
    { value: "investigations", label: "Investigations" },
    { value: "operations", label: "Operations" },
  ];
  const filteredFeed = workspaceFilter === "all" ? feed : feed.filter((e: any) => e.ai_workspace === workspaceFilter || e.aiWorkspace === workspaceFilter);
  const handleBatchClassify = async () => {
    try {
      const result = await batchClassifyMut.mutateAsync({ limit: 50 });
      toast.success(`Classified ${result.classified} entries`, { description: result.errors > 0 ? `${result.errors} errors` : undefined });
      onRefresh();
      classStatsQ.refetch();
    } catch { toast.error("Batch classification failed"); }
  };
  const handleReclassify = async (entryId: number) => {
    try {
      const result = await reclassifyMut.mutateAsync({ entryId });
      toast.success(`Reclassified → ${result.workspace}`, { description: `${result.category} (${result.confidence}% confidence)` });
      onRefresh();
    } catch { toast.error("Reclassification failed"); }
  };
  // ── Multi-select & Bulk Import ──
  const [selectedEntryIds, setSelectedEntryIds] = useState<Set<number>>(new Set());
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string>("");
  const monGroupsQ = trpc.monitoringGroups.list.useQuery(undefined, { staleTime: STALE_REALTIME, enabled: bulkImportOpen });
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
  const handleEscalationSuggestion = async (entry: any) => {
    try {
      const result = await escalationMut.mutateAsync({ entryId: entry.id });
      setEscalationResults(prev => ({ ...prev, [entry.id]: result }));
      toast.success(result.shouldEscalate ? "Escalation recommended" : "No escalation needed");
    } catch { toast.error("Escalation assessment failed"); }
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
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between px-4 py-3 border-b border-border gap-2">
          <div className="flex items-center gap-2">
            <Radio size={14} className="text-green-400 animate-pulse" />
            <span className="text-sm font-semibold text-foreground">Live Intelligence Feed</span>
            <Badge className="bg-green-900 text-green-300 text-xs">LIVE</Badge>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Select value={workspaceFilter} onValueChange={setWorkspaceFilter}>
              <SelectTrigger className="h-7 text-xs w-[150px] bg-card border-border">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WORKSPACE_OPTIONS.map(o => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {classStatsQ.data && classStatsQ.data.unclassified > 0 && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs border-purple-700 text-purple-400 hover:bg-purple-900/20 bg-transparent"
                onClick={handleBatchClassify}
                disabled={batchClassifyMut.isPending}
              >
                {batchClassifyMut.isPending ? <RefreshCw size={11} className="animate-spin mr-1" /> : <BrainCircuit size={11} className="mr-1" />}
                Classify {classStatsQ.data.unclassified} Untagged
              </Button>
            )}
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
              {selectedEntryIds.size === filteredFeed.length && filteredFeed.length > 0 ? "Deselect All" : "Select All"}
            </Button>
            <Button variant="ghost" size="sm" onClick={onRefresh} className="text-muted-foreground hover:text-foreground h-7">
              <RefreshCw size={13} className="mr-1" /> Refresh
            </Button>
          </div>
        </div>
        <div className="divide-y divide-gray-800 max-h-[500px] overflow-y-auto">
          {filteredFeed.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">{workspaceFilter !== 'all' ? `No entries routed to ${workspaceFilter.replace(/-/g, ' ')} workspace.` : 'No intelligence entries yet.'}</div>
          ) : filteredFeed.map((entry: any) => (
            <div key={entry.id} className={`px-4 py-3 hover:bg-card/50 ${entry.dismissed ? 'opacity-40' : ''} ${selectedEntryIds.has(entry.id) ? 'bg-primary/5 border-l-2 border-l-primary' : ''}`}>
              <div className="flex flex-col sm:flex-row items-start justify-between gap-2 sm:gap-3">
                <div className="flex items-start gap-2.5 min-w-0 w-full sm:w-auto">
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
                    {/* AI Auto-Classification Indicators */}
                    {entry.ai_workspace && (
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="text-[9px] bg-blue-900/30 text-blue-300 px-1.5 py-0.5 rounded flex items-center gap-1">
                          <Target size={8} /> {entry.ai_workspace.replace(/-/g, ' ')}
                        </span>
                        {entry.ai_category && (
                          <span className="text-[9px] bg-purple-900/30 text-purple-300 px-1.5 py-0.5 rounded">
                            {entry.ai_category}
                          </span>
                        )}
                        {entry.ai_confidence != null && (
                          <span className={`text-[9px] px-1.5 py-0.5 rounded ${entry.ai_confidence >= 80 ? 'bg-green-900/30 text-green-300' : entry.ai_confidence >= 50 ? 'bg-yellow-900/30 text-yellow-300' : 'bg-gray-800 text-gray-400'}`}>
                            {entry.ai_confidence}% conf
                          </span>
                        )}
                        {Array.isArray(entry.ai_tags) && entry.ai_tags.slice(0, 3).map((tag: string, i: number) => (
                          <span key={i} className="text-[9px] bg-card text-muted-foreground px-1.5 py-0.5 rounded">#{tag}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex gap-1.5 flex-shrink-0 mt-2 sm:mt-1 flex-wrap pl-7 sm:pl-0">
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
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 text-[10px] text-amber-400 hover:bg-amber-900/20 px-1.5"
                    disabled={escalationMut.isPending && escalationMut.variables?.entryId === entry.id}
                    onClick={() => handleEscalationSuggestion(entry)}
                  >
                    {escalationMut.isPending && escalationMut.variables?.entryId === entry.id
                      ? <RefreshCw size={9} className="animate-spin mr-1" />
                      : <ArrowUpRight size={9} className="mr-1" />}
                    Escalation AI
                  </Button>
                </div>
              </div>
              {escalationResults[entry.id] && (
                <div className="mt-1 ml-4 rounded bg-amber-950/30 border border-amber-900/30 p-2">
                  <div className="flex items-center gap-2 flex-wrap text-[10px]">
                    <span className={`px-1.5 py-0.5 rounded font-semibold ${escalationResults[entry.id].shouldEscalate ? 'bg-red-900/40 text-red-300' : 'bg-green-900/40 text-green-300'}`}>
                      {escalationResults[entry.id].shouldEscalate ? 'ESCALATE' : 'NO ESCALATION'}
                    </span>
                    <span className="text-muted-foreground">Priority: {escalationResults[entry.id].priority}</span>
                    <span className="text-amber-300">→ {escalationResults[entry.id].escalateTo}</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1">{escalationResults[entry.id].reasoning}</p>
                  {escalationResults[entry.id].suggestedActions?.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {escalationResults[entry.id].suggestedActions.map((a: string, i: number) => (
                        <span key={i} className="text-[9px] bg-amber-900/20 text-amber-300 px-1.5 py-0.5 rounded">{a}</span>
                      ))}
                    </div>
                  )}
                </div>
              )}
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
