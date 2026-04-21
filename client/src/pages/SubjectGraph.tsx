import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  Loader2, Network, Users, FileText, Shield, AlertTriangle, Brain,
  ZoomIn, ZoomOut, Maximize2, Filter, RefreshCw, Bell, BellRing,
  Send, CheckCircle2, XCircle, Clock, Eye, Timer, Settings, UserPlus, Mail
} from "lucide-react";
import * as d3 from "d3";
import { STALE_STANDARD } from "../lib/queryConfig";

// ─── Types ─────────────────────────────────────────────────────────────────

interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  type: "subject" | "incident" | "evidence";
  label: string;
  count?: number;
  incidentCount: number;
  incidents?: string[];
  evidence?: number[];
  descriptions?: string[];
  category?: string;
  classification?: string;
  date?: string;
}

interface GraphEdge {
  source: string | GraphNode;
  target: string | GraphNode;
  type: string;
  severity: string;
  description: string;
}

interface SubjectAlert {
  id: number;
  subjectName: string;
  incidentCount: number;
  alertType: string;
  severity: string;
  status: string;
  notifiedAt: string | null;
  createdAt: string;
  details: string;
}

// ─── Color Constants ───────────────────────────────────────────────────────

const NODE_COLORS: Record<string, string> = {
  subject: "#ef4444",
  incident: "#3b82f6",
  evidence: "#10b981",
};

const SEVERITY_COLORS: Record<string, string> = {
  high: "#ef4444",
  medium: "#f59e0b",
  low: "#10b981",
};

const ALERT_STATUS_STYLES: Record<string, string> = {
  new: "text-red-400 bg-red-400/10 border-red-400/30",
  notified: "text-amber-400 bg-amber-400/10 border-amber-400/30",
  acknowledged: "text-blue-400 bg-blue-400/10 border-blue-400/30",
  resolved: "text-green-400 bg-green-400/10 border-green-400/30",
  dismissed: "text-muted-foreground bg-muted/30 border-border/30",
};

// ─── Component ─────────────────────────────────────────────────────────────

export default function SubjectGraph() {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [subjectFilter, setSubjectFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [dimensions, setDimensions] = useState({ width: 900, height: 600 });
  const [showAlertPanel, setShowAlertPanel] = useState(false);
  const [showAlertConfig, setShowAlertConfig] = useState(false);
  const [alertThreshold, setAlertThreshold] = useState("3");
  const [slaCritical, setSlaCritical] = useState("30");
  const [slaHigh, setSlaHigh] = useState("120");
  const [slaMedium, setSlaMedium] = useState("480");
  const [slaLow, setSlaLow] = useState("1440");
  const [slaLoaded, setSlaLoaded] = useState(false);
  const [notifyAlertId, setNotifyAlertId] = useState<number | null>(null);
  const [selectedAnalystId, setSelectedAnalystId] = useState<string>("");


  const { data: graphData, isLoading, refetch } = trpc.aiTimeline.getSubjectGraphData.useQuery({
    subjectFilter: subjectFilter || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  });

  const analyzeNetwork = trpc.aiTimeline.analyzeSubjectNetwork.useMutation();

  const checkAlerts = trpc.aiTimeline.checkRepeatOffenders.useMutation({
    onSuccess: (data) => {
      if (data.alerts && data.alerts.length > 0) {
        toast.success(`${data.alerts.length} New Alert${data.alerts.length > 1 ? "s" : ""} Generated`, {
          description: `Repeat offenders detected across ${data.totalSubjectsScanned} subjects.`,
        });
      } else {
        toast.info("No New Alerts", {
          description: `Scanned ${data.totalSubjectsScanned} subjects. No repeat offenders above threshold.`,
        });
      }
      alertsQuery.refetch();
    },
  });

  const alertsQuery = trpc.aiTimeline.listSubjectAlerts.useQuery({ includeAcknowledged: true }, { staleTime: STALE_STANDARD, enabled: showAlertPanel, });

  const acknowledgeAlertMut = trpc.aiTimeline.acknowledgeAlert.useMutation({
    onSuccess: () => alertsQuery.refetch(),
  });

  const escalateAlertMut = trpc.aiTimeline.escalateAlert.useMutation({
    onSuccess: () => {
      toast.success("Alert Escalated", { description: "Case manager has been notified about this repeat offender." });
      alertsQuery.refetch();
    },
  });

  const slaConfigQuery = trpc.aiTimeline.getAlertSlaConfig.useQuery(undefined, { staleTime: STALE_STANDARD });
  const roleQuery = trpc.aiTimeline.checkUserRole.useQuery(undefined, { staleTime: STALE_STANDARD });
  const canEditSla = roleQuery.data?.canEditSlaConfig ?? false;

  useEffect(() => {
    if (slaConfigQuery.data && !slaLoaded) {
      setSlaCritical(String(slaConfigQuery.data.critical || 30));
      setSlaHigh(String(slaConfigQuery.data.high || 120));
      setSlaMedium(String(slaConfigQuery.data.medium || 480));
      setSlaLow(String(slaConfigQuery.data.low || 1440));
      setSlaLoaded(true);
    }
  }, [slaConfigQuery.data, slaLoaded]);

  const saveSlaConfig = trpc.aiTimeline.saveAlertSlaConfig.useMutation({
    onSuccess: () => {
      toast.success("SLA Configuration Saved");
      slaConfigQuery.refetch();
    },
  });

  const checkSlaBreaches = trpc.aiTimeline.checkSlaBreaches.useMutation({
    onSuccess: (data) => {
      if (data.escalated > 0) {
        toast.error(`${data.escalated} alert${data.escalated > 1 ? "s" : ""} breached SLA and auto-escalated`);
      } else {
        toast.success(`All ${data.total} alerts within SLA window`);
      }
      alertsQuery.refetch();
    },
  });

  const analystsQuery = trpc.aiTimeline.getAvailableAnalysts.useQuery(undefined, { staleTime: STALE_STANDARD });

  const notifyAnalystMut = trpc.aiTimeline.notifyAnalystOnSlaBreach.useMutation({
    onSuccess: (data) => {
      toast.success(`Notification sent to ${data.notifiedAnalyst}`, {
        description: "Analyst has been notified via in-app notification about the SLA breach.",
      });
      setNotifyAlertId(null);
      setSelectedAnalystId("");
      alertsQuery.refetch();
    },
  });

  const getSlaMinutes = (severity: string) => {
    const cfg = slaConfigQuery.data || { critical: 30, high: 120, medium: 480, low: 1440 };
    const s = severity?.toLowerCase();
    if (s === "critical" || s === "escalated") return (cfg as any).critical || 30;
    if (s === "warning") return (cfg as any).medium || 480;
    return (cfg as any)[s] || (cfg as any).medium || 480;
  };

  const getSlaRemaining = (alert: any) => {
    if (alert.acknowledged || alert.alertLevel === "escalated") return null;
    const created = new Date(alert.createdAt).getTime();
    const slaMs = getSlaMinutes(alert.alertLevel) * 60 * 1000;
    const remaining = (created + slaMs) - Date.now();
    return remaining;
  };

  const formatSlaRemaining = (ms: number) => {
    if (ms <= 0) return "BREACHED";
    const mins = Math.floor(ms / 60000);
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    if (hrs < 24) return `${hrs}h ${remMins}m`;
    const days = Math.floor(hrs / 24);
    return `${days}d ${hrs % 24}h`;
  };

  // Resize observer
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setDimensions({
          width: entry.contentRect.width,
          height: Math.max(500, entry.contentRect.height),
        });
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // D3 Force Graph
  useEffect(() => {
    if (!svgRef.current || !graphData || graphData.nodes.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const { width, height } = dimensions;
    const nodes: GraphNode[] = graphData.nodes.map((n: any) => ({ ...n }));
    const edges: GraphEdge[] = graphData.edges.map((e: any) => ({ ...e }));

    const nodeIds = new Set(nodes.map(n => n.id));
    const validEdges = edges.filter(e => {
      const sourceId = typeof e.source === "string" ? e.source : (e.source as any).id;
      const targetId = typeof e.target === "string" ? e.target : (e.target as any).id;
      return nodeIds.has(sourceId) && nodeIds.has(targetId);
    });

    const g = svg.append("g");

    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on("zoom", (event) => {
        g.attr("transform", event.transform);
      });

    svg.call(zoom);

    const simulation = d3.forceSimulation<GraphNode>(nodes)
      .force("link", d3.forceLink<GraphNode, any>(validEdges).id((d: any) => d.id).distance(120))
      .force("charge", d3.forceManyBody().strength(-300))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collision", d3.forceCollide().radius(40));

    // Draw edges
    const link = g.append("g")
      .selectAll("line")
      .data(validEdges)
      .join("line")
      .attr("stroke", (d: any) => SEVERITY_COLORS[d.severity] || "#6b7280")
      .attr("stroke-opacity", 0.5)
      .attr("stroke-width", (d: any) => d.severity === "high" ? 2.5 : d.severity === "medium" ? 1.5 : 1);

    // Edge labels
    const edgeLabels = g.append("g")
      .selectAll("text")
      .data(validEdges)
      .join("text")
      .attr("text-anchor", "middle")
      .attr("fill", "#6b7280")
      .attr("font-size", "8px")
      .text((d: any) => d.description?.substring(0, 20) || d.type);

    // Draw nodes
    const node = g.append("g")
      .selectAll("g")
      .data(nodes)
      .join("g")
      .style("cursor", "pointer")
      .on("click", (_event: any, d: GraphNode) => setSelectedNode(d));

    // Drag behavior
    const drag = d3.drag<SVGGElement, GraphNode>()
      .on("start", (event: any, d: any) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on("drag", (event: any, d: any) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on("end", (event: any, d: any) => {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    node.call(drag as any);

    // Node circles - highlight repeat offenders (count >= 3)
    node.append("circle")
      .attr("r", (d: GraphNode) => {
        if (d.type === "subject") return Math.max(14, Math.min(30, (d.count || 1) * 6));
        return d.type === "incident" ? 12 : 10;
      })
      .attr("fill", (d: GraphNode) => NODE_COLORS[d.type])
      .attr("stroke", (d: GraphNode) => {
        if (d.type === "subject" && (d.count || 0) >= 3) return "#fbbf24";
        return "rgba(255,255,255,0.2)";
      })
      .attr("stroke-width", (d: GraphNode) => {
        if (d.type === "subject" && (d.count || 0) >= 3) return 3;
        return 1.5;
      });

    // Alert icon for repeat offenders
    node.filter((d: GraphNode) => d.type === "subject" && (d.count || 0) >= 3)
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "-20px")
      .attr("fill", "#fbbf24")
      .attr("font-size", "14px")
      .text("⚠");

    // Node labels
    node.append("text")
      .attr("text-anchor", "middle")
      .attr("dy", (d: GraphNode) => {
        if (d.type === "subject") return Math.max(14, Math.min(30, (d.count || 1) * 6)) + 14;
        return d.type === "incident" ? 26 : 24;
      })
      .attr("fill", "#d1d5db")
      .attr("font-size", "10px")
      .text((d: GraphNode) => d.label.length > 18 ? d.label.substring(0, 16) + "…" : d.label);

    // Count labels for subjects
    node.filter((d: GraphNode) => d.type === "subject" && (d.count || 0) > 1)
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "4px")
      .attr("fill", "white")
      .attr("font-size", "10px")
      .attr("font-weight", "bold")
      .text((d: GraphNode) => `${d.count}`);

    simulation.on("tick", () => {
      link
        .attr("x1", (d: any) => d.source.x)
        .attr("y1", (d: any) => d.source.y)
        .attr("x2", (d: any) => d.target.x)
        .attr("y2", (d: any) => d.target.y);

      edgeLabels
        .attr("x", (d: any) => (d.source.x + d.target.x) / 2)
        .attr("y", (d: any) => (d.source.y + d.target.y) / 2);

      node.attr("transform", (d: any) => `translate(${d.x},${d.y})`);
    });

    return () => { simulation.stop(); };
  }, [graphData, dimensions]);

  // Zoom controls
  const handleZoomIn = () => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    svg.transition().duration(300).call(
      d3.zoom<SVGSVGElement, unknown>().scaleExtent([0.1, 4]).on("zoom", (event) => {
        svg.select("g").attr("transform", event.transform);
      }).scaleBy as any, 1.3
    );
  };

  const handleZoomOut = () => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    svg.transition().duration(300).call(
      d3.zoom<SVGSVGElement, unknown>().scaleExtent([0.1, 4]).on("zoom", (event) => {
        svg.select("g").attr("transform", event.transform);
      }).scaleBy as any, 0.7
    );
  };

  const handleFitView = () => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    svg.transition().duration(500).call(
      d3.zoom<SVGSVGElement, unknown>().scaleExtent([0.1, 4]).on("zoom", (event) => {
        svg.select("g").attr("transform", event.transform);
      }).transform as any,
      d3.zoomIdentity.translate(dimensions.width / 2, dimensions.height / 2).scale(0.8).translate(-dimensions.width / 2, -dimensions.height / 2)
    );
  };

  const newAlertCount = alertsQuery.data?.filter((a: SubjectAlert) => a.status === "new").length || 0;

  return (
    <div className="space-y-4 p-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Network className="w-7 h-7 text-red-400" />
            Cross-Incident Subject Graph
          </h1>
          <p className="text-muted-foreground mt-1">
            Network visualisation linking subjects detected across multiple timeline comparisons to surface repeat offenders and connected incidents.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAlertPanel(!showAlertPanel)}
            className="relative"
          >
            {newAlertCount > 0 ? <BellRing className="w-4 h-4 mr-1 text-amber-400" /> : <Bell className="w-4 h-4 mr-1" />}
            Alerts
            {newAlertCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center">
                {newAlertCount}
              </span>
            )}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => checkAlerts.mutate({ threshold: parseInt(alertThreshold) || 3 })}
            disabled={checkAlerts.isPending}
          >
            {checkAlerts.isPending ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Shield className="w-4 h-4 mr-1" />}
            Scan Repeat Offenders
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => checkSlaBreaches.mutate()}
            disabled={checkSlaBreaches.isPending}
            className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
          >
            {checkSlaBreaches.isPending ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Timer className="w-4 h-4 mr-1" />}
            Check SLA
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => analyzeNetwork.mutate()}
            disabled={analyzeNetwork.isPending}
          >
            {analyzeNetwork.isPending ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Brain className="w-4 h-4 mr-1" />}
            AI Analysis
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowAlertConfig(true)}>
            <Filter className="w-4 h-4 mr-1" /> Config
          </Button>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4 mr-1" /> Refresh
          </Button>
        </div>
      </div>

      {/* Alert Panel */}
      {showAlertPanel && (
        <Card className="bg-card/50 border-amber-500/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <BellRing className="w-4 h-4 text-amber-400" />
              Repeat Offender Alerts
              {newAlertCount > 0 && <Badge variant="destructive" className="ml-2">{newAlertCount} New</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {alertsQuery.isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : !alertsQuery.data || alertsQuery.data.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p>No alerts yet. Click "Scan Repeat Offenders" to check for subjects appearing in 3+ incidents.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {alertsQuery.data.map((alert: SubjectAlert) => (
                  <div
                    key={alert.id}
                    className={`border rounded-lg p-3 ${ALERT_STATUS_STYLES[alert.status] || "border-border/50"}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-sm">{alert.subjectName}</span>
                          <Badge variant="outline" className="text-xs">
                            {alert.incidentCount} incidents
                          </Badge>
                          <Badge
                            variant="outline"
                            className={`text-xs ${
                              alert.severity === "critical" ? "text-red-400 border-red-400/30" :
                              alert.severity === "high" ? "text-orange-400 border-orange-400/30" :
                              "text-amber-400 border-amber-400/30"
                            }`}
                          >
                            {alert.severity}
                          </Badge>
                          <Badge variant="outline" className="text-xs capitalize">
                            {alert.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{alert.details}</p>
                        <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1 flex-wrap">
                          <Clock className="w-3 h-3" />
                          {new Date(alert.createdAt).toLocaleString()}
                          {alert.notifiedAt && (
                            <span className="ml-2 flex items-center gap-1">
                              <Send className="w-3 h-3" /> Notified {new Date(alert.notifiedAt).toLocaleString()}
                            </span>
                          )}
                          {(() => {
                            const remaining = getSlaRemaining(alert as any);
                            if (remaining === null) return null;
                            const label = formatSlaRemaining(remaining);
                            const isBreached = remaining <= 0;
                            return (
                              <span className={`ml-2 flex items-center gap-1 font-medium ${
                                isBreached ? "text-red-400" : remaining < 15 * 60 * 1000 ? "text-amber-400" : "text-green-400"
                              }`}>
                                <Timer className="w-3 h-3" />
                                SLA: {label}
                              </span>
                            );
                          })()}
                        </div>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        {alert.status === "new" && (
                          <>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-7 w-7"
                              title="Escalate to case manager"
                              onClick={() => escalateAlertMut.mutate({ alertId: alert.id })}
                              disabled={escalateAlertMut.isPending}
                            >
                              <Send className="w-3 h-3" />
                            </Button>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-7 w-7 border-blue-500/30 text-blue-400 hover:bg-blue-500/10"
                              title="Notify analyst about this alert"
                              onClick={() => { setNotifyAlertId(alert.id); setSelectedAnalystId(""); }}
                            >
                              <UserPlus className="w-3 h-3" />
                            </Button>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-7 w-7"
                              title="Acknowledge"
                              onClick={() => acknowledgeAlertMut.mutate({ alertId: alert.id })}
                            >
                              <Eye className="w-3 h-3" />
                            </Button>
                          </>
                        )}
                        {(alert.status === "acknowledged" || alert.status === "notified" || alert.status === "escalated") && (
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            title="Acknowledge"
                            onClick={() => acknowledgeAlertMut.mutate({ alertId: alert.id })}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <Card className="bg-card/50 border-border/50">
        <CardContent className="pt-4 pb-3">
          <div className="flex items-center gap-3 flex-wrap">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Filter by subject name..."
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="w-60"
            />
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-40"
              placeholder="From"
            />
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-40"
              placeholder="To"
            />
            {graphData?.stats && (
              <div className="flex gap-2 ml-auto">
                <Badge variant="secondary" className="bg-red-400/10 text-red-400">
                  <Users className="w-3 h-3 mr-1" /> {graphData.stats.totalSubjects} Subjects
                </Badge>
                <Badge variant="secondary" className="bg-blue-400/10 text-blue-400">
                  <FileText className="w-3 h-3 mr-1" /> {graphData.stats.totalIncidents} Incidents
                </Badge>
                <Badge variant="secondary" className="bg-green-400/10 text-green-400">
                  <Shield className="w-3 h-3 mr-1" /> {graphData.stats.totalEvidence} Evidence
                </Badge>
                {graphData.nodes.filter((n: GraphNode) => n.incidentCount >= 3).length > 0 && (
                  <Badge variant="secondary" className="bg-amber-400/10 text-amber-400">
                    <AlertTriangle className="w-3 h-3 mr-1" /> {graphData.nodes.filter((n: GraphNode) => n.incidentCount >= 3).length} Repeat Offenders
                  </Badge>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Graph + Detail Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Graph */}
        <Card className="lg:col-span-3 bg-card/50 border-border/50 relative">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex items-center justify-center h-[600px]">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : !graphData || graphData.nodes.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[600px] text-muted-foreground gap-4">
                <Network className="w-16 h-16 opacity-30" />
                <p className="text-lg">No subject data available</p>
                <p className="text-sm text-center max-w-md">
                  Compare timelines in the AI Timeline panel to build the subject network.
                  Subjects are extracted from timeline comparison patterns.
                </p>
              </div>
            ) : (
              <div ref={containerRef} className="relative" style={{ height: "600px" }}>
                <svg
                  ref={svgRef}
                  width={dimensions.width}
                  height={600}
                  className="bg-background/50 rounded-lg"
                />
                {/* Zoom Controls */}
                <div className="absolute top-3 right-3 flex flex-col gap-1">
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={handleZoomIn} aria-label="Zoom in">
                    <ZoomIn className="w-4 h-4" />
                  </Button>
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={handleZoomOut} aria-label="Zoom out">
                    <ZoomOut className="w-4 h-4" />
                  </Button>
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={handleFitView} aria-label="Fit to view">
                    <Maximize2 className="w-4 h-4" />
                  </Button>
                </div>
                {/* Legend */}
                <div className="absolute bottom-3 left-3 bg-background/80 backdrop-blur-sm border border-border/50 rounded-lg p-2 text-xs space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-red-500" /> Subject
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-blue-500" /> Incident
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-green-500" /> Evidence
                  </div>
                  <div className="flex items-center gap-2 border-t border-border/30 pt-1 mt-1">
                    <div className="w-3 h-3 rounded-full bg-red-500 ring-2 ring-amber-400" /> Repeat Offender (3+)
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Detail Panel */}
        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">
              {selectedNode ? "Node Details" : "Select a Node"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {selectedNode ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <div
                    className="w-4 h-4 rounded-full"
                    style={{ backgroundColor: NODE_COLORS[selectedNode.type] }}
                  />
                  <span className="text-sm font-medium capitalize">{selectedNode.type}</span>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Label</div>
                  <div className="text-sm font-medium">{selectedNode.label}</div>
                </div>
                {selectedNode.type === "subject" && (
                  <>
                    <div>
                      <div className="text-xs text-muted-foreground">Appearances</div>
                      <div className="text-sm font-bold text-red-400">{selectedNode.count || 0}</div>
                    </div>
                    {(selectedNode.count || 0) >= 3 && (
                      <div className="bg-amber-400/10 border border-amber-400/30 rounded-lg p-2 text-xs text-amber-400 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        Repeat offender — appears in {selectedNode.count}+ incidents
                      </div>
                    )}
                    {selectedNode.incidents && selectedNode.incidents.length > 0 && (
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">Linked Incidents</div>
                        {selectedNode.incidents.map((inc: string, i: number) => (
                          <Badge key={i} variant="secondary" className="mr-1 mb-1 text-xs">
                            {inc.replace("incident-", "#")}
                          </Badge>
                        ))}
                      </div>
                    )}
                    {selectedNode.descriptions && selectedNode.descriptions.length > 0 && (
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">Descriptions</div>
                        <div className="space-y-1 max-h-[200px] overflow-y-auto">
                          {selectedNode.descriptions.map((desc: string, i: number) => (
                            <div key={i} className="text-xs p-2 bg-background/50 rounded border border-border/30">
                              {desc}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
                {selectedNode.type === "incident" && selectedNode.date && (
                  <div>
                    <div className="text-xs text-muted-foreground">Date</div>
                    <div className="text-sm">{new Date(selectedNode.date).toLocaleDateString()}</div>
                  </div>
                )}
                {selectedNode.type === "evidence" && (
                  <>
                    {selectedNode.category && (
                      <div>
                        <div className="text-xs text-muted-foreground">Category</div>
                        <div className="text-sm">{selectedNode.category}</div>
                      </div>
                    )}
                    {selectedNode.classification && (
                      <div>
                        <div className="text-xs text-muted-foreground">Classification</div>
                        <Badge variant="outline">{selectedNode.classification}</Badge>
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Click on any node in the graph to view its details, connections, and descriptions.
              </p>
            )}
          </CardContent>

          {/* AI Analysis Results */}
          {analyzeNetwork.data && (
            <CardContent className="pt-0">
              <div className="border-t border-border/30 pt-3 mt-2">
                <div className="text-xs font-medium flex items-center gap-1 mb-2">
                  <Brain className="w-3 h-3 text-purple-400" /> AI Network Analysis
                </div>
                <p className="text-xs text-muted-foreground mb-2">{analyzeNetwork.data.analysis}</p>
                {analyzeNetwork.data.keySubjects?.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-medium">Key Subjects</div>
                    {analyzeNetwork.data.keySubjects.map((s: any, i: number) => (
                      <div key={i} className="p-2 bg-background/50 rounded border border-border/30">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium">{s.name}</span>
                          <Badge
                            variant="outline"
                            className={
                              s.riskLevel === "high" ? "text-red-400 border-red-400/30" :
                              s.riskLevel === "medium" ? "text-amber-400 border-amber-400/30" :
                              "text-green-400 border-green-400/30"
                            }
                          >
                            {s.riskLevel}
                          </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">{s.pattern}</div>
                        <div className="text-xs text-blue-400 mt-1">{s.recommendation}</div>
                      </div>
                    ))}
                  </div>
                )}
                {analyzeNetwork.data.recommendations?.length > 0 && (
                  <div className="mt-2">
                    <div className="text-xs font-medium mb-1">Recommendations</div>
                    <ul className="space-y-1">
                      {analyzeNetwork.data.recommendations.map((r: string, i: number) => (
                        <li key={i} className="text-xs text-muted-foreground flex gap-1">
                          <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0 mt-0.5" />
                          {r}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </CardContent>
          )}
        </Card>
      </div>

      {/* Alert Config Dialog */}
      <Dialog open={showAlertConfig} onOpenChange={setShowAlertConfig}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-amber-400" />
              Alert Configuration
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium mb-1 block">Repeat Offender Threshold</label>
              <p className="text-xs text-muted-foreground mb-2">
                Trigger an alert when a subject appears in this many or more incidents.
              </p>
              <Select value={alertThreshold} onValueChange={setAlertThreshold}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2">2 incidents</SelectItem>
                  <SelectItem value="3">3 incidents (default)</SelectItem>
                  <SelectItem value="4">4 incidents</SelectItem>
                  <SelectItem value="5">5 incidents</SelectItem>
                  <SelectItem value="10">10 incidents</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="bg-blue-500/5 border border-blue-500/20 rounded-lg p-3 text-sm text-blue-300">
              <Shield className="w-4 h-4 inline mr-1" />
              Alerts are generated when you click "Scan Repeat Offenders". Notifications are sent to the case manager via the platform notification system.
            </div>

            {/* SLA Configuration */}
            <div className="border-t border-border/30 pt-4">
              <div className="flex items-center gap-2 mb-3">
                <Timer className="w-4 h-4 text-amber-400" />
                <span className="text-sm font-medium">Escalation SLA Windows</span>
                {!canEditSla && (
                  <Badge variant="outline" className="text-[10px] text-muted-foreground border-muted-foreground/30 ml-auto">Read Only</Badge>
                )}
                {canEditSla && (
                  <Badge variant="outline" className="text-[10px] text-emerald-400 border-emerald-400/30 ml-auto">Admin</Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                {canEditSla ? "Set the maximum time (in minutes) before unacknowledged alerts are auto-escalated." : "SLA thresholds are configured by administrators. Contact your admin to modify these values."}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-red-400 mb-1 block">Critical</label>
                  <div className="flex items-center gap-1">
                    <Input
                      type="number"
                      min="1"
                      max="10080"
                      value={slaCritical}
                      onChange={(e) => setSlaCritical(e.target.value)}
                      className="h-8 text-sm"
                      disabled={!canEditSla}
                    />
                    <span className="text-xs text-muted-foreground">min</span>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-amber-400 mb-1 block">High</label>
                  <div className="flex items-center gap-1">
                    <Input
                      type="number"
                      min="1"
                      max="10080"
                      value={slaHigh}
                      onChange={(e) => setSlaHigh(e.target.value)}
                      className="h-8 text-sm"
                      disabled={!canEditSla}
                    />
                    <span className="text-xs text-muted-foreground">min</span>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-blue-400 mb-1 block">Medium</label>
                  <div className="flex items-center gap-1">
                    <Input
                      type="number"
                      min="1"
                      max="10080"
                      value={slaMedium}
                      onChange={(e) => setSlaMedium(e.target.value)}
                      className="h-8 text-sm"
                      disabled={!canEditSla}
                    />
                    <span className="text-xs text-muted-foreground">min</span>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-green-400 mb-1 block">Low</label>
                  <div className="flex items-center gap-1">
                    <Input
                      type="number"
                      min="1"
                      max="10080"
                      value={slaLow}
                      onChange={(e) => setSlaLow(e.target.value)}
                      className="h-8 text-sm"
                      disabled={!canEditSla}
                    />
                    <span className="text-xs text-muted-foreground">min</span>
                  </div>
                </div>
              </div>
              {canEditSla ? (
                <Button
                  size="sm"
                  className="w-full mt-3"
                  onClick={() => saveSlaConfig.mutate({
                    critical: parseInt(slaCritical) || 30,
                    high: parseInt(slaHigh) || 120,
                    medium: parseInt(slaMedium) || 480,
                    low: parseInt(slaLow) || 1440,
                  })}
                  disabled={saveSlaConfig.isPending}
                >
                  {saveSlaConfig.isPending ? (
                    <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...</>
                  ) : (
                    <><Settings className="w-3 h-3 mr-1" /> Save SLA Config</>
                  )}
                </Button>
              ) : (
                <div className="mt-3 text-center text-xs text-muted-foreground bg-muted/30 rounded-md py-2">
                  <Shield className="w-3 h-3 inline mr-1" /> Only admins and managers can modify SLA thresholds
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAlertConfig(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Notify Analyst Dialog */}
      <Dialog open={notifyAlertId !== null} onOpenChange={(open) => { if (!open) { setNotifyAlertId(null); setSelectedAnalystId(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="w-5 h-5 text-blue-400" />
              Notify Analyst — SLA Breach
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Select an analyst to notify about this SLA breach. They will receive an in-app notification with alert details.
            </p>
            <div className="space-y-2">
              <label className="text-sm font-medium">Select Analyst</label>
              <Select value={selectedAnalystId} onValueChange={setSelectedAnalystId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose an analyst..." />
                </SelectTrigger>
                <SelectContent>
                  {(analystsQuery.data || []).map((analyst: any) => (
                    <SelectItem key={analyst.id} value={String(analyst.id)}>
                      {analyst.name}{analyst.email ? ` (${analyst.email})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setNotifyAlertId(null); setSelectedAnalystId(""); }}>Cancel</Button>
            <Button
              disabled={!selectedAnalystId || notifyAnalystMut.isPending}
              onClick={() => {
                const analyst = (analystsQuery.data || []).find((a: any) => String(a.id) === selectedAnalystId);
                if (notifyAlertId && analyst) {
                  notifyAnalystMut.mutate({
                    alertId: notifyAlertId,
                    analystName: analyst.name,
                    analystEmail: analyst.email,
                  });
                }
              }}
            >
              {notifyAnalystMut.isPending ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Send className="w-4 h-4 mr-1" />}
              Send Notification
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
