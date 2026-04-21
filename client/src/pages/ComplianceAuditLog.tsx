import React, { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Shield, ShieldAlert, FileCheck, FileText, Clock,
  Search, Download, ChevronLeft, ChevronRight, Filter,
  AlertTriangle, CheckCircle2, Info, XCircle, Loader2,
  CalendarDays, Settings, Archive, RotateCcw, ExternalLink,
  Mail, Trash2, Eye, Calendar, Webhook, FileBarChart2,
  Plus, ToggleLeft, ToggleRight, Send, History, Pencil, RefreshCw,
} from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import { STALE_STANDARD } from "../lib/queryConfig";

const EVENT_TYPE_CONFIG = {
  integrity_check: {
    label: "Integrity Check",
    icon: <Shield size={16} />,
    color: "bg-blue-500/10 text-blue-400 border-blue-500/30",
    dotColor: "bg-blue-500",
  },
  sla_breach: {
    label: "SLA Breach",
    icon: <ShieldAlert size={16} />,
    color: "bg-red-500/10 text-red-400 border-red-500/30",
    dotColor: "bg-red-500",
  },
  dpia_approval: {
    label: "DPIA Approval",
    icon: <FileCheck size={16} />,
    color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
    dotColor: "bg-emerald-500",
  },
  template_change: {
    label: "Template Change",
    icon: <FileText size={16} />,
    color: "bg-amber-500/10 text-amber-400 border-amber-500/30",
    dotColor: "bg-amber-500",
  },
} as const;

const SEVERITY_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  critical: { label: "Critical", color: "bg-red-600 text-white", icon: <XCircle size={14} /> },
  high: { label: "High", color: "bg-orange-500 text-white", icon: <AlertTriangle size={14} /> },
  medium: { label: "Medium", color: "bg-yellow-500 text-black", icon: <AlertTriangle size={14} /> },
  low: { label: "Low", color: "bg-blue-500 text-white", icon: <Info size={14} /> },
  info: { label: "Info", color: "bg-slate-500 text-white", icon: <CheckCircle2 size={14} /> },
};

type EventType = "integrity_check" | "sla_breach" | "dpia_approval" | "template_change";
type TabType = "live" | "archive" | "settings" | "webhooks" | "scorecard";

export default function ComplianceAuditLog() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin" || user?.role === "manager";

  // Tab state
  const [activeTab, setActiveTab] = useState<TabType>("live");

  // Live log filters
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [selectedTypes, setSelectedTypes] = useState<EventType[]>([]);
  const [selectedSeverity, setSelectedSeverity] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);

  // Detail drawer
  const [detailEvent, setDetailEvent] = useState<any | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  // Archive filters
  const [archiveSearch, setArchiveSearch] = useState("");
  const [archiveActiveSearch, setArchiveActiveSearch] = useState("");
  const [archivePage, setArchivePage] = useState(1);

  // Digest config
  const [digestEnabled, setDigestEnabled] = useState(false);
  const [digestFrequency, setDigestFrequency] = useState<"daily" | "weekly">("weekly");

  // Retention config
  const [retentionEnabled, setRetentionEnabled] = useState(false);
  const [retentionDays, setRetentionDays] = useState(90);
  const [autoArchive, setAutoArchive] = useState(true);

  // Queries
  const queryInput = useMemo(() => ({
    eventTypes: selectedTypes.length > 0 ? selectedTypes : undefined,
    severity: selectedSeverity as any,
    search: activeSearch,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    page,
    pageSize,
  }), [selectedTypes, selectedSeverity, activeSearch, dateFrom, dateTo, page, pageSize]);

  const auditLogQuery = trpc.aiTimeline.getComplianceAuditLog.useQuery(queryInput, { staleTime: STALE_STANDARD });

  const archiveInput = useMemo(() => ({
    search: archiveActiveSearch,
    page: archivePage,
    pageSize: 25,
  }), [archiveActiveSearch, archivePage]);

  const archiveQuery = trpc.aiTimeline.getArchivedAuditLog.useQuery(archiveInput, { staleTime: STALE_STANDARD, enabled: activeTab === "archive", });

  const digestConfigQuery = trpc.aiTimeline.getDigestConfig.useQuery(undefined, { staleTime: STALE_STANDARD, enabled: activeTab === "settings", });
  const retentionConfigQuery = trpc.aiTimeline.getRetentionConfig.useQuery(undefined, { staleTime: STALE_STANDARD, enabled: activeTab === "settings", });

  const detailQuery = trpc.aiTimeline.getAuditEventDetail.useQuery(
    { eventId: detailEvent?.id ?? "", eventType: detailEvent?.eventType ?? "integrity_check" }, { staleTime: STALE_STANDARD, enabled: !!detailEvent && showDetail });

  // Mutations
  const saveDigest = trpc.aiTimeline.saveDigestConfig.useMutation({
    onSuccess: () => { toast.success("Digest settings saved"); digestConfigQuery.refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const saveRetention = trpc.aiTimeline.saveRetentionConfig.useMutation({
    onSuccess: () => { toast.success("Retention settings saved"); retentionConfigQuery.refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const restoreArchived = trpc.aiTimeline.restoreArchivedEvent.useMutation({
    onSuccess: () => { toast.success("Event restored from archive"); archiveQuery.refetch(); },
    onError: (e) => toast.error(e.message),
  });

  // Load settings into state when data arrives
  const digestData = digestConfigQuery.data;
  const retentionData = retentionConfigQuery.data;

  const toggleType = (type: EventType) => {
    setSelectedTypes(prev =>
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
    setPage(1);
  };

  const handleSearch = () => { setActiveSearch(searchQuery); setPage(1); };

  const clearFilters = () => {
    setSelectedTypes([]);
    setSelectedSeverity("all");
    setSearchQuery("");
    setActiveSearch("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };

  const exportCsv = () => {
    if (!auditLogQuery.data) return;
    const events = auditLogQuery.data.events;
    const headers = ["Timestamp", "Event Type", "Severity", "Title", "Description", "Actor"];
    const rows = events.map((e: any) => [
      new Date(e.timestamp).toLocaleString(),
      EVENT_TYPE_CONFIG[e.eventType as EventType]?.label ?? e.eventType,
      e.severity,
      e.title,
      `"${(e.description ?? "").replace(/"/g, '""')}"`,
      e.actor,
    ]);
    const csv = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `compliance-audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${events.length} events exported as CSV`);
  };

  const openDetail = (event: any) => {
    setDetailEvent(event);
    setShowDetail(true);
  };

  const data = auditLogQuery.data;
  const stats = data?.stats;
  const hasActiveFilters = selectedTypes.length > 0 || selectedSeverity !== "all" || activeSearch || dateFrom || dateTo;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <div className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-500/10">
                <Shield className="text-emerald-400" size={24} />
              </div>
              <div>
                <h1 className="text-xl font-bold">Compliance Audit Log</h1>
                <p className="text-sm text-muted-foreground">
                  Unified timeline of all compliance events
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/compliance-calendar">
                <Button variant="outline" size="sm" className="gap-1.5">
                  <Calendar size={14} /> Calendar
                </Button>
              </Link>
              {activeTab === "live" && (
                <Button variant="outline" size="sm" onClick={exportCsv} disabled={!data?.events.length}>
                  <Download size={14} className="mr-1" /> Export CSV
                </Button>
              )}
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 mt-4">
            {([
              { key: "live" as TabType, label: "Live Log", icon: <Shield size={14} /> },
              { key: "archive" as TabType, label: "Archive", icon: <Archive size={14} /> },
              { key: "settings" as TabType, label: "Settings", icon: <Settings size={14} /> },
              { key: "webhooks" as TabType, label: "Webhooks", icon: <Webhook size={14} /> },
              { key: "scorecard" as TabType, label: "Scorecard", icon: <FileBarChart2 size={14} /> },
            ]).map(tab => (
              <Button
                key={tab.key}
                variant={activeTab === tab.key ? "default" : "ghost"}
                size="sm"
                className="gap-1.5"
                onClick={() => setActiveTab(tab.key)}
              >
                {tab.icon} {tab.label}
              </Button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* ═══════════════════════════ LIVE LOG TAB ═══════════════════════════ */}
        {activeTab === "live" && (
          <>
            {/* Summary Stats */}
            {stats && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {(Object.keys(EVENT_TYPE_CONFIG) as EventType[]).map(type => {
                  const cfg = EVENT_TYPE_CONFIG[type];
                  const count = stats.byType[type] ?? 0;
                  return (
                    <Card
                      key={type}
                      className={`cursor-pointer transition-all ${selectedTypes.includes(type) ? "ring-2 ring-emerald-500" : "hover:ring-1 hover:ring-border"}`}
                      onClick={() => toggleType(type)}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className={`p-1.5 rounded ${cfg.color}`}>{cfg.icon}</div>
                            <span className="text-sm font-medium">{cfg.label}</span>
                          </div>
                          <span className="text-2xl font-bold">{count}</span>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}

            {/* Filters */}
            <Card>
              <CardContent className="p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 flex-1 min-w-[250px]">
                    <div className="relative flex-1">
                      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        placeholder="Search events..."
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        onKeyDown={e => e.key === "Enter" && handleSearch()}
                        className="pl-9 h-9"
                      />
                    </div>
                    <Button size="sm" onClick={handleSearch} className="h-9">
                      <Search size={14} />
                    </Button>
                  </div>
                  <div className="flex items-center gap-1">
                    <Filter size={14} className="text-muted-foreground mr-1" />
                    {["all", "critical", "high", "medium", "low", "info"].map(sev => (
                      <Button
                        key={sev}
                        variant={selectedSeverity === sev ? "default" : "outline"}
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => { setSelectedSeverity(sev); setPage(1); }}
                      >
                        {sev === "all" ? "All" : sev.charAt(0).toUpperCase() + sev.slice(1)}
                      </Button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <CalendarDays size={14} className="text-muted-foreground" />
                    <Input type="date" value={dateFrom} onChange={e => { setDateFrom(e.target.value); setPage(1); }} className="h-9 w-36 text-xs" />
                    <span className="text-muted-foreground text-xs">to</span>
                    <Input type="date" value={dateTo} onChange={e => { setDateTo(e.target.value); setPage(1); }} className="h-9 w-36 text-xs" />
                  </div>
                  {hasActiveFilters && (
                    <Button variant="ghost" size="sm" onClick={clearFilters} className="h-7 text-xs text-muted-foreground">
                      Clear filters
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Loading */}
            {auditLogQuery.isLoading && (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="animate-spin text-muted-foreground" size={32} />
              </div>
            )}

            {/* Timeline */}
            {data && (
              <>
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>
                    Showing {((data.pagination.page - 1) * data.pagination.pageSize) + 1}–
                    {Math.min(data.pagination.page * data.pagination.pageSize, data.pagination.total)} of {data.pagination.total} events
                  </span>
                </div>

                <div className="space-y-1">
                  {data.events.length === 0 ? (
                    <Card>
                      <CardContent className="p-8 text-center text-muted-foreground">
                        <Shield size={40} className="mx-auto mb-3 opacity-30" />
                        <p className="font-medium">No events found</p>
                        <p className="text-sm mt-1">Try adjusting your filters or date range.</p>
                      </CardContent>
                    </Card>
                  ) : (
                    data.events.map((event: any, idx: number) => {
                      const typeCfg = EVENT_TYPE_CONFIG[event.eventType as EventType];
                      const sevCfg = SEVERITY_CONFIG[event.severity] ?? SEVERITY_CONFIG.info;
                      const ts = new Date(event.timestamp);
                      const isLast = idx === data.events.length - 1;

                      return (
                        <div key={event.id} className="flex gap-4">
                          <div className="flex flex-col items-center pt-2">
                            <div className={`w-3 h-3 rounded-full ${typeCfg?.dotColor ?? "bg-gray-500"} ring-2 ring-background`} />
                            {!isLast && <div className="w-px flex-1 bg-border mt-1" />}
                          </div>

                          <Card
                            className="flex-1 mb-2 hover:ring-1 hover:ring-border transition-all cursor-pointer"
                            onClick={() => openDetail(event)}
                          >
                            <CardContent className="p-4">
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap mb-1">
                                    <Badge variant="outline" className={`text-xs ${typeCfg?.color ?? ""}`}>
                                      {typeCfg?.icon}
                                      <span className="ml-1">{typeCfg?.label ?? event.eventType}</span>
                                    </Badge>
                                    <Badge className={`text-xs ${sevCfg.color}`}>
                                      {sevCfg.icon}
                                      <span className="ml-1">{sevCfg.label}</span>
                                    </Badge>
                                  </div>
                                  <h3 className="font-semibold text-sm mt-2">{event.title}</h3>
                                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                                    {event.description}
                                  </p>
                                </div>
                                <div className="text-right shrink-0">
                                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                    <Clock size={12} />
                                    <span>{ts.toLocaleDateString()}</span>
                                  </div>
                                  <div className="text-xs text-muted-foreground mt-0.5">
                                    {ts.toLocaleTimeString()}
                                  </div>
                                  <div className="text-xs text-muted-foreground mt-2 flex items-center gap-1 justify-end">
                                    <span className="font-medium">{event.actor}</span>
                                  </div>
                                  <Button variant="ghost" size="sm" className="mt-1 h-6 text-xs gap-1" onClick={(e) => { e.stopPropagation(); openDetail(event); }}>
                                    <Eye size={12} /> Details
                                  </Button>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        </div>
                      );
                    })
                  )}
                </div>

                {data.pagination.totalPages > 1 && (
                  <div className="flex items-center justify-center gap-3 pt-4">
                    <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                      <ChevronLeft size={14} className="mr-1" /> Previous
                    </Button>
                    <span className="text-sm text-muted-foreground">
                      Page {data.pagination.page} of {data.pagination.totalPages}
                    </span>
                    <Button variant="outline" size="sm" disabled={page >= data.pagination.totalPages} onClick={() => setPage(p => p + 1)}>
                      Next <ChevronRight size={14} className="ml-1" />
                    </Button>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* ═══════════════════════════ ARCHIVE TAB ═══════════════════════════ */}
        {activeTab === "archive" && (
          <>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Archive size={18} /> Archived Events
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Search archived events..."
                      value={archiveSearch}
                      onChange={e => setArchiveSearch(e.target.value)}
                      onKeyDown={e => { if (e.key === "Enter") { setArchiveActiveSearch(archiveSearch); setArchivePage(1); } }}
                      className="pl-9 h-9"
                    />
                  </div>
                  <Button size="sm" onClick={() => { setArchiveActiveSearch(archiveSearch); setArchivePage(1); }}>
                    <Search size={14} />
                  </Button>
                </div>

                {archiveQuery.isLoading && (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="animate-spin text-muted-foreground" size={24} />
                  </div>
                )}

                {archiveQuery.data && (
                  <>
                    {archiveQuery.data.events.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <Archive size={40} className="mx-auto mb-3 opacity-30" />
                        <p className="font-medium">No archived events</p>
                        <p className="text-sm mt-1">Events will appear here when retention policies archive them.</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {archiveQuery.data.events.map((event: any) => {
                          const typeCfg = EVENT_TYPE_CONFIG[event.eventType as EventType];
                          const sevCfg = SEVERITY_CONFIG[event.severity] ?? SEVERITY_CONFIG.info;
                          return (
                            <div key={event.id} className="flex items-center gap-3 p-3 rounded-lg border border-border bg-muted/30">
                              <div className={`p-1.5 rounded ${typeCfg?.color ?? "bg-gray-500/10 text-gray-400"}`}>
                                {typeCfg?.icon ?? <FileText size={16} />}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-sm truncate">{event.title}</span>
                                  <Badge className={`text-xs ${sevCfg.color}`}>{sevCfg.label}</Badge>
                                </div>
                                <p className="text-xs text-muted-foreground mt-0.5 truncate">{event.description}</p>
                                <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                                  <span>Archived: {new Date(event.archivedAt).toLocaleDateString()}</span>
                                  <span>By: {event.archivedBy}</span>
                                  <span>Original: {new Date(event.timestamp).toLocaleDateString()}</span>
                                </div>
                              </div>
                              {isAdmin && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="gap-1 shrink-0"
                                  onClick={() => restoreArchived.mutate({ archiveId: event.id })}
                                  disabled={restoreArchived.isPending}
                                >
                                  <RotateCcw size={12} /> Restore
                                </Button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {archiveQuery.data.pagination.totalPages > 1 && (
                      <div className="flex items-center justify-center gap-3 pt-4">
                        <Button variant="outline" size="sm" disabled={archivePage <= 1} onClick={() => setArchivePage(p => Math.max(1, p - 1))}>
                          <ChevronLeft size={14} className="mr-1" /> Previous
                        </Button>
                        <span className="text-sm text-muted-foreground">
                          Page {archiveQuery.data.pagination.page} of {archiveQuery.data.pagination.totalPages}
                        </span>
                        <Button variant="outline" size="sm" disabled={archivePage >= archiveQuery.data.pagination.totalPages} onClick={() => setArchivePage(p => p + 1)}>
                          Next <ChevronRight size={14} className="ml-1" />
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </>
        )}

        {/* ═══════════════════════════ SETTINGS TAB ═══════════════════════════ */}
        {activeTab === "settings" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Digest Config */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Mail size={18} /> Compliance Digest
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Receive scheduled compliance summaries with breach counts, integrity check results, and DPIA review status.
                </p>

                <div className="flex items-center justify-between">
                  <Label htmlFor="digest-enabled">Enable Digest</Label>
                  <Switch
                    id="digest-enabled"
                    checked={digestEnabled}
                    onCheckedChange={setDigestEnabled}
                    disabled={!isAdmin}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Frequency</Label>
                  <div className="flex gap-2">
                    {(["daily", "weekly"] as const).map(freq => (
                      <Button
                        key={freq}
                        variant={digestFrequency === freq ? "default" : "outline"}
                        size="sm"
                        onClick={() => setDigestFrequency(freq)}
                        disabled={!isAdmin}
                      >
                        {freq.charAt(0).toUpperCase() + freq.slice(1)}
                      </Button>
                    ))}
                  </div>
                </div>

                {digestData?.lastSentAt && (
                  <div className="text-xs text-muted-foreground">
                    Last sent: {new Date(digestData.lastSentAt).toLocaleString()}
                  </div>
                )}

                {isAdmin && (
                  <Button
                    className="w-full"
                    onClick={() => saveDigest.mutate({ enabled: digestEnabled, frequency: digestFrequency })}
                    disabled={saveDigest.isPending}
                  >
                    {saveDigest.isPending ? <Loader2 size={14} className="animate-spin mr-2" /> : null}
                    Save Digest Settings
                  </Button>
                )}

                {!isAdmin && (
                  <div className="text-xs text-amber-500 bg-amber-500/10 p-2 rounded">
                    Admin access required to modify digest settings.
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Retention Config */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Archive size={18} /> Retention Policy
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Automatically archive audit events older than the retention window. Archived events remain accessible in the Archive tab.
                </p>

                <div className="flex items-center justify-between">
                  <Label htmlFor="retention-enabled">Enable Auto-Archival</Label>
                  <Switch
                    id="retention-enabled"
                    checked={retentionEnabled}
                    onCheckedChange={setRetentionEnabled}
                    disabled={!isAdmin}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Retention Period (days)</Label>
                  <Input
                    type="number"
                    min={7}
                    max={3650}
                    value={retentionDays}
                    onChange={e => setRetentionDays(Number(e.target.value))}
                    disabled={!isAdmin}
                    className="w-32"
                  />
                  <p className="text-xs text-muted-foreground">
                    Events older than {retentionDays} days will be moved to the archive.
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <Label htmlFor="auto-archive">Auto-Archive on Retention</Label>
                  <Switch
                    id="auto-archive"
                    checked={autoArchive}
                    onCheckedChange={setAutoArchive}
                    disabled={!isAdmin}
                  />
                </div>

                {retentionData?.lastRunAt && (
                  <div className="text-xs text-muted-foreground">
                    Last run: {new Date(retentionData.lastRunAt).toLocaleString()}
                  </div>
                )}

                {isAdmin && (
                  <Button
                    className="w-full"
                    onClick={() => saveRetention.mutate({ enabled: retentionEnabled, retentionDays, autoArchive })}
                    disabled={saveRetention.isPending}
                  >
                    {saveRetention.isPending ? <Loader2 size={14} className="animate-spin mr-2" /> : null}
                    Save Retention Policy
                  </Button>
                )}

                {!isAdmin && (
                  <div className="text-xs text-amber-500 bg-amber-500/10 p-2 rounded">
                    Admin access required to modify retention settings.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* ═══════════════════════════ WEBHOOKS TAB ═══════════════════════════ */}
        {activeTab === "webhooks" && <WebhookManagementPanel isAdmin={isAdmin} />}

        {/* ═══════════════════════════ SCORECARD TAB ═══════════════════════════ */}
        {activeTab === "scorecard" && <ComplianceScorecardPanel />}
      </div>

      {/* ═══════════════════════════ DETAIL DRAWER ═══════════════════════════ */}
      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye size={18} /> Event Details
            </DialogTitle>
          </DialogHeader>

          {detailEvent && (
            <div className="space-y-4">
              {/* Event header */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  {(() => {
                    const typeCfg = EVENT_TYPE_CONFIG[detailEvent.eventType as EventType];
                    const sevCfg = SEVERITY_CONFIG[detailEvent.severity] ?? SEVERITY_CONFIG.info;
                    return (
                      <>
                        <Badge variant="outline" className={`text-xs ${typeCfg?.color ?? ""}`}>
                          {typeCfg?.icon}
                          <span className="ml-1">{typeCfg?.label ?? detailEvent.eventType}</span>
                        </Badge>
                        <Badge className={`text-xs ${sevCfg.color}`}>
                          {sevCfg.icon}
                          <span className="ml-1">{sevCfg.label}</span>
                        </Badge>
                      </>
                    );
                  })()}
                </div>
                <h3 className="font-bold text-lg">{detailEvent.title}</h3>
                <p className="text-sm text-muted-foreground">{detailEvent.description}</p>
              </div>

              {/* Metadata */}
              <div className="border-t border-border pt-3 space-y-2">
                <h4 className="text-sm font-semibold">Metadata</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-muted-foreground">Event ID:</span>
                    <span className="ml-2 font-mono text-xs">{detailEvent.id}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Actor:</span>
                    <span className="ml-2">{detailEvent.actor}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Timestamp:</span>
                    <span className="ml-2">{new Date(detailEvent.timestamp).toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Type:</span>
                    <span className="ml-2">{detailEvent.eventType}</span>
                  </div>
                </div>
              </div>

              {/* Full detail from backend */}
              {detailQuery.isLoading && (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="animate-spin text-muted-foreground" size={20} />
                </div>
              )}

              {detailQuery.data?.detail && (
                <div className="border-t border-border pt-3 space-y-2">
                  <h4 className="text-sm font-semibold">Full Record</h4>
                  <div className="bg-muted/50 rounded-lg p-3 max-h-48 overflow-auto">
                    <pre className="text-xs font-mono whitespace-pre-wrap break-all">
                      {JSON.stringify(detailQuery.data.detail, null, 2)}
                    </pre>
                  </div>
                </div>
              )}

              {/* Related items / navigation */}
              {detailQuery.data?.relatedItems && detailQuery.data.relatedItems.length > 0 && (
                <div className="border-t border-border pt-3 space-y-2">
                  <h4 className="text-sm font-semibold">Related Items</h4>
                  <div className="space-y-1">
                    {detailQuery.data.relatedItems.map((item: any, i: number) => (
                      <a
                        key={i}
                        href={item.path}
                        className="flex items-center gap-2 p-2 rounded hover:bg-muted/50 transition-colors text-sm"
                      >
                        <ExternalLink size={14} className="text-emerald-400 shrink-0" />
                        <span>{item.label}</span>
                        <Badge variant="outline" className="text-xs ml-auto">{item.type}</Badge>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Webhook Management Panel
// ═══════════════════════════════════════════════════════════════════════════

const WEBHOOK_EVENT_TYPES = [
  { value: "sla_breach", label: "SLA Breach", color: "text-red-400" },
  { value: "dpia_approval", label: "DPIA Approval", color: "text-emerald-400" },
  { value: "dpia_rejection", label: "DPIA Rejection", color: "text-orange-400" },
  { value: "integrity_tamper", label: "Integrity Tamper", color: "text-yellow-400" },
  { value: "escalation", label: "Escalation", color: "text-purple-400" },
  { value: "archival", label: "Archival", color: "text-slate-400" },
] as const;

function WebhookManagementPanel({ isAdmin }: { isAdmin: boolean }) {
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<string[]>(["sla_breach"]);
  const [deliveryWebhookId, setDeliveryWebhookId] = useState<number | null>(null);
  const [editPayloadId, setEditPayloadId] = useState<number | null>(null);
  const [payloadInclude, setPayloadInclude] = useState<string[]>([]);
  const [payloadExclude, setPayloadExclude] = useState<string[]>([]);
  const [payloadMode, setPayloadMode] = useState<"all" | "include" | "exclude">("all");
  // Alert threshold state
  const [editThresholdId, setEditThresholdId] = useState<number | null>(null);
  const [thresholdRate, setThresholdRate] = useState(20);
  const [thresholdWindow, setThresholdWindow] = useState(60);
  // Rate limit state
  const [editRateLimitId, setEditRateLimitId] = useState<number | null>(null);
  const [rateLimitMax, setRateLimitMax] = useState(60);
  // Payload template state
  const [editTemplateId, setEditTemplateId] = useState<number | null>(null);
  const [templateText, setTemplateText] = useState("");

  const webhooksQuery = trpc.aiTimeline.listComplianceWebhooks.useQuery(undefined, { staleTime: STALE_STANDARD });
  const deliveriesQuery = trpc.aiTimeline.getWebhookDeliveries.useQuery(
    { webhookId: deliveryWebhookId!, limit: 20 }, { staleTime: STALE_STANDARD, enabled: deliveryWebhookId !== null });

  const createWebhook = trpc.aiTimeline.createComplianceWebhook.useMutation({
    onSuccess: () => { toast.success("Webhook created"); webhooksQuery.refetch(); setShowCreate(false); resetForm(); },
    onError: (e) => toast.error(e.message),
  });
  const deleteWebhook = trpc.aiTimeline.deleteComplianceWebhook.useMutation({
    onSuccess: () => { toast.success("Webhook deleted"); webhooksQuery.refetch(); },
  });
  const toggleWebhook = trpc.aiTimeline.updateComplianceWebhook.useMutation({
    onSuccess: () => { toast.success("Webhook updated"); webhooksQuery.refetch(); },
  });
  const testWebhook = trpc.aiTimeline.testComplianceWebhook.useMutation({
    onSuccess: (data) => {
      if (data.success) toast.success(`Test delivered (HTTP ${data.httpStatus})`);
      else toast.error(`Test failed (HTTP ${data.httpStatus}): ${data.responseBody?.slice(0, 100)}`);
      if (deliveryWebhookId) deliveriesQuery.refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const resetForm = () => { setName(""); setUrl(""); setSecret(""); setSelectedEvents(["sla_breach"]); setPayloadMode("all"); setPayloadInclude([]); setPayloadExclude([]); };

  const PAYLOAD_FIELDS = [
    { key: "event_type", label: "Event Type", desc: "The compliance event type identifier" },
    { key: "severity", label: "Severity", desc: "Event severity level" },
    { key: "title", label: "Title", desc: "Human-readable event title" },
    { key: "description", label: "Description", desc: "Detailed event description" },
    { key: "metadata", label: "Metadata", desc: "Additional event context and data" },
    { key: "timestamp", label: "Timestamp", desc: "ISO 8601 event timestamp" },
    { key: "source", label: "Source", desc: "Event source identifier" },
  ];

  const buildPayloadConfig = () => {
    if (payloadMode === "include" && payloadInclude.length > 0) return { includeFields: payloadInclude };
    if (payloadMode === "exclude" && payloadExclude.length > 0) return { excludeFields: payloadExclude };
    return undefined;
  };

  const getPayloadPreview = () => {
    const full: Record<string, any> = {
      event_type: "sla_breach",
      severity: "high",
      title: "SLA Breach: John Doe",
      description: "Subject exceeded 72-hour SLA threshold",
      metadata: { subjectId: 42, hoursElapsed: 84 },
      timestamp: new Date().toISOString(),
      source: "triveracore-compliance",
    };
    if (payloadMode === "include" && payloadInclude.length > 0) {
      const filtered: Record<string, any> = {};
      for (const f of payloadInclude) { if (f in full) filtered[f] = full[f]; }
      return filtered;
    }
    if (payloadMode === "exclude" && payloadExclude.length > 0) {
      const filtered = { ...full };
      for (const f of payloadExclude) delete filtered[f];
      return filtered;
    }
    return full;
  };

  const updatePayloadConfig = trpc.aiTimeline.updateComplianceWebhook.useMutation({
    onSuccess: () => { toast.success("Payload config updated"); webhooksQuery.refetch(); setEditPayloadId(null); },
    onError: (e) => toast.error(e.message),
  });

  const updateAlertThreshold = trpc.aiTimeline.updateWebhookAlertThreshold.useMutation({
    onSuccess: () => { toast.success("Alert threshold updated"); webhooksQuery.refetch(); setEditThresholdId(null); },
    onError: (e) => toast.error(e.message),
  });

  const updateRateLimit = trpc.aiTimeline.updateWebhookRateLimit.useMutation({
    onSuccess: () => { toast.success("Rate limit updated"); webhooksQuery.refetch(); setEditRateLimitId(null); },
    onError: (e) => toast.error(e.message),
  });

  const updatePayloadTemplate = trpc.aiTimeline.updateWebhookPayloadTemplate.useMutation({
    onSuccess: () => { toast.success("Payload template updated"); webhooksQuery.refetch(); setEditTemplateId(null); },
    onError: (e) => toast.error(e.message),
  });

  const previewTemplate = trpc.aiTimeline.previewWebhookPayloadTemplate.useMutation();

  const alertHistoryQuery = trpc.aiTimeline.getWebhookAlertHistory.useQuery(
    { limit: 20 }, { staleTime: STALE_STANDARD, enabled: false });

  const toggleEvent = (ev: string) => {
    setSelectedEvents(prev => prev.includes(ev) ? prev.filter(e => e !== ev) : [...prev, ev]);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Webhook size={20} className="text-indigo-400" /> Compliance Webhooks
          </h2>
          <p className="text-sm text-muted-foreground">Subscribe external SIEM/SOAR systems to real-time compliance events</p>
        </div>
        {isAdmin && (
          <Button size="sm" onClick={() => setShowCreate(true)} className="gap-1.5">
            <Plus size={14} /> Add Webhook
          </Button>
        )}
      </div>

      {!isAdmin && (
        <div className="text-xs text-amber-500 bg-amber-500/10 p-3 rounded-lg">
          Admin access required to manage webhooks.
        </div>
      )}

      {/* Webhook List */}
      {webhooksQuery.isLoading ? (
        <div className="flex justify-center py-8"><Loader2 className="animate-spin text-muted-foreground" size={24} /></div>
      ) : (
        <div className="space-y-3">
          {(webhooksQuery.data || []).length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Webhook size={32} className="mx-auto mb-2 opacity-40" />
              <p className="text-sm">No webhooks configured</p>
              <p className="text-xs">Add a webhook to receive real-time compliance event notifications</p>
            </div>
          ) : (
            (webhooksQuery.data || []).map((wh: any) => (
              <Card key={wh.id} className={`transition-all ${!wh.enabled ? "opacity-60" : ""}`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-medium text-sm truncate">{wh.name}</h3>
                        <Badge variant={wh.enabled ? "default" : "secondary"} className="text-[10px]">
                          {wh.enabled ? "Active" : "Disabled"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground font-mono truncate">{wh.url}</p>
                      <div className="flex flex-wrap gap-1 mt-2">
                        {(wh.eventTypes || []).map((et: string) => {
                          const cfg = WEBHOOK_EVENT_TYPES.find(e => e.value === et);
                          return (
                            <Badge key={et} variant="outline" className={`text-[10px] ${cfg?.color || ""}`}>
                              {cfg?.label || et}
                            </Badge>
                          );
                        })}
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-1">
                        Created: {new Date(wh.createdAt).toLocaleString()}
                        {wh.secret ? " \u2022 HMAC signed" : ""}
                        {wh.payloadConfig ? " \u2022 Custom payload" : ""}
                        {wh.alertThreshold ? ` \u2022 Alert at ${typeof wh.alertThreshold === "string" ? JSON.parse(wh.alertThreshold).failureRatePercent : wh.alertThreshold?.failureRatePercent}% fail` : ""}
                        {wh.rateLimit ? ` \u2022 Rate: ${typeof wh.rateLimit === "string" ? JSON.parse(wh.rateLimit).maxPerMinute : wh.rateLimit?.maxPerMinute}/min` : ""}
                        {wh.payloadTemplate ? " \u2022 Custom template" : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeliveryWebhookId(deliveryWebhookId === wh.id ? null : wh.id)}
                        title="View deliveries"
                      >
                        <History size={14} />
                      </Button>
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            if (editThresholdId === wh.id) { setEditThresholdId(null); return; }
                            setEditThresholdId(wh.id);
                            const at = typeof wh.alertThreshold === "string" ? JSON.parse(wh.alertThreshold || "null") : wh.alertThreshold;
                            setThresholdRate(at?.failureRatePercent || 20);
                            setThresholdWindow(at?.windowMinutes || 60);
                          }}
                          title="Alert threshold"
                        >
                          <AlertTriangle size={14} className={editThresholdId === wh.id ? "text-amber-400" : ""} />
                        </Button>
                      )}
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            if (editRateLimitId === wh.id) { setEditRateLimitId(null); return; }
                            setEditRateLimitId(wh.id);
                            const rl = typeof wh.rateLimit === "string" ? JSON.parse(wh.rateLimit || "null") : wh.rateLimit;
                            setRateLimitMax(rl?.maxPerMinute || 60);
                          }}
                          title="Rate limit"
                        >
                          <Clock size={14} className={editRateLimitId === wh.id ? "text-blue-400" : ""} />
                        </Button>
                      )}
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            if (editTemplateId === wh.id) { setEditTemplateId(null); return; }
                            setEditTemplateId(wh.id);
                            setTemplateText(wh.payloadTemplate || "");
                          }}
                          title="Payload template"
                        >
                          <FileText size={14} className={editTemplateId === wh.id ? "text-emerald-400" : ""} />
                        </Button>
                      )}
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            if (editPayloadId === wh.id) { setEditPayloadId(null); return; }
                            setEditPayloadId(wh.id);
                            const cfg = wh.payloadConfig;
                            if (cfg?.includeFields?.length) { setPayloadMode("include"); setPayloadInclude(cfg.includeFields); setPayloadExclude([]); }
                            else if (cfg?.excludeFields?.length) { setPayloadMode("exclude"); setPayloadExclude(cfg.excludeFields); setPayloadInclude([]); }
                            else { setPayloadMode("all"); setPayloadInclude([]); setPayloadExclude([]); }
                          }}
                          title="Edit payload config"
                        >
                          <Pencil size={14} className={editPayloadId === wh.id ? "text-indigo-400" : ""} />
                        </Button>
                      )}
                      {isAdmin && (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => testWebhook.mutate({ id: wh.id })}
                            disabled={testWebhook.isPending}
                            title="Send test event"
                          >
                            {testWebhook.isPending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleWebhook.mutate({ id: wh.id, enabled: !wh.enabled })}
                            title={wh.enabled ? "Disable" : "Enable"}
                          >
                            {wh.enabled ? <ToggleRight size={14} className="text-emerald-400" /> : <ToggleLeft size={14} />}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => { if (confirm("Delete this webhook?")) deleteWebhook.mutate({ id: wh.id }); }}
                            title="Delete"
                          >
                            <Trash2 size={14} className="text-red-400" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Payload Config Editor */}
                  {editPayloadId === wh.id && (
                    <div className="mt-3 border-t border-border pt-3">
                      <h4 className="text-xs font-semibold mb-2 flex items-center gap-1">
                        <Pencil size={12} /> Payload Configuration
                      </h4>
                      <div className="flex gap-2 mb-2">
                        {(["all", "include", "exclude"] as const).map(m => (
                          <button
                            key={m}
                            onClick={() => setPayloadMode(m)}
                            className={`px-2 py-0.5 rounded text-[11px] border transition-colors capitalize ${
                              payloadMode === m ? "bg-indigo-600 border-indigo-500 text-white" : "bg-muted/30 border-border text-muted-foreground"
                            }`}
                          >
                            {m === "all" ? "All Fields" : m === "include" ? "Include Only" : "Exclude"}
                          </button>
                        ))}
                      </div>
                      {payloadMode !== "all" && (
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {PAYLOAD_FIELDS.map(f => {
                            const list = payloadMode === "include" ? payloadInclude : payloadExclude;
                            const setList = payloadMode === "include" ? setPayloadInclude : setPayloadExclude;
                            const active = list.includes(f.key);
                            return (
                              <button
                                key={f.key}
                                onClick={() => setList(prev => active ? prev.filter(x => x !== f.key) : [...prev, f.key])}
                                className={`px-2 py-0.5 rounded text-[10px] border transition-colors ${
                                  active ? "bg-indigo-600 border-indigo-500 text-white" : "bg-muted/30 border-border text-muted-foreground"
                                }`}
                                title={f.desc}
                              >
                                {f.label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <div className="bg-muted/20 rounded p-2 mb-2">
                        <p className="text-[10px] text-muted-foreground mb-1">Preview:</p>
                        <pre className="text-[10px] font-mono text-indigo-300 max-h-20 overflow-auto">{JSON.stringify(getPayloadPreview(), null, 2)}</pre>
                      </div>
                      <Button
                        size="sm"
                        className="text-xs"
                        onClick={() => updatePayloadConfig.mutate({ id: wh.id, payloadConfig: buildPayloadConfig() || null })}
                        disabled={updatePayloadConfig.isPending}
                      >
                        {updatePayloadConfig.isPending ? <Loader2 size={12} className="animate-spin mr-1" /> : null}
                        Save Payload Config
                      </Button>
                    </div>
                  )}

                  {/* Alert Threshold Editor */}
                  {editThresholdId === wh.id && (
                    <div className="mt-3 border-t border-border pt-3">
                      <h4 className="text-xs font-semibold mb-2 flex items-center gap-1">
                        <AlertTriangle size={12} /> Alert Threshold
                      </h4>
                      <div className="grid grid-cols-2 gap-3 mb-2">
                        <div>
                          <Label className="text-[11px]">Failure Rate %</Label>
                          <Input type="number" min={1} max={100} value={thresholdRate} onChange={e => setThresholdRate(Number(e.target.value))} className="mt-0.5 h-8 text-xs" />
                        </div>
                        <div>
                          <Label className="text-[11px]">Window (minutes)</Label>
                          <Input type="number" min={5} max={1440} value={thresholdWindow} onChange={e => setThresholdWindow(Number(e.target.value))} className="mt-0.5 h-8 text-xs" />
                        </div>
                      </div>
                      <p className="text-[10px] text-muted-foreground mb-2">Notify when failure rate exceeds {thresholdRate}% within {thresholdWindow} minutes</p>
                      <div className="flex gap-2">
                        <Button size="sm" className="text-xs" onClick={() => updateAlertThreshold.mutate({ webhookId: wh.id, alertThreshold: { failureRatePercent: thresholdRate, windowMinutes: thresholdWindow } })} disabled={updateAlertThreshold.isPending}>
                          {updateAlertThreshold.isPending ? <Loader2 size={12} className="animate-spin mr-1" /> : null} Save Threshold
                        </Button>
                        <Button size="sm" variant="outline" className="text-xs" onClick={() => updateAlertThreshold.mutate({ webhookId: wh.id, alertThreshold: null })} disabled={updateAlertThreshold.isPending}>
                          Remove
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Rate Limit Editor */}
                  {editRateLimitId === wh.id && (
                    <div className="mt-3 border-t border-border pt-3">
                      <h4 className="text-xs font-semibold mb-2 flex items-center gap-1">
                        <Clock size={12} /> Rate Limit
                      </h4>
                      <div className="mb-2">
                        <Label className="text-[11px]">Max Deliveries per Minute</Label>
                        <Input type="number" min={1} max={1000} value={rateLimitMax} onChange={e => setRateLimitMax(Number(e.target.value))} className="mt-0.5 h-8 text-xs w-32" />
                      </div>
                      <p className="text-[10px] text-muted-foreground mb-2">Excess deliveries are queued for the next cycle</p>
                      <div className="flex gap-2">
                        <Button size="sm" className="text-xs" onClick={() => updateRateLimit.mutate({ webhookId: wh.id, rateLimit: { maxPerMinute: rateLimitMax } })} disabled={updateRateLimit.isPending}>
                          {updateRateLimit.isPending ? <Loader2 size={12} className="animate-spin mr-1" /> : null} Save Rate Limit
                        </Button>
                        <Button size="sm" variant="outline" className="text-xs" onClick={() => updateRateLimit.mutate({ webhookId: wh.id, rateLimit: null })} disabled={updateRateLimit.isPending}>
                          Remove
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Payload Template Editor */}
                  {editTemplateId === wh.id && (
                    <div className="mt-3 border-t border-border pt-3">
                      <h4 className="text-xs font-semibold mb-2 flex items-center gap-1">
                        <FileText size={12} /> Payload Template
                      </h4>
                      <p className="text-[10px] text-muted-foreground mb-2">
                        Use Handlebars-style variables: {"{{event_type}}"}, {"{{severity}}"}, {"{{title}}"}, {"{{description}}"}, {"{{timestamp}}"}, {"{{source}}"}, {"{{metadata}}"}
                      </p>
                      <textarea
                        value={templateText}
                        onChange={e => setTemplateText(e.target.value)}
                        className="w-full h-24 bg-muted/30 border border-border rounded p-2 text-xs font-mono text-foreground resize-y"
                        placeholder='{"alert": "{{event_type}}", "level": "{{severity}}", "msg": "{{title}} - {{description}}"}'
                      />
                      {previewTemplate.data?.rendered && (
                        <div className="bg-muted/20 rounded p-2 mt-2">
                          <p className="text-[10px] text-muted-foreground mb-1">Preview:</p>
                          <pre className="text-[10px] font-mono text-indigo-300 max-h-20 overflow-auto">{previewTemplate.data.rendered}</pre>
                        </div>
                      )}
                      <div className="flex gap-2 mt-2">
                        <Button size="sm" variant="outline" className="text-xs" onClick={() => previewTemplate.mutate({ template: templateText })} disabled={previewTemplate.isPending || !templateText}>
                          {previewTemplate.isPending ? <Loader2 size={12} className="animate-spin mr-1" /> : <Eye size={12} className="mr-1" />} Preview
                        </Button>
                        <Button size="sm" className="text-xs" onClick={() => updatePayloadTemplate.mutate({ webhookId: wh.id, payloadTemplate: templateText || null })} disabled={updatePayloadTemplate.isPending}>
                          {updatePayloadTemplate.isPending ? <Loader2 size={12} className="animate-spin mr-1" /> : null} Save Template
                        </Button>
                        <Button size="sm" variant="outline" className="text-xs" onClick={() => updatePayloadTemplate.mutate({ webhookId: wh.id, payloadTemplate: null })} disabled={updatePayloadTemplate.isPending}>
                          Remove
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Delivery History */}
                  {deliveryWebhookId === wh.id && (
                    <div className="mt-3 border-t border-border pt-3">
                      <h4 className="text-xs font-semibold mb-2 flex items-center gap-1">
                        <History size={12} /> Recent Deliveries
                      </h4>
                      {deliveriesQuery.isLoading ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (deliveriesQuery.data || []).length === 0 ? (
                        <p className="text-xs text-muted-foreground">No deliveries yet</p>
                      ) : (
                        <div className="space-y-1 max-h-48 overflow-y-auto">
                          {(deliveriesQuery.data || []).map((d: any) => (
                            <div key={d.id} className="flex items-center gap-2 text-xs p-1.5 rounded bg-muted/30">
                              <span className={`w-2 h-2 rounded-full ${d.status === "delivered" ? "bg-emerald-500" : d.status === "rate_limited" ? "bg-amber-500" : "bg-red-500"}`} />
                              <span className="font-mono">{d.eventType}</span>
                              <span className="text-muted-foreground">HTTP {d.httpStatus || "N/A"}</span>
                              {d.status === "failed" && (
                                <RetryDeliveryButton deliveryId={d.id} onRetried={() => deliveriesQuery.refetch()} />
                              )}
                              <span className="ml-auto text-muted-foreground">{d.createdAt ? new Date(d.createdAt).toLocaleString() : ""}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Create Webhook Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus size={18} /> New Webhook Subscription
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name</Label>
              <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Splunk SOAR Integration" className="mt-1" />
            </div>
            <div>
              <Label>Endpoint URL</Label>
              <Input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://siem.example.com/webhook" className="mt-1 font-mono text-sm" />
            </div>
            <div>
              <Label>HMAC Secret (optional)</Label>
              <Input value={secret} onChange={e => setSecret(e.target.value)} placeholder="Leave blank for unsigned payloads" className="mt-1 font-mono text-sm" type="password" />
            </div>
            <div>
              <Label className="mb-2 block">Event Types</Label>
              <div className="flex flex-wrap gap-2">
                {WEBHOOK_EVENT_TYPES.map(et => (
                  <Button
                    key={et.value}
                    variant={selectedEvents.includes(et.value) ? "default" : "outline"}
                    size="sm"
                    className="text-xs"
                    onClick={() => toggleEvent(et.value)}
                  >
                    {et.label}
                  </Button>
                ))}
              </div>
            </div>
            <div>
              <Label className="mb-2 block">Payload Customization</Label>
              <div className="flex gap-2 mb-2">
                {(["all", "include", "exclude"] as const).map(m => (
                  <Button key={m} variant={payloadMode === m ? "default" : "outline"} size="sm" className="text-xs capitalize" onClick={() => setPayloadMode(m)}>
                    {m === "all" ? "All Fields" : m === "include" ? "Include Only" : "Exclude"}
                  </Button>
                ))}
              </div>
              {payloadMode !== "all" && (
                <div className="flex flex-wrap gap-1.5">
                  {PAYLOAD_FIELDS.map(f => {
                    const list = payloadMode === "include" ? payloadInclude : payloadExclude;
                    const setList = payloadMode === "include" ? setPayloadInclude : setPayloadExclude;
                    const active = list.includes(f.key);
                    return (
                      <button
                        key={f.key}
                        onClick={() => setList(prev => active ? prev.filter(x => x !== f.key) : [...prev, f.key])}
                        className={`px-2 py-0.5 rounded text-[11px] border transition-colors ${
                          active ? "bg-indigo-600 border-indigo-500 text-white" : "bg-muted/30 border-border text-muted-foreground hover:bg-muted/50"
                        }`}
                        title={f.desc}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              )}
              {payloadMode !== "all" && (
                <div className="mt-2 bg-muted/20 rounded p-2">
                  <p className="text-[10px] text-muted-foreground mb-1">Preview:</p>
                  <pre className="text-[10px] font-mono text-indigo-300 max-h-24 overflow-auto">{JSON.stringify(getPayloadPreview(), null, 2)}</pre>
                </div>
              )}
            </div>
            <Button
              className="w-full"
              onClick={() => createWebhook.mutate({ name, url, secret: secret || undefined, eventTypes: selectedEvents as any, payloadConfig: buildPayloadConfig() })}
              disabled={createWebhook.isPending || !name || !url || selectedEvents.length === 0}
            >
              {createWebhook.isPending ? <Loader2 size={14} className="animate-spin mr-2" /> : null}
              Create Webhook
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Compliance Scorecard Panel
// ═══════════════════════════════════════════════════════════════════════════

function ComplianceScorecardPanel() {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const scorecardQuery = trpc.aiTimeline.getComplianceScorecard.useQuery(
    { dateFrom: dateFrom || undefined, dateTo: dateTo || undefined }, { staleTime: STALE_STANDARD, enabled: true });

  const data = scorecardQuery.data;

  const exportPdf = async () => {
    if (!data) return;
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const w = doc.internal.pageSize.getWidth();
    const h = doc.internal.pageSize.getHeight();

    // Background
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, w, h, "F");

    // Header
    doc.setFontSize(22);
    doc.setTextColor(255, 255, 255);
    doc.text("Compliance Scorecard", 20, 25);
    doc.setFontSize(10);
    doc.setTextColor(148, 163, 184);
    doc.text(`Period: ${data.period.from} \u2014 ${data.period.to}`, 20, 33);
    doc.text(`Generated: ${new Date(data.generatedAt).toLocaleString()}`, 20, 39);

    // Overall Score
    const score = parseFloat(data.overallScore);
    const scoreColor = score >= 90 ? [34, 197, 94] : score >= 70 ? [250, 204, 21] : [239, 68, 68];
    doc.setFillColor(30, 41, 59);
    doc.roundedRect(20, 48, w - 40, 28, 4, 4, "F");
    doc.setFontSize(28);
    doc.setTextColor(scoreColor[0], scoreColor[1], scoreColor[2]);
    doc.text(`${data.overallScore}`, w / 2, 64, { align: "center" });
    doc.setFontSize(10);
    doc.setTextColor(148, 163, 184);
    doc.text("Overall Compliance Score (SLA 40% + DPIA 30% + Integrity 30%)", w / 2, 72, { align: "center" });

    // Three columns
    const colW = (w - 60) / 3;
    const colY = 85;

    // SLA Column
    doc.setFillColor(30, 41, 59);
    doc.roundedRect(20, colY, colW, 90, 3, 3, "F");
    doc.setFontSize(14);
    doc.setTextColor(96, 165, 250);
    doc.text("SLA Performance", 20 + colW / 2, colY + 12, { align: "center" });
    doc.setFontSize(9);
    doc.setTextColor(226, 232, 240);
    const slaLines = [
      `Compliance Rate: ${data.sla.complianceRate}`,
      `Total Alerts: ${data.sla.totalAlerts}`,
      `Breached: ${data.sla.breachedAlerts}`,
      `Acknowledged: ${data.sla.acknowledgedAlerts}`,
      `Escalated: ${data.sla.escalatedAlerts}`,
      `Critical: ${data.sla.bySeverity.critical}`,
      `High: ${data.sla.bySeverity.high}`,
      `Medium: ${data.sla.bySeverity.medium}`,
      `Low: ${data.sla.bySeverity.low}`,
    ];
    slaLines.forEach((line, i) => doc.text(line, 28, colY + 22 + i * 7));

    // DPIA Column
    const col2X = 20 + colW + 10;
    doc.setFillColor(30, 41, 59);
    doc.roundedRect(col2X, colY, colW, 90, 3, 3, "F");
    doc.setFontSize(14);
    doc.setTextColor(52, 211, 153);
    doc.text("DPIA Completion", col2X + colW / 2, colY + 12, { align: "center" });
    doc.setFontSize(9);
    doc.setTextColor(226, 232, 240);
    const dpiaLines = [
      `Completion Rate: ${data.dpia.completionRate}`,
      `Total DPIAs: ${data.dpia.total}`,
      `Approved: ${data.dpia.approved}`,
      `Rejected: ${data.dpia.rejected}`,
      `Pending: ${data.dpia.pending}`,
    ];
    dpiaLines.forEach((line, i) => doc.text(line, col2X + 8, colY + 22 + i * 7));

    // Integrity Column
    const col3X = col2X + colW + 10;
    doc.setFillColor(30, 41, 59);
    doc.roundedRect(col3X, colY, colW, 90, 3, 3, "F");
    doc.setFontSize(14);
    doc.setTextColor(250, 204, 21);
    doc.text("Evidence Integrity", col3X + colW / 2, colY + 12, { align: "center" });
    doc.setFontSize(9);
    doc.setTextColor(226, 232, 240);
    const intLines = [
      `Pass Rate: ${data.integrity.passRate}`,
      `Total Runs: ${data.integrity.totalRuns}`,
      `Items Checked: ${data.integrity.totalChecked}`,
      `Passed: ${data.integrity.totalPassed}`,
      `Failed: ${data.integrity.totalFailed}`,
      `Tampered Items: ${data.integrity.tamperedCount}`,
    ];
    intLines.forEach((line, i) => doc.text(line, col3X + 8, colY + 22 + i * 7));

    // Footer with report ID and timestamp
    const reportId = `RPT-${Date.now().toString(36).toUpperCase()}`;
    const genTime = new Date().toLocaleString();
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(`TriveraCore Compliance Scorecard \u2014 Confidential | Report ID: ${reportId} | Generated: ${genTime} | Page 1 of 1`, w / 2, h - 8, { align: "center" });

    // Watermark-style diagonal
    doc.setFontSize(50);
    doc.setTextColor(30, 41, 59);
    doc.text("COMPLIANCE", w / 2, h / 2, { align: "center", angle: 30 });

    doc.save(`compliance-scorecard-${new Date().toISOString().slice(0, 10)}-${reportId}.pdf`);
    toast.success("Scorecard PDF downloaded");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <FileBarChart2 size={20} className="text-amber-400" /> Compliance Scorecard
          </h2>
          <p className="text-sm text-muted-foreground">Executive summary of SLA, DPIA, and evidence integrity metrics</p>
        </div>
        <Button size="sm" onClick={exportPdf} disabled={!data || scorecardQuery.isLoading} className="gap-1.5">
          <Download size={14} /> Export PDF
        </Button>
      </div>

      {/* Date Range */}
      <div className="flex items-center gap-3">
        <div>
          <Label className="text-xs">From</Label>
          <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="w-40 mt-1" />
        </div>
        <div>
          <Label className="text-xs">To</Label>
          <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="w-40 mt-1" />
        </div>
        {(dateFrom || dateTo) && (
          <Button variant="ghost" size="sm" onClick={() => { setDateFrom(""); setDateTo(""); }} className="mt-5">
            Clear
          </Button>
        )}
      </div>

      {scorecardQuery.isLoading ? (
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <CardContent className="p-6 text-center animate-pulse">
              <div className="h-4 bg-muted rounded w-40 mx-auto mb-4" />
              <div className="h-12 bg-muted rounded w-24 mx-auto mb-3" />
              <div className="h-3 bg-muted/50 rounded w-56 mx-auto" />
            </CardContent>
          </Card>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-4">
                  <div className="h-4 bg-muted rounded w-28 mb-3" />
                  <div className="h-8 bg-muted rounded w-16 mb-2" />
                  <div className="space-y-2">
                    {[...Array(4)].map((_, j) => <div key={j} className="h-3 bg-muted/50 rounded w-full" />)}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : data ? (
        <>
          {/* Overall Score */}
          <Card className="overflow-hidden">
            <CardContent className="p-6 text-center">
              <p className="text-sm text-muted-foreground mb-2">Overall Compliance Score</p>
              <p className={`text-5xl font-bold ${
                parseFloat(data.overallScore) >= 90 ? "text-emerald-400" :
                parseFloat(data.overallScore) >= 70 ? "text-yellow-400" : "text-red-400"
              }`}>
                {data.overallScore}
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                Weighted: SLA 40% + DPIA 30% + Integrity 30%
              </p>
              <p className="text-xs text-muted-foreground">
                Period: {data.period.from} — {data.period.to}
              </p>
            </CardContent>
          </Card>

          {/* Three Metric Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* SLA */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <AlertTriangle size={16} className="text-blue-400" /> SLA Performance
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="text-3xl font-bold text-blue-400">{data.sla.complianceRate}</div>
                <div className="grid grid-cols-2 gap-1 text-xs">
                  <div className="flex justify-between"><span className="text-muted-foreground">Total Alerts</span><span>{data.sla.totalAlerts}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Breached</span><span className="text-red-400">{data.sla.breachedAlerts}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Acknowledged</span><span>{data.sla.acknowledgedAlerts}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Escalated</span><span className="text-orange-400">{data.sla.escalatedAlerts}</span></div>
                </div>
                <div className="border-t border-border pt-2 mt-2">
                  <p className="text-[10px] text-muted-foreground font-semibold mb-1">By Severity</p>
                  <div className="flex gap-2 text-[10px]">
                    <span className="text-red-400">Crit: {data.sla.bySeverity.critical}</span>
                    <span className="text-orange-400">High: {data.sla.bySeverity.high}</span>
                    <span className="text-yellow-400">Med: {data.sla.bySeverity.medium}</span>
                    <span className="text-slate-400">Low: {data.sla.bySeverity.low}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* DPIA */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Shield size={16} className="text-emerald-400" /> DPIA Completion
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="text-3xl font-bold text-emerald-400">{data.dpia.completionRate}</div>
                <div className="grid grid-cols-2 gap-1 text-xs">
                  <div className="flex justify-between"><span className="text-muted-foreground">Total</span><span>{data.dpia.total}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Approved</span><span className="text-emerald-400">{data.dpia.approved}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Rejected</span><span className="text-red-400">{data.dpia.rejected}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Pending</span><span className="text-amber-400">{data.dpia.pending}</span></div>
                </div>
              </CardContent>
            </Card>

            {/* Integrity */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-yellow-400" /> Evidence Integrity
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="text-3xl font-bold text-yellow-400">{data.integrity.passRate}</div>
                <div className="grid grid-cols-2 gap-1 text-xs">
                  <div className="flex justify-between"><span className="text-muted-foreground">Total Runs</span><span>{data.integrity.totalRuns}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Items Checked</span><span>{data.integrity.totalChecked}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Passed</span><span className="text-emerald-400">{data.integrity.totalPassed}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Failed</span><span className="text-red-400">{data.integrity.totalFailed}</span></div>
                </div>
                {data.integrity.tamperedCount > 0 && (
                  <div className="bg-red-500/10 text-red-400 text-xs p-2 rounded mt-2">
                    {data.integrity.tamperedCount} tampered items detected
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <p className="text-xs text-muted-foreground text-center">
            Generated: {new Date(data.generatedAt).toLocaleString()}
          </p>
        </>
      ) : null}
    </div>
  );
}


// ── Retry Delivery Button ──────────────────────────────────────────────────
function RetryDeliveryButton({ deliveryId, onRetried }: { deliveryId: number; onRetried: () => void }) {
  const retryMut = trpc.aiTimeline.retryWebhookDelivery.useMutation({
    onSuccess: (data) => {
      if (data.success) {
        toast.success(`Retry succeeded (HTTP ${data.httpStatus}, ${data.latencyMs}ms)`);
      } else {
        toast.error(`Retry failed (HTTP ${data.httpStatus || "timeout"})`);
      }
      onRetried();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <button
      onClick={(e) => { e.stopPropagation(); retryMut.mutate({ deliveryId }); }}
      disabled={retryMut.isPending}
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-amber-900/30 text-amber-400 hover:bg-amber-900/50 transition-colors disabled:opacity-50"
      title="Retry this failed delivery"
    >
      {retryMut.isPending ? (
        <Loader2 size={10} className="animate-spin" />
      ) : (
        <RefreshCw size={10} />
      )}
      Retry
    </button>
  );
}
