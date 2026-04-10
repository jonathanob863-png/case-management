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
  Mail, Trash2, Eye
} from "lucide-react";
import { toast } from "sonner";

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
type TabType = "live" | "archive" | "settings";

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

  const auditLogQuery = trpc.aiTimeline.getComplianceAuditLog.useQuery(queryInput);

  const archiveInput = useMemo(() => ({
    search: archiveActiveSearch,
    page: archivePage,
    pageSize: 25,
  }), [archiveActiveSearch, archivePage]);

  const archiveQuery = trpc.aiTimeline.getArchivedAuditLog.useQuery(archiveInput, {
    enabled: activeTab === "archive",
  });

  const digestConfigQuery = trpc.aiTimeline.getDigestConfig.useQuery(undefined, {
    enabled: activeTab === "settings",
  });
  const retentionConfigQuery = trpc.aiTimeline.getRetentionConfig.useQuery(undefined, {
    enabled: activeTab === "settings",
  });

  const detailQuery = trpc.aiTimeline.getAuditEventDetail.useQuery(
    { eventId: detailEvent?.id ?? "", eventType: detailEvent?.eventType ?? "integrity_check" },
    { enabled: !!detailEvent && showDetail }
  );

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
