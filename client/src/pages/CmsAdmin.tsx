import { useState, useMemo } from "react";
import { useRegions } from "@/hooks/useRegions";
import { trpc } from "@/lib/trpc";
import { GuardrailConfirmDialog } from "@/components/GuardrailConfirmDialog";
import { useAuth } from "@/_core/hooks/useAuth";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, Trash2, FileText, Clock, AlertTriangle, Shield,
  PlayCircle, ChevronDown, ChevronRight, Search, Filter, BarChart3, Timer, Pencil, Save, X,
  CalendarClock, Repeat, Pause, Play
} from "lucide-react";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { Link } from "wouter";
import { STALE_STANDARD } from "../lib/queryConfig";

export default function CmsAdmin() {
  const { regions: REGIONS } = useRegions();
  const { user } = useAuth();
  const [, navigate] = useLocation();

  // Role guard — only admins can access this page
  if (user && (user as any).role !== "admin") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-3">
          <Shield size={48} className="mx-auto text-muted-foreground" />
          <h2 className="text-xl font-semibold">Access Restricted</h2>
          <p className="text-sm text-muted-foreground">This page is only accessible to administrators.</p>
          <Button variant="outline" onClick={() => navigate("/cms")}>Back to Cases</Button>
        </div>
      </div>
    );
  }

  const utils = trpc.useUtils();
  const [activeTab, setActiveTab] = useState<"templates" | "audit" | "analytics" | "schedules">("templates");
  const [addTemplateOpen, setAddTemplateOpen] = useState(false);
  const [createCaseOpen, setCreateCaseOpen] = useState(false);
  const [editTemplateOpen, setEditTemplateOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<any>(null);
  const [editForm, setEditForm] = useState<any>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");

  // Create case from template form
  const [caseForm, setCaseForm] = useState({
    title: "", region: "",
    priority: "regular" as "regular" | "high", analyst: "", analystEmail: "",
  });

  const [tplForm, setTplForm] = useState({
    name: "", category: "", subCategory: "", serviceType: "",
    defaultPhc: "", reviewPhc: "", slaNormalPri: "", slaHiPri: "",
    priorityDefault: "regular" as "regular" | "high",
    description: "", searchRequirements: "", reviewChecklist: "",
    estimatedDays: "",
  });

  const { data: templates = [], isLoading: tplLoading } = trpc.cms.templates.list.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: auditLog = [], isLoading: auditLoading } = trpc.cms.admin.auditLog.useQuery({ limit: 100 });

  const createTplMut = trpc.cms.templates.create.useMutation({
    onSuccess: () => {
      toast.success("Template created");
      setAddTemplateOpen(false);
      setTplForm({ name: "", category: "", subCategory: "", serviceType: "", defaultPhc: "", reviewPhc: "", slaNormalPri: "", slaHiPri: "", priorityDefault: "regular", description: "", searchRequirements: "", reviewChecklist: "", estimatedDays: "" });
      utils.cms.templates.list.invalidate();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteTplMut = trpc.cms.templates.update.useMutation({
    onSuccess: () => { toast.success("Template deactivated"); utils.cms.templates.list.invalidate(); },
    onError: (e: any) => toast.error(e.message),
  });

  const updateTplMut = trpc.cms.templates.update.useMutation({
    onSuccess: () => {
      toast.success("Template updated");
      setEditTemplateOpen(false);
      setEditForm(null);
      utils.cms.templates.list.invalidate();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const openEditTemplate = (tpl: any) => {
    setEditForm({
      id: tpl.id,
      name: tpl.name ?? "",
      category: tpl.category ?? "",
      subCategory: (tpl as any).subCategory ?? "",
      serviceType: (tpl as any).serviceType ?? "",
      description: tpl.description ?? "",
      defaultPhc: tpl.defaultPhc?.toString() ?? "",
      reviewPhc: tpl.reviewPhc?.toString() ?? "",
      slaNormalPri: tpl.slaNormalPri ?? "",
      slaHiPri: tpl.slaHiPri ?? "",
      priorityDefault: (tpl as any).priorityDefault ?? "regular",
      estimatedDays: (tpl as any).estimatedDays?.toString() ?? "",
      searchRequirements: typeof (tpl as any).searchRequirements === "string" ? (tpl as any).searchRequirements : JSON.stringify((tpl as any).searchRequirements ?? [], null, 2),
      reviewChecklist: typeof (tpl as any).reviewChecklist === "string" ? (tpl as any).reviewChecklist : JSON.stringify((tpl as any).reviewChecklist ?? [], null, 2),
    });
    setEditTemplateOpen(true);
  };

  const createFromTplMut = trpc.cms.templates.createFromTemplate.useMutation({
    onSuccess: (data) => {
      toast.success(`Case ${data.caseRef} created from ${data.templateName}`);
      setCreateCaseOpen(false);
      setCaseForm({ title: "", region: "", priority: "regular", analyst: "", analystEmail: "" });
      utils.cms.admin.auditLog.invalidate();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const { data: stageAnalytics } = trpc.cms.admin.getStageDurationAnalytics.useQuery(
    undefined, { staleTime: STALE_STANDARD, enabled: activeTab === "analytics" });
  const { data: costAnalytics } = trpc.cms.admin.getCostAnalytics.useQuery(
    undefined, { staleTime: STALE_STANDARD, enabled: activeTab === "analytics" });

  // ─── Cadence Schedules ─────────────────────────────────────────────
  const [addScheduleOpen, setAddScheduleOpen] = useState(false);
  const [schedForm, setSchedForm] = useState({
    templateId: 0, title: "", cadence: "weekly" as string, region: "",
    assignee: "", assigneeEmail: "", priority: "regular", startDate: "",
  });
  const { data: schedules = [] } = trpc.cms.schedules.list.useQuery(
    undefined, { staleTime: STALE_STANDARD, enabled: activeTab === "schedules" });
  const createSchedMut = trpc.cms.schedules.create.useMutation({
    onSuccess: () => { toast.success("Schedule created"); setAddScheduleOpen(false); utils.cms.schedules.list.invalidate(); },
    onError: (e: any) => toast.error(e.message),
  });
  const updateSchedMut = trpc.cms.schedules.update.useMutation({
    onSuccess: () => { toast.success("Schedule updated"); utils.cms.schedules.list.invalidate(); },
    onError: (e: any) => toast.error(e.message),
  });
  const deleteSchedMut = trpc.cms.schedules.delete.useMutation({
    onSuccess: () => { toast.success("Schedule deleted"); utils.cms.schedules.list.invalidate(); },
    onError: (e: any) => toast.error(e.message),
  });

  const slaAlertMut = trpc.cms.admin.checkSlaAlerts.useMutation({
    onSuccess: (data) => {
      if (data.notified) {
        toast.success(`SLA alert sent: ${data.overdue} overdue, ${data.critical} critical, ${data.warning} warning`);
      } else {
        toast.info("No SLA breaches detected — all cases are on track.");
      }
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Group templates by category → subCategory
  const categories = useMemo(() => {
    const cats: string[] = Array.from(new Set(templates.map(t => (t.category as string) || "Uncategorized")));
    return cats.sort();
  }, [templates]);

  const filteredTemplates = useMemo(() => {
    let filtered = templates;
    if (filterCategory !== "all") filtered = filtered.filter(t => (t.category || "Uncategorized") === filterCategory);
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(t =>
        t.name.toLowerCase().includes(term) ||
        (t.description ?? "").toLowerCase().includes(term) ||
        (t.category ?? "").toLowerCase().includes(term)
      );
    }
    return filtered;
  }, [templates, filterCategory, searchTerm]);

  const groupedTemplates = useMemo(() => {
    const groups: Record<string, Record<string, typeof filteredTemplates>> = {};
    filteredTemplates.forEach(t => {
      const cat = t.category || "Uncategorized";
      const sub = (t as any).subCategory || "General";
      if (!groups[cat]) groups[cat] = {};
      if (!groups[cat][sub]) groups[cat][sub] = [];
      groups[cat][sub].push(t);
    });
    return groups;
  }, [filteredTemplates]);

  const toggleCategory = (cat: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat); else next.add(cat);
      return next;
    });
  };

  const openCreateCase = (tpl: any) => {
    setSelectedTemplate(tpl);
    setCaseForm(f => ({
      ...f,
      title: "",
      priority: (tpl as any).priorityDefault ?? "regular",
    }));
    setCreateCaseOpen(true);
  };

  return (
    <div className="min-h-screen bg-background text-foreground p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Link href="/cms">
            <Button variant="outline" size="sm" className="border-border text-muted-foreground hover:text-foreground bg-transparent h-8 w-8 p-0">
              <ArrowLeft size={14} />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-foreground">CMS Admin</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {templates.length} templates across {categories.length} categories
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" className="border-yellow-700 text-yellow-400 hover:bg-yellow-900/20 bg-transparent" disabled={slaAlertMut.isPending} onClick={() => slaAlertMut.mutate()}>
            <AlertTriangle size={14} className="mr-1.5" />
            {slaAlertMut.isPending ? "Checking..." : "Check SLA Alerts"}
          </Button>
          {activeTab === "templates" && (
            <Button size="sm" onClick={() => setAddTemplateOpen(true)} className="bg-primary hover:bg-[#1a7fd4] text-foreground">
              <Plus size={14} className="mr-1.5" /> New Template
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-5 border-b border-border">
        {([
          { id: "templates", label: "Case Templates", icon: <FileText size={13} /> },
          { id: "audit", label: "Audit Log", icon: <Clock size={13} /> },
          { id: "analytics", label: "Stage Analytics", icon: <BarChart3 size={13} /> },
          { id: "schedules", label: "Cadence Schedules", icon: <CalendarClock size={13} /> },
        ] as const).map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? "border-[#1e90ff] text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* Templates Tab */}
      {activeTab === "templates" && (
        <>
          {/* Filters */}
          <div className="flex items-center gap-3 mb-4">
            <div className="relative flex-1 max-w-sm">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Search templates..."
                className="pl-9 bg-background border-border text-foreground h-8 text-sm"
              />
            </div>
            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="w-48 bg-background border-border text-foreground h-8 text-sm">
                <Filter size={12} className="mr-1.5" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-card border-border text-foreground">
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Badge variant="outline" className="text-xs text-muted-foreground border-border">
              {filteredTemplates.length} templates
            </Badge>
          </div>

          {tplLoading && <div className="text-center py-8 text-muted-foreground">Loading templates...</div>}
          {!tplLoading && filteredTemplates.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <FileText size={32} className="mx-auto mb-3 opacity-40" />
              <p>No templates found.</p>
            </div>
          )}

          {/* Grouped by Category → SubCategory */}
          {Object.entries(groupedTemplates).sort(([a], [b]) => a.localeCompare(b)).map(([cat, subGroups]) => {
            const isExpanded = expandedCategories.has(cat) || searchTerm.length > 0;
            const totalInCat = Object.values(subGroups).reduce((s, arr) => s + arr.length, 0);
            return (
              <div key={cat} className="mb-4">
                <button
                  onClick={() => toggleCategory(cat)}
                  className="flex items-center gap-2 w-full text-left py-2 px-3 rounded-md hover:bg-muted/30 transition-colors"
                >
                  {isExpanded ? <ChevronDown size={14} className="text-muted-foreground" /> : <ChevronRight size={14} className="text-muted-foreground" />}
                  <span className="text-sm font-semibold text-foreground">{cat}</span>
                  <Badge variant="outline" className="text-xs h-4 px-1.5 text-muted-foreground border-border ml-1">{totalInCat}</Badge>
                </button>

                {isExpanded && Object.entries(subGroups).sort(([a], [b]) => a.localeCompare(b)).map(([sub, tpls]) => (
                  <div key={sub} className="ml-6 mb-3">
                    {sub !== "General" && (
                      <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 mt-2">{sub}</h4>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {tpls.map(t => (
                        <div key={t.id} className="bg-card border border-border rounded-lg p-3 flex items-start justify-between group">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-medium text-foreground text-sm">{t.name}</span>
                              {(t as any).serviceType && (
                                <Badge variant="outline" className="text-[10px] h-4 px-1.5 text-blue-400 border-blue-800">{(t as any).serviceType}</Badge>
                              )}
                              {(t as any).priorityDefault === "high" && (
                                <Badge variant="outline" className="text-[10px] h-4 px-1.5 text-red-400 border-red-800">High Priority</Badge>
                              )}
                            </div>
                            {t.description && <p className="text-xs text-muted-foreground mb-1.5 line-clamp-2">{t.description}</p>}
                            <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                              {t.defaultPhc != null && t.defaultPhc > 0 && <span>PHC: {t.defaultPhc}h</span>}
                              {t.reviewPhc != null && t.reviewPhc > 0 && <span>Review: {t.reviewPhc}h</span>}
                              {(t as any).estimatedDays && <span>Est: {(t as any).estimatedDays}d</span>}
                              {t.slaNormalPri && <span>SLA: {t.slaNormalPri}</span>}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 ml-2 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openEditTemplate(t)}
                              className="h-7 px-2 border-blue-800 text-blue-400 hover:bg-blue-900/20 bg-transparent text-xs"
                              title="Edit template"
                            >
                              <Pencil size={12} className="mr-1" /> Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openCreateCase(t)}
                              className="h-7 px-2 border-green-800 text-green-400 hover:bg-green-900/20 bg-transparent text-xs"
                              title="Create case from this template"
                            >
                              <PlayCircle size={12} className="mr-1" /> Use
                            </Button>
                            <GuardrailConfirmDialog
                              actionLabel={`Deactivate template "${t.name}"`}
                              actionDescription="delete case template"
                              onConfirm={() => deleteTplMut.mutate({ id: t.id, isActive: false })}
                            >
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 w-7 p-0 border-border text-muted-foreground hover:text-red-400 hover:border-red-900/50 bg-transparent"
                              >
                                <Trash2 size={12} />
                              </Button>
                            </GuardrailConfirmDialog>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </>
      )}

      {/* Audit Log Tab */}
      {activeTab === "audit" && (
        <>
          {auditLoading && <div className="text-center py-8 text-muted-foreground">Loading audit log...</div>}
          {!auditLoading && auditLog.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <Clock size={32} className="mx-auto mb-3 opacity-40" />
              <p>No audit log entries yet.</p>
            </div>
          )}
          <div className="space-y-1.5">
            {auditLog.map((entry: any) => (
              <div key={entry.id} className="bg-card border border-border rounded-lg px-4 py-2.5 flex items-center gap-3">
                <div className="w-2 h-2 rounded-full flex-shrink-0 bg-primary" />
                <span className="text-xs text-muted-foreground w-36 flex-shrink-0">{new Date(entry.createdAt).toLocaleString()}</span>
                <span className="text-xs font-medium text-foreground w-24 flex-shrink-0">{entry.action}</span>
                <span className="text-xs text-muted-foreground flex-1 truncate">{entry.detail}</span>
                <span className="text-xs text-muted-foreground w-32 truncate text-right">{entry.userEmail ?? entry.userName ?? "system"}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Analytics Tab */}
      {activeTab === "analytics" && (
        <div className="space-y-6">
          {/* Overall Stage Averages */}
          <div>
            <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              <Timer size={14} className="text-primary" /> Average Time per Stage (All Products)
            </h3>
            {(!stageAnalytics?.overall || stageAnalytics.overall.length === 0) ? (
              <div className="text-center py-8 text-muted-foreground">
                <BarChart3 size={32} className="mx-auto mb-2 opacity-40" />
                <p className="text-sm">No stage transition data yet. Stage analytics will populate as cases move through workflow stages.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {stageAnalytics.overall.map((s: any) => {
                  const STAGE_LABELS: Record<string, string> = {
                    new: "New", in_progress: "In Progress", in_review: "In Review",
                    on_hold: "On Hold", completed: "Completed",
                  };
                  const STAGE_COLORS: Record<string, string> = {
                    new: "oklch(0.650 0.200 250)", in_progress: "oklch(0.720 0.190 65)",
                    in_review: "oklch(0.700 0.180 300)", on_hold: "oklch(0.600 0.180 27)",
                    completed: "oklch(0.680 0.180 145)",
                  };
                  const color = STAGE_COLORS[s.stage] ?? "var(--muted-foreground)";
                  const hours = (s.avgMinutes / 60).toFixed(1);
                  return (
                    <Tooltip key={s.stage}>
                      <TooltipTrigger asChild>
                        <div className="rounded-lg p-4" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
                          <div className="text-xs text-muted-foreground mb-1">{STAGE_LABELS[s.stage] ?? s.stage}</div>
                          <div className="text-2xl font-bold" style={{ color }}>{hours}h</div>
                          <div className="text-[10px] text-muted-foreground mt-1">
                            avg · {s.transitionCount} transitions
                          </div>
                          <div className="mt-2 h-1.5 rounded-full overflow-hidden" style={{ background: `${color}20` }}>
                            <div className="h-full rounded-full" style={{
                              background: color,
                              width: `${Math.min(100, (s.avgMinutes / (stageAnalytics.overall[0]?.avgMinutes || 1)) * 100)}%`
                            }} />
                          </div>
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="text-xs">
                        <div>Min: {(s.minMinutes / 60).toFixed(1)}h · Max: {(s.maxMinutes / 60).toFixed(1)}h</div>
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            )}
          </div>

          {/* Per-Template Breakdown */}
          {stageAnalytics?.byTemplate && stageAnalytics.byTemplate.length > 0 && (() => {
            // Group by template
            const grouped: Record<string, typeof stageAnalytics.byTemplate> = {};
            for (const row of stageAnalytics.byTemplate) {
              if (!grouped[row.template]) grouped[row.template] = [];
              grouped[row.template].push(row);
            }
            return (
              <div>
                <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                  <FileText size={14} className="text-primary" /> Time per Stage by Product
                </h3>
                <div className="space-y-3">
                  {Object.entries(grouped).map(([template, stages]) => (
                    <div key={template} className="rounded-lg p-4" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
                      <div className="text-sm font-semibold text-foreground mb-3">{template}</div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="text-muted-foreground">
                              <th className="text-left py-1.5 px-2 font-medium">Stage</th>
                              <th className="text-center py-1.5 px-2 font-medium">Avg Time</th>
                              <th className="text-center py-1.5 px-2 font-medium">Min</th>
                              <th className="text-center py-1.5 px-2 font-medium">Max</th>
                              <th className="text-center py-1.5 px-2 font-medium">Count</th>
                              <th className="text-left py-1.5 px-2 font-medium w-32">Distribution</th>
                            </tr>
                          </thead>
                          <tbody>
                            {stages.map((s: any, i: number) => {
                              const maxAvg = Math.max(...stages.map((x: any) => x.avgMinutes));
                              const pct = maxAvg > 0 ? (s.avgMinutes / maxAvg) * 100 : 0;
                              return (
                                <tr key={i} className="border-t border-border">
                                  <td className="py-1.5 px-2 text-foreground font-medium">
                                    {s.fromStage} → {s.toStage}
                                  </td>
                                  <td className="py-1.5 px-2 text-center font-bold text-primary">
                                    {s.avgMinutes < 60 ? `${s.avgMinutes}m` : `${(s.avgMinutes / 60).toFixed(1)}h`}
                                  </td>
                                  <td className="py-1.5 px-2 text-center text-muted-foreground">
                                    {s.minMinutes < 60 ? `${s.minMinutes}m` : `${(s.minMinutes / 60).toFixed(1)}h`}
                                  </td>
                                  <td className="py-1.5 px-2 text-center text-muted-foreground">
                                    {s.maxMinutes < 60 ? `${s.maxMinutes}m` : `${(s.maxMinutes / 60).toFixed(1)}h`}
                                  </td>
                                  <td className="py-1.5 px-2 text-center text-muted-foreground">{s.transitionCount}</td>
                                  <td className="py-1.5 px-2">
                                    <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--border)" }}>
                                      <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Cost-per-Case Analytics */}
          <div>
            <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              <BarChart3 size={14} className="text-green-400" /> Cost per Case (Management View)
            </h3>
            {(!costAnalytics || costAnalytics.overall.totalCases === 0) ? (
              <div className="text-center py-8 text-muted-foreground">
                <BarChart3 size={32} className="mx-auto mb-2 opacity-40" />
                <p className="text-sm">No cost data yet. Cost analytics require completed cases with logged hours (AHC) and team members with hourly rates.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Overall KPIs */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="rounded-lg p-3" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                    <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Completed Cases</div>
                    <div className="text-xl font-bold text-foreground mt-1">{costAnalytics.overall.totalCases}</div>
                  </div>
                  <div className="rounded-lg p-3" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                    <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Avg Hours/Case</div>
                    <div className="text-xl font-bold text-primary mt-1">{costAnalytics.overall.avgHours}h</div>
                  </div>
                  <div className="rounded-lg p-3" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                    <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Avg Cost/Case</div>
                    <div className="text-xl font-bold text-green-400 mt-1">${costAnalytics.overall.avgCost}</div>
                  </div>
                  <div className="rounded-lg p-3" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                    <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Total Cost</div>
                    <div className="text-xl font-bold text-yellow-400 mt-1">${costAnalytics.overall.totalCost}</div>
                  </div>
                  <div className="rounded-lg p-3" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                    <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Avg Rate</div>
                    <div className="text-xl font-bold text-muted-foreground mt-1">${costAnalytics.overall.avgRate}/h</div>
                  </div>
                </div>

                {/* Cost by Region */}
                {costAnalytics.byRegion.length > 0 && (
                  <div className="rounded-lg p-4" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                    <div className="text-xs font-semibold text-foreground mb-3">Cost by Region</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {costAnalytics.byRegion.map((r: any) => (
                        <div key={r.region} className="flex items-center justify-between p-2 rounded-md" style={{ background: 'var(--muted)', opacity: 0.7 }}>
                          <div>
                            <div className="text-xs font-medium text-foreground">{r.region ?? 'Unknown'}</div>
                            <div className="text-[10px] text-muted-foreground">{r.caseCount} cases</div>
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-bold text-green-400">${r.avgCost}</div>
                            <div className="text-[10px] text-muted-foreground">avg/case</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Cost by Template */}
                {costAnalytics.byTemplate.length > 0 && (
                  <div className="rounded-lg p-4" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                    <div className="text-xs font-semibold text-foreground mb-3">Cost by Product/Template</div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="text-muted-foreground">
                            <th className="text-left py-1.5 px-2 font-medium">Template</th>
                            <th className="text-center py-1.5 px-2 font-medium">Cases</th>
                            <th className="text-center py-1.5 px-2 font-medium">Avg Hours</th>
                            <th className="text-center py-1.5 px-2 font-medium">Avg Cost</th>
                            <th className="text-center py-1.5 px-2 font-medium">Min</th>
                            <th className="text-center py-1.5 px-2 font-medium">Max</th>
                            <th className="text-center py-1.5 px-2 font-medium">Total</th>
                            <th className="text-left py-1.5 px-2 font-medium w-24">Relative</th>
                          </tr>
                        </thead>
                        <tbody>
                          {costAnalytics.byTemplate.map((t: any, i: number) => {
                            const maxCost = Math.max(...costAnalytics.byTemplate.map((x: any) => x.avgCost));
                            const pct = maxCost > 0 ? (t.avgCost / maxCost) * 100 : 0;
                            return (
                              <tr key={i} className="border-t border-border">
                                <td className="py-1.5 px-2 text-foreground font-medium">{t.template ?? 'Unknown'}</td>
                                <td className="py-1.5 px-2 text-center text-muted-foreground">{t.caseCount}</td>
                                <td className="py-1.5 px-2 text-center text-primary font-medium">{t.avgHours}h</td>
                                <td className="py-1.5 px-2 text-center text-green-400 font-bold">${t.avgCost}</td>
                                <td className="py-1.5 px-2 text-center text-muted-foreground">${t.minCost}</td>
                                <td className="py-1.5 px-2 text-center text-muted-foreground">${t.maxCost}</td>
                                <td className="py-1.5 px-2 text-center text-yellow-400 font-medium">${t.totalCost}</td>
                                <td className="py-1.5 px-2">
                                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
                                    <div className="h-full rounded-full" style={{ background: 'oklch(0.680 0.180 145)', width: `${pct}%` }} />
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── CADENCE SCHEDULES TAB ─── */}
      {activeTab === "schedules" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">Recurring Case Schedules</h3>
            <Button size="sm" onClick={() => setAddScheduleOpen(true)} className="bg-primary hover:bg-[#1a7fd4] text-foreground h-8">
              <Plus size={13} className="mr-1" /> New Schedule
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Set up recurring cases that auto-create on a cadence (daily, weekly, bi-weekly, monthly, etc.). The system checks every 10 minutes and creates cases from templates when due.</p>
          {schedules.length === 0 ? (
            <div className="bg-card border border-border rounded-lg p-8 text-center">
              <CalendarClock size={32} className="mx-auto mb-2 text-muted-foreground opacity-40" />
              <p className="text-sm text-muted-foreground">No recurring schedules yet. Create one to auto-generate cases on a cadence.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {schedules.map((s: any) => {
                const cadenceLabels: Record<string, string> = {
                  daily: "Daily", weekly: "Weekly", bi_weekly: "Bi-Weekly", monthly: "Monthly",
                  every_2_days: "Every 2 Days", every_3_days: "Every 3 Days", quarterly: "Quarterly", yearly: "Yearly",
                };
                const nextRun = s.nextRunDate ? new Date(s.nextRunDate) : null;
                const isPast = nextRun && nextRun.getTime() < Date.now();
                return (
                  <div key={s.id} className="bg-card border border-border rounded-lg p-4 flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold text-sm text-foreground truncate">{s.title}</span>
                        <Badge className={`text-xs h-5 ${s.isActive ? 'bg-[#2ed573]/15 text-[#2ed573] border-[#2ed573]/30' : 'bg-muted text-muted-foreground border-border'}`}>
                          {s.isActive ? 'Active' : 'Paused'}
                        </Badge>
                        <Badge className="text-xs h-5 bg-[#1e90ff]/15 text-[#1e90ff] border-[#1e90ff]/30">
                          <Repeat size={10} className="mr-1" /> {cadenceLabels[s.cadence] ?? s.cadence}
                        </Badge>
                        <Badge className="text-xs h-5 bg-[#ffa502]/15 text-[#ffa502] border-[#ffa502]/30">{s.region}</Badge>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        {s.assignee && <span>Assigned: {s.assignee}</span>}
                        {nextRun && <span className={isPast ? 'text-[#ff4757]' : ''}>Next: {nextRun.toLocaleDateString()}</span>}
                        {s.lastRunCount > 0 && <span>Runs: {s.lastRunCount}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button size="sm" variant="outline" className="h-7 w-7 p-0 border-border text-muted-foreground hover:text-foreground bg-transparent"
                            onClick={() => updateSchedMut.mutate({ id: s.id, isActive: !s.isActive })}>
                            {s.isActive ? <Pause size={12} /> : <Play size={12} />}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>{s.isActive ? 'Pause' : 'Resume'}</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <GuardrailConfirmDialog
                            actionLabel="Delete schedule"
                            actionDescription="delete case schedule"
                            onConfirm={() => deleteSchedMut.mutate({ id: s.id })}
                          >
                            <Button size="sm" variant="outline" className="h-7 w-7 p-0 border-border text-[#ff4757] hover:text-[#ff4757] bg-transparent">
                              <Trash2 size={12} />
                            </Button>
                          </GuardrailConfirmDialog>
                        </TooltipTrigger>
                        <TooltipContent>Delete</TooltipContent>
                      </Tooltip>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Add Schedule Dialog */}
      <Dialog open={addScheduleOpen} onOpenChange={setAddScheduleOpen}>
        <DialogContent className="bg-card border-border text-foreground max-w-lg">
          <DialogHeader>
            <DialogTitle>New Recurring Schedule</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div>
              <Label className="text-xs text-muted-foreground">Template</Label>
              <Select value={schedForm.templateId ? String(schedForm.templateId) : ""} onValueChange={v => {
                const tpl = (templates ?? []).find((t: any) => t.id === Number(v));
                setSchedForm(f => ({ ...f, templateId: Number(v), title: tpl?.name ? `${tpl.name} — Recurring` : f.title }));
              }}>
                <SelectTrigger className="bg-background border-border text-foreground h-9 mt-1">
                  <SelectValue placeholder="Select template..." />
                </SelectTrigger>
                <SelectContent className="bg-card border-border max-h-60">
                  {(templates ?? []).map((t: any) => (
                    <SelectItem key={t.id} value={String(t.id)}>{t.name} ({t.category})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Title</Label>
              <Input value={schedForm.title} onChange={e => setSchedForm(f => ({ ...f, title: e.target.value }))} className="bg-background border-border text-foreground h-9 mt-1" placeholder="e.g. Weekly EDD Review — EMEA" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Cadence</Label>
                <Select value={schedForm.cadence} onValueChange={v => setSchedForm(f => ({ ...f, cadence: v }))}>
                  <SelectTrigger className="bg-background border-border text-foreground h-9 mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="every_2_days">Every 2 Days</SelectItem>
                    <SelectItem value="every_3_days">Every 3 Days</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="bi_weekly">Bi-Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Region</Label>
                <Select value={schedForm.region} onValueChange={v => setSchedForm(f => ({ ...f, region: v }))}>
                  <SelectTrigger className="bg-background border-border text-foreground h-9 mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Assignee (optional)</Label>
                <Input value={schedForm.assignee} onChange={e => setSchedForm(f => ({ ...f, assignee: e.target.value }))} className="bg-background border-border text-foreground h-9 mt-1" placeholder="Analyst name" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Start Date</Label>
                <Input type="date" value={schedForm.startDate} onChange={e => setSchedForm(f => ({ ...f, startDate: e.target.value }))} className="bg-background border-border text-foreground h-9 mt-1" />
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Priority</Label>
              <Select value={schedForm.priority} onValueChange={v => setSchedForm(f => ({ ...f, priority: v }))}>
                <SelectTrigger className="bg-background border-border text-foreground h-9 mt-1"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card border-border">
                  <SelectItem value="regular">Regular</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button className="w-full bg-primary hover:bg-[#1a7fd4] text-foreground" disabled={createSchedMut.isPending || !schedForm.templateId || !schedForm.title || !schedForm.startDate}
              onClick={() => createSchedMut.mutate({
                templateId: schedForm.templateId,
                title: schedForm.title,
                cadence: schedForm.cadence as any,
                region: schedForm.region as any,
                assignee: schedForm.assignee || undefined,
                assigneeEmail: schedForm.assigneeEmail || undefined,
                priority: schedForm.priority as any,
                startDate: new Date(schedForm.startDate),
              })}>
              {createSchedMut.isPending ? "Creating..." : "Create Schedule"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Template Dialog — Enhanced */}
      <Dialog open={addTemplateOpen} onOpenChange={setAddTemplateOpen}>
        <DialogContent className="bg-card border-border text-foreground max-w-2xl">
          <DialogHeader>
            <DialogTitle>New Case Template</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2 max-h-[60vh] overflow-y-auto pr-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Template Name *</Label>
                <Input value={tplForm.name} onChange={e => setTplForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Enhanced Due Diligence" className="mt-1 bg-background border-border text-foreground" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Category</Label>
                <Input value={tplForm.category} onChange={e => setTplForm(f => ({ ...f, category: e.target.value }))} placeholder="e.g. Due Diligence" className="mt-1 bg-background border-border text-foreground" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Sub-Category</Label>
                <Input value={tplForm.subCategory} onChange={e => setTplForm(f => ({ ...f, subCategory: e.target.value }))} placeholder="e.g. Corporate" className="mt-1 bg-background border-border text-foreground" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Service Type</Label>
                <Input value={tplForm.serviceType} onChange={e => setTplForm(f => ({ ...f, serviceType: e.target.value }))} placeholder="e.g. Due Diligence" className="mt-1 bg-background border-border text-foreground" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Default Priority</Label>
                <Select value={tplForm.priorityDefault} onValueChange={(v: "regular" | "high") => setTplForm(f => ({ ...f, priorityDefault: v }))}>
                  <SelectTrigger className="mt-1 bg-background border-border text-foreground">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border text-foreground">
                    <SelectItem value="regular">Regular</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Default PHC (hrs)</Label>
                <Input type="number" value={tplForm.defaultPhc} onChange={e => setTplForm(f => ({ ...f, defaultPhc: e.target.value }))} placeholder="0" className="mt-1 bg-background border-border text-foreground" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Review PHC (hrs)</Label>
                <Input type="number" value={tplForm.reviewPhc} onChange={e => setTplForm(f => ({ ...f, reviewPhc: e.target.value }))} placeholder="0" className="mt-1 bg-background border-border text-foreground" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Est. Days</Label>
                <Input type="number" value={tplForm.estimatedDays} onChange={e => setTplForm(f => ({ ...f, estimatedDays: e.target.value }))} placeholder="5" className="mt-1 bg-background border-border text-foreground" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">SLA Normal</Label>
                <Input value={tplForm.slaNormalPri} onChange={e => setTplForm(f => ({ ...f, slaNormalPri: e.target.value }))} placeholder="5 BD" className="mt-1 bg-background border-border text-foreground" />
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Description</Label>
              <Textarea value={tplForm.description} onChange={e => setTplForm(f => ({ ...f, description: e.target.value }))} placeholder="Template description..." rows={2} className="mt-1 bg-background border-border text-foreground" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Search Requirements</Label>
              <Textarea value={tplForm.searchRequirements} onChange={e => setTplForm(f => ({ ...f, searchRequirements: e.target.value }))} placeholder="List required searches (one per line)..." rows={3} className="mt-1 bg-background border-border text-foreground" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Review Checklist</Label>
              <Textarea value={tplForm.reviewChecklist} onChange={e => setTplForm(f => ({ ...f, reviewChecklist: e.target.value }))} placeholder="QC checklist items (one per line)..." rows={3} className="mt-1 bg-background border-border text-foreground" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setAddTemplateOpen(false)} className="border-border text-muted-foreground bg-transparent">Cancel</Button>
              <Button onClick={() => {
                if (!tplForm.name.trim()) return toast.error("Name required");
                createTplMut.mutate({
                  name: tplForm.name,
                  category: tplForm.category || undefined,
                  subCategory: tplForm.subCategory || undefined,
                  serviceType: tplForm.serviceType || undefined,
                  defaultPhc: tplForm.defaultPhc ? parseFloat(tplForm.defaultPhc) : undefined,
                  reviewPhc: tplForm.reviewPhc ? parseFloat(tplForm.reviewPhc) : undefined,
                  slaNormalPri: tplForm.slaNormalPri || undefined,
                  slaHiPri: tplForm.slaHiPri || undefined,
                  priorityDefault: tplForm.priorityDefault,
                  description: tplForm.description || undefined,
                  searchRequirements: tplForm.searchRequirements || undefined,
                  reviewChecklist: tplForm.reviewChecklist || undefined,
                  estimatedDays: tplForm.estimatedDays ? parseInt(tplForm.estimatedDays) : undefined,
                });
              }} disabled={createTplMut.isPending} className="bg-primary hover:bg-[#1a7fd4] text-foreground">
                {createTplMut.isPending ? "Creating..." : "Create Template"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Create Case from Template Dialog */}
      <Dialog open={createCaseOpen} onOpenChange={setCreateCaseOpen}>
        <DialogContent className="bg-card border-border text-foreground">
          <DialogHeader>
            <DialogTitle>Create Case from Template</DialogTitle>
          </DialogHeader>
          {selectedTemplate && (
            <div className="space-y-3 mt-2">
              <div className="bg-muted/30 border border-border rounded-md p-3">
                <div className="flex items-center gap-2 mb-1">
                  <FileText size={14} className="text-primary" />
                  <span className="text-sm font-medium text-foreground">{selectedTemplate.name}</span>
                </div>
                <p className="text-xs text-muted-foreground">{selectedTemplate.description || "No description"}</p>
                <div className="flex gap-3 mt-2 text-xs text-muted-foreground">
                  {selectedTemplate.defaultPhc > 0 && <span>PHC: {selectedTemplate.defaultPhc}h</span>}
                  {(selectedTemplate as any).estimatedDays && <span>Est: {(selectedTemplate as any).estimatedDays} days</span>}
                  {selectedTemplate.slaNormalPri && <span>SLA: {selectedTemplate.slaNormalPri}</span>}
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Case Title *</Label>
                <Input value={caseForm.title} onChange={e => setCaseForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Subject Name — Due Diligence" className="mt-1 bg-background border-border text-foreground" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs text-muted-foreground">Region</Label>
                  <Select value={caseForm.region} onValueChange={(v: string) => setCaseForm(f => ({ ...f, region: v }))}>
                    <SelectTrigger className="mt-1 bg-background border-border text-foreground">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border text-foreground">
                      {REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Priority</Label>
                  <Select value={caseForm.priority} onValueChange={(v: "regular" | "high") => setCaseForm(f => ({ ...f, priority: v }))}>
                    <SelectTrigger className="mt-1 bg-background border-border text-foreground">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border text-foreground">
                      <SelectItem value="regular">Regular</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs text-muted-foreground">Assign Analyst (optional)</Label>
                  <Input value={caseForm.analyst} onChange={e => setCaseForm(f => ({ ...f, analyst: e.target.value }))} placeholder="Analyst name" className="mt-1 bg-background border-border text-foreground" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Analyst Email</Label>
                  <Input value={caseForm.analystEmail} onChange={e => setCaseForm(f => ({ ...f, analystEmail: e.target.value }))} placeholder="analyst@company.com" className="mt-1 bg-background border-border text-foreground" />
                </div>
              </div>

              {/* Show search requirements if template has them */}
              {(selectedTemplate as any).searchRequirements && (
                <div className="bg-blue-900/10 border border-blue-800/30 rounded-md p-3">
                  <h4 className="text-xs font-semibold text-blue-400 mb-1">Required Searches</h4>
                  <pre className="text-xs text-muted-foreground whitespace-pre-wrap">{(selectedTemplate as any).searchRequirements}</pre>
                </div>
              )}

              {/* Show review checklist if template has one */}
              {(selectedTemplate as any).reviewChecklist && (
                <div className="bg-green-900/10 border border-green-800/30 rounded-md p-3">
                  <h4 className="text-xs font-semibold text-green-400 mb-1">QC Review Checklist</h4>
                  <pre className="text-xs text-muted-foreground whitespace-pre-wrap">{(selectedTemplate as any).reviewChecklist}</pre>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setCreateCaseOpen(false)} className="border-border text-muted-foreground bg-transparent">Cancel</Button>
                <Button onClick={() => {
                  if (!caseForm.title.trim()) return toast.error("Case title required");
                  createFromTplMut.mutate({
                    templateId: selectedTemplate.id,
                    title: caseForm.title,
                    region: caseForm.region,
                    priority: caseForm.priority,
                    analyst: caseForm.analyst || undefined,
                    analystEmail: caseForm.analystEmail || undefined,
                  });
                }} disabled={createFromTplMut.isPending} className="bg-green-600 hover:bg-green-700 text-white">
                  <PlayCircle size={14} className="mr-1.5" />
                  {createFromTplMut.isPending ? "Creating..." : "Create Case"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      {/* Edit Template Dialog */}
      <Dialog open={editTemplateOpen} onOpenChange={setEditTemplateOpen}>
        <DialogContent className="bg-card border-border text-foreground max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Pencil size={16} className="text-primary" /> Edit Template</DialogTitle>
          </DialogHeader>
          {editForm && (
            <div className="space-y-3 mt-2 max-h-[65vh] overflow-y-auto pr-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs text-muted-foreground">Template Name *</Label>
                  <Input value={editForm.name} onChange={e => setEditForm((f: any) => ({ ...f, name: e.target.value }))} className="mt-1 bg-background border-border text-foreground" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Category</Label>
                  <Input value={editForm.category} onChange={e => setEditForm((f: any) => ({ ...f, category: e.target.value }))} className="mt-1 bg-background border-border text-foreground" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label className="text-xs text-muted-foreground">Sub-Category</Label>
                  <Input value={editForm.subCategory} onChange={e => setEditForm((f: any) => ({ ...f, subCategory: e.target.value }))} className="mt-1 bg-background border-border text-foreground" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Service Type</Label>
                  <Input value={editForm.serviceType} onChange={e => setEditForm((f: any) => ({ ...f, serviceType: e.target.value }))} className="mt-1 bg-background border-border text-foreground" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Default Priority</Label>
                  <Select value={editForm.priorityDefault} onValueChange={(v: "regular" | "high") => setEditForm((f: any) => ({ ...f, priorityDefault: v }))}>
                    <SelectTrigger className="mt-1 bg-background border-border text-foreground">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border text-foreground">
                      <SelectItem value="regular">Regular</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <Label className="text-xs text-muted-foreground">Default PHC (hrs)</Label>
                  <Input type="number" value={editForm.defaultPhc} onChange={e => setEditForm((f: any) => ({ ...f, defaultPhc: e.target.value }))} className="mt-1 bg-background border-border text-foreground" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Review PHC (hrs)</Label>
                  <Input type="number" value={editForm.reviewPhc} onChange={e => setEditForm((f: any) => ({ ...f, reviewPhc: e.target.value }))} className="mt-1 bg-background border-border text-foreground" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Est. Days</Label>
                  <Input type="number" value={editForm.estimatedDays} onChange={e => setEditForm((f: any) => ({ ...f, estimatedDays: e.target.value }))} className="mt-1 bg-background border-border text-foreground" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">SLA Normal</Label>
                  <Input value={editForm.slaNormalPri} onChange={e => setEditForm((f: any) => ({ ...f, slaNormalPri: e.target.value }))} className="mt-1 bg-background border-border text-foreground" />
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">SLA High Priority</Label>
                <Input value={editForm.slaHiPri} onChange={e => setEditForm((f: any) => ({ ...f, slaHiPri: e.target.value }))} className="mt-1 bg-background border-border text-foreground" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Description</Label>
                <Textarea value={editForm.description} onChange={e => setEditForm((f: any) => ({ ...f, description: e.target.value }))} rows={2} className="mt-1 bg-background border-border text-foreground" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Search Requirements <span className="text-[10px] text-muted-foreground">(one per line or JSON array)</span></Label>
                <Textarea value={editForm.searchRequirements} onChange={e => setEditForm((f: any) => ({ ...f, searchRequirements: e.target.value }))} rows={4} className="mt-1 bg-background border-border text-foreground font-mono text-xs" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Review Checklist <span className="text-[10px] text-muted-foreground">(one per line or JSON array)</span></Label>
                <Textarea value={editForm.reviewChecklist} onChange={e => setEditForm((f: any) => ({ ...f, reviewChecklist: e.target.value }))} rows={4} className="mt-1 bg-background border-border text-foreground font-mono text-xs" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setEditTemplateOpen(false)} className="border-border text-muted-foreground bg-transparent">
                  <X size={14} className="mr-1" /> Cancel
                </Button>
                <Button onClick={() => {
                  if (!editForm.name.trim()) return toast.error("Name required");
                  updateTplMut.mutate({
                    id: editForm.id,
                    name: editForm.name,
                    category: editForm.category || undefined,
                    subCategory: editForm.subCategory || undefined,
                    serviceType: editForm.serviceType || undefined,
                    description: editForm.description || undefined,
                    defaultPhc: editForm.defaultPhc ? parseFloat(editForm.defaultPhc) : undefined,
                    reviewPhc: editForm.reviewPhc ? parseFloat(editForm.reviewPhc) : undefined,
                    slaNormalPri: editForm.slaNormalPri || undefined,
                    slaHiPri: editForm.slaHiPri || undefined,
                    priorityDefault: editForm.priorityDefault,
                    estimatedDays: editForm.estimatedDays ? parseInt(editForm.estimatedDays) : undefined,
                    searchRequirements: editForm.searchRequirements || undefined,
                    reviewChecklist: editForm.reviewChecklist || undefined,
                  });
                }} disabled={updateTplMut.isPending} className="bg-primary hover:bg-[#1a7fd4] text-foreground">
                  <Save size={14} className="mr-1" />
                  {updateTplMut.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
