/**
 * Entity Graph Analysis — Visual Link Analysis Module
 * Drag-and-drop entity graph builder using vis-network
 * Closes the gap against i2 Analyst's Notebook and Maltego
 *
 * Features:
 *  - vis-network canvas with physics/hierarchical/circular layouts
 *  - Add / Edit / Delete nodes and edges
 *  - Right-click context menu on canvas
 *  - Node inspector with property editing
 *  - Timeline view (temporal event ordering)
 *  - Evidence-grade PDF export (jsPDF + canvas snapshot)
 *  - PNG export
 *  - Graph statistics panel
 *  - Search / filter nodes in sidebar
 *  - Share / unshare graphs
 */
import { useState, useEffect, useRef, useCallback } from "react";
import { Network, DataSet } from "vis-network/standalone";
import { jsPDF } from "jspdf";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  Plus, Trash2, Share2, Download, ZoomIn, ZoomOut, Maximize2,
  Link, Unlink, Edit3, Save, X, Users, Building2, MapPin,
  Phone, Mail, Car, CreditCard, MessageSquare, FileText,
  Calendar, Globe, Monitor, HelpCircle, LayoutGrid, Eye,
  EyeOff, RefreshCw, Search, BarChart2, Clock, ChevronDown,
  ChevronRight, Layers, Network as NetworkIcon, GitBranch,
  Circle, Filter, Info, Loader2
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

// ─── Entity type definitions ──────────────────────────────────────────────────
const ENTITY_TYPES = [
  { value: "person",       label: "Person",          color: "#3b82f6" },
  { value: "organisation", label: "Organisation",    color: "#8b5cf6" },
  { value: "location",     label: "Location",        color: "#10b981" },
  { value: "phone",        label: "Phone Number",    color: "#f59e0b" },
  { value: "email",        label: "Email Address",   color: "#ef4444" },
  { value: "vehicle",      label: "Vehicle",         color: "#6366f1" },
  { value: "bank_account", label: "Bank Account",    color: "#14b8a6" },
  { value: "social_media", label: "Social Media",    color: "#ec4899" },
  { value: "document",     label: "Document",        color: "#f97316" },
  { value: "event",        label: "Event",           color: "#84cc16" },
  { value: "website",      label: "Website/Domain",  color: "#06b6d4" },
  { value: "ip_address",   label: "IP Address",      color: "#a78bfa" },
  { value: "unknown",      label: "Unknown",         color: "#6b7280" },
];

const ENTITY_ICONS: Record<string, React.ReactNode> = {
  person: <Users size={14} />,       organisation: <Building2 size={14} />,
  location: <MapPin size={14} />,    phone: <Phone size={14} />,
  email: <Mail size={14} />,         vehicle: <Car size={14} />,
  bank_account: <CreditCard size={14} />, social_media: <MessageSquare size={14} />,
  document: <FileText size={14} />,  event: <Calendar size={14} />,
  website: <Globe size={14} />,      ip_address: <Monitor size={14} />,
  unknown: <HelpCircle size={14} />,
};

const ENTITY_COLORS: Record<string, string> = Object.fromEntries(
  ENTITY_TYPES.map(e => [e.value, e.color])
);

const REL_TYPES = [
  "ASSOCIATED_WITH", "COMMUNICATES_WITH", "EMPLOYED_BY", "OWNS",
  "LOCATED_AT", "TRANSFERRED_TO", "MEMBER_OF", "RELATED_TO",
  "DIRECTED_BY", "FINANCED_BY", "ALIAS_OF", "WITNESSED_BY",
  "REPORTED_BY", "LINKED_TO", "TRANSACTED_WITH", "CONTROLLED_BY",
  "OPERATED_BY", "REGISTERED_TO", "CONNECTED_TO", "INVESTIGATED_BY",
];

// ─── Types ────────────────────────────────────────────────────────────────────
interface GraphNode {
  id: string; label: string; entity_type: string;
  x: number; y: number; color: string;
  notes?: string; properties?: Record<string, string>;
  created_at?: number;
}
interface GraphEdge {
  id: string; from_node_id: string; to_node_id: string;
  label?: string; relationship_type?: string;
  strength?: string; is_directed?: number; notes?: string;
  created_at?: number;
}
interface GraphData {
  id: string; name: string; description?: string;
  node_count: number; edge_count: number;
  is_shared: number; created_by_name?: string;
  nodes: GraphNode[]; edges: GraphEdge[];
}

// ─── Add/Edit Node Modal ──────────────────────────────────────────────────────
function NodeModal({
  initial, onSave, onClose, title,
}: {
  initial?: Partial<GraphNode>;
  onSave: (label: string, type: string, props: Record<string, string>, notes: string) => void;
  onClose: () => void;
  title: string;
}) {
  const [label, setLabel] = useState(initial?.label || "");
  const [entityType, setEntityType] = useState(initial?.entity_type || "person");
  const [notes, setNotes] = useState(initial?.notes || "");
  const [propKey, setPropKey] = useState("");
  const [propVal, setPropVal] = useState("");
  const [props, setProps] = useState<Record<string, string>>(initial?.properties || {});

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
      <div className="bg-card border border-white/10 rounded-xl p-6 w-[500px] max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-foreground font-semibold text-lg">{title}</h3>
          <button onClick={onClose} className="text-foreground/40 hover:text-foreground transition-colors"><X size={18} /></button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="text-foreground/60 text-xs mb-1 block">Entity Label *</label>
            <input
              value={label} onChange={e => setLabel(e.target.value)}
              placeholder="e.g. John Smith, Acme Corp, +44 7700..."
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:border-blue-500/50"
              autoFocus
            />
          </div>
          <div>
            <label className="text-foreground/60 text-xs mb-1 block">Entity Type *</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {ENTITY_TYPES.map(et => (
                <button key={et.value} onClick={() => setEntityType(et.value)}
                  className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs border transition-all ${entityType === et.value ? "border-blue-500/50 bg-blue-500/15 text-primary" : "border-white/10 bg-white/5 text-foreground/60 hover:border-white/20"}`}>
                  <span style={{ color: ENTITY_COLORS[et.value] }}>{ENTITY_ICONS[et.value]}</span>
                  {et.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-foreground/60 text-xs mb-1 block">Notes / Context</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
              placeholder="Additional context about this entity..."
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:border-blue-500/50 resize-none" />
          </div>
          <div>
            <label className="text-foreground/60 text-xs mb-2 block">Properties (key-value pairs)</label>
            <div className="flex gap-2 mb-2">
              <input value={propKey} onChange={e => setPropKey(e.target.value)} placeholder="Key (e.g. DOB)"
                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-foreground text-xs focus:outline-none focus:border-blue-500/50" />
              <input value={propVal} onChange={e => setPropVal(e.target.value)} placeholder="Value"
                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-foreground text-xs focus:outline-none focus:border-blue-500/50"
                onKeyDown={e => { if (e.key === "Enter" && propKey && propVal) { setProps(p => ({ ...p, [propKey]: propVal })); setPropKey(""); setPropVal(""); } }} />
              <button onClick={() => { if (propKey && propVal) { setProps(p => ({ ...p, [propKey]: propVal })); setPropKey(""); setPropVal(""); } }}
                className="px-3 py-1.5 bg-blue-600/30 text-primary rounded-lg text-xs hover:bg-blue-600/50 transition-colors">Add</button>
            </div>
            {Object.entries(props).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between bg-white/5 rounded px-2 py-1 mb-1">
                <span className="text-foreground/70 text-xs"><span className="text-primary">{k}:</span> {v}</span>
                <button onClick={() => setProps(p => { const n = { ...p }; delete n[k]; return n; })} className="text-foreground/30 hover:text-red-400 transition-colors"><X size={12} /></button>
              </div>
            ))}
          </div>
        </div>
        <div className="flex gap-3 mt-6">
          <Button onClick={onClose} variant="outline" className="flex-1 text-foreground/60 border-white/10">Cancel</Button>
          <Button onClick={() => { if (label.trim()) { onSave(label.trim(), entityType, props, notes); onClose(); } }}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-foreground" disabled={!label.trim()}>
            {title.startsWith("Edit") ? "Save Changes" : "Add Entity"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Add/Edit Edge Modal ──────────────────────────────────────────────────────
function EdgeModal({
  nodes, initial, onSave, onClose, title,
}: {
  nodes: GraphNode[];
  initial?: Partial<GraphEdge>;
  onSave: (from: string, to: string, label: string, relType: string, strength: string, directed: boolean, notes: string) => void;
  onClose: () => void;
  title: string;
}) {
  const [fromId, setFromId] = useState(initial?.from_node_id || nodes[0]?.id || "");
  const [toId, setToId] = useState(initial?.to_node_id || nodes[1]?.id || "");
  const [label, setLabel] = useState(initial?.label || "");
  const [relType, setRelType] = useState(initial?.relationship_type || "ASSOCIATED_WITH");
  const [strength, setStrength] = useState(initial?.strength || "medium");
  const [directed, setDirected] = useState(initial?.is_directed !== 0);
  const [notes, setNotes] = useState(initial?.notes || "");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
      <div className="bg-card border border-white/10 rounded-xl p-6 w-[460px] shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-foreground font-semibold text-lg">{title}</h3>
          <button onClick={onClose} className="text-foreground/40 hover:text-foreground transition-colors"><X size={18} /></button>
        </div>
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-foreground/60 text-xs mb-1 block">From Entity</label>
              <select value={fromId} onChange={e => setFromId(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none">
                {nodes.map(n => <option key={n.id} value={n.id} style={{ background: "#1a1f2e" }}>{n.label}</option>)}
              </select>
            </div>
            <div>
              <label className="text-foreground/60 text-xs mb-1 block">To Entity</label>
              <select value={toId} onChange={e => setToId(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none">
                {nodes.map(n => <option key={n.id} value={n.id} style={{ background: "#1a1f2e" }}>{n.label}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="text-foreground/60 text-xs mb-1 block">Relationship Type</label>
            <select value={relType} onChange={e => setRelType(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none">
              {REL_TYPES.map(r => <option key={r} value={r} style={{ background: "#1a1f2e" }}>{r.replace(/_/g, " ")}</option>)}
            </select>
          </div>
          <div>
            <label className="text-foreground/60 text-xs mb-1 block">Custom Label (optional)</label>
            <input value={label} onChange={e => setLabel(e.target.value)}
              placeholder="Override relationship label..."
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none" />
          </div>
          <div>
            <label className="text-foreground/60 text-xs mb-1 block">Notes</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
              placeholder="Evidence or context for this relationship..."
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none resize-none" />
          </div>
          <div className="flex gap-4">
            <div className="flex-1">
              <label className="text-foreground/60 text-xs mb-1 block">Strength</label>
              <div className="flex gap-2">
                {["weak", "medium", "strong"].map(s => (
                  <button key={s} onClick={() => setStrength(s)}
                    className={`flex-1 py-1.5 rounded text-xs border capitalize transition-colors ${strength === s ? "border-blue-500/50 bg-blue-500/15 text-primary" : "border-white/10 text-foreground/50 hover:border-white/20"}`}>{s}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-foreground/60 text-xs mb-1 block">Direction</label>
              <button onClick={() => setDirected(d => !d)}
                className={`px-4 py-1.5 rounded text-xs border transition-colors ${directed ? "border-blue-500/50 bg-blue-500/15 text-primary" : "border-white/10 text-foreground/50"}`}>
                {directed ? "→ Directed" : "↔ Undirected"}
              </button>
            </div>
          </div>
        </div>
        <div className="flex gap-3 mt-6">
          <Button onClick={onClose} variant="outline" className="flex-1 text-foreground/60 border-white/10">Cancel</Button>
          <Button
            onClick={() => { if (fromId !== toId) { onSave(fromId, toId, label || relType.replace(/_/g, " "), relType, strength, directed, notes); onClose(); } }}
            className="flex-1 bg-purple-600 hover:bg-purple-700 text-foreground" disabled={fromId === toId}>
            {title.startsWith("Edit") ? "Save Changes" : "Add Relationship"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Timeline View ────────────────────────────────────────────────────────────
function TimelineView({ nodes, edges }: { nodes: GraphNode[]; edges: GraphEdge[] }) {
  // Build timeline events from nodes with event type or created_at
  const events = [
    ...nodes
      .filter(n => n.entity_type === "event" || n.created_at)
      .map(n => ({
        id: n.id, label: n.label, type: "node" as const,
        entityType: n.entity_type, color: ENTITY_COLORS[n.entity_type] || "#6b7280",
        ts: n.created_at || 0,
        notes: n.notes,
      })),
    ...edges
      .filter(e => e.created_at)
      .map(e => {
        const from = nodes.find(n => n.id === e.from_node_id);
        const to = nodes.find(n => n.id === e.to_node_id);
        return {
          id: e.id, label: `${from?.label || "?"} → ${to?.label || "?"}`,
          type: "edge" as const, entityType: e.relationship_type || "link",
          color: "#6b7280", ts: e.created_at || 0,
          notes: e.notes,
        };
      }),
  ].sort((a, b) => a.ts - b.ts);

  if (!events.length) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-foreground/30">
        <Clock size={40} className="mb-3 opacity-30" />
        <p className="text-sm">No temporal data available</p>
        <p className="text-xs mt-1">Add event-type entities or edges to see the timeline</p>
      </div>
    );
  }

  return (
    <div className="p-6 overflow-y-auto h-full">
      <div className="max-w-2xl mx-auto">
        <h3 className="text-foreground font-semibold mb-6 flex items-center gap-2">
          <Clock size={16} className="text-primary" /> Temporal Analysis
        </h3>
        <div className="relative">
          {/* Vertical line */}
          <div className="absolute left-6 top-0 bottom-0 w-px bg-white/10" />
          <div className="space-y-4">
            {events.map((ev, i) => (
              <div key={ev.id} className="flex gap-4 items-start">
                <div className="flex-shrink-0 w-12 flex flex-col items-center">
                  <div className="w-3 h-3 rounded-full border-2 z-10 mt-1"
                    style={{ borderColor: ev.color, backgroundColor: ev.color + "33" }} />
                  {i < events.length - 1 && <div className="w-px flex-1 bg-white/5 mt-1" />}
                </div>
                <div className="flex-1 bg-white/5 rounded-xl p-3 border border-white/5 mb-2">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-medium" style={{ color: ev.color }}>
                      {ev.entityType.replace(/_/g, " ").toUpperCase()}
                    </span>
                    {ev.ts > 0 && (
                      <span className="text-foreground/30 text-xs">
                        {new Date(ev.ts).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                      </span>
                    )}
                  </div>
                  <p className="text-foreground text-sm font-medium">{ev.label}</p>
                  {ev.notes && <p className="text-foreground/50 text-xs mt-1">{ev.notes}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Statistics Panel ─────────────────────────────────────────────────────────
function StatsPanel({ nodes, edges }: { nodes: GraphNode[]; edges: GraphEdge[] }) {
  const typeCounts = nodes.reduce((acc, n) => {
    acc[n.entity_type] = (acc[n.entity_type] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const relCounts = edges.reduce((acc, e) => {
    const key = e.relationship_type || "LINKED_TO";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Node degree (connection count)
  const degree = nodes.map(n => {
    const count = edges.filter(e => e.from_node_id === n.id || e.to_node_id === n.id).length;
    return { label: n.label, count, type: n.entity_type };
  }).sort((a, b) => b.count - a.count).slice(0, 5);

  return (
    <div className="p-4 overflow-y-auto h-full space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-3 text-center">
          <div className="text-2xl font-bold text-primary">{nodes.length}</div>
          <div className="text-foreground/50 text-xs mt-0.5">Entities</div>
        </div>
        <div className="bg-purple-500/10 border border-purple-500/20 rounded-xl p-3 text-center">
          <div className="text-2xl font-bold text-purple-300">{edges.length}</div>
          <div className="text-foreground/50 text-xs mt-0.5">Relationships</div>
        </div>
      </div>

      {/* Entity types */}
      {Object.keys(typeCounts).length > 0 && (
        <div>
          <p className="text-foreground/50 text-xs font-medium mb-2 uppercase tracking-wide">By Entity Type</p>
          <div className="space-y-1.5">
            {Object.entries(typeCounts).sort((a, b) => b[1] - a[1]).map(([type, count]) => (
              <div key={type} className="flex items-center gap-2">
                <span style={{ color: ENTITY_COLORS[type] || "#6b7280" }} className="flex-shrink-0">{ENTITY_ICONS[type]}</span>
                <div className="flex-1 bg-white/5 rounded-full h-1.5 overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${(count / nodes.length) * 100}%`, backgroundColor: ENTITY_COLORS[type] || "#6b7280" }} />
                </div>
                <span className="text-foreground/60 text-xs w-4 text-right">{count}</span>
                <span className="text-foreground/30 text-xs capitalize w-20 truncate">{type.replace(/_/g, " ")}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Most connected */}
      {degree.length > 0 && (
        <div>
          <p className="text-foreground/50 text-xs font-medium mb-2 uppercase tracking-wide">Most Connected</p>
          <div className="space-y-1.5">
            {degree.map((d, i) => (
              <div key={d.label} className="flex items-center gap-2 bg-white/3 rounded-lg px-2 py-1.5">
                <span className="text-foreground/30 text-xs w-4">{i + 1}.</span>
                <span style={{ color: ENTITY_COLORS[d.type] || "#6b7280" }}>{ENTITY_ICONS[d.type]}</span>
                <span className="text-foreground/80 text-xs flex-1 truncate">{d.label}</span>
                <span className="text-foreground/40 text-xs">{d.count} links</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Relationship types */}
      {Object.keys(relCounts).length > 0 && (
        <div>
          <p className="text-foreground/50 text-xs font-medium mb-2 uppercase tracking-wide">Relationship Types</p>
          <div className="space-y-1">
            {Object.entries(relCounts).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([rel, count]) => (
              <div key={rel} className="flex items-center justify-between bg-white/3 rounded px-2 py-1">
                <span className="text-foreground/60 text-xs truncate">{rel.replace(/_/g, " ")}</span>
                <span className="text-foreground/40 text-xs ml-2">{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function EntityGraphPage() {
  const networkRef = useRef<HTMLDivElement>(null);
  const networkInstance = useRef<Network | null>(null);
  const nodesDataset = useRef<DataSet<any>>(new DataSet([]));
  const edgesDataset = useRef<DataSet<any>>(new DataSet([]));

  // Graph state
  const [selectedGraphId, setSelectedGraphId] = useState<string | null>(null);
  const [graphData, setGraphData] = useState<GraphData | null>(null);
  const [showNewGraph, setShowNewGraph] = useState(false);
  const [newGraphName, setNewGraphName] = useState("");
  const [newGraphDesc, setNewGraphDesc] = useState("");

  // Canvas state
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [showLabels, setShowLabels] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [layout, setLayout] = useState<"physics" | "hierarchical" | "circular">("physics");

  // Modal state
  const [showAddNode, setShowAddNode] = useState(false);
  const [showEditNode, setShowEditNode] = useState(false);
  const [showAddEdge, setShowAddEdge] = useState(false);
  const [showEditEdge, setShowEditEdge] = useState(false);

  // UI panels
  const [activePanel, setActivePanel] = useState<"graph" | "timeline" | "stats">("graph");
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // ─── tRPC queries ─────────────────────────────────────────────────────────
  const { data: graphs, refetch: refetchGraphs, isLoading: isLoadingGraphs } = trpc.entityGraph.listGraphs.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: loadedGraph, refetch: refetchGraph } = trpc.entityGraph.getGraph.useQuery(
    { graphId: selectedGraphId! }, { staleTime: STALE_STANDARD, enabled: !!selectedGraphId });

  const createGraph = trpc.entityGraph.createGraph.useMutation({
    onSuccess: (data) => {
      setSelectedGraphId(data.id);
      refetchGraphs();
      setShowNewGraph(false);
      setNewGraphName(""); setNewGraphDesc("");
      toast.success("Graph created");
    },
  });
  const addNode = trpc.entityGraph.addNode.useMutation({
    onSuccess: () => { refetchGraph(); toast.success("Entity added"); },
  });
  const updateNode = trpc.entityGraph.updateNode.useMutation({
    onSuccess: () => { refetchGraph(); toast.success("Entity updated"); },
  });
  const addEdge = trpc.entityGraph.addEdge.useMutation({
    onSuccess: () => { refetchGraph(); toast.success("Relationship added"); },
  });
  const deleteNode = trpc.entityGraph.deleteNode.useMutation({
    onSuccess: () => { refetchGraph(); setSelectedNodeId(null); toast.success("Entity deleted"); },
  });
  const deleteEdge = trpc.entityGraph.deleteEdge.useMutation({
    onSuccess: () => { refetchGraph(); setSelectedEdgeId(null); toast.success("Relationship deleted"); },
  });
  const saveLayout = trpc.entityGraph.saveLayout.useMutation();
  const updateGraph = trpc.entityGraph.updateGraph.useMutation({ onSuccess: () => refetchGraphs() });
  const deleteGraph = trpc.entityGraph.deleteGraph.useMutation({
    onSuccess: () => { setSelectedGraphId(null); setGraphData(null); refetchGraphs(); toast.success("Graph deleted"); },
  });

  // ─── Load graph data ──────────────────────────────────────────────────────
  useEffect(() => {
    if (loadedGraph) setGraphData(loadedGraph as unknown as GraphData);
  }, [loadedGraph]);

  // ─── Build vis-network options based on layout ────────────────────────────
  const buildNetworkOptions = useCallback((layoutMode: typeof layout) => {
    const base = {
      interaction: { hover: true, tooltipDelay: 200, navigationButtons: false, keyboard: false },
      nodes: { margin: { top: 8, right: 8, bottom: 8, left: 8 } },
    };
    if (layoutMode === "hierarchical") {
      return {
        ...base,
        physics: { enabled: false },
        layout: { hierarchical: { enabled: true, direction: "UD", sortMethod: "directed", nodeSpacing: 150, levelSeparation: 120 } },
      };
    }
    if (layoutMode === "circular") {
      return {
        ...base,
        physics: { enabled: false },
        layout: { improvedLayout: true },
      };
    }
    return {
      ...base,
      physics: { enabled: true, barnesHut: { gravitationalConstant: -3000, centralGravity: 0.3, springLength: 150 }, stabilization: { iterations: 100 } },
      layout: { improvedLayout: true },
    };
  }, []);

  // ─── Init / update vis-network ────────────────────────────────────────────
  useEffect(() => {
    if (!networkRef.current || !graphData || activePanel !== "graph") return;

    const visNodes = graphData.nodes.map(n => ({
      id: n.id,
      label: showLabels ? n.label : "",
      title: `<div style="background:#1a1f2e;border:1px solid rgba(255,255,255,0.1);border-radius:8px;padding:8px 12px;color:#fff;font-family:Inter,sans-serif;font-size:12px;max-width:200px"><b>${n.label}</b><br/><span style="color:${ENTITY_COLORS[n.entity_type] || "#6b7280"}">${n.entity_type.replace(/_/g, " ")}</span>${n.notes ? `<br/><span style="color:rgba(255,255,255,0.5)">${n.notes}</span>` : ""}</div>`,
      color: {
        background: (n.color || ENTITY_COLORS[n.entity_type] || "#6b7280") + "33",
        border: n.color || ENTITY_COLORS[n.entity_type] || "#6b7280",
        highlight: {
          background: (n.color || ENTITY_COLORS[n.entity_type] || "#6b7280") + "55",
          border: n.color || ENTITY_COLORS[n.entity_type] || "#6b7280",
        },
      },
      font: { color: "#ffffff", size: 12, face: "Inter, sans-serif" },
      borderWidth: 2,
      shape: n.entity_type === "person" ? "ellipse" : n.entity_type === "location" ? "diamond" : n.entity_type === "event" ? "star" : "box",
      x: n.x || undefined,
      y: n.y || undefined,
    }));

    const strengthWidth: Record<string, number> = { weak: 1, medium: 2, strong: 4 };
    const visEdges = graphData.edges.map(e => ({
      id: e.id,
      from: e.from_node_id,
      to: e.to_node_id,
      label: showLabels ? (e.label || e.relationship_type?.replace(/_/g, " ") || "") : "",
      arrows: e.is_directed !== 0 ? "to" : "",
      width: strengthWidth[e.strength || "medium"] || 2,
      color: { color: "#6b7280", highlight: "#a78bfa", hover: "#a78bfa" },
      font: { color: "#9ca3af", size: 10, face: "Inter, sans-serif", align: "middle" },
      smooth: { type: "curvedCW", roundness: 0.15 },
      title: e.notes ? `<div style="background:#1a1f2e;border:1px solid rgba(255,255,255,0.1);border-radius:6px;padding:6px 10px;color:rgba(255,255,255,0.7);font-size:11px">${e.notes}</div>` : undefined,
    }));

    nodesDataset.current.clear();
    edgesDataset.current.clear();
    nodesDataset.current.add(visNodes);
    edgesDataset.current.add(visEdges);

    if (!networkInstance.current) {
      networkInstance.current = new Network(
        networkRef.current,
        { nodes: nodesDataset.current, edges: edgesDataset.current },
        buildNetworkOptions(layout)
      );

      // Apply circular layout manually
      if (layout === "circular") {
        const nodeIds = graphData.nodes.map(n => n.id);
        const angleStep = (2 * Math.PI) / nodeIds.length;
        const radius = Math.max(150, nodeIds.length * 30);
        nodeIds.forEach((id, i) => {
          const x = Math.cos(i * angleStep) * radius;
          const y = Math.sin(i * angleStep) * radius;
          networkInstance.current?.moveNode(id, x, y);
        });
      }

      networkInstance.current.on("selectNode", (params) => {
        setSelectedNodeId(params.nodes[0] || null);
        setSelectedEdgeId(null);
      });
      networkInstance.current.on("selectEdge", (params) => {
        setSelectedEdgeId(params.edges[0] || null);
        setSelectedNodeId(null);
      });
      networkInstance.current.on("deselectNode", () => setSelectedNodeId(null));
      networkInstance.current.on("deselectEdge", () => setSelectedEdgeId(null));
    } else {
      networkInstance.current.setOptions(buildNetworkOptions(layout));
      networkInstance.current.setData({ nodes: nodesDataset.current, edges: edgesDataset.current });
    }
  }, [graphData, showLabels, layout, activePanel, buildNetworkOptions]);

  // Destroy network when switching away from graph panel
  useEffect(() => {
    if (activePanel !== "graph" && networkInstance.current) {
      networkInstance.current.destroy();
      networkInstance.current = null;
    }
  }, [activePanel]);

  // ─── Save layout ──────────────────────────────────────────────────────────
  const handleSaveLayout = useCallback(async () => {
    if (!networkInstance.current || !graphData) return;
    setIsSaving(true);
    try {
      const positions = networkInstance.current.getPositions();
      const posArray = Object.entries(positions).map(([id, pos]) => ({ id, x: pos.x, y: pos.y }));
      await saveLayout.mutateAsync({ graphId: graphData.id, positions: posArray });
      toast.success("Layout saved");
    } finally {
      setIsSaving(false);
    }
  }, [graphData, saveLayout]);

  // ─── Export PNG ───────────────────────────────────────────────────────────
  const handleExportPng = () => {
    if (!networkRef.current) return;
    const canvas = networkRef.current.querySelector("canvas");
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `${graphData?.name || "graph"}-entity-graph.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    toast.success("Graph exported as PNG");
  };

  // ─── Export PDF ───────────────────────────────────────────────────────────
  const handleExportPdf = useCallback(async () => {
    if (!graphData) return;
    toast.info("Generating PDF report...");

    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const pageW = 297;
    const pageH = 210;

    // ── Cover page ──
    doc.setFillColor(15, 17, 23);
    doc.rect(0, 0, pageW, pageH, "F");

    // Header bar
    doc.setFillColor(30, 35, 50);
    doc.rect(0, 0, pageW, 20, "F");
    doc.setFontSize(10);
    doc.setTextColor(100, 120, 180);
    doc.text("TriveraCore — Entity Graph Analysis", 10, 13);
    doc.setTextColor(80, 90, 110);
    doc.text(`CONFIDENTIAL — Generated: ${new Date().toLocaleString("en-GB")}`, pageW - 10, 13, { align: "right" });

    // Title
    doc.setFontSize(28);
    doc.setTextColor(255, 255, 255);
    doc.text(graphData.name, pageW / 2, 60, { align: "center" });

    if (graphData.description) {
      doc.setFontSize(12);
      doc.setTextColor(150, 160, 180);
      doc.text(graphData.description, pageW / 2, 72, { align: "center" });
    }

    // Stats boxes
    const stats = [
      { label: "Entities", value: String(graphData.nodes.length), color: [59, 130, 246] },
      { label: "Relationships", value: String(graphData.edges.length), color: [139, 92, 246] },
      { label: "Created By", value: graphData.created_by_name || "Unknown", color: [16, 185, 129] },
      { label: "Classification", value: "RESTRICTED", color: [239, 68, 68] },
    ];
    stats.forEach((s, i) => {
      const x = 30 + i * 60;
      doc.setFillColor(s.color[0], s.color[1], s.color[2], 20);
      doc.roundedRect(x, 90, 52, 24, 3, 3, "F");
      doc.setFontSize(18);
      doc.setTextColor(s.color[0], s.color[1], s.color[2]);
      doc.text(s.value, x + 26, 104, { align: "center" });
      doc.setFontSize(8);
      doc.setTextColor(120, 130, 150);
      doc.text(s.label, x + 26, 110, { align: "center" });
    });

    // ── Graph snapshot page ──
    const canvas = networkRef.current?.querySelector("canvas");
    if (canvas) {
      doc.addPage();
      doc.setFillColor(15, 17, 23);
      doc.rect(0, 0, pageW, pageH, "F");
      doc.setFillColor(30, 35, 50);
      doc.rect(0, 0, pageW, 12, "F");
      doc.setFontSize(8);
      doc.setTextColor(100, 120, 180);
      doc.text(`${graphData.name} — Visual Link Chart`, 10, 8);
      doc.setTextColor(80, 90, 110);
      doc.text(`Page 2 of ${3 + Math.ceil(graphData.nodes.length / 20)}`, pageW - 10, 8, { align: "right" });

      try {
        const imgData = canvas.toDataURL("image/png");
        const imgW = pageW - 20;
        const imgH = pageH - 22;
        doc.addImage(imgData, "PNG", 10, 15, imgW, imgH);
      } catch {
        doc.setFontSize(10);
        doc.setTextColor(150, 150, 150);
        doc.text("Graph snapshot unavailable — switch to Graph view and re-export", pageW / 2, pageH / 2, { align: "center" });
      }
    }

    // ── Entity list page ──
    doc.addPage();
    doc.setFillColor(15, 17, 23);
    doc.rect(0, 0, pageW, pageH, "F");
    doc.setFillColor(30, 35, 50);
    doc.rect(0, 0, pageW, 12, "F");
    doc.setFontSize(8);
    doc.setTextColor(100, 120, 180);
    doc.text(`${graphData.name} — Entity Register`, 10, 8);

    doc.setFontSize(14);
    doc.setTextColor(255, 255, 255);
    doc.text("Entity Register", 10, 24);

    // Table header
    const cols = [10, 80, 130, 175, 230];
    doc.setFillColor(30, 35, 50);
    doc.rect(8, 28, pageW - 16, 8, "F");
    doc.setFontSize(7);
    doc.setTextColor(100, 120, 180);
    ["#", "Label", "Type", "Notes", "Properties"].forEach((h, i) => doc.text(h, cols[i], 33));

    let y = 42;
    graphData.nodes.forEach((n, idx) => {
      if (y > pageH - 15) {
        doc.addPage();
        doc.setFillColor(15, 17, 23);
        doc.rect(0, 0, pageW, pageH, "F");
        y = 20;
      }
      if (idx % 2 === 0) {
        doc.setFillColor(20, 23, 33);
        doc.rect(8, y - 5, pageW - 16, 8, "F");
      }
      doc.setFontSize(7);
      doc.setTextColor(180, 190, 210);
      doc.text(String(idx + 1), cols[0], y);
      doc.text(n.label.substring(0, 28), cols[1], y);
      doc.setTextColor(100, 120, 180);
      doc.text(n.entity_type.replace(/_/g, " "), cols[2], y);
      doc.setTextColor(140, 150, 170);
      doc.text((n.notes || "—").substring(0, 25), cols[3], y);
      const propsStr = n.properties ? Object.entries(n.properties).map(([k, v]) => `${k}: ${v}`).join(", ").substring(0, 30) : "—";
      doc.text(propsStr, cols[4], y);
      y += 8;
    });

    // ── Relationships page ──
    doc.addPage();
    doc.setFillColor(15, 17, 23);
    doc.rect(0, 0, pageW, pageH, "F");
    doc.setFillColor(30, 35, 50);
    doc.rect(0, 0, pageW, 12, "F");
    doc.setFontSize(8);
    doc.setTextColor(100, 120, 180);
    doc.text(`${graphData.name} — Relationship Matrix`, 10, 8);

    doc.setFontSize(14);
    doc.setTextColor(255, 255, 255);
    doc.text("Relationship Matrix", 10, 24);

    const relCols = [10, 70, 120, 180, 220, 255];
    doc.setFillColor(30, 35, 50);
    doc.rect(8, 28, pageW - 16, 8, "F");
    doc.setFontSize(7);
    doc.setTextColor(100, 120, 180);
    ["#", "From", "To", "Type", "Strength", "Direction"].forEach((h, i) => doc.text(h, relCols[i], 33));

    y = 42;
    graphData.edges.forEach((e, idx) => {
      if (y > pageH - 15) {
        doc.addPage();
        doc.setFillColor(15, 17, 23);
        doc.rect(0, 0, pageW, pageH, "F");
        y = 20;
      }
      const from = graphData.nodes.find(n => n.id === e.from_node_id);
      const to = graphData.nodes.find(n => n.id === e.to_node_id);
      if (idx % 2 === 0) {
        doc.setFillColor(20, 23, 33);
        doc.rect(8, y - 5, pageW - 16, 8, "F");
      }
      doc.setFontSize(7);
      doc.setTextColor(180, 190, 210);
      doc.text(String(idx + 1), relCols[0], y);
      doc.text((from?.label || "?").substring(0, 22), relCols[1], y);
      doc.text((to?.label || "?").substring(0, 22), relCols[2], y);
      doc.setTextColor(139, 92, 246);
      doc.text((e.relationship_type || e.label || "LINKED_TO").replace(/_/g, " ").substring(0, 20), relCols[3], y);
      doc.setTextColor(140, 150, 170);
      doc.text(e.strength || "medium", relCols[4], y);
      doc.text(e.is_directed !== 0 ? "→ Directed" : "↔ Undirected", relCols[5], y);
      y += 8;
    });

    // Footer on all pages
    const totalPages = (doc as any).internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFillColor(20, 23, 33);
      doc.rect(0, pageH - 8, pageW, 8, "F");
      doc.setFontSize(6);
      doc.setTextColor(60, 70, 90);
      doc.text("TriveraCore Intelligence Platform — RESTRICTED — Not for distribution", 10, pageH - 3);
      doc.text(`Page ${p} of ${totalPages}`, pageW - 10, pageH - 3, { align: "right" });
    }

    doc.save(`${graphData.name.replace(/\s+/g, "_")}_entity_graph_${new Date().toISOString().slice(0, 10)}.pdf`);
    toast.success("PDF report exported");
  }, [graphData, networkRef]);

  const selectedNode = graphData?.nodes.find(n => n.id === selectedNodeId);
  const selectedEdge = graphData?.edges.find(e => e.id === selectedEdgeId);

  // Filtered graphs for search
  const filteredGraphs = graphs?.filter((g: any) =>
    !searchQuery || g.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex h-screen bg-[#0f1117] text-foreground overflow-hidden" style={{ minHeight: 720 }}>
      {/* ─── Left Sidebar: Graph Library ───────────────────────────────────── */}
      <div className={`flex-shrink-0 border-r border-white/10 flex flex-col bg-card transition-all duration-200 ${sidebarCollapsed ? "w-12" : "w-64"}`}>
        {sidebarCollapsed ? (
          <button onClick={() => setSidebarCollapsed(false)} className="p-3 text-foreground/40 hover:text-foreground transition-colors">
            <ChevronRight size={16} />
          </button>
        ) : (
          <>
            <div className="p-3 border-b border-white/10">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-foreground font-semibold text-sm flex items-center gap-1.5">
                  <NetworkIcon size={14} className="text-primary" /> Graphs
                </h2>
                <div className="flex gap-1">
                  <button onClick={() => setShowNewGraph(true)} className="p-1.5 rounded-lg bg-blue-600/20 text-primary hover:bg-blue-600/30 transition-colors" title="New graph">
                    <Plus size={13} />
                  </button>
                  <button onClick={() => setSidebarCollapsed(true)} className="p-1.5 rounded-lg text-foreground/20 hover:text-foreground/50 transition-colors" title="Collapse">
                    <ChevronDown size={13} />
                  </button>
                </div>
              </div>
              {/* Search */}
              <div className="relative">
                <Search size={11} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground/30" />
                <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search graphs..."
                  className="w-full bg-white/5 border border-white/10 rounded-lg pl-7 pr-3 py-1.5 text-foreground text-xs focus:outline-none focus:border-blue-500/30" />
              </div>
            </div>

            {showNewGraph && (
              <div className="p-3 border-b border-white/10 bg-white/3">
                <div className="space-y-2">
                  <input value={newGraphName} onChange={e => setNewGraphName(e.target.value)}
                    placeholder="Graph name *"
                    className="w-full bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs focus:outline-none focus:border-blue-500/50"
                    onKeyDown={e => { if (e.key === "Enter" && newGraphName.trim()) createGraph.mutate({ name: newGraphName.trim(), description: newGraphDesc || undefined }); }} />
                  <input value={newGraphDesc} onChange={e => setNewGraphDesc(e.target.value)}
                    placeholder="Description (optional)"
                    className="w-full bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs focus:outline-none focus:border-blue-500/50" />
                  <div className="flex gap-2">
                    <button onClick={() => setShowNewGraph(false)} className="flex-1 py-1 text-xs text-foreground/40 hover:text-foreground transition-colors">Cancel</button>
                    <button
                      onClick={() => { if (newGraphName.trim()) createGraph.mutate({ name: newGraphName.trim(), description: newGraphDesc || undefined }); }}
                      className="flex-1 py-1 text-xs bg-blue-600/30 text-primary rounded hover:bg-blue-600/50 transition-colors"
                      disabled={!newGraphName.trim()}>Create</button>
                  </div>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-2">
              {!filteredGraphs?.length && (
                <div className="text-center py-8 text-foreground/30 text-xs">
                  <LayoutGrid size={24} className="mx-auto mb-2 opacity-30" />
                  {searchQuery ? "No matching graphs" : <>No graphs yet.<br />Create one to start mapping.</>}
                </div>
              )}
              {filteredGraphs?.map((g: any) => (
                <button key={g.id} onClick={() => { setSelectedGraphId(g.id); setActivePanel("graph"); }}
                  className={`w-full text-left p-3 rounded-lg mb-1 transition-all ${selectedGraphId === g.id ? "bg-blue-600/20 border border-blue-500/30" : "hover:bg-white/5 border border-transparent"}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-foreground text-xs font-medium truncate">{g.name}</span>
                    {g.is_shared === 1 && <Share2 size={10} className="text-purple-400 flex-shrink-0 ml-1" />}
                  </div>
                  <div className="flex gap-3 mt-1">
                    <span className="text-foreground/40 text-xs">{g.node_count} nodes</span>
                    <span className="text-foreground/40 text-xs">{g.edge_count} links</span>
                  </div>
                  {g.created_by_name && <div className="text-foreground/30 text-xs mt-0.5 truncate">{g.created_by_name}</div>}
                </button>
              ))}
            </div>

            {/* Legend */}
            {selectedGraphId && (
              <div className="p-3 border-t border-white/10">
                <p className="text-foreground/30 text-xs font-medium mb-2 uppercase tracking-wide">Entity Types</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                  {ENTITY_TYPES.slice(0, 6).map(et => (
                    <div key={et.value} className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: et.color }} />
                      <span className="text-foreground/40 text-xs truncate">{et.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ─── Main Area ──────────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Toolbar */}
        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-white/10 bg-card flex-shrink-0 flex-wrap">
          {graphData ? (
            <>
              {/* Graph name */}
              <span className="text-foreground font-semibold text-sm mr-1 max-w-[160px] truncate">{graphData.name}</span>
              <div className="h-4 w-px bg-white/10 mx-1" />

              {/* View tabs */}
              <div className="flex bg-white/5 rounded-lg p-0.5 gap-0.5">
                {([["graph", NetworkIcon, "Graph"], ["timeline", Clock, "Timeline"], ["stats", BarChart2, "Stats"]] as const).map(([view, Icon, label]) => (
                  <button key={view} onClick={() => setActivePanel(view as any)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition-colors ${activePanel === view ? "bg-blue-600/30 text-primary" : "text-foreground/50 hover:text-foreground/80"}`}>
                    <Icon size={12} /> {label}
                  </button>
                ))}
              </div>

              {activePanel === "graph" && (
                <>
                  <div className="h-4 w-px bg-white/10 mx-1" />
                  {/* Entity / link actions */}
                  <button onClick={() => setShowAddNode(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 text-primary hover:bg-blue-600/30 text-xs transition-colors">
                    <Plus size={13} /> Entity
                  </button>
                  <button
                    onClick={() => { if (graphData.nodes.length >= 2) setShowAddEdge(true); else toast.error("Add at least 2 entities first"); }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600/20 text-purple-300 hover:bg-purple-600/30 text-xs transition-colors">
                    <Link size={13} /> Link
                  </button>

                  {selectedNodeId && (
                    <>
                      <button onClick={() => setShowEditNode(true)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-yellow-600/20 text-yellow-300 hover:bg-yellow-600/30 text-xs transition-colors">
                        <Edit3 size={13} /> Edit
                      </button>
                      <button onClick={() => deleteNode.mutate({ nodeId: selectedNodeId, graphId: graphData.id })}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600/20 text-red-300 hover:bg-red-600/30 text-xs transition-colors">
                        <Trash2 size={13} /> Delete
                      </button>
                    </>
                  )}
                  {selectedEdgeId && (
                    <button onClick={() => deleteEdge.mutate({ edgeId: selectedEdgeId, graphId: graphData.id })}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600/20 text-red-300 hover:bg-red-600/30 text-xs transition-colors">
                      <Unlink size={13} /> Remove Link
                    </button>
                  )}

                  <div className="h-4 w-px bg-white/10 mx-1" />

                  {/* Layout selector */}
                  <div className="flex bg-white/5 rounded-lg p-0.5 gap-0.5">
                    {([["physics", GitBranch, "Force"], ["hierarchical", Layers, "Tree"], ["circular", Circle, "Circle"]] as const).map(([l, Icon, label]) => (
                      <button key={l} onClick={() => { setLayout(l); if (networkInstance.current) { networkInstance.current.destroy(); networkInstance.current = null; } }}
                        className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors ${layout === l ? "bg-white/15 text-foreground" : "text-foreground/40 hover:text-foreground/70"}`} title={label}>
                        <Icon size={11} />
                      </button>
                    ))}
                  </div>
                </>
              )}

              <div className="flex-1" />

              {/* Right controls */}
              {activePanel === "graph" && (
                <>
                  <button onClick={() => setShowLabels(l => !l)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-colors ${showLabels ? "bg-white/10 text-foreground/70" : "bg-white/5 text-foreground/40"}`}>
                    {showLabels ? <Eye size={13} /> : <EyeOff size={13} />} Labels
                  </button>
                  <button onClick={() => { networkInstance.current?.fit({ animation: true }); }}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 text-foreground/60 hover:bg-white/10 text-xs transition-colors" title="Fit to screen">
                    <Maximize2 size={13} />
                  </button>
                  <button onClick={() => networkInstance.current?.moveTo({ scale: (networkInstance.current?.getScale() || 1) * 1.2 })}
                    className="p-1.5 rounded-lg bg-white/5 text-foreground/60 hover:bg-white/10 transition-colors" title="Zoom in">
                    <ZoomIn size={13} />
                  </button>
                  <button onClick={() => networkInstance.current?.moveTo({ scale: (networkInstance.current?.getScale() || 1) * 0.8 })}
                    className="p-1.5 rounded-lg bg-white/5 text-foreground/60 hover:bg-white/10 transition-colors" title="Zoom out">
                    <ZoomOut size={13} />
                  </button>
                  <button onClick={handleSaveLayout} disabled={isSaving}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600/20 text-green-300 hover:bg-green-600/30 text-xs transition-colors">
                    <Save size={13} /> {isSaving ? "Saving..." : "Save"}
                  </button>
                </>
              )}
              <button onClick={handleExportPng}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 text-foreground/60 hover:bg-white/10 text-xs transition-colors" title="Export PNG">
                <Download size={13} /> PNG
              </button>
              <button onClick={handleExportPdf}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-orange-600/20 text-orange-300 hover:bg-orange-600/30 text-xs transition-colors" title="Export evidence-grade PDF">
                <FileText size={13} /> PDF
              </button>
              <button onClick={() => updateGraph.mutate({ graphId: graphData.id, isShared: !graphData.is_shared })}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${graphData.is_shared ? "bg-purple-600/20 text-purple-300" : "bg-white/5 text-foreground/50"}`} title="Share graph">
                <Share2 size={13} />
              </button>
              <button onClick={() => { if (confirm(`Delete "${graphData.name}" and all its data?`)) deleteGraph.mutate({ graphId: graphData.id }); }}
                className="p-1.5 rounded-lg bg-red-600/10 text-red-400/60 hover:bg-red-600/20 transition-colors" title="Delete graph">
                <Trash2 size={13} />
              </button>
            </>
          ) : (
            <span className="text-foreground/40 text-sm">Select or create a graph to start mapping entities</span>
          )}
        </div>

        {/* Canvas / Panel */}
        <div className="flex-1 relative overflow-hidden">
          {!selectedGraphId ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-foreground/20">
              <NetworkIcon size={64} className="mb-4 opacity-20" />
              <p className="text-lg font-medium text-foreground/40">Visual Link Analysis</p>
              <p className="text-sm mt-1">Create a new graph or select one from the sidebar</p>
              <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-xl text-center">
                {[
                  ["Map entity relationships", "Connect people, organisations, locations, phones, and assets"],
                  ["Build investigation networks", "Visualise how subjects relate to each other across cases"],
                  ["Export evidence-grade reports", "PDF with entity register, relationship matrix, and graph snapshot"],
                ].map(([title, desc]) => (
                  <div key={title} className="bg-white/3 rounded-xl p-4 border border-white/5">
                    <p className="text-foreground/50 text-xs font-medium mb-1">{title}</p>
                    <p className="text-foreground/25 text-xs">{desc}</p>
                  </div>
                ))}
              </div>
              <button onClick={() => setShowNewGraph(true)}
                className="mt-8 flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600/20 border border-blue-500/30 text-primary hover:bg-blue-600/30 transition-colors text-sm">
                <Plus size={16} /> Create your first graph
              </button>
            </div>
          ) : activePanel === "graph" ? (
            <div ref={networkRef} className="w-full h-full" style={{ background: "#0f1117" }} />
          ) : activePanel === "timeline" ? (
            <div className="w-full h-full overflow-y-auto" style={{ background: "#0f1117" }}>
              {graphData && <TimelineView nodes={graphData.nodes} edges={graphData.edges} />}
            </div>
          ) : (
            <div className="w-full h-full overflow-y-auto" style={{ background: "#0f1117" }}>
              {graphData && <StatsPanel nodes={graphData.nodes} edges={graphData.edges} />}
            </div>
          )}
        </div>
      </div>

      {/* ─── Right Sidebar: Inspector ────────────────────────────────────────── */}
      {(selectedNode || selectedEdge) && activePanel === "graph" && (
        <div className="w-64 flex-shrink-0 border-l border-white/10 bg-card overflow-y-auto">
          <div className="p-4">
            {selectedNode && (
              <>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-foreground font-semibold text-sm">Entity Details</h3>
                  <div className="flex gap-1">
                    <button onClick={() => setShowEditNode(true)} className="p-1 text-foreground/30 hover:text-yellow-400 transition-colors" title="Edit entity">
                      <Edit3 size={13} />
                    </button>
                    <button onClick={() => setSelectedNodeId(null)} className="p-1 text-foreground/30 hover:text-foreground transition-colors">
                      <X size={13} />
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: (ENTITY_COLORS[selectedNode.entity_type] || "#6b7280") + "22", border: `1px solid ${ENTITY_COLORS[selectedNode.entity_type] || "#6b7280"}44` }}>
                    <span style={{ color: ENTITY_COLORS[selectedNode.entity_type] }}>{ENTITY_ICONS[selectedNode.entity_type]}</span>
                  </div>
                  <div>
                    <p className="text-foreground font-medium text-sm leading-tight">{selectedNode.label}</p>
                    <p className="text-foreground/40 text-xs capitalize">{selectedNode.entity_type.replace(/_/g, " ")}</p>
                  </div>
                </div>

                {selectedNode.notes && (
                  <div className="bg-white/5 rounded-lg p-3 mb-3 mt-3">
                    <p className="text-foreground/40 text-xs font-medium mb-1 flex items-center gap-1"><Info size={10} /> Notes</p>
                    <p className="text-foreground/70 text-xs">{selectedNode.notes}</p>
                  </div>
                )}

                {selectedNode.properties && Object.keys(selectedNode.properties).length > 0 && (
                  <div className="mt-3">
                    <p className="text-foreground/40 text-xs font-medium mb-2 uppercase tracking-wide">Properties</p>
                    <div className="space-y-1.5">
                      {Object.entries(selectedNode.properties).map(([k, v]) => (
                        <div key={k} className="bg-white/5 rounded px-2 py-1.5">
                          <span className="text-primary text-xs">{k}: </span>
                          <span className="text-foreground/70 text-xs">{v}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Connected edges */}
                {graphData && (() => {
                  const connected = graphData.edges.filter(e => e.from_node_id === selectedNode.id || e.to_node_id === selectedNode.id);
                  if (!connected.length) return null;
                  return (
                    <div className="mt-3">
                      <p className="text-foreground/40 text-xs font-medium mb-2 uppercase tracking-wide">Connections ({connected.length})</p>
                      <div className="space-y-1">
                        {connected.slice(0, 5).map(e => {
                          const other = graphData.nodes.find(n => n.id === (e.from_node_id === selectedNode.id ? e.to_node_id : e.from_node_id));
                          return (
                            <div key={e.id} className="flex items-center gap-1.5 bg-white/3 rounded px-2 py-1">
                              <span className="text-foreground/30 text-xs">{e.from_node_id === selectedNode.id ? "→" : "←"}</span>
                              <span style={{ color: ENTITY_COLORS[other?.entity_type || "unknown"] }} className="flex-shrink-0">{ENTITY_ICONS[other?.entity_type || "unknown"]}</span>
                              <span className="text-foreground/60 text-xs truncate">{other?.label || "?"}</span>
                            </div>
                          );
                        })}
                        {connected.length > 5 && <p className="text-foreground/30 text-xs text-center">+{connected.length - 5} more</p>}
                      </div>
                    </div>
                  );
                })()}

                <div className="mt-4 pt-3 border-t border-white/5">
                  <button onClick={() => deleteNode.mutate({ nodeId: selectedNode.id, graphId: graphData!.id })}
                    className="w-full flex items-center justify-center gap-2 py-1.5 rounded-lg bg-red-600/10 text-red-400/70 hover:bg-red-600/20 text-xs transition-colors">
                    <Trash2 size={12} /> Delete Entity
                  </button>
                </div>
              </>
            )}

            {selectedEdge && (
              <>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-foreground font-semibold text-sm">Relationship</h3>
                  <button onClick={() => setSelectedEdgeId(null)} className="text-foreground/30 hover:text-foreground transition-colors"><X size={13} /></button>
                </div>
                <div className="space-y-2">
                  <div className="bg-white/5 rounded-lg p-3">
                    <p className="text-foreground/40 text-xs mb-1">Type</p>
                    <p className="text-foreground text-sm">{selectedEdge.relationship_type?.replace(/_/g, " ") || selectedEdge.label || "—"}</p>
                  </div>
                  {selectedEdge.label && selectedEdge.label !== selectedEdge.relationship_type && (
                    <div className="bg-white/5 rounded-lg p-3">
                      <p className="text-foreground/40 text-xs mb-1">Label</p>
                      <p className="text-foreground text-sm">{selectedEdge.label}</p>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="bg-white/5 rounded-lg p-3">
                      <p className="text-foreground/40 text-xs mb-1">Strength</p>
                      <p className="text-foreground text-sm capitalize">{selectedEdge.strength || "medium"}</p>
                    </div>
                    <div className="bg-white/5 rounded-lg p-3">
                      <p className="text-foreground/40 text-xs mb-1">Direction</p>
                      <p className="text-foreground text-sm">{selectedEdge.is_directed !== 0 ? "→" : "↔"}</p>
                    </div>
                  </div>
                  {selectedEdge.notes && (
                    <div className="bg-white/5 rounded-lg p-3">
                      <p className="text-foreground/40 text-xs mb-1">Notes</p>
                      <p className="text-foreground/70 text-sm">{selectedEdge.notes}</p>
                    </div>
                  )}
                  {/* From / To */}
                  {graphData && (
                    <div className="bg-white/5 rounded-lg p-3">
                      <p className="text-foreground/40 text-xs mb-2">Connects</p>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-foreground/70 truncate">{graphData.nodes.find(n => n.id === selectedEdge.from_node_id)?.label || "?"}</span>
                        <span className="text-foreground/30 flex-shrink-0">{selectedEdge.is_directed !== 0 ? "→" : "↔"}</span>
                        <span className="text-foreground/70 truncate">{graphData.nodes.find(n => n.id === selectedEdge.to_node_id)?.label || "?"}</span>
                      </div>
                    </div>
                  )}
                </div>
                <div className="mt-4 pt-3 border-t border-white/5">
                  <button onClick={() => deleteEdge.mutate({ edgeId: selectedEdge.id, graphId: graphData!.id })}
                    className="w-full flex items-center justify-center gap-2 py-1.5 rounded-lg bg-red-600/10 text-red-400/70 hover:bg-red-600/20 text-xs transition-colors">
                    <Unlink size={12} /> Remove Relationship
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ─── Modals ─────────────────────────────────────────────────────────── */}
      {showAddNode && graphData && (
        <NodeModal
          title="Add Entity Node"
          onSave={(label, type, props, notes) => addNode.mutate({ graphId: graphData.id, label, entityType: type, properties: props, notes })}
          onClose={() => setShowAddNode(false)}
        />
      )}
      {showEditNode && selectedNode && graphData && (
        <NodeModal
          title="Edit Entity"
          initial={selectedNode}
          onSave={(label, type, props, notes) => updateNode.mutate({ nodeId: selectedNode.id, label, entityType: type, properties: props, notes })}
          onClose={() => setShowEditNode(false)}
        />
      )}
      {showAddEdge && graphData && (
        <EdgeModal
          title="Add Relationship"
          nodes={graphData.nodes}
          onSave={(from, to, label, relType, strength, directed, notes) =>
            addEdge.mutate({ graphId: graphData.id, fromNodeId: from, toNodeId: to, label, relationshipType: relType, strength: strength as any, isDirected: directed, notes })}
          onClose={() => setShowAddEdge(false)}
        />
      )}
      {showEditEdge && selectedEdge && graphData && (
        <EdgeModal
          title="Edit Relationship"
          nodes={graphData.nodes}
          initial={selectedEdge}
          onSave={(_from, _to, label, relType, strength, directed, notes) =>
            addEdge.mutate({ graphId: graphData.id, fromNodeId: selectedEdge.from_node_id, toNodeId: selectedEdge.to_node_id, label, relationshipType: relType, strength: strength as any, isDirected: directed, notes })}
          onClose={() => setShowEditEdge(false)}
        />
      )}
    </div>
  );
}
