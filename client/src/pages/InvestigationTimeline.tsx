import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Streamdown } from "streamdown";
import {
  Loader2, Search, Shield, AlertTriangle, FileText, Clock,
  ChevronDown, ChevronUp, Eye, Filter, Calendar, Activity,
  CheckCircle2, XCircle, HelpCircle
} from "lucide-react";

type TimelineEvent = {
  id: number;
  type: "ioc_lookup" | "threat_report" | "feed_alert" | "playbook_run";
  timestamp: number;
  title: string;
  subtitle: string;
  severity: string;
  verdict?: string;
  metadata: any;
};

const EVENT_CONFIG: Record<string, { icon: React.ReactNode; color: string; bgColor: string; lineColor: string }> = {
  ioc_lookup: {
    icon: <Search className="h-4 w-4" />,
    color: "text-blue-400",
    bgColor: "bg-blue-500/10 border-blue-500/30",
    lineColor: "bg-blue-500/30",
  },
  threat_report: {
    icon: <FileText className="h-4 w-4" />,
    color: "text-purple-400",
    bgColor: "bg-purple-500/10 border-purple-500/30",
    lineColor: "bg-purple-500/30",
  },
  feed_alert: {
    icon: <AlertTriangle className="h-4 w-4" />,
    color: "text-amber-400",
    bgColor: "bg-amber-500/10 border-amber-500/30",
    lineColor: "bg-amber-500/30",
  },
  playbook_run: {
    icon: <Shield className="h-4 w-4" />,
    color: "text-emerald-400",
    bgColor: "bg-emerald-500/10 border-emerald-500/30",
    lineColor: "bg-emerald-500/30",
  },
};

const VERDICT_ICONS: Record<string, React.ReactNode> = {
  malicious: <XCircle className="h-3.5 w-3.5 text-red-400" />,
  suspicious: <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />,
  clean: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />,
  unknown: <HelpCircle className="h-3.5 w-3.5 text-muted-foreground" />,
};

export default function InvestigationTimeline() {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [detailEvent, setDetailEvent] = useState<TimelineEvent | null>(null);
  const [limit, setLimit] = useState(50);

  const { data: timelineData, isLoading } = trpc.securityInvestigator.investigationTimeline.useQuery({ limit });

  // Build unified timeline from all sources
  const events = useMemo(() => {
    if (!timelineData) return [];
    const all: TimelineEvent[] = [];

    // IoC lookups
    for (const ioc of (timelineData.iocLookups ?? [])) {
      all.push({
        id: ioc.id,
        type: "ioc_lookup",
        timestamp: Number(ioc.createdAt),
        title: `IoC Lookup: ${ioc.indicator}`,
        subtitle: `${ioc.indicatorType} — ${ioc.verdict} (${ioc.confidenceScore}% confidence)`,
        severity: ioc.verdict === "malicious" ? "critical" : ioc.verdict === "suspicious" ? "warning" : "info",
        verdict: ioc.verdict,
        metadata: ioc,
      });
    }

    // Threat reports
    for (const report of (timelineData.threatReports ?? [])) {
      all.push({
        id: report.id,
        type: "threat_report",
        timestamp: Number(report.createdAt),
        title: `Report: ${report.title}`,
        subtitle: `${report.format} format — ${report.iocCount} IoCs analysed`,
        severity: report.severity ?? "info",
        metadata: report,
      });
    }

    // Feed alerts
    for (const alert of (timelineData.feedAlerts ?? [])) {
      all.push({
        id: alert.id,
        type: "feed_alert",
        timestamp: Number(alert.createdAt),
        title: `Alert: ${alert.feedName}`,
        subtitle: alert.message,
        severity: alert.severity,
        metadata: alert,
      });
    }

    // Sort by timestamp descending
    all.sort((a, b) => b.timestamp - a.timestamp);
    return all;
  }, [timelineData]);

  // Filter
  const filtered = useMemo(() => {
    let result = events;
    if (typeFilter !== "all") result = result.filter(e => e.type === typeFilter);
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(e => e.title.toLowerCase().includes(q) || e.subtitle.toLowerCase().includes(q));
    }
    return result;
  }, [events, typeFilter, search]);

  // Group by date
  const grouped = useMemo(() => {
    const map = new Map<string, TimelineEvent[]>();
    for (const event of filtered) {
      const dateKey = new Date(event.timestamp).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
      if (!map.has(dateKey)) map.set(dateKey, []);
      map.get(dateKey)!.push(event);
    }
    return map;
  }, [filtered]);

  const toggleExpand = (key: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  // Stats
  const stats = useMemo(() => ({
    total: events.length,
    iocLookups: events.filter(e => e.type === "ioc_lookup").length,
    reports: events.filter(e => e.type === "threat_report").length,
    alerts: events.filter(e => e.type === "feed_alert").length,
    critical: events.filter(e => e.severity === "critical").length,
  }), [events]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Investigation Timeline</h1>
          <p className="text-muted-foreground mt-1">Chronological view of all security events — IoC lookups, reports, and alerts</p>
        </div>
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-blue-400" />
          <span className="text-sm font-medium">{stats.total} events</span>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <Card>
          <CardContent className="py-3 px-4 flex items-center gap-2">
            <Activity className="h-4 w-4 text-blue-400" />
            <div><div className="text-lg font-bold">{stats.total}</div><div className="text-[10px] text-muted-foreground">Total Events</div></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-3 px-4 flex items-center gap-2">
            <Search className="h-4 w-4 text-blue-400" />
            <div><div className="text-lg font-bold">{stats.iocLookups}</div><div className="text-[10px] text-muted-foreground">IoC Lookups</div></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-3 px-4 flex items-center gap-2">
            <FileText className="h-4 w-4 text-purple-400" />
            <div><div className="text-lg font-bold">{stats.reports}</div><div className="text-[10px] text-muted-foreground">Reports</div></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-3 px-4 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            <div><div className="text-lg font-bold">{stats.alerts}</div><div className="text-[10px] text-muted-foreground">Alerts</div></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-3 px-4 flex items-center gap-2">
            <XCircle className="h-4 w-4 text-red-400" />
            <div><div className="text-lg font-bold">{stats.critical}</div><div className="text-[10px] text-muted-foreground">Critical</div></div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search events..." className="pl-9" />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-44">
            <Filter className="h-4 w-4 mr-2" />
            <SelectValue placeholder="All types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="ioc_lookup">IoC Lookups</SelectItem>
            <SelectItem value="threat_report">Threat Reports</SelectItem>
            <SelectItem value="feed_alert">Feed Alerts</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Timeline */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Clock className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
            <h3 className="text-lg font-medium mb-1">No events found</h3>
            <p className="text-sm text-muted-foreground">Run IoC lookups, generate reports, or configure feed alerts to populate the timeline</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {Array.from(grouped.entries()).map(([dateKey, dayEvents]) => (
            <div key={dateKey}>
              {/* Date header */}
              <div className="flex items-center gap-3 mb-3 cursor-pointer" role="button" tabIndex={0} onClick={() => toggleExpand(dateKey)}>
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold text-muted-foreground">{dateKey}</h2>
                <Badge variant="outline" className="text-[10px]">{dayEvents.length} events</Badge>
                {expanded.has(dateKey) ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
                <div className="flex-1 h-px bg-border" />
              </div>

              {/* Events */}
              {!expanded.has(dateKey) && (
                <div className="relative ml-6 pl-6 border-l-2 border-border space-y-3">
                  {dayEvents.map((event) => {
                    const cfg = EVENT_CONFIG[event.type] ?? EVENT_CONFIG.ioc_lookup;
                    return (
                      <div key={`${event.type}-${event.id}`} className="relative group">
                        {/* Timeline dot */}
                        <div className={`absolute -left-[31px] top-3 w-4 h-4 rounded-full border-2 ${cfg.bgColor} flex items-center justify-center`}>
                          <div className={`w-2 h-2 rounded-full ${cfg.lineColor}`} />
                        </div>

                        <Card className="hover:bg-accent/5 transition-colors cursor-pointer" onClick={() => setDetailEvent(event)}>
                          <CardContent className="py-3 px-4">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-3 flex-1 min-w-0">
                                <div className={`p-1.5 rounded-md mt-0.5 ${cfg.bgColor}`}>
                                  {cfg.icon}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                                    <span className="font-medium text-sm truncate">{event.title}</span>
                                    {event.verdict && VERDICT_ICONS[event.verdict]}
                                    <Badge variant="outline" className={`text-[10px] ${
                                      event.severity === "critical" ? "text-red-400 border-red-500/30" :
                                      event.severity === "warning" ? "text-amber-400 border-amber-500/30" :
                                      "text-blue-400 border-blue-500/30"
                                    }`}>{event.severity}</Badge>
                                  </div>
                                  <p className="text-xs text-muted-foreground truncate">{event.subtitle}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-[10px] text-muted-foreground/50">
                                  {new Date(event.timestamp).toLocaleTimeString()}
                                </span>
                                <Eye className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}

          {/* Load more */}
          {filtered.length >= limit && (
            <div className="text-center pt-4">
              <Button variant="outline" onClick={() => setLimit(l => l + 50)} className="gap-2">
                <ChevronDown className="h-4 w-4" /> Load More Events
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Detail Dialog */}
      <Dialog open={!!detailEvent} onOpenChange={() => setDetailEvent(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {detailEvent && EVENT_CONFIG[detailEvent.type]?.icon}
              {detailEvent?.title}
            </DialogTitle>
          </DialogHeader>
          {detailEvent && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <Badge variant="outline">{detailEvent.type.replace("_", " ")}</Badge>
                <Badge variant="outline" className={
                  detailEvent.severity === "critical" ? "text-red-400" :
                  detailEvent.severity === "warning" ? "text-amber-400" : "text-blue-400"
                }>{detailEvent.severity}</Badge>
                <span>{new Date(detailEvent.timestamp).toLocaleString()}</span>
              </div>
              <p className="text-sm">{detailEvent.subtitle}</p>

              {/* Type-specific details */}
              {detailEvent.type === "ioc_lookup" && detailEvent.metadata && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div><span className="text-muted-foreground">Indicator:</span> <span className="font-mono">{detailEvent.metadata.indicator}</span></div>
                    <div><span className="text-muted-foreground">Type:</span> {detailEvent.metadata.indicatorType}</div>
                    <div><span className="text-muted-foreground">Verdict:</span> {detailEvent.metadata.verdict}</div>
                    <div><span className="text-muted-foreground">Confidence:</span> {detailEvent.metadata.confidenceScore}%</div>
                  </div>
                  {detailEvent.metadata.summary && (
                    <div className="prose prose-invert max-w-none text-sm">
                      <Streamdown>{detailEvent.metadata.summary}</Streamdown>
                    </div>
                  )}
                </div>
              )}

              {detailEvent.type === "threat_report" && detailEvent.metadata && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div><span className="text-muted-foreground">Format:</span> {detailEvent.metadata.format}</div>
                    <div><span className="text-muted-foreground">IoCs:</span> {detailEvent.metadata.iocCount}</div>
                    <div><span className="text-muted-foreground">Generated by:</span> {detailEvent.metadata.generatedBy}</div>
                    <div><span className="text-muted-foreground">Report ID:</span> <span className="font-mono text-xs">{detailEvent.metadata.reportId}</span></div>
                  </div>
                </div>
              )}

              {detailEvent.type === "feed_alert" && detailEvent.metadata && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div><span className="text-muted-foreground">Alert Type:</span> {detailEvent.metadata.alertType}</div>
                    <div><span className="text-muted-foreground">Feed:</span> {detailEvent.metadata.feedName}</div>
                    <div><span className="text-muted-foreground">Acknowledged:</span> {detailEvent.metadata.acknowledged ? "Yes" : "No"}</div>
                  </div>
                  <p className="text-sm text-muted-foreground">{detailEvent.metadata.message}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
