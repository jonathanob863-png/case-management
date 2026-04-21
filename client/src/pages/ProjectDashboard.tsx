import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useRoute, useLocation } from "wouter";
import { toast } from "sonner";
import {
  FolderKanban, Plus, Search, Filter, ChevronRight, CheckCircle2,
  Circle, Clock, AlertTriangle, Archive, Trash2, Loader2, ArrowLeft,
  CalendarDays, User, Flag, MoreHorizontal, ListChecks, BarChart2,
  ChevronDown, CheckSquare, Square, GripVertical, X,
  GanttChart, FileBarChart, Download, Columns3, Printer
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { STALE_STANDARD } from "../lib/queryConfig";

// ─── TYPES ───────────────────────────────────────────────────────────────────

interface ProjectTask {
  id: number;
  projectId: number;
  title: string;
  description: string | null;
  completed: boolean | null;
  sortOrder: number | null;
  assignee: string | null;
  dueDate: string | null;
  section: string | null;
}

interface Project {
  id: number;
  projectRef: string;
  category: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  owner: string | null;
  ownerEmail: string | null;
  dueDate: string | null;
  startDate: string | null;
  notes: string | null;
  templateKey: string | null;
  tasks?: ProjectTask[];
}

interface TemplateInfo {
  key: string;
  label: string;
  category: string;
  taskCount: number;
  sections: { section: string; taskCount: number }[];
}

// ─── CONSTANTS ───────────────────────────────────────────────────────────────

const CATEGORY_LABELS: Record<string, string> = {
  t_and_d: "T&D",
  audits: "Audits",
  reviews: "Reviews",
  sops: "SOPs",
  process_improvements: "Process Improvements",
  compliance: "Compliance",
  training: "Training",
  other: "Other",
};

const CATEGORY_COLORS: Record<string, string> = {
  t_and_d: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  audits: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  reviews: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  sops: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  process_improvements: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  compliance: "bg-rose-500/20 text-rose-400 border-rose-500/30",
  training: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
  other: "bg-gray-500/20 text-gray-400 border-gray-500/30",
};

const STATUS_CONFIG: Record<string, { label: string; icon: any; color: string }> = {
  backlog: { label: "Backlog", icon: Circle, color: "text-gray-400" },
  in_progress: { label: "In Progress", icon: Clock, color: "text-blue-400" },
  review: { label: "Review", icon: AlertTriangle, color: "text-amber-400" },
  completed: { label: "Completed", icon: CheckCircle2, color: "text-emerald-400" },
  archived: { label: "Archived", icon: Archive, color: "text-gray-500" },
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string }> = {
  low: { label: "Low", color: "text-gray-400" },
  medium: { label: "Medium", color: "text-blue-400" },
  high: { label: "High", color: "text-amber-400" },
  critical: { label: "Critical", color: "text-red-400" },
};

const KANBAN_COLUMNS = ["backlog", "in_progress", "review", "completed"];

// ─── COMPONENT ───────────────────────────────────────────────────────────────

export default function ProjectDashboard() {
  const [, setLocation] = useLocation();
  const [matchDetail, params] = useRoute("/projects/:id");
  const detailId = matchDetail ? Number(params?.id) : null;

  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);
  const [addTaskSection, setAddTaskSection] = useState<string>("");
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [viewMode, setViewMode] = useState<"kanban" | "timeline" | "summary">("kanban");

  // ── Queries ──────────────────────────────────────────────────────────────
  const projectsQuery = trpc.projects.list.useQuery(undefined, { staleTime: STALE_STANDARD });
  const statsQuery = trpc.projects.getStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const templatesQuery = trpc.projects.getTemplates.useQuery(undefined, { staleTime: STALE_STANDARD });
  const detailQuery = trpc.projects.get.useQuery(
    { id: detailId! }, { staleTime: STALE_STANDARD, enabled: !!detailId });

  const utils = trpc.useUtils();

  // ── Mutations ────────────────────────────────────────────────────────────
  const createMut = trpc.projects.create.useMutation({
    onSuccess: (data) => {
      toast.success(`Project ${data.projectRef} created`);
      utils.projects.list.invalidate();
      utils.projects.getStats.invalidate();
      setShowNewDialog(false);
      setLocation(`/projects/${data.id}`);
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMut = trpc.projects.update.useMutation({
    onSuccess: () => {
      utils.projects.list.invalidate();
      utils.projects.get.invalidate();
      utils.projects.getStats.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMut = trpc.projects.delete.useMutation({
    onSuccess: () => {
      toast.success("Project deleted");
      utils.projects.list.invalidate();
      utils.projects.getStats.invalidate();
      setShowDeleteConfirm(null);
      setLocation("/projects");
    },
    onError: (e) => toast.error(e.message),
  });

  const toggleTaskMut = trpc.projects.toggleTask.useMutation({
    onSuccess: () => utils.projects.get.invalidate(),
  });

  const addTaskMut = trpc.projects.addTask.useMutation({
    onSuccess: () => {
      utils.projects.get.invalidate();
      setNewTaskTitle("");
      setAddTaskSection("");
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteTaskMut = trpc.projects.deleteTask.useMutation({
    onSuccess: () => utils.projects.get.invalidate(),
  });

  const projectsReportMut = trpc.weeklyRecap.generateSectionReport.useMutation({
    onSuccess: (data) => {
      const printWindow = window.open("", "_blank");
      if (printWindow) {
        printWindow.document.write(`<html><head><title>${data.title}</title><style>body{font-family:Inter,sans-serif;max-width:800px;margin:40px auto;padding:0 20px;color:#1e293b;line-height:1.6}h1,h2,h3{font-family:'Playfair Display',serif}h1{font-size:24px;border-bottom:2px solid #10b981;padding-bottom:12px}h2{font-size:18px;color:#10b981;margin-top:24px}pre{white-space:pre-wrap;word-wrap:break-word;font-family:Inter,sans-serif;font-size:14px}.header{background:linear-gradient(135deg,#10b981,#14b8a6);color:white;padding:24px 32px;border-radius:8px;margin-bottom:24px}.footer{text-align:center;color:#94a3b8;font-size:12px;margin-top:40px;padding-top:16px;border-top:1px solid #e2e8f0}@media print{.no-print{display:none}}</style></head><body><div class="header"><h1 style="color:white;border:none;padding:0;margin:0">${data.title}</h1><p style="margin:8px 0 0;opacity:0.85">${data.weekStart} to ${data.weekEnd}</p></div><button class="no-print" onclick="window.print()" style="background:#10b981;color:white;border:none;padding:8px 16px;border-radius:6px;cursor:pointer;margin-bottom:16px">Print Report</button><pre>${(String(data.content || "")).replace(/</g,"&lt;").replace(/>/g,"&gt;")}</pre><div class="footer">Generated via TriveraCore — Intelligence Operations Platform</div></body></html>`);
        printWindow.document.close();
      }
      toast.success("Projects Report generated — print window opened");
    },
    onError: (err: any) => toast.error("Report failed: " + err.message),
  });

  // ── Filtered projects ────────────────────────────────────────────────────
  const projects = projectsQuery.data ?? [];
  const filtered = useMemo(() => {
    let list = projects;
    if (search) {
      const s = search.toLowerCase();
      list = list.filter(p =>
        p.title.toLowerCase().includes(s) ||
        p.projectRef.toLowerCase().includes(s) ||
        (p.owner ?? "").toLowerCase().includes(s)
      );
    }
    if (filterCategory !== "all") {
      list = list.filter(p => p.category === filterCategory);
    }
    return list;
  }, [projects, search, filterCategory]);

  // ── Detail View ──────────────────────────────────────────────────────────
  if (detailId) {
    return <ProjectDetail
      project={detailQuery.data as any}
      loading={detailQuery.isLoading}
      onBack={() => setLocation("/projects")}
      onStatusChange={(status: string) => updateMut.mutate({ id: detailId, status: status as any })}
      onToggleTask={(taskId: number, completed: boolean) => toggleTaskMut.mutate({ id: taskId, completed })}
      onAddTask={(title: string, section: string) => addTaskMut.mutate({ projectId: detailId, title, section })}
      onDeleteTask={(taskId: number) => deleteTaskMut.mutate({ id: taskId })}
      onDelete={() => setShowDeleteConfirm(detailId)}
      onUpdateField={(field: string, value: string) => updateMut.mutate({ id: detailId, [field]: value })}
      addTaskSection={addTaskSection}
      setAddTaskSection={setAddTaskSection}
      newTaskTitle={newTaskTitle}
      setNewTaskTitle={setNewTaskTitle}
    />;
  }

  // ── Kanban View ──────────────────────────────────────────────────────────
  const stats = statsQuery.data;

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <FolderKanban className="w-6 h-6 text-emerald-400" />
            Project Dashboard
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage operational projects across T&D, Audits, Reviews, SOPs, and more
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/10"
            onClick={() => projectsReportMut.mutate({ section: "projects", region: "EMEA" })}
            disabled={projectsReportMut.isPending}
          >
            {projectsReportMut.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Printer className="w-4 h-4 mr-2" />} Print Report
          </Button>
          <Button onClick={() => setShowNewDialog(true)} className="bg-emerald-600 hover:bg-emerald-700">
            <Plus className="w-4 h-4 mr-2" /> New Project
          </Button>
        </div>
      </div>

      {/* Stats Bar */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            { label: "Total", value: stats.total, color: "text-white" },
            { label: "Backlog", value: stats.backlog, color: "text-gray-400" },
            { label: "In Progress", value: stats.inProgress, color: "text-blue-400" },
            { label: "Review", value: stats.review, color: "text-amber-400" },
            { label: "Completed", value: stats.completed, color: "text-emerald-400" },
          ].map(s => (
            <div key={s.label} className="bg-[#1a1f2e] rounded-lg p-3 border border-white/5">
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* View Tabs */}
      <div className="flex items-center gap-1 bg-[#1a1f2e] rounded-lg p-1 w-fit border border-white/5">
        {[
          { key: "kanban" as const, label: "Kanban", icon: Columns3 },
          { key: "timeline" as const, label: "Timeline", icon: GanttChart },
          { key: "summary" as const, label: "Summary", icon: FileBarChart },
        ].map(tab => {
          const TabIcon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setViewMode(tab.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                viewMode === tab.key
                  ? "bg-emerald-600/20 text-emerald-300 border border-emerald-500/30"
                  : "text-muted-foreground hover:text-white"
              }`}
            >
              <TabIcon className="w-3.5 h-3.5" /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search projects..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 bg-[#1a1f2e] border-white/10"
          />
        </div>
        <Select value={filterCategory} onValueChange={setFilterCategory}>
          <SelectTrigger className="w-[180px] bg-[#1a1f2e] border-white/10">
            <Filter className="w-4 h-4 mr-2 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* View Content */}
      {viewMode === "kanban" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {KANBAN_COLUMNS.map(status => {
            const cfg = STATUS_CONFIG[status];
            const StatusIcon = cfg.icon;
            const colProjects = filtered.filter(p => p.status === status);

            return (
              <div key={status} className="space-y-3">
                <div className="flex items-center gap-2 px-1">
                  <StatusIcon className={`w-4 h-4 ${cfg.color}`} />
                  <span className="text-sm font-medium text-white">{cfg.label}</span>
                  <Badge variant="outline" className="ml-auto text-xs">{colProjects.length}</Badge>
                </div>
                <div className="space-y-2 min-h-[100px]">
                  {colProjects.map(project => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      onClick={() => setLocation(`/projects/${project.id}`)}
                    />
                  ))}
                  {colProjects.length === 0 && (
                    <div className="border border-dashed border-white/10 rounded-lg p-4 text-center text-xs text-muted-foreground">
                      No projects
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {viewMode === "timeline" && (
        <TimelineView projects={filtered} onProjectClick={(id) => setLocation(`/projects/${id}`)} />
      )}

      {viewMode === "summary" && (
        <SummaryView projects={filtered} stats={stats} />
      )}

      {/* New Project Dialog */}
      <NewProjectDialog
        open={showNewDialog}
        onClose={() => setShowNewDialog(false)}
        templates={templatesQuery.data ?? []}
        onSubmit={(data) => createMut.mutate(data)}
        loading={createMut.isPending}
      />

      {/* Delete Confirm */}
      <Dialog open={!!showDeleteConfirm} onOpenChange={() => setShowDeleteConfirm(null)}>
        <DialogContent className="bg-[#141824] border-white/10">
          <DialogHeader>
            <DialogTitle className="text-white">Delete Project?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This will permanently delete the project and all its tasks. This cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteConfirm(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => showDeleteConfirm && deleteMut.mutate({ id: showDeleteConfirm })}
              disabled={deleteMut.isPending}>
              {deleteMut.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── PROJECT CARD ────────────────────────────────────────────────────────────

function ProjectCard({ project, onClick }: { project: Project; onClick: () => void }) {
  const catColor = CATEGORY_COLORS[project.category] ?? CATEGORY_COLORS.other;
  const priCfg = PRIORITY_CONFIG[project.priority] ?? PRIORITY_CONFIG.medium;

  return (
    <div
      onClick={onClick}
      className="bg-[#1a1f2e] border border-white/5 rounded-lg p-3 cursor-pointer hover:border-emerald-500/30 transition-colors group"
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className="text-xs text-muted-foreground font-mono">{project.projectRef}</span>
        <Badge className={`text-[10px] px-1.5 py-0 border ${catColor}`}>
          {CATEGORY_LABELS[project.category] ?? project.category}
        </Badge>
      </div>
      <h3 className="text-sm font-medium text-white line-clamp-2 mb-2 group-hover:text-emerald-300 transition-colors">
        {project.title}
      </h3>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        {project.owner && (
          <span className="flex items-center gap-1">
            <User className="w-3 h-3" /> {project.owner}
          </span>
        )}
        {project.dueDate && (
          <span className="flex items-center gap-1">
            <CalendarDays className="w-3 h-3" /> {project.dueDate}
          </span>
        )}
        <span className={`flex items-center gap-1 ml-auto ${priCfg.color}`}>
          <Flag className="w-3 h-3" /> {priCfg.label}
        </span>
      </div>
    </div>
  );
}

// ─── PROJECT DETAIL ──────────────────────────────────────────────────────────

function ProjectDetail({
  project,
  loading,
  onBack,
  onStatusChange,
  onToggleTask,
  onAddTask,
  onDeleteTask,
  onDelete,
  onUpdateField,
  addTaskSection,
  setAddTaskSection,
  newTaskTitle,
  setNewTaskTitle,
}: {
  project: (Project & { tasks: ProjectTask[] }) | undefined;
  loading: boolean;
  onBack: () => void;
  onStatusChange: (status: string) => void;
  onToggleTask: (taskId: number, completed: boolean) => void;
  onAddTask: (title: string, section: string) => void;
  onDeleteTask: (taskId: number) => void;
  onDelete: () => void;
  onUpdateField: (field: string, value: string) => void;
  addTaskSection: string;
  setAddTaskSection: (s: string) => void;
  newTaskTitle: string;
  setNewTaskTitle: (s: string) => void;
}) {
  const [editNotes, setEditNotes] = useState(false);
  const [notesVal, setNotesVal] = useState("");

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        <p>Project not found</p>
        <Button variant="outline" onClick={onBack} className="mt-4">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back
        </Button>
      </div>
    );
  }

  const tasks = project.tasks ?? [];
  const sections = Array.from(new Set(tasks.map(t => t.section ?? "General")));
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(t => t.completed).length;
  const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const catColor = CATEGORY_COLORS[project.category] ?? CATEGORY_COLORS.other;
  const statusCfg = STATUS_CONFIG[project.status] ?? STATUS_CONFIG.backlog;
  const StatusIcon = statusCfg.icon;

  return (
    <div className="p-6 space-y-6 max-w-[1200px] mx-auto">
      {/* Header */}
      <div className="flex items-start gap-4">
        <Button variant="ghost" size="icon" onClick={onBack} className="mt-1" aria-label="Go back">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs text-muted-foreground font-mono">{project.projectRef}</span>
            <Badge className={`text-[10px] px-1.5 py-0 border ${catColor}`}>
              {CATEGORY_LABELS[project.category] ?? project.category}
            </Badge>
          </div>
          <h1 className="text-xl font-bold text-white">{project.title}</h1>
          {project.description && (
            <p className="text-sm text-muted-foreground mt-1">{project.description}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Select value={project.status} onValueChange={onStatusChange}>
            <SelectTrigger className="w-[160px] bg-[#1a1f2e] border-white/10">
              <StatusIcon className={`w-4 h-4 mr-2 ${statusCfg.color}`} />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(STATUS_CONFIG).map(([k, v]) => {
                const Icon = v.icon;
                return (
                  <SelectItem key={k} value={k}>
                    <span className="flex items-center gap-2">
                      <Icon className={`w-3 h-3 ${v.color}`} /> {v.label}
                    </span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
          <Button variant="ghost" size="icon" onClick={onDelete} className="text-red-400 hover:text-red-300" aria-label="Delete project">
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Meta + Progress */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Progress Card */}
        <div className="bg-[#1a1f2e] rounded-lg border border-white/5 p-4 col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-white flex items-center gap-2">
              <ListChecks className="w-4 h-4 text-emerald-400" /> Task Progress
            </h3>
            <span className="text-sm font-bold text-emerald-400">{progress}%</span>
          </div>
          <div className="w-full bg-white/5 rounded-full h-2 mb-2">
            <div
              className="bg-emerald-500 h-2 rounded-full transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {completedTasks} of {totalTasks} tasks completed
          </p>
        </div>

        {/* Details Card */}
        <div className="bg-[#1a1f2e] rounded-lg border border-white/5 p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm">
            <User className="w-4 h-4 text-muted-foreground" />
            <span className="text-muted-foreground">Owner:</span>
            <span className="text-white">{project.owner ?? "Unassigned"}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Flag className={`w-4 h-4 ${PRIORITY_CONFIG[project.priority]?.color ?? "text-gray-400"}`} />
            <span className="text-muted-foreground">Priority:</span>
            <span className="text-white">{PRIORITY_CONFIG[project.priority]?.label ?? project.priority}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <CalendarDays className="w-4 h-4 text-muted-foreground" />
            <span className="text-muted-foreground">Due:</span>
            <span className="text-white">{project.dueDate ?? "Not set"}</span>
          </div>
        </div>
      </div>

      {/* Task Sections */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Tasks</h2>
        </div>

        {sections.length === 0 && (
          <div className="bg-[#1a1f2e] rounded-lg border border-white/5 p-8 text-center">
            <ListChecks className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No tasks yet. Add tasks to track progress.</p>
          </div>
        )}

        {sections.map(section => {
          const sectionTasks = tasks.filter(t => (t.section ?? "General") === section);
          const sectionDone = sectionTasks.filter(t => t.completed).length;
          const sectionTotal = sectionTasks.length;

          return (
            <div key={section} className="bg-[#1a1f2e] rounded-lg border border-white/5">
              {/* Section Header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
                <div className="flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-sm font-medium text-white">{section}</span>
                  <Badge variant="outline" className="text-[10px] ml-1">
                    {sectionDone}/{sectionTotal}
                  </Badge>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs text-emerald-400 hover:text-emerald-300"
                  onClick={() => setAddTaskSection(addTaskSection === section ? "" : section)}
                >
                  <Plus className="w-3 h-3 mr-1" /> Add
                </Button>
              </div>

              {/* Tasks */}
              <div className="divide-y divide-white/5">
                {sectionTasks.map(task => (
                  <div key={task.id} className="flex items-center gap-3 px-4 py-2.5 group hover:bg-white/[0.02]">
                    <button
                      onClick={() => onToggleTask(task.id, !task.completed)}
                      className="flex-shrink-0"
                    >
                      {task.completed ? (
                        <CheckSquare className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Square className="w-4 h-4 text-muted-foreground hover:text-emerald-400 transition-colors" />
                      )}
                    </button>
                    <span className={`text-sm flex-1 ${task.completed ? "line-through text-muted-foreground" : "text-white"}`}>
                      {task.title}
                    </span>
                    {task.assignee && (
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <User className="w-3 h-3" /> {task.assignee}
                      </span>
                    )}
                    {task.dueDate && (
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <CalendarDays className="w-3 h-3" /> {task.dueDate}
                      </span>
                    )}
                    <button
                      onClick={() => onDeleteTask(task.id)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-red-400 hover:text-red-300"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}

                {/* Add task inline */}
                {addTaskSection === section && (
                  <div className="flex items-center gap-2 px-4 py-2 bg-white/[0.02]">
                    <Input
                      placeholder="New task title..."
                      value={newTaskTitle}
                      onChange={e => setNewTaskTitle(e.target.value)}
                      className="flex-1 h-8 text-sm bg-transparent border-white/10"
                      onKeyDown={e => {
                        if (e.key === "Enter" && newTaskTitle.trim()) {
                          onAddTask(newTaskTitle.trim(), section);
                        }
                      }}
                      autoFocus
                    />
                    <Button
                      size="sm"
                      className="h-8 bg-emerald-600 hover:bg-emerald-700"
                      onClick={() => {
                        if (newTaskTitle.trim()) onAddTask(newTaskTitle.trim(), section);
                      }}
                    >
                      Add
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8"
                      onClick={() => { setAddTaskSection(""); setNewTaskTitle(""); }}
                    >
                      Cancel
                    </Button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Add new section */}
        {addTaskSection === "__new__" ? (
          <div className="bg-[#1a1f2e] rounded-lg border border-white/5 p-4">
            <div className="flex items-center gap-2">
              <Input
                placeholder="Section name..."
                value={newTaskTitle}
                onChange={e => setNewTaskTitle(e.target.value)}
                className="flex-1 h-8 text-sm bg-transparent border-white/10"
                autoFocus
              />
              <Button
                size="sm"
                className="h-8 bg-emerald-600 hover:bg-emerald-700"
                onClick={() => {
                  if (newTaskTitle.trim()) {
                    onAddTask("New task", newTaskTitle.trim());
                    setAddTaskSection("");
                    setNewTaskTitle("");
                  }
                }}
              >
                Create Section
              </Button>
              <Button size="sm" variant="ghost" className="h-8" onClick={() => { setAddTaskSection(""); setNewTaskTitle(""); }}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="outline"
            className="w-full border-dashed border-white/10 text-muted-foreground hover:text-white"
            onClick={() => { setAddTaskSection("__new__"); setNewTaskTitle(""); }}
          >
            <Plus className="w-4 h-4 mr-2" /> Add Section
          </Button>
        )}
      </div>

      {/* Notes */}
      <div className="bg-[#1a1f2e] rounded-lg border border-white/5 p-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium text-white">Notes</h3>
          {!editNotes ? (
            <Button variant="ghost" size="sm" className="text-xs" onClick={() => { setEditNotes(true); setNotesVal(project.notes ?? ""); }}>
              Edit
            </Button>
          ) : (
            <div className="flex gap-2">
              <Button size="sm" className="text-xs h-7 bg-emerald-600 hover:bg-emerald-700" onClick={() => { onUpdateField("notes", notesVal); setEditNotes(false); }}>
                Save
              </Button>
              <Button size="sm" variant="ghost" className="text-xs h-7" onClick={() => setEditNotes(false)}>
                Cancel
              </Button>
            </div>
          )}
        </div>
        {editNotes ? (
          <Textarea
            value={notesVal}
            onChange={e => setNotesVal(e.target.value)}
            className="bg-transparent border-white/10 min-h-[100px]"
            placeholder="Add project notes..."
          />
        ) : (
          <p className="text-sm text-muted-foreground whitespace-pre-wrap">
            {project.notes || "No notes yet."}
          </p>
        )}
      </div>
    </div>
  );
}

// ─── NEW PROJECT DIALOG ──────────────────────────────────────────────────────

function NewProjectDialog({
  open,
  onClose,
  templates,
  onSubmit,
  loading,
}: {
  open: boolean;
  onClose: () => void;
  templates: TemplateInfo[];
  onSubmit: (data: any) => void;
  loading: boolean;
}) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>("t_and_d");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<string>("medium");
  const [owner, setOwner] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [templateKey, setTemplateKey] = useState<string>("");

  const filteredTemplates = templates.filter(t => t.category === category);

  const handleSubmit = () => {
    if (!title.trim()) { toast.error("Title is required"); return; }
    onSubmit({
      title: title.trim(),
      category,
      description: description || undefined,
      priority,
      owner: owner || undefined,
      dueDate: dueDate || undefined,
      templateKey: templateKey || undefined,
    });
    // Reset
    setTitle(""); setDescription(""); setOwner(""); setDueDate(""); setTemplateKey("");
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-[#141824] border-white/10 max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center gap-2">
            <FolderKanban className="w-5 h-5 text-emerald-400" />
            New Project
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Category */}
          <div>
            <Label className="text-xs text-muted-foreground mb-1.5 block">Operational Category</Label>
            <div className="grid grid-cols-4 gap-2">
              {Object.entries(CATEGORY_LABELS).filter(([k]) => k !== "other").map(([k, v]) => (
                <button
                  key={k}
                  onClick={() => { setCategory(k); setTemplateKey(""); }}
                  className={`text-xs px-2 py-1.5 rounded border transition-colors ${
                    category === k
                      ? "bg-emerald-600/20 border-emerald-500/50 text-emerald-300"
                      : "bg-white/5 border-white/10 text-muted-foreground hover:text-white"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          {/* Template */}
          {filteredTemplates.length > 0 && (
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Template (auto-populates tasks)</Label>
              <Select value={templateKey} onValueChange={setTemplateKey}>
                <SelectTrigger className="bg-[#1a1f2e] border-white/10">
                  <SelectValue placeholder="Select a template..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No template (blank project)</SelectItem>
                  {filteredTemplates.map(t => (
                    <SelectItem key={t.key} value={t.key}>
                      {t.label} ({t.taskCount} tasks)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {templateKey && templateKey !== "none" && (
                <div className="mt-2 bg-white/5 rounded p-2">
                  {filteredTemplates.find(t => t.key === templateKey)?.sections.map(s => (
                    <div key={s.section} className="flex items-center justify-between text-xs text-muted-foreground py-0.5">
                      <span>{s.section}</span>
                      <span>{s.taskCount} tasks</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Title */}
          <div>
            <Label className="text-xs text-muted-foreground mb-1.5 block">Project Title</Label>
            <Input
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g. Q2 Internal Audit Cycle"
              className="bg-[#1a1f2e] border-white/10"
            />
          </div>

          {/* Description */}
          <div>
            <Label className="text-xs text-muted-foreground mb-1.5 block">Description</Label>
            <Textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Brief description of the project scope..."
              className="bg-[#1a1f2e] border-white/10 min-h-[60px]"
            />
          </div>

          {/* Owner + Priority + Due Date */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Owner</Label>
              <Input
                value={owner}
                onChange={e => setOwner(e.target.value)}
                placeholder="Name"
                className="bg-[#1a1f2e] border-white/10"
              />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger className="bg-[#1a1f2e] border-white/10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Due Date</Label>
              <Input
                type="date"
                value={dueDate}
                onChange={e => setDueDate(e.target.value)}
                className="bg-[#1a1f2e] border-white/10"
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={loading} className="bg-emerald-600 hover:bg-emerald-700">
            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Plus className="w-4 h-4 mr-2" />}
            Create Project
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


// ─── TIMELINE VIEW ──────────────────────────────────────────────────────────

function TimelineView({ projects, onProjectClick }: { projects: Project[]; onProjectClick: (id: number) => void }) {
  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];

  // Sort projects by start date
  const sorted = useMemo(() => {
    return [...projects]
      .filter(p => p.startDate || p.dueDate)
      .sort((a, b) => {
        const aDate = a.startDate ?? a.dueDate ?? "9999";
        const bDate = b.startDate ?? b.dueDate ?? "9999";
        return aDate.localeCompare(bDate);
      });
  }, [projects]);

  // Calculate timeline range
  const allDates = sorted.flatMap(p => [p.startDate, p.dueDate].filter(Boolean) as string[]);
  if (allDates.length === 0) {
    return (
      <div className="bg-[#1a1f2e] rounded-lg border border-white/5 p-12 text-center">
        <GanttChart className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">No projects with dates to display on timeline.</p>
      </div>
    );
  }

  const minDate = new Date(allDates.reduce((a, b) => a < b ? a : b));
  const maxDate = new Date(allDates.reduce((a, b) => a > b ? a : b));
  // Add 7 days padding
  minDate.setDate(minDate.getDate() - 7);
  maxDate.setDate(maxDate.getDate() + 7);
  const totalDays = Math.ceil((maxDate.getTime() - minDate.getTime()) / (1000 * 60 * 60 * 24));

  const getPosition = (dateStr: string) => {
    const d = new Date(dateStr);
    const days = Math.ceil((d.getTime() - minDate.getTime()) / (1000 * 60 * 60 * 24));
    return (days / totalDays) * 100;
  };

  // Generate month markers
  const months: { label: string; position: number }[] = [];
  const cursor = new Date(minDate);
  cursor.setDate(1);
  cursor.setMonth(cursor.getMonth() + 1);
  while (cursor <= maxDate) {
    months.push({
      label: cursor.toLocaleDateString("en-GB", { month: "short", year: "2-digit" }),
      position: getPosition(cursor.toISOString().split("T")[0]),
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  const todayPos = todayStr >= minDate.toISOString().split("T")[0] && todayStr <= maxDate.toISOString().split("T")[0]
    ? getPosition(todayStr)
    : null;

  const PRIORITY_BAR_COLORS: Record<string, string> = {
    critical: "bg-red-500",
    high: "bg-amber-500",
    medium: "bg-blue-500",
    low: "bg-gray-500",
  };

  return (
    <div className="bg-[#1a1f2e] rounded-lg border border-white/5 overflow-hidden">
      {/* Month headers */}
      <div className="relative h-8 border-b border-white/5 bg-[#141824]">
        {months.map((m, i) => (
          <div
            key={i}
            className="absolute top-0 h-full border-l border-white/10 flex items-center pl-2"
            style={{ left: `${m.position}%` }}
          >
            <span className="text-[10px] text-muted-foreground font-mono">{m.label}</span>
          </div>
        ))}
        {todayPos !== null && (
          <div
            className="absolute top-0 h-full w-px bg-emerald-500 z-10"
            style={{ left: `${todayPos}%` }}
          >
            <span className="absolute -top-0 left-1 text-[9px] text-emerald-400 font-mono">Today</span>
          </div>
        )}
      </div>

      {/* Project rows */}
      <div className="divide-y divide-white/5">
        {sorted.map(project => {
          const start = project.startDate ? getPosition(project.startDate) : null;
          const end = project.dueDate ? getPosition(project.dueDate) : null;
          const barLeft = start ?? (end ? end - 2 : 50);
          const barWidth = start && end ? Math.max(end - start, 1) : 3;
          const barColor = PRIORITY_BAR_COLORS[project.priority] ?? "bg-gray-500";
          const statusCfg = STATUS_CONFIG[project.status] ?? STATUS_CONFIG.backlog;
          const StatusIcon = statusCfg.icon;
          const isOverdue = project.dueDate && project.dueDate < todayStr && project.status !== "completed";

          return (
            <div
              key={project.id}
              className="flex items-center h-10 hover:bg-white/[0.02] cursor-pointer group"
              onClick={() => onProjectClick(project.id)}
            >
              {/* Label */}
              <div className="w-[280px] flex-shrink-0 px-3 flex items-center gap-2 border-r border-white/5 overflow-hidden">
                <StatusIcon className={`w-3.5 h-3.5 flex-shrink-0 ${statusCfg.color}`} />
                <span className="text-xs text-white truncate group-hover:text-emerald-300 transition-colors">
                  {project.title}
                </span>
                {isOverdue && <AlertTriangle className="w-3 h-3 text-red-400 flex-shrink-0" />}
              </div>

              {/* Bar area */}
              <div className="flex-1 relative h-full">
                {/* Month grid lines */}
                {months.map((m, i) => (
                  <div
                    key={i}
                    className="absolute top-0 h-full border-l border-white/5"
                    style={{ left: `${m.position}%` }}
                  />
                ))}
                {/* Today line */}
                {todayPos !== null && (
                  <div
                    className="absolute top-0 h-full w-px bg-emerald-500/30"
                    style={{ left: `${todayPos}%` }}
                  />
                )}
                {/* Bar */}
                <div
                  className={`absolute top-2 h-6 rounded-sm ${barColor} ${
                    project.status === "completed" ? "opacity-50" : "opacity-80"
                  } group-hover:opacity-100 transition-opacity flex items-center px-1.5 overflow-hidden`}
                  style={{ left: `${barLeft}%`, width: `${barWidth}%`, minWidth: "8px" }}
                >
                  <span className="text-[9px] text-white font-medium truncate">
                    {project.projectRef}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 px-4 py-2 border-t border-white/5 bg-[#141824]">
        <span className="text-[10px] text-muted-foreground">Priority:</span>
        {Object.entries(PRIORITY_BAR_COLORS).map(([k, color]) => (
          <span key={k} className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <span className={`w-3 h-2 rounded-sm ${color}`} />
            {PRIORITY_CONFIG[k]?.label ?? k}
          </span>
        ))}
      </div>
    </div>
  );
}

// ─── SUMMARY VIEW ───────────────────────────────────────────────────────────

function SummaryView({ projects, stats }: { projects: Project[]; stats: any }) {
  // Group by category
  const byCategory = useMemo(() => {
    const map: Record<string, Project[]> = {};
    projects.forEach(p => {
      if (!map[p.category]) map[p.category] = [];
      map[p.category].push(p);
    });
    return map;
  }, [projects]);

  // Group by status
  const byStatus = useMemo(() => {
    const map: Record<string, Project[]> = {};
    projects.forEach(p => {
      if (!map[p.status]) map[p.status] = [];
      map[p.status].push(p);
    });
    return map;
  }, [projects]);

  const today = new Date().toISOString().split("T")[0];
  const overdueProjects = projects.filter(p => p.dueDate && p.dueDate < today && p.status !== "completed");
  const upcomingProjects = projects.filter(p => {
    if (!p.dueDate || p.status === "completed") return false;
    const due = new Date(p.dueDate);
    const diff = (due.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24);
    return diff >= 0 && diff <= 7;
  });

  // ── Export Report as HTML ─────────────────────────────────────────────
  const handleExportReport = () => {
    const SCREENSHOTS: Record<string, string> = {
      dashboard: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/dashboard-hub_76de2e3f.webp",
      cases: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/cases_bca8edde.webp",
      razor: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/razor_dabf2ad4.webp",
      compliance: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/compliance_264f67d6.webp",
      projects: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/projects_4dbf1df4.webp",
      execProtection: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/exec-protection_ab41d69a.webp",
      platformFlow: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/platform-flow_413c6444.webp",
      investigations: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/investigations_f6aa04a8.webp",
      knowledge: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/knowledge_6703d3ee.webp",
    };
    const VIDEOS: Record<string, string> = {
      overview: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/overview_5ccbe22f.mp4",
      cms: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/cms_b3e2725d.mp4",
      razor: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/razor_54ef3403.mp4",
      financial: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/financial_inv_a900018d.mp4",
      compliance: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/gdpr_compliance_fbcc8927.mp4",
      reports: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/reports_b0f95803.mp4",
    };

    const completionRate = stats?.total ? Math.round(((stats.completed ?? 0) / stats.total) * 100) : 0;
    const generatedDate = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

    // Build category rows
    const catRows = Object.entries(CATEGORY_LABELS).map(([catKey, catLabel]) => {
      const catProjects = byCategory[catKey] ?? [];
      if (catProjects.length === 0) return "";
      const catOverdue = catProjects.filter(p => p.dueDate && p.dueDate < today && p.status !== "completed").length;
      return `<tr>
        <td style="padding:8px 12px;border-bottom:1px solid #2a2f3e;">
          <span style="background:#1e293b;color:#94a3b8;padding:2px 8px;border-radius:4px;font-size:11px;">${catLabel}</span>
        </td>
        <td style="text-align:center;padding:8px;border-bottom:1px solid #2a2f3e;color:#fff;font-weight:600;">${catProjects.length}</td>
        <td style="text-align:center;padding:8px;border-bottom:1px solid #2a2f3e;color:#9ca3af;">${catProjects.filter(p => p.status === "backlog").length || "-"}</td>
        <td style="text-align:center;padding:8px;border-bottom:1px solid #2a2f3e;color:#60a5fa;">${catProjects.filter(p => p.status === "in_progress").length || "-"}</td>
        <td style="text-align:center;padding:8px;border-bottom:1px solid #2a2f3e;color:#fbbf24;">${catProjects.filter(p => p.status === "review").length || "-"}</td>
        <td style="text-align:center;padding:8px;border-bottom:1px solid #2a2f3e;color:#34d399;">${catProjects.filter(p => p.status === "completed").length || "-"}</td>
        <td style="text-align:center;padding:8px;border-bottom:1px solid #2a2f3e;color:${catOverdue > 0 ? '#f87171' : '#6b7280'};font-weight:${catOverdue > 0 ? '600' : '400'};">${catOverdue || "-"}</td>
      </tr>`;
    }).filter(Boolean).join("");

    // Build project list rows
    const projectRows = projects.map(p => {
      const isOverdue = p.dueDate && p.dueDate < today && p.status !== "completed";
      const statusColors: Record<string, string> = { backlog: "#9ca3af", in_progress: "#60a5fa", review: "#fbbf24", completed: "#34d399", archived: "#6b7280" };
      const priorityColors: Record<string, string> = { critical: "#f87171", high: "#fbbf24", medium: "#60a5fa", low: "#9ca3af" };
      return `<tr style="${isOverdue ? 'background:#1c1215;' : ''}">
        <td style="padding:8px 12px;border-bottom:1px solid #2a2f3e;color:#94a3b8;font-family:'JetBrains Mono',monospace;font-size:12px;">${p.projectRef}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #2a2f3e;color:#fff;">${p.title}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #2a2f3e;"><span style="background:#1e293b;color:#94a3b8;padding:2px 8px;border-radius:4px;font-size:11px;">${CATEGORY_LABELS[p.category] ?? p.category}</span></td>
        <td style="padding:8px 12px;border-bottom:1px solid #2a2f3e;color:${statusColors[p.status] ?? '#9ca3af'};text-transform:capitalize;">${p.status.replace("_", " ")}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #2a2f3e;color:${priorityColors[p.priority] ?? '#9ca3af'};text-transform:capitalize;">${p.priority}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #2a2f3e;color:#d1d5db;">${p.owner ?? "-"}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #2a2f3e;color:${isOverdue ? '#f87171' : '#d1d5db'};">${p.dueDate ?? "-"}</td>
      </tr>`;
    }).join("");

    // Build overdue list
    const overdueHtml = overdueProjects.length > 0
      ? overdueProjects.map(p => `<li style="padding:4px 0;color:#f87171;"><strong>${p.projectRef}</strong> — ${p.title} (Due: ${p.dueDate})</li>`).join("")
      : '<li style="color:#6b7280;">No overdue projects</li>';

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Project Summary Report — ${generatedDate}</title>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Inter', sans-serif; background: #0f1219; color: #d1d5db; line-height: 1.6; }
  .container { max-width: 1100px; margin: 0 auto; padding: 40px 32px; }
  h1, h2, h3 { font-family: 'Playfair Display', serif; color: #fff; }
  h1 { font-size: 32px; margin-bottom: 4px; }
  h2 { font-size: 22px; margin: 40px 0 16px; padding-bottom: 8px; border-bottom: 1px solid #2a2f3e; }
  h3 { font-size: 16px; margin-bottom: 8px; }
  .header { text-align: center; padding: 48px 0 32px; border-bottom: 2px solid #1e90ff; margin-bottom: 32px; }
  .header p { color: #94a3b8; font-size: 14px; margin-top: 8px; }
  .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin: 24px 0; }
  .stat-card { background: #1a1f2e; border: 1px solid #2a2f3e; border-radius: 8px; padding: 20px; text-align: center; }
  .stat-card .number { font-size: 36px; font-weight: 700; font-family: 'JetBrains Mono', monospace; }
  .stat-card .label { font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 1px; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; background: #1a1f2e; border-radius: 8px; overflow: hidden; margin: 16px 0; }
  th { background: #141824; color: #94a3b8; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; padding: 10px 12px; text-align: left; font-weight: 600; }
  .section { background: #1a1f2e; border: 1px solid #2a2f3e; border-radius: 8px; padding: 24px; margin: 16px 0; }
  .screenshot { width: 100%; border-radius: 8px; border: 1px solid #2a2f3e; margin: 12px 0; }
  .video-container { margin: 12px 0; }
  video { width: 100%; border-radius: 8px; border: 1px solid #2a2f3e; }
  .alert { background: #1c1215; border: 1px solid #7f1d1d; border-radius: 8px; padding: 16px; margin: 16px 0; }
  .alert h3 { color: #f87171; }
  .footer { text-align: center; padding: 32px 0; margin-top: 48px; border-top: 1px solid #2a2f3e; color: #6b7280; font-size: 12px; }
  @media print { body { background: #fff; color: #1a1a1a; } .stat-card, .section, table { border-color: #e5e7eb; background: #f9fafb; } h1, h2, h3 { color: #111; } th { background: #f3f4f6; color: #374151; } }
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <h1>Project Summary Report</h1>
    <p>TriveraCore Operations Platform &mdash; Generated ${generatedDate}</p>
  </div>

  <!-- Executive Summary -->
  <h2>Executive Summary</h2>
  <div class="stats-grid">
    <div class="stat-card"><div class="number" style="color:#fff;">${stats?.total ?? 0}</div><div class="label">Total Projects</div></div>
    <div class="stat-card"><div class="number" style="color:#60a5fa;">${stats?.inProgress ?? 0}</div><div class="label">In Progress</div></div>
    <div class="stat-card"><div class="number" style="color:#34d399;">${completionRate}%</div><div class="label">Completion Rate</div></div>
    <div class="stat-card"><div class="number" style="color:${overdueProjects.length > 0 ? '#f87171' : '#34d399'};">${overdueProjects.length}</div><div class="label">Overdue</div></div>
  </div>

  <!-- Platform Overview -->
  <h2>Platform Overview</h2>
  <div class="section">
    <p style="margin-bottom:12px;">The TriveraCore platform provides an integrated operations management environment covering case management, risk assessment, compliance tracking, and project delivery across all operational categories.</p>
    <img src="${SCREENSHOTS.platformFlow}" alt="Platform Flow" class="screenshot" />
    <div class="video-container">
      <h3 style="margin-top:16px;">Platform Overview Demo</h3>
      <video controls preload="metadata" poster="${SCREENSHOTS.dashboard}">
        <source src="${VIDEOS.overview}" type="video/mp4">
      </video>
    </div>
  </div>

  <!-- Overdue Alert -->
  ${overdueProjects.length > 0 ? `<div class="alert">
    <h3>\u26A0 Overdue Projects (${overdueProjects.length})</h3>
    <ul style="list-style:none;margin-top:8px;">${overdueHtml}</ul>
  </div>` : ''}

  <!-- Projects by Category -->
  <h2>Projects by Category</h2>
  <table>
    <thead><tr>
      <th>Category</th><th style="text-align:center;">Total</th><th style="text-align:center;">Backlog</th>
      <th style="text-align:center;">In Progress</th><th style="text-align:center;">Review</th>
      <th style="text-align:center;">Completed</th><th style="text-align:center;">Overdue</th>
    </tr></thead>
    <tbody>${catRows}</tbody>
  </table>

  <!-- Workspace Screenshots -->
  <h2>Workspace Screenshots</h2>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:16px 0;">
    <div class="section" style="padding:12px;">
      <h3>Dashboard Hub</h3>
      <img src="${SCREENSHOTS.dashboard}" alt="Dashboard" class="screenshot" style="margin:8px 0 0;" />
    </div>
    <div class="section" style="padding:12px;">
      <h3>Case Management</h3>
      <img src="${SCREENSHOTS.cases}" alt="Cases" class="screenshot" style="margin:8px 0 0;" />
    </div>
    <div class="section" style="padding:12px;">
      <h3>RAZOR Intelligence</h3>
      <img src="${SCREENSHOTS.razor}" alt="RAZOR" class="screenshot" style="margin:8px 0 0;" />
    </div>
    <div class="section" style="padding:12px;">
      <h3>Compliance & ISO</h3>
      <img src="${SCREENSHOTS.compliance}" alt="Compliance" class="screenshot" style="margin:8px 0 0;" />
    </div>
    <div class="section" style="padding:12px;">
      <h3>Project Dashboard</h3>
      <img src="${SCREENSHOTS.projects}" alt="Projects" class="screenshot" style="margin:8px 0 0;" />
    </div>
    <div class="section" style="padding:12px;">
      <h3>Executive Protection</h3>
      <img src="${SCREENSHOTS.execProtection}" alt="Exec Protection" class="screenshot" style="margin:8px 0 0;" />
    </div>
    <div class="section" style="padding:12px;">
      <h3>Investigations</h3>
      <img src="${SCREENSHOTS.investigations}" alt="Investigations" class="screenshot" style="margin:8px 0 0;" />
    </div>
    <div class="section" style="padding:12px;">
      <h3>Knowledge Base</h3>
      <img src="${SCREENSHOTS.knowledge}" alt="Knowledge" class="screenshot" style="margin:8px 0 0;" />
    </div>
  </div>

  <!-- Demo Videos -->
  <h2>Demo Videos</h2>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:16px 0;">
    <div class="section" style="padding:12px;">
      <h3>Case Management</h3>
      <video controls preload="metadata" style="width:100%;border-radius:8px;margin-top:8px;"><source src="${VIDEOS.cms}" type="video/mp4"></video>
    </div>
    <div class="section" style="padding:12px;">
      <h3>RAZOR Intelligence</h3>
      <video controls preload="metadata" style="width:100%;border-radius:8px;margin-top:8px;"><source src="${VIDEOS.razor}" type="video/mp4"></video>
    </div>
    <div class="section" style="padding:12px;">
      <h3>Financial Investigations</h3>
      <video controls preload="metadata" style="width:100%;border-radius:8px;margin-top:8px;"><source src="${VIDEOS.financial}" type="video/mp4"></video>
    </div>
    <div class="section" style="padding:12px;">
      <h3>Compliance & GDPR</h3>
      <video controls preload="metadata" style="width:100%;border-radius:8px;margin-top:8px;"><source src="${VIDEOS.compliance}" type="video/mp4"></video>
    </div>
    <div class="section" style="padding:12px;">
      <h3>Reporting</h3>
      <video controls preload="metadata" style="width:100%;border-radius:8px;margin-top:8px;"><source src="${VIDEOS.reports}" type="video/mp4"></video>
    </div>
  </div>

  <!-- Full Project List -->
  <h2>All Projects</h2>
  <table>
    <thead><tr>
      <th>Ref</th><th>Title</th><th>Category</th><th>Status</th><th>Priority</th><th>Owner</th><th>Due Date</th>
    </tr></thead>
    <tbody>${projectRows}</tbody>
  </table>

  <div class="footer">
    <p>Operations Platform &mdash; Project Report</p>
    <p>Report generated on ${generatedDate} &bull; Confidential</p>
  </div>
</div>
</body>
</html>`;

    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Project-Summary-Report-${new Date().toISOString().split("T")[0]}.html`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Report exported successfully");
  };

  return (
    <div className="space-y-6">
      {/* Export Button */}
      <div className="flex justify-end">
        <Button onClick={handleExportReport} variant="outline" size="sm" className="gap-2 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10">
          <Download className="w-4 h-4" /> Export Summary Report
        </Button>
      </div>
      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Overdue */}
        <div className="bg-[#1a1f2e] rounded-lg border border-red-500/20 p-4">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <h3 className="text-sm font-medium text-red-400">Overdue Projects</h3>
            <Badge variant="outline" className="ml-auto text-red-400 border-red-500/30">
              {overdueProjects.length}
            </Badge>
          </div>
          {overdueProjects.length === 0 ? (
            <p className="text-xs text-muted-foreground">No overdue projects</p>
          ) : (
            <div className="space-y-1.5">
              {overdueProjects.slice(0, 5).map(p => (
                <div key={p.id} className="flex items-center justify-between text-xs">
                  <span className="text-white truncate flex-1 mr-2">{p.title}</span>
                  <span className="text-red-400 flex-shrink-0">Due {p.dueDate}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Due This Week */}
        <div className="bg-[#1a1f2e] rounded-lg border border-amber-500/20 p-4">
          <div className="flex items-center gap-2 mb-3">
            <Clock className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-medium text-amber-400">Due This Week</h3>
            <Badge variant="outline" className="ml-auto text-amber-400 border-amber-500/30">
              {upcomingProjects.length}
            </Badge>
          </div>
          {upcomingProjects.length === 0 ? (
            <p className="text-xs text-muted-foreground">No projects due this week</p>
          ) : (
            <div className="space-y-1.5">
              {upcomingProjects.slice(0, 5).map(p => (
                <div key={p.id} className="flex items-center justify-between text-xs">
                  <span className="text-white truncate flex-1 mr-2">{p.title}</span>
                  <span className="text-amber-400 flex-shrink-0">Due {p.dueDate}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Completion Rate */}
        <div className="bg-[#1a1f2e] rounded-lg border border-emerald-500/20 p-4">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-medium text-emerald-400">Completion Rate</h3>
          </div>
          <div className="text-3xl font-bold text-emerald-400 mb-1">
            {stats?.total ? Math.round(((stats.completed ?? 0) / stats.total) * 100) : 0}%
          </div>
          <p className="text-xs text-muted-foreground">
            {stats?.completed ?? 0} of {stats?.total ?? 0} projects completed
          </p>
        </div>
      </div>

      {/* By Category Table */}
      <div className="bg-[#1a1f2e] rounded-lg border border-white/5 overflow-hidden">
        <div className="px-4 py-3 border-b border-white/5 flex items-center gap-2">
          <BarChart2 className="w-4 h-4 text-emerald-400" />
          <h3 className="text-sm font-medium text-white">Projects by Category</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5 text-xs text-muted-foreground">
                <th className="text-left px-4 py-2 font-medium">Category</th>
                <th className="text-center px-3 py-2 font-medium">Total</th>
                <th className="text-center px-3 py-2 font-medium">Backlog</th>
                <th className="text-center px-3 py-2 font-medium">In Progress</th>
                <th className="text-center px-3 py-2 font-medium">Review</th>
                <th className="text-center px-3 py-2 font-medium">Completed</th>
                <th className="text-center px-3 py-2 font-medium">Overdue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {Object.entries(CATEGORY_LABELS).map(([catKey, catLabel]) => {
                const catProjects = byCategory[catKey] ?? [];
                if (catProjects.length === 0) return null;
                const catOverdue = catProjects.filter(p => p.dueDate && p.dueDate < today && p.status !== "completed").length;
                return (
                  <tr key={catKey} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-2">
                      <Badge className={`text-[10px] px-1.5 py-0 border ${CATEGORY_COLORS[catKey] ?? ""}`}>
                        {catLabel}
                      </Badge>
                    </td>
                    <td className="text-center px-3 py-2 text-white font-medium">{catProjects.length}</td>
                    <td className="text-center px-3 py-2 text-gray-400">
                      {catProjects.filter(p => p.status === "backlog").length || "-"}
                    </td>
                    <td className="text-center px-3 py-2 text-blue-400">
                      {catProjects.filter(p => p.status === "in_progress").length || "-"}
                    </td>
                    <td className="text-center px-3 py-2 text-amber-400">
                      {catProjects.filter(p => p.status === "review").length || "-"}
                    </td>
                    <td className="text-center px-3 py-2 text-emerald-400">
                      {catProjects.filter(p => p.status === "completed").length || "-"}
                    </td>
                    <td className="text-center px-3 py-2">
                      {catOverdue > 0 ? (
                        <span className="text-red-400 font-medium">{catOverdue}</span>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* By Owner Table */}
      <div className="bg-[#1a1f2e] rounded-lg border border-white/5 overflow-hidden">
        <div className="px-4 py-3 border-b border-white/5 flex items-center gap-2">
          <User className="w-4 h-4 text-emerald-400" />
          <h3 className="text-sm font-medium text-white">Projects by Owner</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5 text-xs text-muted-foreground">
                <th className="text-left px-4 py-2 font-medium">Owner</th>
                <th className="text-center px-3 py-2 font-medium">Active</th>
                <th className="text-center px-3 py-2 font-medium">Completed</th>
                <th className="text-center px-3 py-2 font-medium">Overdue</th>
                <th className="text-left px-3 py-2 font-medium">Categories</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(() => {
                const ownerMap: Record<string, Project[]> = {};
                projects.forEach(p => {
                  const key = p.owner ?? "Unassigned";
                  if (!ownerMap[key]) ownerMap[key] = [];
                  ownerMap[key].push(p);
                });
                return Object.entries(ownerMap)
                  .sort((a, b) => b[1].length - a[1].length)
                  .map(([owner, ownerProjects]) => {
                    const active = ownerProjects.filter(p => p.status !== "completed" && p.status !== "archived").length;
                    const completed = ownerProjects.filter(p => p.status === "completed").length;
                    const overdue = ownerProjects.filter(p => p.dueDate && p.dueDate < today && p.status !== "completed").length;
                    const cats = Array.from(new Set(ownerProjects.map(p => p.category)));
                    return (
                      <tr key={owner} className="hover:bg-white/[0.02]">
                        <td className="px-4 py-2 text-white">{owner}</td>
                        <td className="text-center px-3 py-2 text-blue-400">{active}</td>
                        <td className="text-center px-3 py-2 text-emerald-400">{completed}</td>
                        <td className="text-center px-3 py-2">
                          {overdue > 0 ? (
                            <span className="text-red-400 font-medium">{overdue}</span>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex gap-1 flex-wrap">
                            {cats.map(c => (
                              <Badge key={c} className={`text-[9px] px-1 py-0 border ${CATEGORY_COLORS[c] ?? ""}`}>
                                {CATEGORY_LABELS[c] ?? c}
                              </Badge>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  });
              })()}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
