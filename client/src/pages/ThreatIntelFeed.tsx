import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Rss, Bell, Shield, AlertTriangle, Loader2, Sparkles,
  BarChart2, Globe, ChevronDown, ChevronUp, ExternalLink,
  CheckCircle2, XCircle, Eye, Clock, Zap, Layers,
  Activity, FileText
} from "lucide-react";
import { STALE_REALTIME } from "../lib/queryConfig";

const SEVERITY_COLORS: Record<string, string> = {
  info: "bg-gray-500 text-white",
  low: "bg-blue-500 text-white",
  medium: "bg-yellow-500 text-black",
  high: "bg-orange-500 text-white",
  critical: "bg-red-600 text-white",
};

const STATUS_COLORS: Record<string, string> = {
  new: "bg-blue-500 text-white",
  reviewing: "bg-yellow-500 text-black",
  actioned: "bg-green-600 text-white",
  dismissed: "bg-gray-500 text-white",
};

const FEED_TYPE_COLORS: Record<string, string> = {
  regulatory: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  sanctions: "bg-red-500/20 text-red-400 border-red-500/30",
  threat: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  vulnerability: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  fraud: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  industry: "bg-green-500/20 text-green-400 border-green-500/30",
  custom: "bg-gray-500/20 text-gray-400 border-gray-500/30",
};

export default function ThreatIntelFeed() {
  const [tab, setTab] = useState("dashboard");
  const [alertSeverity, setAlertSeverity] = useState("");
  const [alertStatus, setAlertStatus] = useState("");
  const [selectedAlert, setSelectedAlert] = useState<any>(null);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [expandedFrameworks, setExpandedFrameworks] = useState<Set<number>>(new Set());

  const stats = trpc.threatIntel.getStats.useQuery(undefined, { staleTime: STALE_REALTIME });
  const feeds = trpc.threatIntel.listFeeds.useQuery({});
  const alerts = trpc.threatIntel.listAlerts.useQuery({
    severity: alertSeverity && alertSeverity !== "all" ? alertSeverity : undefined,
    status: alertStatus && alertStatus !== "all" ? alertStatus : undefined,
  });
  const frameworks = trpc.threatIntel.listFrameworks.useQuery({});
  const utils = trpc.useUtils();

  const updateAlertStatus = trpc.threatIntel.updateAlertStatus.useMutation({
    onSuccess: () => { utils.threatIntel.listAlerts.invalidate(); utils.threatIntel.getStats.invalidate(); toast.success("Alert status updated"); },
  });

  const toggleFeed = trpc.threatIntel.toggleFeed.useMutation({
    onSuccess: () => { utils.threatIntel.listFeeds.invalidate(); toast.success("Feed updated"); },
  });

  const analyzeAlert = trpc.threatIntel.analyzeAlert.useMutation({
    onSuccess: () => { toast.success("AI analysis complete"); },
  });

  const parseJson = (val: any) => {
    if (!val) return [];
    if (Array.isArray(val)) return val;
    try { return JSON.parse(val); } catch { return []; }
  };

  const parseJsonObj = (val: any) => {
    if (!val) return {};
    if (typeof val === "object" && !Array.isArray(val)) return val;
    try { return JSON.parse(val); } catch { return {}; }
  };

  const toggleFramework = (id: number) => {
    setExpandedFrameworks(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Rss className="text-orange-500" size={28} />
            Threat Intelligence Feed
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Regulatory alerts, threat feeds, and framework cross-mapping — powered by FLAME, Onyx, and AML Engine patterns
          </p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="dashboard"><BarChart2 size={14} className="mr-1" /> Dashboard</TabsTrigger>
          <TabsTrigger value="alerts"><Bell size={14} className="mr-1" /> Alerts ({(alerts.data as any[])?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="feeds"><Rss size={14} className="mr-1" /> Feeds ({(feeds.data as any[])?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="frameworks"><Layers size={14} className="mr-1" /> Frameworks ({(frameworks.data as any[])?.length ?? 0})</TabsTrigger>
        </TabsList>

        {/* ─── Dashboard ──────────────────────────────────────────────────── */}
        <TabsContent value="dashboard" className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Active Feeds", value: stats.data?.activeFeeds ?? 0, icon: Rss, color: "text-green-500" },
              { label: "New Alerts", value: stats.data?.newAlerts ?? 0, icon: Bell, color: "text-blue-500" },
              { label: "Critical", value: stats.data?.criticalAlerts ?? 0, icon: AlertTriangle, color: "text-red-500" },
              { label: "Frameworks", value: stats.data?.totalFrameworks ?? 0, icon: Layers, color: "text-purple-500" },
            ].map((s, i) => (
              <div key={i} className="border rounded-lg p-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                  <s.icon size={14} className={s.color} /> {s.label}
                </div>
                <div className="text-2xl font-bold">{s.value}</div>
              </div>
            ))}
          </div>

          {/* Source Attribution */}
          <div className="border rounded-lg p-4">
            <h3 className="font-semibold mb-3">Integrated Intelligence Sources</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                <div className="font-semibold text-red-400 mb-1">FLAME Fraud Engine</div>
                <div className="text-muted-foreground text-xs">211 detection rules, 81 threat paths, Sigma-based rule format, regulatory alert feeds</div>
              </div>
              <div className="p-3 rounded-lg bg-purple-500/10 border border-purple-500/20">
                <div className="font-semibold text-purple-400 mb-1">Onyx RAG Framework</div>
                <div className="text-muted-foreground text-xs">Deep research workflow, 50+ connectors, hybrid vector + keyword search</div>
              </div>
              <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                <div className="font-semibold text-blue-400 mb-1">AML Alert Engine</div>
                <div className="text-muted-foreground text-xs">7 transaction monitoring patterns, SQL-based detection, peer comparison scoring</div>
              </div>
            </div>
          </div>

          {/* Recent Critical Alerts */}
          <div className="border rounded-lg p-4">
            <h3 className="font-semibold mb-3">Recent Critical & High Alerts</h3>
            <div className="space-y-2">
              {(alerts.data as any[] ?? [])
                .filter((a: any) => a.severity === "critical" || a.severity === "high")
                .slice(0, 5)
                .map((a: any) => (
                  <div key={a.id} className="flex items-center gap-3 p-3 rounded-lg border cursor-pointer hover:bg-accent/50" role="button" tabIndex={0} onClick={() => { setSelectedAlert(a); setTab("alerts"); }}>
                    <Badge className={SEVERITY_COLORS[a.severity]}>{a.severity}</Badge>
                    <span className="font-medium text-sm flex-1 line-clamp-1">{a.title}</span>
                    <Badge className={STATUS_COLORS[a.status]}>{a.status}</Badge>
                  </div>
                ))}
            </div>
          </div>
        </TabsContent>

        {/* ─── Alerts ─────────────────────────────────────────────────────── */}
        <TabsContent value="alerts" className="space-y-4">
          <div className="flex gap-2 flex-wrap">
            <Select value={alertSeverity} onValueChange={setAlertSeverity}>
              <SelectTrigger className="w-[130px]"><SelectValue placeholder="Severity" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="info">Info</SelectItem>
              </SelectContent>
            </Select>
            <Select value={alertStatus} onValueChange={setAlertStatus}>
              <SelectTrigger className="w-[130px]"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="new">New</SelectItem>
                <SelectItem value="reviewing">Reviewing</SelectItem>
                <SelectItem value="actioned">Actioned</SelectItem>
                <SelectItem value="dismissed">Dismissed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {alerts.isLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="animate-spin" size={24} /></div>
          ) : (
            <div className="space-y-3">
              {(alerts.data as any[] ?? []).map((a: any) => (
                <div key={a.id} className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge className={SEVERITY_COLORS[a.severity]}>{a.severity}</Badge>
                        <Badge className={STATUS_COLORS[a.status]}>{a.status}</Badge>
                        <Badge variant="outline" className="font-mono text-xs">{a.alertRef}</Badge>
                        {a.feedName && <Badge variant="secondary" className="text-xs">{a.feedName}</Badge>}
                      </div>
                      <h4 className="font-semibold mt-2">{a.title}</h4>
                      <p className="text-sm text-muted-foreground mt-1">{a.summary}</p>
                    </div>
                  </div>

                  {/* Frameworks & Indicators */}
                  <div className="flex flex-wrap gap-1">
                    {parseJson(a.frameworks).map((f: string, i: number) => (
                      <Badge key={i} variant="outline" className="text-xs bg-blue-500/10">{f}</Badge>
                    ))}
                    {parseJson(a.indicators).map((ind: string, i: number) => (
                      <Badge key={i} variant="outline" className="text-xs">{ind}</Badge>
                    ))}
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2">
                    {a.status === "new" && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => updateAlertStatus.mutate({ id: a.id, status: "reviewing" })}>
                          <Eye size={12} className="mr-1" /> Review
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => updateAlertStatus.mutate({ id: a.id, status: "dismissed" })}>
                          <XCircle size={12} className="mr-1" /> Dismiss
                        </Button>
                      </>
                    )}
                    {a.status === "reviewing" && (
                      <Button size="sm" variant="outline" onClick={() => updateAlertStatus.mutate({ id: a.id, status: "actioned", actionTaken: "Reviewed and actioned" })}>
                        <CheckCircle2 size={12} className="mr-1" /> Mark Actioned
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedAlert(a);
                        setShowAnalysis(true);
                        analyzeAlert.mutate({
                          alertTitle: a.title,
                          alertSummary: a.summary || "",
                          frameworks: parseJson(a.frameworks),
                        });
                      }}
                    >
                      <Sparkles size={12} className="mr-1" /> AI Analyze
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ─── Feeds ──────────────────────────────────────────────────────── */}
        <TabsContent value="feeds" className="space-y-4">
          {feeds.isLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="animate-spin" size={24} /></div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(feeds.data as any[] ?? []).map((f: any) => (
                <div key={f.id} className="border rounded-lg p-4">
                  <div className="flex items-start gap-3">
                    <Rss size={18} className="text-muted-foreground mt-1" />
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm">{f.name}</span>
                        <Badge variant="outline" className="font-mono text-xs">{f.feedId}</Badge>
                      </div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <Badge className={`${FEED_TYPE_COLORS[f.feedType] || ""} text-xs border`}>{f.feedType}</Badge>
                        <span className="text-xs text-muted-foreground">{f.source}</span>
                        <Badge variant="outline" className="text-xs"><Globe size={10} className="mr-0.5" /> {f.region}</Badge>
                        <Badge variant="outline" className="text-xs"><Clock size={10} className="mr-0.5" /> {f.frequency}</Badge>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {f.sourceUrl && (
                        <Button size="sm" variant="ghost" onClick={() => window.open(f.sourceUrl, "_blank", "noopener,noreferrer")}>
                          <ExternalLink size={14} />
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant={f.enabled ? "default" : "outline"}
                        onClick={() => toggleFeed.mutate({ id: f.id, enabled: !f.enabled })}
                      >
                        {f.enabled ? "Active" : "Paused"}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ─── Frameworks ─────────────────────────────────────────────────── */}
        <TabsContent value="frameworks" className="space-y-4">
          {frameworks.isLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="animate-spin" size={24} /></div>
          ) : (
            <div className="space-y-3">
              {(frameworks.data as any[] ?? []).map((f: any) => {
                const isExpanded = expandedFrameworks.has(f.id);
                return (
                  <div key={f.id} className="border rounded-lg overflow-hidden">
                    <div
                      className="flex items-center gap-3 p-4 cursor-pointer hover:bg-accent/50 transition-colors"
                      onClick={() => toggleFramework(f.id)}
                    >
                      <Layers size={18} className="text-muted-foreground" />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="font-mono text-xs">{f.frameworkId}</Badge>
                          <span className="font-semibold">{f.name}</span>
                          {f.version && <Badge variant="secondary" className="text-xs">v{f.version}</Badge>}
                          <Badge variant="outline" className="text-xs">{f.category}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1 line-clamp-1">{f.description}</p>
                      </div>
                      {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </div>
                    {isExpanded && (
                      <div className="border-t p-4 space-y-4 text-sm bg-muted/30">
                        <p>{f.description}</p>
                        <div>
                          <div className="font-semibold text-xs uppercase text-muted-foreground mb-2">Controls</div>
                          <div className="flex flex-wrap gap-1">
                            {parseJson(f.controls).map((c: string, i: number) => (
                              <Badge key={i} variant="outline" className="text-xs">{c}</Badge>
                            ))}
                          </div>
                        </div>
                        <div>
                          <div className="font-semibold text-xs uppercase text-muted-foreground mb-2">Cross-Mappings</div>
                          <div className="space-y-1">
                            {Object.entries(parseJsonObj(f.mappings)).map(([key, values]: [string, any]) => (
                              <div key={key} className="flex items-center gap-2">
                                <span className="font-mono text-xs font-medium">{key}:</span>
                                <div className="flex flex-wrap gap-1">
                                  {(Array.isArray(values) ? values : []).map((v: string, i: number) => (
                                    <Badge key={i} variant="secondary" className="text-xs">{v}</Badge>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ─── AI Analysis Dialog ───────────────────────────────────────────── */}
      <Dialog open={showAnalysis} onOpenChange={setShowAnalysis}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Sparkles size={18} /> AI Threat Analysis</DialogTitle>
          </DialogHeader>
          {selectedAlert && (
            <div className="mb-4 p-3 rounded-lg border bg-muted/30">
              <div className="flex items-center gap-2 mb-1">
                <Badge className={SEVERITY_COLORS[selectedAlert.severity]}>{selectedAlert.severity}</Badge>
                <span className="font-mono text-xs">{selectedAlert.alertRef}</span>
              </div>
              <h4 className="font-semibold text-sm">{selectedAlert.title}</h4>
            </div>
          )}
          {analyzeAlert.isPending ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <Loader2 className="animate-spin" size={32} />
              <p className="text-sm text-muted-foreground">Analyzing threat intelligence...</p>
            </div>
          ) : analyzeAlert.data ? (
            <div className="space-y-4 text-sm">
              {/* Risk Rating */}
              <div className="flex items-center gap-3 p-3 rounded-lg border">
                <div className="text-3xl font-bold">{(analyzeAlert.data as any).riskRating}/10</div>
                <div>
                  <div className="font-semibold">Risk Rating</div>
                  <p className="text-xs text-muted-foreground">{(analyzeAlert.data as any).riskJustification}</p>
                </div>
              </div>

              {/* Impact Assessment */}
              <div>
                <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Impact Assessment</div>
                <p className="text-sm">{(analyzeAlert.data as any).impactAssessment}</p>
              </div>

              {/* Affected Frameworks */}
              <div>
                <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Affected Frameworks</div>
                <div className="space-y-2">
                  {((analyzeAlert.data as any).affectedFrameworks || []).map((f: any, i: number) => (
                    <div key={i} className="p-2 rounded border">
                      <div className="font-medium text-sm">{f.name}</div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {(f.controls || []).map((c: string, j: number) => (
                          <Badge key={j} variant="outline" className="text-xs">{c}</Badge>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recommendations */}
              <div>
                <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Recommendations</div>
                <div className="space-y-2">
                  {[
                    { label: "Immediate", items: (analyzeAlert.data as any).recommendations?.immediate, color: "text-red-400" },
                    { label: "Short-term", items: (analyzeAlert.data as any).recommendations?.shortTerm, color: "text-yellow-400" },
                    { label: "Long-term", items: (analyzeAlert.data as any).recommendations?.longTerm, color: "text-green-400" },
                  ].map((group, i) => (
                    <div key={i}>
                      <div className={`font-medium text-xs ${group.color}`}>{group.label}</div>
                      <ul className="list-disc list-inside text-xs space-y-0.5 mt-1">
                        {(group.items || []).map((item: string, j: number) => (
                          <li key={j}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>

              {/* Cross-Mapping */}
              <div>
                <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Cross-Mapping</div>
                <div className="space-y-1">
                  {((analyzeAlert.data as any).crossMapping || []).map((m: any, i: number) => (
                    <div key={i} className="flex items-center gap-2 text-xs p-1.5 rounded border">
                      <span className="font-medium">{m.threat}</span>
                      <span className="text-muted-foreground">— {m.relevance}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
