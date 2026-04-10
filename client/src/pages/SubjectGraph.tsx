import { useState, useEffect, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, Network, Users, FileText, Shield, AlertTriangle, Brain, ZoomIn, ZoomOut, Maximize2, Filter, RefreshCw } from "lucide-react";
import * as d3 from "d3";

// ─── Types ─────────────────────────────────────────────────────────────────

interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  type: "subject" | "incident" | "evidence";
  label: string;
  count?: number;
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

// ─── Component ─────────────────────────────────────────────────────────────

export default function SubjectGraph() {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [subjectFilter, setSubjectFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [dimensions, setDimensions] = useState({ width: 900, height: 600 });

  const { data: graphData, isLoading, refetch } = trpc.aiTimeline.getSubjectGraphData.useQuery({
    subjectFilter: subjectFilter || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  });

  const analyzeNetwork = trpc.aiTimeline.analyzeSubjectNetwork.useMutation();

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

    // Verify all edge sources/targets exist in nodes
    const nodeIds = new Set(nodes.map(n => n.id));
    const validEdges = edges.filter(e => {
      const sourceId = typeof e.source === "string" ? e.source : (e.source as any).id;
      const targetId = typeof e.target === "string" ? e.target : (e.target as any).id;
      return nodeIds.has(sourceId) && nodeIds.has(targetId);
    });

    // Create zoom group
    const g = svg.append("g");

    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on("zoom", (event) => {
        g.attr("transform", event.transform);
      });

    svg.call(zoom);

    // Force simulation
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
      .attr("stroke-opacity", 0.4)
      .attr("stroke-width", (d: any) => d.severity === "high" ? 2.5 : d.severity === "medium" ? 1.5 : 1);

    // Draw edge labels
    const linkLabel = g.append("g")
      .selectAll("text")
      .data(validEdges)
      .join("text")
      .attr("font-size", 8)
      .attr("fill", "#6b7280")
      .attr("text-anchor", "middle")
      .text((d: any) => d.type.replace(/_/g, " "));

    // Draw nodes
    const node = g.append("g")
      .selectAll("g")
      .data(nodes)
      .join("g")
      .style("cursor", "pointer")
      .on("click", (_event: any, d: GraphNode) => {
        setSelectedNode(d);
      })
      .call(d3.drag<any, GraphNode>()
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
        })
      );

    // Node circles
    node.append("circle")
      .attr("r", (d: GraphNode) => {
        if (d.type === "subject") return 16 + (d.count || 1) * 3;
        if (d.type === "incident") return 12;
        return 8;
      })
      .attr("fill", (d: GraphNode) => NODE_COLORS[d.type] || "#6b7280")
      .attr("fill-opacity", 0.8)
      .attr("stroke", (d: GraphNode) => NODE_COLORS[d.type] || "#6b7280")
      .attr("stroke-width", 2)
      .attr("stroke-opacity", 0.3);

    // Node icons (text-based)
    node.append("text")
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "central")
      .attr("font-size", (d: GraphNode) => d.type === "subject" ? 14 : 10)
      .attr("fill", "white")
      .text((d: GraphNode) => {
        if (d.type === "subject") return "👤";
        if (d.type === "incident") return "📋";
        return "📎";
      });

    // Node labels
    node.append("text")
      .attr("dy", (d: GraphNode) => {
        if (d.type === "subject") return 28 + (d.count || 1) * 3;
        if (d.type === "incident") return 22;
        return 18;
      })
      .attr("text-anchor", "middle")
      .attr("font-size", 10)
      .attr("fill", "#d1d5db")
      .attr("font-weight", (d: GraphNode) => d.type === "subject" ? "bold" : "normal")
      .text((d: GraphNode) => d.label.length > 20 ? d.label.slice(0, 20) + "…" : d.label);

    // Count badge for subjects
    node.filter((d: GraphNode) => d.type === "subject" && (d.count || 0) > 1)
      .append("circle")
      .attr("cx", 12)
      .attr("cy", -12)
      .attr("r", 8)
      .attr("fill", "#f59e0b");

    node.filter((d: GraphNode) => d.type === "subject" && (d.count || 0) > 1)
      .append("text")
      .attr("x", 12)
      .attr("y", -12)
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "central")
      .attr("font-size", 9)
      .attr("font-weight", "bold")
      .attr("fill", "white")
      .text((d: GraphNode) => d.count || 0);

    // Tick
    simulation.on("tick", () => {
      link
        .attr("x1", (d: any) => d.source.x)
        .attr("y1", (d: any) => d.source.y)
        .attr("x2", (d: any) => d.target.x)
        .attr("y2", (d: any) => d.target.y);

      linkLabel
        .attr("x", (d: any) => (d.source.x + d.target.x) / 2)
        .attr("y", (d: any) => (d.source.y + d.target.y) / 2);

      node.attr("transform", (d: GraphNode) => `translate(${d.x},${d.y})`);
    });

    return () => { simulation.stop(); };
  }, [graphData, dimensions]);

  const handleZoomIn = () => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    svg.transition().duration(300).call(
      d3.zoom<SVGSVGElement, unknown>().scaleExtent([0.1, 4]).on("zoom", (event) => {
        svg.select("g").attr("transform", event.transform);
      }).scaleBy as any,
      1.5
    );
  };

  const handleZoomOut = () => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    svg.transition().duration(300).call(
      d3.zoom<SVGSVGElement, unknown>().scaleExtent([0.1, 4]).on("zoom", (event) => {
        svg.select("g").attr("transform", event.transform);
      }).scaleBy as any,
      0.67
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
            onClick={() => analyzeNetwork.mutate()}
            disabled={analyzeNetwork.isPending}
          >
            {analyzeNetwork.isPending ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Brain className="w-4 h-4 mr-1" />}
            AI Analysis
          </Button>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4 mr-1" /> Refresh
          </Button>
        </div>
      </div>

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
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={handleZoomIn}>
                    <ZoomIn className="w-4 h-4" />
                  </Button>
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={handleZoomOut}>
                    <ZoomOut className="w-4 h-4" />
                  </Button>
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={handleFitView}>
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
    </div>
  );
}
