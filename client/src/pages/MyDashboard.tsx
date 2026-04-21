/**
 * My Dashboard — Build Your Own Dashboard
 * Users drag-and-drop widgets to customise their personal portal view.
 * Layout is persisted per-user via trpc.razor.saveDashboardLayout.
 */
import { useState, useEffect, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  rectSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  LayoutDashboard, GripVertical, Eye, EyeOff, Save, RotateCcw,
  CheckSquare, Users, BarChart2, Calendar, Clock, FileText,
  Shield, Zap, Star, Globe, AlertTriangle, Search, Radio,
  BookOpen, Activity, Map, Database, Cpu, TrendingUp, RefreshCw,
  Settings, Lock, Bell, Award, ChevronRight, Crown, Upload, Undo2
} from "lucide-react";
import { Link } from "wouter";
import { STALE_STANDARD } from "../lib/queryConfig";

// ── Widget catalogue ───────────────────────────────────────────────────────────
interface WidgetDef {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  path: string;
  category: string;
  color: string;
}

const ALL_WIDGETS: WidgetDef[] = [
  // Intelligence
  { id: "globe-intel",         title: "MonitorCore Globe",       description: "3D globe with live threat events, arcs, and country risk overlay",       icon: <Globe className="w-5 h-5" />,         path: "/globe-intel",           category: "Intelligence", color: "#06b6d4" },
  { id: "razor",               title: "RAZOR Intelligence",      description: "Central command: OSINT feed, monitors, AI Sentinel, shift brief",         icon: <Radio className="w-5 h-5" />,         path: "/razor",                 category: "Intelligence", color: "#ef4444" },
  { id: "geo-intel-map",       title: "Geo Intel Map",           description: "2D interactive map with RAZOR pins, cases, and country risk choropleth",   icon: <Map className="w-5 h-5" />,           path: "/geo-intel-map",         category: "Intelligence", color: "#3b82f6" },
  { id: "monitoring-searches", title: "Monitoring Searches",     description: "Automated search builder across 20+ OSINT sources",                       icon: <Search className="w-5 h-5" />,        path: "/monitoring-searches",   category: "Intelligence", color: "#8b5cf6" },
  { id: "country-risk",        title: "Country Risk Register",   description: "Risk ratings, trend indicators, and regional breakdown for 200+ countries", icon: <Shield className="w-5 h-5" />,       path: "/country-risk",          category: "Intelligence", color: "#f97316" },
  { id: "watchlist",           title: "Watchlist",               description: "Persons, organisations, vessels, and keywords under active monitoring",     icon: <AlertTriangle className="w-5 h-5" />, path: "/razor",                 category: "Intelligence", color: "#eab308" },
  // Case Management
  { id: "cms",                 title: "Case Dashboard",          description: "Kanban board for all open cases with status, priority, and SLA tracking",   icon: <CheckSquare className="w-5 h-5" />,   path: "/cms",                   category: "Case Management", color: "#10b981" },
  { id: "cms-analyst",         title: "Analyst Portal",          description: "Personal KPIs, upcoming tasks, and weekly performance view",                icon: <Users className="w-5 h-5" />,         path: "/cms/analyst",           category: "Case Management", color: "#06b6d4" },
  { id: "cms-team",            title: "Team Overview",           description: "Workload distribution across all analysts by region and capacity",          icon: <BarChart2 className="w-5 h-5" />,     path: "/cms/team",              category: "Case Management", color: "#3b82f6" },
  { id: "cms-pto",             title: "PTO Calendar",            description: "Team leave management with regional public holiday support",                 icon: <Calendar className="w-5 h-5" />,      path: "/cms/pto",               category: "Case Management", color: "#8b5cf6" },
  { id: "cms-schedule",        title: "Schedule",                description: "Analyst shift schedule with month selector and region filter",               icon: <Clock className="w-5 h-5" />,         path: "/cms/schedule",          category: "Case Management", color: "#f97316" },
  // Reports & Analysis
  { id: "reports",             title: "Reports",                 description: "ORP, Due Diligence, IR, RA, Financial Crime, and Crypto report builder",             icon: <FileText className="w-5 h-5" />,      path: "/reports",               category: "Reports", color: "#10b981" },
  { id: "scorecard",           title: "Scorecard",               description: "KPI scorecard with region cards, trend charts, and target tracking",    icon: <Award className="w-5 h-5" />,         path: "/scorecard",             category: "Reports", color: "#eab308" },
  { id: "exec-summary",        title: "Executive Summary",       description: "8-KPI command bar with charts and 60-second briefing table",                icon: <TrendingUp className="w-5 h-5" />,    path: "/exec-summary",          category: "Reports", color: "#ef4444" },
  { id: "intel-report",        title: "Intel Report Generator",  description: "AI-powered intelligence report builder with structured output",             icon: <Zap className="w-5 h-5" />,           path: "/intel-report",          category: "Reports", color: "#06b6d4" },
  // Tools
  { id: "sop-bot",             title: "SOP Bot",                 description: "AI assistant trained on all team SOPs and working instructions",            icon: <BookOpen className="w-5 h-5" />,      path: "/sop-bot",               category: "Tools", color: "#3b82f6" },
  { id: "td-dashboard",        title: "T&D Dashboard",           description: "Weekly recap generator, hours tracking, and QC status",                    icon: <Activity className="w-5 h-5" />,      path: "/td-dashboard",          category: "Tools", color: "#8b5cf6" },
  { id: "subject-monitoring",  title: "Subject Monitoring",      description: "Active monitoring profiles with sentiment dashboard and report export",     icon: <Cpu className="w-5 h-5" />,           path: "/subject-monitoring",    category: "Tools", color: "#f97316" },
  { id: "iso-audit",           title: "ISO Audit Tracker",       description: "Audit cycles, findings register, corrective actions, and evidence files",   icon: <Star className="w-5 h-5" />,          path: "/iso-audit",             category: "Tools", color: "#10b981" },
  // Admin
  { id: "manage-feeds",        title: "Manage Feeds",            description: "Create, rename, reorder, and toggle RAZOR intelligence monitor tiles",      icon: <Settings className="w-5 h-5" />,      path: "/manage-feeds",          category: "Admin", color: "var(--muted-foreground)" },
  { id: "notification-rules",  title: "Notification Rules",      description: "Configure automated alert rules for cases, RAZOR, and scorecard events",   icon: <Bell className="w-5 h-5" />,          path: "/notification-rules",    category: "Admin", color: "var(--muted-foreground)" },
  { id: "activity-log",        title: "Activity Log",            description: "Full audit trail of all user actions across every dashboard",               icon: <Lock className="w-5 h-5" />,          path: "/activity-log",          category: "Admin", color: "var(--muted-foreground)" },
  // Compliance
  { id: "sla-breach",           title: "SLA Breach Dashboard",    description: "Real-time SLA breach counts by severity with trend analysis and auto-escalation status", icon: <AlertTriangle className="w-5 h-5" />, path: "/sla-breach-dashboard",  category: "Compliance", color: "#ef4444" },
  { id: "evidence-analytics",   title: "Evidence Analytics",      description: "Evidence chain of custody, integrity verification, and retention compliance",             icon: <Shield className="w-5 h-5" />,        path: "/evidence-analytics",    category: "Compliance", color: "#3b82f6" },
  { id: "dpia-generator",       title: "DPIA Generator",          description: "Data Protection Impact Assessment with template library and approval workflow",           icon: <FileText className="w-5 h-5" />,      path: "/dpia-generator",        category: "Compliance", color: "#10b981" },
  { id: "subject-graph",        title: "Subject Intelligence",    description: "Subject relationship graph with alert monitoring and SLA-tracked escalation",             icon: <Cpu className="w-5 h-5" />,           path: "/subject-graph",         category: "Compliance", color: "#8b5cf6" },
  { id: "compliance-audit-log", title: "Compliance Audit Log",   description: "Unified timeline of all compliance events — integrity checks, SLA breaches, DPIA approvals, and template changes", icon: <Shield className="w-5 h-5" />, path: "/compliance-audit-log", category: "Compliance", color: "#059669" },
  { id: "compliance-calendar",  title: "Compliance Calendar",    description: "Monthly calendar view of DPIA reviews, SLA deadlines, integrity checks, and scheduled digests",                 icon: <Calendar className="w-5 h-5" />,     path: "/compliance-calendar",  category: "Compliance", color: "#6366f1" },
  { id: "webhook-dashboard",     title: "Webhook Dashboard",      description: "Monitor delivery performance, success rates, and latency across all compliance webhooks",                        icon: <Activity className="w-5 h-5" />,     path: "/webhook-dashboard",    category: "Compliance", color: "#10b981" },
  { id: "compliance-summary",     title: "Compliance Health",       description: "At-a-glance compliance health score combining SLA performance, DPIA completion, and evidence integrity",         icon: <Shield className="w-5 h-5" />,       path: "/compliance-audit-log", category: "Compliance", color: "#8b5cf6" },
  { id: "activity-feed",           title: "Activity Feed",           description: "Real-time activity stream showing recent actions across all workspaces with user avatars and timestamps",         icon: <Activity className="w-5 h-5" />,     path: "/activity-log",         category: "Admin",      color: "var(--muted-foreground)" },
];

const CATEGORIES = ["Intelligence", "Case Management", "Reports", "Tools", "Admin", "Compliance"];

const DEFAULT_LAYOUT = ALL_WIDGETS.slice(0, 8).map((w, i) => ({
  id: w.id, enabled: true, order: i, size: "md" as const,
}));

// ── Sortable widget card ───────────────────────────────────────────────────────
interface SortableCardProps {
  widget: WidgetDef;
  enabled: boolean;
  onToggle: () => void;
}

function SortableCard({ widget, enabled, onToggle }: SortableCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: widget.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-3 p-3 rounded-lg border transition-all ${
        enabled
          ? "bg-background/70 border-border hover:border-border"
          : "bg-background/40 border-border/40 opacity-50"
      } ${isDragging ? "shadow-2xl shadow-blue-900/30 z-50" : ""}`}
    >
      {/* Drag handle */}
      <button
        {...attributes}
        {...listeners}
        className="text-muted-foreground hover:text-muted-foreground cursor-grab active:cursor-grabbing shrink-0"
      >
        <GripVertical className="w-4 h-4" />
      </button>

      {/* Icon */}
      <div className="shrink-0 w-8 h-8 rounded flex items-center justify-center" style={{ background: widget.color + "22", color: widget.color }}>
        {widget.icon}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-foreground truncate">{widget.title}</span>
          <Badge className="text-xs font-mono shrink-0" style={{ background: widget.color + "22", color: widget.color, border: "none" }}>
            {widget.category}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground truncate mt-0.5">{widget.description}</p>
      </div>

      {/* Toggle */}
      <button
        onClick={onToggle}
        className={`shrink-0 flex items-center gap-1 text-xs font-mono px-2 py-1 rounded transition-colors ${
          enabled
            ? "text-green-400 hover:text-green-300 bg-green-900/20"
            : "text-muted-foreground hover:text-muted-foreground bg-background"
        }`}
      >
        {enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
        {enabled ? "On" : "Off"}
      </button>

      {/* Navigate */}
      {enabled && (
        <Link href={widget.path}>
          <button className="shrink-0 text-muted-foreground hover:text-primary transition-colors">
            <ChevronRight className="w-4 h-4" />
          </button>
        </Link>
      )}
    </div>
  );
}

// ── Live preview card ──────────────────────────────────────────────────────────
function PreviewCard({ widget }: { widget: WidgetDef }) {
  return (
    <Link href={widget.path}>
      <div className="flex flex-col gap-2 p-3 rounded-lg border border-border bg-background/50 hover:border-border hover:bg-background transition-all cursor-pointer group">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded flex items-center justify-center shrink-0" style={{ background: widget.color + "22", color: widget.color }}>
            {widget.icon}
          </div>
          <span className="text-sm font-semibold text-foreground group-hover:text-foreground truncate">{widget.title}</span>
        </div>
        <p className="text-xs text-muted-foreground line-clamp-2">{widget.description}</p>
      </div>
    </Link>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function MyDashboard() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const utils = trpc.useUtils();
  const [showPresetDialog, setShowPresetDialog] = useState(false);

  const { data: effectiveLayout, isLoading } = trpc.dashboardPresets.getEffectiveLayout.useQuery(undefined, { staleTime: STALE_STANDARD });

  const saveMut = trpc.razor.saveDashboardLayout.useMutation({
    onSuccess: () => { toast.success("Dashboard saved"); utils.dashboardPresets.getEffectiveLayout.invalidate(); },
    onError: (e) => toast.error(e.message),
  });

  // Layout state: ordered list of { id, enabled, order, size }
  const [layout, setLayout] = useState<Array<{ id: string; enabled: boolean; order: number; size: "sm" | "md" | "lg" }>>([]);
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [hasChanges, setHasChanges] = useState(false);
  const [initialized, setInitialized] = useState(false);

  // Initialise from saved layout or defaults
  useEffect(() => {
    if (initialized) return;
    if (isLoading) return;
    if (effectiveLayout?.layout) {
      // Merge saved with catalogue (add any new widgets not in saved)
      const savedIds = new Set(effectiveLayout.layout.map((l: any) => l.id));
      const newWidgets = ALL_WIDGETS.filter(w => !savedIds.has(w.id)).map((w, i) => ({
        id: w.id, enabled: false, order: effectiveLayout.layout.length + i, size: "md" as const,
      }));
      setLayout([...effectiveLayout.layout, ...newWidgets]);
    } else {
      setLayout(DEFAULT_LAYOUT.concat(
        ALL_WIDGETS.slice(8).map((w, i) => ({ id: w.id, enabled: false, order: 8 + i, size: "md" as const }))
      ));
    }
    setInitialized(true);
  }, [effectiveLayout, isLoading, initialized]);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setLayout(prev => {
      const oldIndex = prev.findIndex(l => l.id === active.id);
      const newIndex = prev.findIndex(l => l.id === over.id);
      const moved = arrayMove(prev, oldIndex, newIndex).map((l, i) => ({ ...l, order: i }));
      return moved;
    });
    setHasChanges(true);
  }, []);

  const handleToggle = useCallback((id: string) => {
    setLayout(prev => prev.map(l => l.id === id ? { ...l, enabled: !l.enabled } : l));
    setHasChanges(true);
  }, []);

  const handleReset = () => {
    setLayout(DEFAULT_LAYOUT.concat(
      ALL_WIDGETS.slice(8).map((w, i) => ({ id: w.id, enabled: false, order: 8 + i, size: "md" as const }))
    ));
    setHasChanges(true);
  };

  const handleSave = () => {
    saveMut.mutate({ layout });
    setHasChanges(false);
  };

  // Sorted layout for rendering
  const sortedLayout = [...layout].sort((a, b) => a.order - b.order);

  // Filter by category
  const filteredLayout = activeCategory === "All"
    ? sortedLayout
    : sortedLayout.filter(l => {
        const w = ALL_WIDGETS.find(w => w.id === l.id);
        return w?.category === activeCategory;
      });

  // Enabled widgets for live preview
  const enabledWidgets = sortedLayout
    .filter(l => l.enabled)
    .map(l => ALL_WIDGETS.find(w => w.id === l.id))
    .filter(Boolean) as WidgetDef[];

  const enabledCount = sortedLayout.filter(l => l.enabled).length;

  return (
    <div className="min-h-screen bg-background text-foreground p-4 sm:p-6" style={{ fontFamily: "'Inter', sans-serif" }}>
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-start justify-between mb-6 gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <LayoutDashboard className="w-5 h-5 text-primary" />
              <h1 className="text-xl font-bold text-foreground tracking-tight">My Dashboard</h1>
              <Badge className="bg-blue-900/40 text-primary border-blue-800 text-xs font-mono ml-1">PERSONALISE</Badge>
            </div>
            <p className="text-muted-foreground text-sm">
              Drag to reorder · toggle to show/hide · save to persist your layout.
              <span className="text-primary ml-2 font-mono">{enabledCount} active</span>
              {effectiveLayout?.source === "role_preset" && (
                <span className="ml-2 text-amber-400 font-mono text-xs">· Using role preset</span>
              )}
              {effectiveLayout?.source === "default" && (
                <span className="ml-2 text-muted-foreground font-mono text-xs">· Default layout</span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hasChanges && (
              <Badge className="bg-amber-900/40 text-amber-300 border-amber-800 text-xs font-mono animate-pulse">
                Unsaved changes
              </Badge>
            )}
            {isAdmin && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowPresetDialog(true)}
                className="text-amber-400 hover:text-amber-300 border border-amber-800/50 text-xs font-mono"
              >
                <Crown className="w-3.5 h-3.5 mr-1" />
                Role Presets
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="text-muted-foreground hover:text-foreground border border-border text-xs font-mono"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1" />
              Reset
            </Button>
            <Button
              onClick={handleSave}
              disabled={saveMut.isPending || !hasChanges}
              size="sm"
              className="bg-blue-600 hover:bg-blue-500 text-foreground text-xs font-mono"
            >
              {saveMut.isPending ? <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1" /> : <Save className="w-3.5 h-3.5 mr-1" />}
              Save Layout
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* ── Left: Widget configurator ── */}
          <div className="xl:col-span-2">
            {/* Category filter */}
            <div className="flex flex-wrap gap-2 mb-4">
              {["All", ...CATEGORIES].map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`text-xs font-mono px-3 py-1.5 rounded-full border transition-colors ${
                    activeCategory === cat
                      ? "bg-blue-600 border-blue-500 text-foreground"
                      : "bg-background border-border text-muted-foreground hover:text-foreground hover:border-border"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {isLoading || !initialized ? (
              <div className="text-center py-16 text-muted-foreground text-sm font-mono">
                <RefreshCw className="w-6 h-6 mx-auto mb-3 animate-spin opacity-40" />
                Loading your layout...
              </div>
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={filteredLayout.map(l => l.id)}
                  strategy={rectSortingStrategy}
                >
                  <div className="space-y-2">
                    {filteredLayout.map(item => {
                      const widget = ALL_WIDGETS.find(w => w.id === item.id);
                      if (!widget) return null;
                      return (
                        <SortableCard
                          key={item.id}
                          widget={widget}
                          enabled={item.enabled}
                          onToggle={() => handleToggle(item.id)}
                        />
                      );
                    })}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </div>

          {/* ── Right: Live preview ── */}
          <div className="xl:col-span-1">
            <div className="sticky top-6">
              <div className="flex items-center gap-2 mb-3">
                <Eye className="w-4 h-4 text-muted-foreground" />
                <h2 className="text-sm font-mono font-semibold text-muted-foreground uppercase tracking-widest">Live Preview</h2>
              </div>
              <div className="bg-background/50 border border-border rounded-xl p-3">
                {enabledWidgets.length === 0 ? (
                  <div className="text-center py-10 text-muted-foreground text-xs font-mono">
                    <EyeOff className="w-6 h-6 mx-auto mb-2 opacity-40" />
                    No widgets enabled yet.<br />Toggle widgets on the left.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2">
                    {enabledWidgets.map(w => (
                      <PreviewCard key={w.id} widget={w} />
                    ))}
                  </div>
                )}
              </div>
              <p className="text-xs text-muted-foreground font-mono mt-2 text-center">
                Click any card to navigate directly
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Activity Feed Widget ── */}
      {sortedLayout.find(l => l.id === "activity-feed" && l.enabled) && (
        <div className="max-w-6xl mx-auto mt-6">
          <ActivityFeedWidget />
        </div>
      )}

      {/* Admin Preset Management Dialog */}
      {isAdmin && (
        <Dialog open={showPresetDialog} onOpenChange={setShowPresetDialog}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-400" /> Role Dashboard Presets
              </DialogTitle>
            </DialogHeader>
            <PresetManager currentLayout={layout} onClose={() => setShowPresetDialog(false)} />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

// ── Admin Preset Manager ──────────────────────────────────────────────────────
function PresetManager({ currentLayout, onClose }: { currentLayout: any[]; onClose: () => void }) {
  const utils = trpc.useUtils();
  const [selectedRole, setSelectedRole] = useState<string>("analyst");
  const presetsQuery = trpc.dashboardPresets.listPresets.useQuery(undefined, { staleTime: STALE_STANDARD });
  const saveMut = trpc.dashboardPresets.savePreset.useMutation({
    onSuccess: () => { toast.success(`Preset saved for ${selectedRole}`); presetsQuery.refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const pushMut = trpc.dashboardPresets.pushToRole.useMutation({
    onSuccess: (d) => { toast.success(`Pushed to ${d.usersUpdated} users`); },
    onError: (e) => toast.error(e.message),
  });
  const resetMut = trpc.dashboardPresets.resetPreset.useMutation({
    onSuccess: () => { toast.success(`Reset to built-in default`); presetsQuery.refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const roles = ["admin", "manager", "analyst", "user"];
  const presetData = presetsQuery.data;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Configure default dashboard layouts per role. Users without a personal layout will see their role's preset.
      </p>

      <div className="flex items-center gap-3">
        <Select value={selectedRole} onValueChange={setSelectedRole}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {roles.map(r => (
              <SelectItem key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {presetData && presetData[selectedRole] && (
          <Badge variant="outline" className="text-xs font-mono">
            {presetData[selectedRole].isDefault ? "Built-in default" : `Custom · ${presetData[selectedRole].layout?.filter((l: any) => l.enabled).length || 0} widgets`}
          </Badge>
        )}
      </div>

      {presetData && presetData[selectedRole] && (
        <div className="bg-muted/30 rounded-lg p-3 max-h-48 overflow-y-auto">
          <p className="text-xs font-mono text-muted-foreground mb-2">Active widgets in this preset:</p>
          <div className="flex flex-wrap gap-1">
            {(presetData[selectedRole].layout || []).filter((l: any) => l.enabled).map((l: any) => (
              <Badge key={l.id} variant="secondary" className="text-xs font-mono">{l.id}</Badge>
            ))}
          </div>
          {!presetData[selectedRole].isDefault && presetData[selectedRole].updatedBy && (
            <p className="text-xs text-muted-foreground mt-2 font-mono">
              Last updated by {presetData[selectedRole].updatedBy} · {presetData[selectedRole].updatedAt ? new Date(presetData[selectedRole].updatedAt).toLocaleDateString() : ""}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
        <Button
          size="sm"
          onClick={() => saveMut.mutate({ role: selectedRole as any, layout: currentLayout })}
          disabled={saveMut.isPending}
          className="bg-blue-600 hover:bg-blue-500 text-xs font-mono"
        >
          <Upload className="w-3.5 h-3.5 mr-1" />
          {saveMut.isPending ? "Saving..." : "Save Current Layout as Preset"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => pushMut.mutate({ role: selectedRole as any })}
          disabled={pushMut.isPending}
          className="text-xs font-mono"
        >
          <Users className="w-3.5 h-3.5 mr-1" />
          {pushMut.isPending ? "Pushing..." : "Push to All " + selectedRole.charAt(0).toUpperCase() + selectedRole.slice(1) + "s"}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => resetMut.mutate({ role: selectedRole as any })}
          disabled={resetMut.isPending}
          className="text-xs font-mono text-red-400 hover:text-red-300"
        >
          <Undo2 className="w-3.5 h-3.5 mr-1" />
          Reset to Default
        </Button>
      </div>
    </div>
  );
}


// ── Activity Feed Widget ──────────────────────────────────────────────────────
const TYPE_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  cases: { label: "Cases", color: "#3b82f6", icon: <CheckSquare className="w-3.5 h-3.5" /> },
  razor: { label: "RAZOR", color: "#ef4444", icon: <Radio className="w-3.5 h-3.5" /> },
  compliance: { label: "Compliance", color: "#10b981", icon: <Shield className="w-3.5 h-3.5" /> },
  reports: { label: "Reports", color: "#f59e0b", icon: <FileText className="w-3.5 h-3.5" /> },
  system: { label: "System", color: "#8b5cf6", icon: <Settings className="w-3.5 h-3.5" /> },
};

function ActivityFeedWidget() {
  const [activeFilter, setActiveFilter] = useState<string | null>(null);
  const { data, isLoading, refetch } = trpc.aiTimeline.getActivityFeed.useQuery(
    { limit: 20, types: activeFilter ? [activeFilter as any] : undefined }, { staleTime: STALE_STANDARD, refetchInterval: 30000 });

  const formatTime = (ts: string) => {
    const d = new Date(ts);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return "Just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}d ago`;
    return d.toLocaleDateString();
  };

  const getInitials = (name: string) => {
    return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
  };

  return (
    <div className="bg-background/50 border border-border rounded-xl p-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-primary" />
          <h2 className="text-sm font-bold text-foreground tracking-tight">Activity Feed</h2>
          {data && (
            <Badge className="bg-primary/10 text-primary border-none text-xs font-mono">
              {data.total} events
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          {/* Type filters */}
          <div className="flex items-center gap-1">
            {Object.entries(TYPE_CONFIG).map(([key, cfg]) => (
              <button
                key={key}
                onClick={() => setActiveFilter(activeFilter === key ? null : key)}
                className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono transition-colors ${
                  activeFilter === key
                    ? "text-white"
                    : "text-muted-foreground hover:text-foreground bg-muted/30"
                }`}
                style={activeFilter === key ? { background: cfg.color } : {}}
              >
                {cfg.icon}
                {cfg.label}
              </button>
            ))}
          </div>
          <button onClick={() => refetch()} className="text-muted-foreground hover:text-foreground transition-colors">
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Feed list */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="flex items-start gap-3 animate-pulse">
              <div className="w-8 h-8 rounded-full bg-muted shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3 bg-muted rounded w-2/3" />
                <div className="h-2.5 bg-muted rounded w-1/2" />
              </div>
              <div className="h-2.5 bg-muted rounded w-12" />
            </div>
          ))}
        </div>
      ) : !data?.items.length ? (
        <div className="text-center py-8 text-muted-foreground text-sm font-mono">
          <Activity className="w-8 h-8 mx-auto mb-2 opacity-30" />
          No recent activity found.
        </div>
      ) : (
        <div className="space-y-1">
          {data.items.map((item, i) => {
            const cfg = TYPE_CONFIG[item.type] || TYPE_CONFIG.system;
            return (
              <div
                key={item.id}
                className={`flex items-start gap-3 py-2.5 px-2 rounded-lg hover:bg-muted/20 transition-colors ${
                  i < data.items.length - 1 ? "border-b border-border/30" : ""
                }`}
              >
                {/* Avatar */}
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0"
                  style={{ background: cfg.color + "22", color: cfg.color }}
                >
                  {item.userName ? getInitials(item.userName) : "SY"}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-foreground">{item.userName || "System"}</span>
                    <span
                      className="text-[10px] px-1.5 py-0.5 rounded font-mono"
                      style={{ background: cfg.color + "22", color: cfg.color }}
                    >
                      {cfg.label}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">
                    <span className="font-medium text-foreground/80">{item.action}</span>
                    {item.detail && ` — ${item.detail}`}
                  </p>
                </div>

                {/* Timestamp */}
                <span className="text-[10px] text-muted-foreground font-mono shrink-0 pt-1">
                  {formatTime(item.timestamp)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer */}
      {data && data.hasMore && (
        <div className="mt-3 pt-3 border-t border-border text-center">
          <Link href="/activity-log">
            <button className="text-xs text-primary hover:text-primary/80 font-mono transition-colors">
              View full activity log →
            </button>
          </Link>
        </div>
      )}
    </div>
  );
}
