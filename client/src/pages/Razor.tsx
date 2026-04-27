import SopDownloadButton from "@/components/SopDownloadButton";
import { useState, useCallback } from "react";
import { useSSEMulti } from "@/hooks/useSSE";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Shield, AlertTriangle, Eye, Search, Bot, FileText,
  RefreshCw, MapPin, Globe, Target, Rss, Layers, Zap,
} from "lucide-react";
import { InfoTooltip, type TooltipDescriptor } from "@/components/InfoTooltip";

// ── Tooltip descriptions for RAZOR tabs ──
const RAZOR_TOOLTIPS: Record<string, TooltipDescriptor> = {
  central: {
    title: "Central Command",
    summary: "Real-time operational dashboard showing live threat feeds, severity breakdown, and key performance indicators.",
    details: "Aggregates all RAZOR OSINT entries into a single command view with severity distribution charts, 24-hour critical alert counts, active monitor status, and the latest intelligence entries. Includes quick-action buttons for escalation, case linking, and entry triage.",
  },
  monitors: {
    title: "Monitors",
    summary: "Configure and manage automated OSINT collection monitors for specific topics, regions, or threat actors.",
    details: "Each monitor defines a collection scope (keywords, regions, sources) and runs on a scheduled cadence. View per-monitor entry counts, last-run timestamps, health status, and drill into individual entries. Create, edit, pause, or delete monitors from this panel.",
  },
  map: {
    title: "Geo Map",
    summary: "Geospatial visualisation of all RAZOR entries plotted on an interactive map.",
    details: "Displays geo-located OSINT entries as severity-coloured pins on a Google Map. Filter by severity, time range, and monitor. Click pins for full entry details. Useful for identifying geographic clusters and regional threat patterns.",
  },
  search: {
    title: "Search Builder",
    summary: "Build advanced multi-criteria searches across the entire RAZOR intelligence database.",
    details: "Construct complex queries combining keywords, severity levels, date ranges, monitors, locations, and source types. Save frequently-used searches as templates. Results can be exported, escalated, or linked to cases in bulk.",
  },
  sentinel: {
    title: "RAZOR AI",
    summary: "AI-powered threat analysis assistant that interprets OSINT data and generates intelligence summaries.",
    details: "Ask natural-language questions about the threat landscape, request trend analysis, or generate briefing summaries. The AI has access to all RAZOR entries, monitor configurations, and escalation history to provide contextual, actionable intelligence.",
  },
  escalations: {
    title: "Escalations",
    summary: "Track and manage escalated OSINT entries that require immediate attention or action.",
    details: "Lists all entries that have been escalated — either manually by analysts or automatically by escalation rules. Shows escalation reason, assigned handler, linked case reference, and resolution status. Supports bulk acknowledgement and re-escalation.",
  },
  brief: {
    title: "Shift Brief",
    summary: "Generate and review shift handover briefings summarising the intelligence picture for incoming teams.",
    details: "Auto-generates a structured briefing covering new entries since last handover, active escalations, monitor health, and recommended actions. Supports manual editing, AI polish, PDF export, and Google Slides export for presentation.",
  },
  watchlist: {
    title: "Watchlist",
    summary: "Maintain a curated list of entities, keywords, or threat actors under active surveillance.",
    details: "Add individuals, organisations, IP addresses, domains, or keywords to the watchlist. The system automatically flags any new RAZOR entries matching watchlist items and can trigger notifications or auto-escalations.",
  },
  feeds: {
    title: "Feed Sources",
    summary: "View and manage the OSINT data sources feeding into the RAZOR intelligence engine.",
    details: "Lists all configured RSS feeds, API integrations, and scraping sources with health status, last-fetch timestamps, and entry counts. Add new sources, pause underperforming feeds, or adjust polling intervals.",
  },
  monitoring: {
    title: "Monitoring Groups",
    summary: "Organise monitored locations, assets, and personnel into logical groups for coordinated surveillance.",
    details: "Create groups of locations (offices, data centres, event venues) with assigned proximity alert radii. Link personnel and assets to groups for duty-of-care tracking. Groups feed into the Intel Hub map layers and proximity alert engine.",
  },
  autoescalation: {
    title: "Auto-Escalation Rules",
    summary: "Define automated rules that escalate OSINT entries based on severity, keywords, or geographic criteria.",
    details: "Configure rule conditions (e.g. severity ≥ High AND location within 50km of HQ) with actions (notify owner, create case, send email). Rules run in real-time against incoming entries. View rule hit counts, last-triggered timestamps, and enable/disable individual rules.",
  },
  worldmonitor: {
    title: "World Monitor",
    summary: "Global situational awareness panel showing country-level threat summaries and trending topics.",
    details: "Aggregates RAZOR intelligence by country and region, showing entry counts, severity distribution, and trending keywords. Provides a high-level overview of the global threat landscape with drill-down capability into individual countries.",
  },
};

// ── Extracted sub-components ─────────────────────────────────────────────────
import CentralCommand from "./razor/CentralCommand";
import { MonitorGrid, MonitorDetail } from "./razor/MonitorViews";
import GeoMapView from "./razor/GeoMapView";
import { SearchBuilder, RazorAI, ShiftBriefView, WatchlistView, EscalationsView } from "./razor/IntelligenceViews";
import { AddEntryDialog, FeedSourcesView } from "./razor/FeedViews";
import MonitoringGroupsView from "./razor/MonitoringGroupsView";
import EscalationRulesView from "./razor/EscalationRulesView";
import WorldMonitorPanel from "./razor/WorldMonitorPanel";
import { STALE_STANDARD } from "../lib/queryConfig";

// ── Types & Constants ────────────────────────────────────────────────────────
type View = "central" | "monitors" | "search" | "sentinel" | "escalations" | "brief" | "watchlist" | "map" | "feeds" | "monitoring" | "autoescalation" | "worldmonitor";

const REFRESH_OPTIONS = [
  { label: "Off", value: 0 },
  { label: "30s", value: 30000 },
  { label: "1 min", value: 60000 },
  { label: "2 min", value: 120000 },
  { label: "5 min", value: 300000 },
  { label: "10 min", value: 600000 },
];

// ── Main Component ───────────────────────────────────────────────────────────
export default function Razor() {
  const [activeView, setActiveView] = useState<View>("central");
  const [selectedMonitor, setSelectedMonitor] = useState<string | null>(null);
  const [refreshInterval, setRefreshInterval] = useState(300000);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());

  // Global escalate-to-requester state (shared by CentralCommand & MonitorDetail)
  const [globalEscalateEntry, setGlobalEscalateEntry] = useState<any | null>(null);
  const [globalEscalateMessage, setGlobalEscalateMessage] = useState('');
  const globalEscalateToRequesterMut = trpc.razor.escalateToRequester.useMutation();
  const globalUtils = trpc.useUtils();

  const { data: globalLinkedCaseInfo } = trpc.razor.getLinkedCase.useQuery(
    { entryId: globalEscalateEntry?.id ?? 0 }, { staleTime: STALE_STANDARD, enabled: !!globalEscalateEntry });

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
      toast.success('Escalated to requester/team', { description: `Notified ${result.requesterName}${result.caseRef !== 'N/A' ? ` — Case ${result.caseRef}` : ''}` });
      setGlobalEscalateEntry(null);
    } catch { toast.error('Failed to escalate'); }
  };

  // ── Data queries ───────────────────────────────────────────────────────────
  const { data: stats, refetch: refetchStats } = trpc.razor.getDashboardStats.useQuery(
    undefined, { staleTime: STALE_STANDARD, refetchInterval: refreshInterval > 0 ? refreshInterval : false });
  const { data: configs = [] } = trpc.razor.getMonitorConfigs.useQuery(undefined, { staleTime: STALE_STANDARD });
  const osintQuery = trpc.razor.getOsintFeed.useQuery(
    { limit: 100 }, { staleTime: STALE_STANDARD, refetchInterval: refreshInterval > 0 ? refreshInterval : false });
  const feed = osintQuery.data?.items ?? (Array.isArray(osintQuery.data) ? osintQuery.data as any[] : []);
  const refetchFeed = osintQuery.refetch;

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

  // ─── SSE live board: auto-refresh on escalations and case events ───
  const sseRefresh = useCallback(() => {
    utils.razor.getOsintFeed.invalidate();
    utils.razor.getDashboardStats.invalidate();
    utils.razor.getMonitorConfigs.invalidate();
    setLastRefreshed(new Date());
  }, [utils]);
  useSSEMulti({
    "razor:escalation": sseRefresh,
    "razor:created": sseRefresh,
    "case:created": sseRefresh,
    "case:statusChanged": sseRefresh,
  });

  // ── Navigation ─────────────────────────────────────────────────────────────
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
    { id: "autoescalation", label: "Auto-Escalation", icon: <Zap size={14} /> },
    { id: "worldmonitor", label: "World Monitor", icon: <Globe size={14} /> },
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
            <div key={item.id} className="flex items-center gap-0.5">
              <button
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
              {RAZOR_TOOLTIPS[item.id] && <InfoTooltip descriptor={RAZOR_TOOLTIPS[item.id]} />}
            </div>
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
        {activeView === "autoescalation" && <EscalationRulesView />}
        {activeView === "worldmonitor" && <WorldMonitorPanel />}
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
