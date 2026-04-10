import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Shield, ShieldAlert, FileCheck, FileText, Clock,
  Search, Download, ChevronLeft, ChevronRight, Filter,
  AlertTriangle, CheckCircle2, Info, XCircle, Loader2,
  CalendarDays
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

const SEVERITY_CONFIG = {
  critical: { label: "Critical", color: "bg-red-600 text-white", icon: <XCircle size={14} /> },
  high: { label: "High", color: "bg-orange-500 text-white", icon: <AlertTriangle size={14} /> },
  medium: { label: "Medium", color: "bg-yellow-500 text-black", icon: <AlertTriangle size={14} /> },
  low: { label: "Low", color: "bg-blue-500 text-white", icon: <Info size={14} /> },
  info: { label: "Info", color: "bg-slate-500 text-white", icon: <CheckCircle2 size={14} /> },
} as const;

type EventType = "integrity_check" | "sla_breach" | "dpia_approval" | "template_change";

export default function ComplianceAuditLog() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [selectedTypes, setSelectedTypes] = useState<EventType[]>([]);
  const [selectedSeverity, setSelectedSeverity] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);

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

  const toggleType = (type: EventType) => {
    setSelectedTypes(prev =>
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
    setPage(1);
  };

  const handleSearch = () => {
    setActiveSearch(searchQuery);
    setPage(1);
  };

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
    const rows = events.map(e => [
      new Date(e.timestamp).toLocaleString(),
      EVENT_TYPE_CONFIG[e.eventType]?.label ?? e.eventType,
      e.severity,
      e.title,
      `"${e.description.replace(/"/g, '""')}"`,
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
              <Button variant="outline" size="sm" onClick={exportCsv} disabled={!data?.events.length}>
                <Download size={14} className="mr-1" /> Export CSV
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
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
              {/* Search */}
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

              {/* Severity */}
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

              {/* Date Range */}
              <div className="flex items-center gap-2">
                <CalendarDays size={14} className="text-muted-foreground" />
                <Input
                  type="date"
                  value={dateFrom}
                  onChange={e => { setDateFrom(e.target.value); setPage(1); }}
                  className="h-9 w-36 text-xs"
                  placeholder="From"
                />
                <span className="text-muted-foreground text-xs">to</span>
                <Input
                  type="date"
                  value={dateTo}
                  onChange={e => { setDateTo(e.target.value); setPage(1); }}
                  className="h-9 w-36 text-xs"
                  placeholder="To"
                />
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
              {hasActiveFilters && (
                <span className="text-xs">({stats?.total ?? 0} total unfiltered)</span>
              )}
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
                data.events.map((event, idx) => {
                  const typeCfg = EVENT_TYPE_CONFIG[event.eventType];
                  const sevCfg = SEVERITY_CONFIG[event.severity];
                  const ts = new Date(event.timestamp);
                  const isLast = idx === data.events.length - 1;

                  return (
                    <div key={event.id} className="flex gap-4">
                      {/* Timeline line */}
                      <div className="flex flex-col items-center pt-2">
                        <div className={`w-3 h-3 rounded-full ${typeCfg.dotColor} ring-2 ring-background`} />
                        {!isLast && <div className="w-px flex-1 bg-border mt-1" />}
                      </div>

                      {/* Event card */}
                      <Card className="flex-1 mb-2 hover:ring-1 hover:ring-border transition-all">
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-1">
                                <Badge variant="outline" className={`text-xs ${typeCfg.color}`}>
                                  {typeCfg.icon}
                                  <span className="ml-1">{typeCfg.label}</span>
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
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  );
                })
              )}
            </div>

            {/* Pagination */}
            {data.pagination.totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-4">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={14} className="mr-1" /> Previous
                </Button>
                <span className="text-sm text-muted-foreground">
                  Page {data.pagination.page} of {data.pagination.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.pagination.totalPages}
                  onClick={() => setPage(p => p + 1)}
                >
                  Next <ChevronRight size={14} className="ml-1" />
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
