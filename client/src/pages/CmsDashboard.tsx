import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useRegions } from "@/hooks/useRegions";
import { trpc } from "@/lib/trpc";
import SopDownloadButton from "@/components/SopDownloadButton";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Plus, Search, RefreshCw, Archive, Trash2, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, ExternalLink, Users, BarChart2, Calendar, FileText, Shield, Settings, Zap, Sparkles, Pencil, Bot, Copy, CheckCheck, Recycle, RotateCcw, Globe, AlertTriangle, Link2, Clock, Timer, History, UserCheck, CheckSquare, Square, ListChecks, BookOpen, Loader2, Printer } from "lucide-react";
import { AgenticInvestigationPanel } from "@/components/AgenticInvestigationPanel";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { Link, useLocation } from "wouter";
import { WorkflowProgressBar } from "@/components/WorkflowProgressBar";
import { RagRecommendationPanel } from "@/components/RagRecommendationPanel";
import CaseEvidencePanel from "@/components/CaseEvidencePanel";
import { GuardrailConfirmDialog } from "@/components/GuardrailConfirmDialog";
import { useSSEMulti } from "@/hooks/useSSE";
import { STALE_STANDARD } from "../lib/queryConfig";
import { SopRecommendations } from "@/components/SopRecommendations";

const STATUS_COLORS: Record<string, string> = {
  new:         "oklch(0.620 0.230 250)",
  in_progress: "oklch(0.720 0.190 65)",
  in_review:   "oklch(0.680 0.200 300)",
  on_hold:     "oklch(0.580 0.240 27)",
  completed:   "oklch(0.680 0.180 145)",
};

const STATUS_LABELS: Record<string, string> = {
  new: "New",
  in_progress: "In Progress",
  in_review: "In Review",
  on_hold: "On Hold",
  completed: "Completed",
};

const PRIORITY_COLORS: Record<string, string> = {
  regular: "oklch(0.540 0.012 250)",
  high:    "oklch(0.580 0.240 27)",
};

export default function CmsDashboard() {
  const { regions: REGIONS } = useRegions();
  const { user } = useAuth();
  const utils = trpc.useUtils();

  // ─── SSE live badges: auto-refresh when cases change from another session ───
  const invalidateCases = useCallback(() => {
    utils.cms.cases.list.invalidate();
    utils.cms.cases.stats.invalidate();
  }, [utils]);
  useSSEMulti({
    "case:created": invalidateCases,
    "case:statusChanged": invalidateCases,
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [regionFilter, setRegionFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<string>("all");
  const [casePage, setCasePage] = useState(1);
  const casePageSize = 50;
  const [caseDetailTab, setCaseDetailTab] = useState<"overview" | "investigation" | "activity" | "actions">("overview");
  const [expandedCase, setExpandedCase] = useState<number | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const caseId = params.get('case');
    return caseId ? parseInt(caseId, 10) : null;
  });

  // Clear the ?case= param from URL after reading it (clean URL)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('case')) {
      params.delete('case');
      const newUrl = params.toString() ? `${window.location.pathname}?${params}` : window.location.pathname;
      window.history.replaceState({}, '', newUrl);
    }
  }, []);
  const [createOpen, setCreateOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState<number | null>(null);
  const [noteContent, setNoteContent] = useState("");
  const [noteType, setNoteType] = useState<"note" | "passdown" | "update" | "escalation">("note");

  const [mentionQuery, setMentionQuery] = useState("");
  const [mentionActive, setMentionActive] = useState(false);
  const [smartAssignOpen, setSmartAssignOpen] = useState(false);
  const [smartAssignResult, setSmartAssignResult] = useState<{ analyst: string; reason: string; workload?: { name: string; role: string; activeCases: number; sme: string }[] } | null>(null);
  const [showRecycleBin, setShowRecycleBin] = useState(false);
  // ─── Bulk Actions State ─────────────────────────────────────────────────
  const [selectedCaseIds, setSelectedCaseIds] = useState<Set<number>>(new Set());
  const [bulkStatusTarget, setBulkStatusTarget] = useState<"" | "new" | "in_progress" | "in_review" | "on_hold" | "completed">("");
  const [bulkAssignTarget, setBulkAssignTarget] = useState<string>("");
  const [bulkExportFormat, setBulkExportFormat] = useState<"csv" | "json">("csv");

  const [form, setForm] = useState({
    title: "",
    template: "",
    priority: "regular" as "regular" | "high",
    region: "",
    analyst: "",
    analystEmail: "",
    reviewer: "",
    phc: "",
    ahc: "",
    dueDate: "",
    notes: "",
    isMonitoring: false,
    isLis: false,
  });

  // Edit case state
  const [editOpen, setEditOpen] = useState(false);
  const [editCase, setEditCase] = useState<typeof cases[0] | null>(null);
  const [editForm, setEditForm] = useState({
    title: "",
    template: "",
    priority: "regular" as "regular" | "high",
    region: "",
    analyst: "",
    analystEmail: "",
    reviewer: "",
    phc: "",
    ahc: "",
    dueDate: "",
    notes: "",
    isMonitoring: false,
    isLis: false,
  });

  function openEdit(c: typeof cases[0]) {
    setEditCase(c);
    setEditForm({
      title: c.title ?? "",
      template: c.template ?? "",
      priority: (c.priority as any) ?? "regular",
      region: (c.region as any) ?? "",
      analyst: c.analyst ?? "",
      analystEmail: c.analystEmail ?? "",
      reviewer: c.reviewer ?? "",
      phc: c.phc != null ? String(c.phc) : "",
      ahc: c.ahc != null ? String(c.ahc) : "",
      dueDate: c.dueDate ? new Date(c.dueDate).toISOString().split("T")[0] : "",
      notes: c.notes ?? "",
      isMonitoring: c.isMonitoring ?? false,
      isLis: c.isLis ?? false,
    });
    setEditOpen(true);
  }

  function handleEdit() {
    if (!editCase || !editForm.title.trim()) return toast.error("Title required");
    updateMut.mutate({
      id: editCase.id,
      title: editForm.title,
      template: editForm.template || undefined,
      priority: editForm.priority,
      region: editForm.region,
      analyst: editForm.analyst || undefined,
      analystEmail: editForm.analystEmail || undefined,
      reviewer: editForm.reviewer || undefined,
      phc: editForm.phc ? parseFloat(editForm.phc) : undefined,
      ahc: editForm.ahc ? parseFloat(editForm.ahc) : undefined,
      dueDate: editForm.dueDate ? new Date(editForm.dueDate) : undefined,
      notes: editForm.notes || undefined,
      isMonitoring: editForm.isMonitoring,
      isLis: editForm.isLis,
    });
    setEditOpen(false);
  }

  const casesQuery = trpc.cms.cases.list.useQuery({
    status: statusFilter !== "all" ? statusFilter as any : undefined,
    region: regionFilter !== "all" ? regionFilter as any : undefined,
    priority: priorityFilter !== "all" ? priorityFilter as any : undefined,
    search: search || undefined,
    limit: casePageSize,
    offset: (casePage - 1) * casePageSize,
  });
  const caseTotal = casesQuery.data?.total ?? 0;
  const caseTotalPages = Math.max(1, Math.ceil(caseTotal / casePageSize));
  // Reset to page 1 when filters change
  useEffect(() => { setCasePage(1); }, [statusFilter, regionFilter, priorityFilter, search, dateFilter]);
  const rawCases = casesQuery.data?.items ?? [];
  const isLoading = casesQuery.isLoading;
  const refetch = casesQuery.refetch;

  // Date filter logic
  const cases = useMemo(() => {
    if (dateFilter === "all") return rawCases;
    const now = Date.now();
    const cutoffs: Record<string, number> = {
      today: now - 86400000,
      "7d": now - 7 * 86400000,
      "30d": now - 30 * 86400000,
      "90d": now - 90 * 86400000,
    };
    const cutoff = cutoffs[dateFilter];
    if (!cutoff) return rawCases;
    return rawCases.filter(c => {
      const created = c.createdAt ? new Date(c.createdAt).getTime() : 0;
      return created >= cutoff;
    });
  }, [rawCases, dateFilter]);

  const { data: stats } = trpc.cms.cases.stats.useQuery({
    region: regionFilter !== "all" ? regionFilter as any : undefined,
  });

  const { data: templates = [] } = trpc.cms.templates.list.useQuery(undefined, { staleTime: STALE_STANDARD });

  const smartAssignMut = trpc.cms.admin.suggestAssignment.useMutation({
    onSuccess: (data) => {
      setSmartAssignResult(data);
      setForm(f => ({ ...f, analyst: data.analyst }));
    },
    onError: (e) => toast.error(`Smart Assign failed: ${e.message}`),
  });

  const createMut = trpc.cms.cases.create.useMutation({
    onSuccess: () => {
      toast.success("Case created");
      setCreateOpen(false);
      setForm({ title: "", template: "", priority: "regular", region: "", analyst: "", analystEmail: "", reviewer: "", phc: "", ahc: "", dueDate: "", notes: "", isMonitoring: false, isLis: false });
      utils.cms.cases.list.invalidate();
      utils.cms.cases.stats.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMut = trpc.cms.cases.update.useMutation({
    onSuccess: () => {
      toast.success("Case updated");
      utils.cms.cases.list.invalidate();
      utils.cms.cases.stats.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const archiveMut = trpc.cms.cases.archive.useMutation({
    onMutate: async ({ id }) => {
      await utils.cms.cases.list.cancel();
      const prev = utils.cms.cases.list.getData();
      utils.cms.cases.list.setData(undefined, (old: any) => {
        if (!old?.items) return old;
        return { ...old, items: old.items.map((c: any) => c.id === id ? { ...c, status: "archived" } : c) };
      });
      return { prev };
    },
    onError: (e: any, _v: any, ctx: any) => { if (ctx?.prev) utils.cms.cases.list.setData(undefined, ctx.prev); toast.error(e.message); },
    onSettled: () => {
      toast.success("Case archived");
      utils.cms.cases.list.invalidate();
      utils.cms.cases.stats.invalidate();
    },
  });

  const deleteMut = trpc.cms.cases.delete.useMutation({
    onMutate: async ({ id }) => {
      await utils.cms.cases.list.cancel();
      const prev = utils.cms.cases.list.getData();
      utils.cms.cases.list.setData(undefined, (old: any) => {
        if (!old?.items) return old;
        return { ...old, items: old.items.filter((c: any) => c.id !== id), total: (old.total ?? 1) - 1 };
      });
      return { prev };
    },
    onError: (e: any, _v: any, ctx: any) => { if (ctx?.prev) utils.cms.cases.list.setData(undefined, ctx.prev); toast.error(e.message); },
    onSettled: () => {
      toast.success("Case moved to Recycle Bin");
      utils.cms.cases.list.invalidate();
      utils.cms.cases.stats.invalidate();
      utils.cms.cases.listDeleted.invalidate();
    },
  });

  const toggleCheckMut = trpc.cms.cases.toggleChecklist.useMutation({
    onMutate: async ({ id, index, checked }) => {
      await utils.cms.cases.list.cancel();
      const prev = utils.cms.cases.list.getData();
      utils.cms.cases.list.setData(undefined, (old: any) => {
        if (!old?.items) return old;
        return { ...old, items: old.items.map((c: any) => {
          if (c.id !== id) return c;
          try {
            const cl = typeof c.checklist === "string" ? JSON.parse(c.checklist) : (c.checklist ?? []);
            if (cl[index]) cl[index].checked = checked;
            return { ...c, checklist: JSON.stringify(cl) };
          } catch { return c; }
        })};
      });
      return { prev };
    },
    onError: (e: any, _v: any, ctx: any) => { if (ctx?.prev) utils.cms.cases.list.setData(undefined, ctx.prev); toast.error(e.message); },
    onSettled: () => utils.cms.cases.list.invalidate(),
  });

  const { data: deletedCases = [] } = trpc.cms.cases.listDeleted.useQuery(undefined, { staleTime: STALE_STANDARD, enabled: showRecycleBin, });

  const restoreMut = trpc.cms.cases.restore.useMutation({
    onSuccess: () => {
      toast.success("Case restored");
      utils.cms.cases.listDeleted.invalidate();
      utils.cms.cases.list.invalidate();
      utils.cms.cases.stats.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const hardDeleteMut = trpc.cms.cases.hardDelete.useMutation({
    onSuccess: () => {
      toast.success("Case permanently deleted");
      utils.cms.cases.listDeleted.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  // ─── Bulk Action Mutations ─────────────────────────────────────────────
  const bulkStatusMut = trpc.cms.bulkUpdateStatus.useMutation({
    onSuccess: (d) => {
      toast.success(`Updated ${d.updated} case(s)`);
      setSelectedCaseIds(new Set());
      utils.cms.cases.list.invalidate();
      utils.cms.cases.stats.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });
  const bulkAssignMut = trpc.cms.bulkAssign.useMutation({
    onSuccess: (d) => {
      toast.success(`Assigned ${d.updated} case(s)`);
      setSelectedCaseIds(new Set());
      utils.cms.cases.list.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });
  const bulkExportMut = trpc.cms.bulkExport.useMutation({
    onSuccess: (d) => {
      const blob = new Blob([d.data], { type: d.mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = d.filename;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${selectedCaseIds.size} case(s)`);
    },
    onError: (e) => toast.error(e.message),
  });
  const bulkDeleteMut = trpc.cms.bulkDelete.useMutation({
    onSuccess: (d) => {
      toast.success(`Deleted ${d.deleted} case(s)`);
      setSelectedCaseIds(new Set());
      utils.cms.cases.list.invalidate();
      utils.cms.cases.stats.invalidate();
      utils.cms.cases.listDeleted.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  function toggleCaseSelection(id: number) {
    setSelectedCaseIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }
  function toggleSelectAll() {
    if (selectedCaseIds.size === cases.length) {
      setSelectedCaseIds(new Set());
    } else {
      setSelectedCaseIds(new Set(cases.map(c => c.id)));
    }
  }

  const addNoteMut = trpc.cms.notes.add.useMutation({
    onSuccess: () => {
      toast.success("Note added");
      setNoteOpen(null);
      setNoteContent("");
    },
    onError: (e) => toast.error(e.message),
  });

  const [, navigate] = useLocation();
  // ─── AI Panel State ────────────────────────────────────────────────────────
  const [aiPanelCase, setAiPanelCase] = useState<number | null>(null);
  const [aiSummary, setAiSummary] = useState<Record<number, string>>({});
  const [aiNextAction, setAiNextAction] = useState<Record<number, string>>({});
  const [aiDraft, setAiDraft] = useState<Record<number, string>>({});
  const [aiDraftType, setAiDraftType] = useState<"update" | "escalation" | "closure" | "interview_request" | "referral">("update");
  const [aiCopied, setAiCopied] = useState(false);
  const summariseMut = trpc.cms.ai.summariseCase.useMutation({
    onSuccess: (d, vars) => setAiSummary(prev => ({ ...prev, [vars.caseId]: d.summary })),
    onError: (e) => toast.error(e.message),
  });
  const nextActionMut = trpc.cms.ai.recommendNextAction.useMutation({
    onSuccess: (d, vars) => setAiNextAction(prev => ({ ...prev, [vars.caseId]: d.recommendation })),
    onError: (e) => toast.error(e.message),
  });
  const draftCommsMut = trpc.cms.ai.draftComms.useMutation({
    onSuccess: (d, vars) => setAiDraft(prev => ({ ...prev, [vars.caseId]: d.draft })),
    onError: (e) => toast.error(e.message),
  });
  const saveToNoteMut = trpc.cms.ai.saveToNote.useMutation({
    onSuccess: () => { toast.success("Saved to case notes"); utils.cms.notes.list.invalidate(); },
    onError: (e) => toast.error(e.message),
  });
  function copyToClipboard(text: string) {
    navigator.clipboard.writeText(text).then(() => {
      setAiCopied(true);
      setTimeout(() => setAiCopied(false), 2000);
    });
  }
  const pendingEscalateCaseIdRef = useRef<number | null>(null);
  const casesReportMut = trpc.weeklyRecap.generateSectionReport.useMutation({
    onSuccess: (data) => {
      const printWindow = window.open("", "_blank");
      if (printWindow) {
        printWindow.document.write(`<html><head><title>${data.title}</title><style>body{font-family:Inter,sans-serif;max-width:800px;margin:40px auto;padding:0 20px;color:#1e293b;line-height:1.6}h1,h2,h3{font-family:'Playfair Display',serif}h1{font-size:24px;border-bottom:2px solid #10b981;padding-bottom:12px}h2{font-size:18px;color:#10b981;margin-top:24px}pre{white-space:pre-wrap;word-wrap:break-word;font-family:Inter,sans-serif;font-size:14px}.header{background:linear-gradient(135deg,#10b981,#14b8a6);color:white;padding:24px 32px;border-radius:8px;margin-bottom:24px}.footer{text-align:center;color:#94a3b8;font-size:12px;margin-top:40px;padding-top:16px;border-top:1px solid #e2e8f0}@media print{.no-print{display:none}}</style></head><body><div class="header"><h1 style="color:white;border:none;padding:0;margin:0">${data.title}</h1><p style="margin:8px 0 0;opacity:0.85">${data.weekStart} to ${data.weekEnd}</p></div><button class="no-print" onclick="window.print()" style="background:#10b981;color:white;border:none;padding:8px 16px;border-radius:6px;cursor:pointer;margin-bottom:16px">Print Report</button><pre>${(String(data.content || "")).replace(/</g,"&lt;").replace(/>/g,"&gt;")}</pre><div class="footer">Generated via TriveraCore — Intelligence Operations Platform</div></body></html>`);
        printWindow.document.close();
      }
      toast.success("Cases Report generated — print window opened");
    },
    onError: (err) => toast.error("Report failed: " + err.message),
  });

  const escalateToRazorMut = trpc.razor.createOsintEntry.useMutation({
    onSuccess: (data) => {
      // Store the RAZOR entry ID on the case for persistent linking
      if (data.id && pendingEscalateCaseIdRef.current !== null) {
        updateMut.mutate({ id: pendingEscalateCaseIdRef.current, razorEntryId: data.id });
        pendingEscalateCaseIdRef.current = null;
      }
      toast.success("Case escalated to RAZOR — redirecting…");
      setTimeout(() => navigate("/razor"), 1200);
    },
    onError: (e) => { pendingEscalateCaseIdRef.current = null; toast.error(e.message); },
  });

  function handleEscalateToRazor(c: typeof cases[0]) {
    pendingEscalateCaseIdRef.current = c.id;
    escalateToRazorMut.mutate({
      monitorId: "IDC",
      title: `[CMS] ${c.caseRef}: ${c.title}`,
      summary: `Case escalated from CMS. Analyst: ${c.analyst ?? "Unassigned"}. Region: ${c.region ?? "Unknown"}. Status: ${c.status ?? "new"}.${c.notes ? ` Notes: ${c.notes}` : ""}`,
      region: c.region ?? undefined,
      severity: c.priority === "high" ? "high" : "medium",
      category: c.template ?? undefined,
      escalated: true,
    });
  }

  const { data: notes = [] } = trpc.cms.notes.list.useQuery(
    { caseId: expandedCase! }, { staleTime: STALE_STANDARD, enabled: expandedCase !== null });

  // ─── Stage Transitions for expanded case ──────────────────────────────────
  const { data: stageTransitions = [] } = trpc.cms.admin.getStageTransitions.useQuery(
    { caseId: expandedCase! }, { staleTime: STALE_STANDARD, enabled: expandedCase !== null });

  // ─── Linked Reports (dedicated report tables) ────────────────────────────
  const { data: linkedReports = [] } = trpc.caseToReport.getLinkedReports.useQuery(
    { caseId: expandedCase! }, { staleTime: STALE_STANDARD, enabled: expandedCase !== null });

  // ─── On-shift analysts ────────────────────────────────────────────────────
  const { data: teamList = [] } = trpc.cms.team.list.useQuery({});
  const { data: onShiftAnalysts = [] } = trpc.cms.admin.getOnShiftAnalysts.useQuery(
    { region: regionFilter !== "all" ? regionFilter as any : undefined },
    { staleTime: 300_000 }
  );
  const onShiftNames = useMemo(() => new Set(onShiftAnalysts.map(a => a.name)), [onShiftAnalysts]);

  // ─── Timer helpers ────────────────────────────────────────────────────────
  function formatElapsed(ms: number): string {
    const totalMins = Math.floor(ms / 60000);
    if (totalMins < 60) return `${totalMins}m`;
    const hours = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    if (hours < 24) return `${hours}h ${mins}m`;
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return `${days}d ${remHours}h`;
  }

  function getSlaInfo(c: typeof cases[0]): { label: string; color: string; pct: number } | null {
    if (!c.dueDate) return null;
    const due = new Date(c.dueDate).getTime();
    const now = Date.now();
    const remaining = due - now;
    const daysLeft = remaining / 86400000;
    if (c.status === "completed") return { label: "Done", color: "oklch(0.680 0.180 145)", pct: 100 };
    if (daysLeft < 0) return { label: `${Math.abs(Math.ceil(daysLeft))}d overdue`, color: "oklch(0.580 0.240 27)", pct: 100 };
    if (daysLeft < 1) return { label: `<1d left`, color: "oklch(0.580 0.240 27)", pct: 90 };
    if (daysLeft < 3) return { label: `${Math.ceil(daysLeft)}d left`, color: "oklch(0.720 0.190 65)", pct: 70 };
    return { label: `${Math.ceil(daysLeft)}d left`, color: "oklch(0.680 0.180 145)", pct: Math.min(50, Math.round((1 - daysLeft / 30) * 100)) };
  }

  function getElapsedInfo(c: typeof cases[0]): string | null {
    const start = (c as any).startedAt;
    if (!start) return null;
    const elapsed = Date.now() - new Date(start).getTime();
    return formatElapsed(elapsed);
  }

  function handleCreate() {
    if (!form.title.trim()) return toast.error("Title required");
    createMut.mutate({
      title: form.title,
      template: form.template || undefined,
      priority: form.priority,
      region: form.region,
      analyst: form.analyst || undefined,
      analystEmail: form.analystEmail || undefined,
      reviewer: form.reviewer || undefined,
      phc: form.phc ? parseFloat(form.phc) : undefined,
      ahc: form.ahc ? parseFloat(form.ahc) : undefined,
      notes: form.notes || undefined,
      dueDate: form.dueDate ? new Date(form.dueDate) : undefined,
      isMonitoring: form.isMonitoring,
      isLis: form.isLis,
    });
  }

  return (
    <div className="min-h-screen text-foreground">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Case Management</h1>
          <SopDownloadButton sopKey="case-management" label="SOP & Working Instructions" variant="compact" />
          <p className="text-sm text-muted-foreground mt-0.5">Track, assign, and manage investigation cases</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/cms/team">
            <Button variant="outline" size="sm">
              <Users size={14} className="mr-1.5" /> Team
            </Button>
          </Link>
          <Link href="/cms/archive">
            <Button variant="outline" size="sm">
              <Archive size={14} className="mr-1.5" /> Archive
            </Button>
          </Link>
          <Link href="/cms/pto">
            <Button variant="outline" size="sm">
              <Calendar size={14} className="mr-1.5" /> PTO
            </Button>
          </Link>
          {(user as any)?.role === "admin" && (
            <Link href="/cms/som">
              <Button variant="outline" size="sm">
                <Shield size={14} className="mr-1.5" /> SOM
              </Button>
            </Link>
          )}
          <Link href="/cms/analyst">
            <Button variant="outline" size="sm">
              <BarChart2 size={14} className="mr-1.5" /> My Portal
            </Button>
          </Link>
          {(user as any)?.role === "admin" && (
            <Link href="/cms/admin">
              <Button variant="outline" size="sm">
                <Settings size={14} className="mr-1.5" /> Admin
              </Button>
            </Link>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowRecycleBin(v => !v)}
            className={showRecycleBin ? "border-orange-500 text-orange-400 bg-orange-500/10" : ""}
          >
            <Recycle size={14} className="mr-1.5" /> Recycle Bin
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="border-emerald-500/50 text-emerald-700 hover:bg-emerald-50"
            onClick={() => casesReportMut.mutate({ section: "cases", region: "EMEA" })}
            disabled={casesReportMut.isPending}
          >
            {casesReportMut.isPending ? <Loader2 size={14} className="mr-1.5 animate-spin" /> : <Printer size={14} className="mr-1.5" />} Print Report
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus size={14} className="mr-1.5" /> New Case
          </Button>
        </div>
      </div>

      {/* Stats Bar */}
      {stats && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mb-6">
          {[
            { label: "Total",       value: stats.total,       color: "var(--muted-foreground)", topColor: "oklch(0.540 0.012 250)" },
            { label: "New",         value: stats.new,         color: STATUS_COLORS.new,         topColor: STATUS_COLORS.new },
            { label: "In Progress", value: stats.in_progress, color: STATUS_COLORS.in_progress, topColor: STATUS_COLORS.in_progress },
            { label: "In Review",   value: stats.in_review,   color: STATUS_COLORS.in_review,   topColor: STATUS_COLORS.in_review },
            { label: "On Hold",     value: stats.on_hold,     color: STATUS_COLORS.on_hold,     topColor: STATUS_COLORS.on_hold },
            { label: "Hi-Pri",      value: stats.highPriority,color: PRIORITY_COLORS.high,      topColor: PRIORITY_COLORS.high },
          ].map(s => (
            <div key={s.label} className="rounded-lg p-3 text-center relative overflow-hidden" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
              <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: s.topColor, borderRadius: "8px 8px 0 0" }} />
              <div className="text-2xl font-bold tracking-tight" style={{ color: s.color }}>{s.value}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-3 mb-4 flex-wrap sticky top-0 z-20 py-3 -mx-4 px-4" style={{ background: "var(--background)" }}>
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search cases..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36 h-9">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {Object.entries(STATUS_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={regionFilter} onValueChange={setRegionFilter}>
          <SelectTrigger className="w-28 h-9">
            <SelectValue placeholder="Region" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Regions</SelectItem>
            {REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="w-28 h-9">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Priority</SelectItem>
            <SelectItem value="regular">Regular</SelectItem>
            <SelectItem value="high">High</SelectItem>
          </SelectContent>
        </Select>
        <Select value={dateFilter} onValueChange={setDateFilter}>
          <SelectTrigger className="w-32 h-9">
            <SelectValue placeholder="Date" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Dates</SelectItem>
            <SelectItem value="today">Today</SelectItem>
            <SelectItem value="7d">Last 7 Days</SelectItem>
            <SelectItem value="30d">Last 30 Days</SelectItem>
            <SelectItem value="90d">Last 90 Days</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="h-9">
          <RefreshCw size={14} />
        </Button>
      </div>

      {/* Bulk Actions Toolbar */}
      {selectedCaseIds.size > 0 && (
        <div className="flex items-center gap-3 mb-3 p-3 rounded-lg flex-wrap" style={{ background: "oklch(0.200 0.040 250)", border: "1px solid oklch(0.300 0.060 250)" }}>
          <div className="flex items-center gap-2">
            <CheckSquare size={14} className="text-primary" />
            <span className="text-xs font-semibold text-primary">{selectedCaseIds.size} selected</span>
            <button onClick={() => setSelectedCaseIds(new Set())} className="text-xs text-muted-foreground hover:text-foreground underline ml-1">Clear</button>
          </div>
          <div className="h-4 w-px bg-border" />
          {/* Bulk Status */}
          <div className="flex items-center gap-1.5">
            <Select value={bulkStatusTarget} onValueChange={(v) => setBulkStatusTarget(v as typeof bulkStatusTarget)}>
              <SelectTrigger className="w-32 h-7 text-xs bg-background">
                <SelectValue placeholder="Set status..." />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(STATUS_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              disabled={!bulkStatusTarget || bulkStatusMut.isPending}
              onClick={() => { if (bulkStatusTarget) bulkStatusMut.mutate({ caseIds: [...selectedCaseIds], status: bulkStatusTarget }); }}
            >
              {bulkStatusMut.isPending ? <Loader2 size={11} className="animate-spin" /> : "Apply"}
            </Button>
          </div>
          <div className="h-4 w-px bg-border" />
          {/* Bulk Assign */}
          <div className="flex items-center gap-1.5">
            <Select value={bulkAssignTarget} onValueChange={setBulkAssignTarget}>
              <SelectTrigger className="w-36 h-7 text-xs bg-background">
                <SelectValue placeholder="Assign to..." />
              </SelectTrigger>
              <SelectContent>
                {teamList.map((m: any) => <SelectItem key={m.name} value={m.name}>{m.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              disabled={!bulkAssignTarget || bulkAssignMut.isPending}
              onClick={() => { if (bulkAssignTarget) bulkAssignMut.mutate({ caseIds: [...selectedCaseIds], analyst: bulkAssignTarget }); }}
            >
              {bulkAssignMut.isPending ? <Loader2 size={11} className="animate-spin" /> : "Assign"}
            </Button>
          </div>
          <div className="h-4 w-px bg-border" />
          {/* Bulk Export */}
          <div className="flex items-center gap-1.5">
            <Select value={bulkExportFormat} onValueChange={(v: "csv" | "json") => setBulkExportFormat(v)}>
              <SelectTrigger className="w-20 h-7 text-xs bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="csv">CSV</SelectItem>
                <SelectItem value="json">JSON</SelectItem>
              </SelectContent>
            </Select>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs border-emerald-600/50 text-emerald-400 hover:bg-emerald-900/20 bg-transparent"
              disabled={bulkExportMut.isPending}
              onClick={() => bulkExportMut.mutate({ caseIds: [...selectedCaseIds], format: bulkExportFormat })}
            >
              {bulkExportMut.isPending ? <Loader2 size={11} className="animate-spin" /> : "Export"}
            </Button>
          </div>
          <div className="h-4 w-px bg-border" />
          {/* Bulk Delete — guardrail gated */}
          <GuardrailConfirmDialog
            actionLabel={`Delete ${selectedCaseIds.size} selected case(s)`}
            actionDescription={`bulk delete ${selectedCaseIds.size} cases`}
            onConfirm={() => bulkDeleteMut.mutate({ caseIds: [...selectedCaseIds] })}
          >
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs border-red-700/50 text-red-400 hover:bg-red-900/20 bg-transparent"
              disabled={bulkDeleteMut.isPending}
            >
              <Trash2 size={11} className="mr-1" /> Delete
            </Button>
          </GuardrailConfirmDialog>
        </div>
      )}

      {/* Select All / Cases List */}
      {!isLoading && cases.length > 0 && (
        <div className="flex items-center gap-2 mb-2">
          <button
            onClick={toggleSelectAll}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            {selectedCaseIds.size === cases.length ? <CheckSquare size={14} className="text-primary" /> : <Square size={14} />}
            {selectedCaseIds.size === cases.length ? "Deselect all" : "Select all"}
          </button>
          {selectedCaseIds.size > 0 && selectedCaseIds.size < cases.length && (
            <span className="text-[10px] text-muted-foreground">({selectedCaseIds.size} of {cases.length})</span>
          )}
        </div>
      )}

      <div className="space-y-2">
        {isLoading && <div className="text-center py-8 text-muted-foreground">Loading cases...</div>}
        {!isLoading && cases.length === 0 && (
          <div className="text-center py-16 text-muted-foreground border border-dashed border-border rounded-xl bg-background">
            <div className="w-16 h-16 rounded-full bg-card border border-border flex items-center justify-center mx-auto mb-4">
              <FileText size={28} className="opacity-40" />
            </div>
            <p className="text-foreground/70 font-medium mb-1">
              {search || statusFilter !== 'all' || regionFilter !== 'all' ? 'No cases match your filters' : 'No cases yet'}
            </p>
            <p className="text-xs text-muted-foreground mb-4">
              {search || statusFilter !== 'all' || regionFilter !== 'all'
                ? 'Try adjusting your search or filter criteria'
                : 'Create your first case to get started tracking investigations'}
            </p>
            {!(search || statusFilter !== 'all' || regionFilter !== 'all') && (
              <button
                onClick={() => setCreateOpen(true)}
                className="text-xs text-primary hover:text-primary underline underline-offset-2"
              >
                + Create a case
              </button>
            )}
          </div>
        )}
        {cases.map(c => (
          <div key={c.id} className="rounded-lg overflow-hidden" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
            <div
              className="flex items-center gap-3 p-3 cursor-pointer transition-colors"
              style={{ borderLeft: `3px solid ${STATUS_COLORS[c.status ?? "new"]}` }}
              onMouseEnter={e => ((e.currentTarget as HTMLElement).style.background = "var(--accent)")}
              onMouseLeave={e => ((e.currentTarget as HTMLElement).style.background = "")}
              onClick={() => setExpandedCase(expandedCase === c.id ? null : c.id)}
            >
              {/* Bulk selection checkbox */}
              <button
                onClick={e => { e.stopPropagation(); toggleCaseSelection(c.id); }}
                className="flex-shrink-0 text-muted-foreground hover:text-foreground transition-colors"
              >
                {selectedCaseIds.has(c.id) ? <CheckSquare size={15} className="text-primary" /> : <Square size={15} />}
              </button>
              {/* Case ref — hidden on mobile, shown in sub-line instead */}
              <span className="text-xs font-mono text-muted-foreground w-28 flex-shrink-0 hidden sm:block">{c.caseRef}</span>

              {/* Title + mobile sub-line */}
              <div className="flex-1 min-w-0">
                <span className="text-sm font-semibold truncate block">{c.title}</span>
                <div className="flex items-center gap-1.5 mt-0.5 sm:hidden text-xs text-muted-foreground">
                  <span className="font-mono">{c.caseRef}</span>
                  <span>·</span>
                  <span>{c.region}</span>
                  {c.analyst && <><span>·</span><span className="truncate max-w-[90px]">{c.analyst}</span></>}
                </div>
              </div>

              {/* Badges */}
              <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                {c.priority === "high" && (
                  <Badge className="text-xs h-5 px-1.5" style={{ background: "oklch(0.580 0.240 27 / 15%)", color: "oklch(0.700 0.200 27)", border: "1px solid oklch(0.580 0.240 27 / 30%)" }}>HI-PRI</Badge>
                )}
                {c.isMonitoring && (
                  <Badge className="text-xs h-5 px-1.5 hidden sm:inline-flex" style={{ background: "oklch(0.620 0.230 250 / 15%)", color: "var(--primary)", border: "1px solid oklch(0.620 0.230 250 / 30%)" }}>MON</Badge>
                )}
                {c.isLis && (
                  <Badge className="text-xs h-5 px-1.5 hidden sm:inline-flex" style={{ background: "oklch(0.680 0.200 300 / 15%)", color: "oklch(0.760 0.160 300)", border: "1px solid oklch(0.680 0.200 300 / 30%)" }}>LIS</Badge>
                )}
                {c.razorEntryId && (
                  <Badge
                    className="text-xs h-5 px-1.5 cursor-pointer"
                  style={{ background: "oklch(0.680 0.220 35 / 15%)", color: "oklch(0.780 0.180 35)", border: "1px solid oklch(0.680 0.220 35 / 30%)" }}
                    onClick={(e) => { e.stopPropagation(); navigate("/razor"); }}
                    title={`View RAZOR entry #${c.razorEntryId}`}
                  >
                    <Zap size={9} className="mr-0.5" /> RAZOR
                  </Badge>
                )}
                <Badge className="text-xs h-5 px-1.5" style={{ background: `${STATUS_COLORS[c.status ?? "new"]}1a`, color: STATUS_COLORS[c.status ?? "new"], border: `1px solid ${STATUS_COLORS[c.status ?? "new"]}33` }}>
                  {STATUS_LABELS[c.status ?? "new"]}
                </Badge>
                <span className="text-xs text-muted-foreground w-12 text-center hidden sm:block">{c.region}</span>
                {c.analyst && <span className="text-xs text-muted-foreground w-24 truncate hidden sm:block">{c.analyst}</span>}
                {c.phc != null && c.phc > 0 && <span className="text-xs text-muted-foreground w-16 text-right hidden sm:block">{c.phc}h PHC</span>}
                {/* SLA Countdown */}
                {(() => {
                  const sla = getSlaInfo(c);
                  if (!sla) return null;
                  return (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="text-xs font-medium px-1.5 py-0.5 rounded hidden sm:inline-flex items-center gap-1" style={{ background: `${sla.color}1a`, color: sla.color, border: `1px solid ${sla.color}33` }}>
                          <Timer size={10} />{sla.label}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="text-xs">
                        SLA Due: {c.dueDate ? new Date(c.dueDate).toLocaleDateString() : "—"}
                      </TooltipContent>
                    </Tooltip>
                  );
                })()}
                {/* Elapsed Time */}
                {(() => {
                  const elapsed = getElapsedInfo(c);
                  if (!elapsed) return null;
                  return (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="text-xs text-muted-foreground hidden sm:inline-flex items-center gap-1">
                          <Clock size={10} />{elapsed}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="text-xs">
                        Time since case started
                      </TooltipContent>
                    </Tooltip>
                  );
                })()}
                {/* On-shift indicator */}
                {c.analyst && onShiftNames.has(c.analyst) && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="hidden sm:inline-flex items-center">
                        <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="text-xs">
                      {c.analyst} is on shift
                    </TooltipContent>
                  </Tooltip>
                )}
              </div>

              {expandedCase === c.id ? <ChevronUp size={14} className="text-muted-foreground" /> : <ChevronDown size={14} className="text-muted-foreground" />}
            </div>

            {/* Expanded detail */}
            {expandedCase === c.id && (
              <div style={{ borderTop: "1px solid var(--border)", background: "var(--background)" }}>
                {/* Tab Navigation */}
                <div className="flex border-b border-border px-4 pt-2 gap-0">
                  {(["overview", "investigation", "activity", "actions"] as const).map(tab => (
                    <button
                      key={tab}
                      onClick={() => setCaseDetailTab(tab)}
                      className={`px-4 py-2 text-xs font-medium capitalize transition-colors relative ${
                        caseDetailTab === tab
                          ? "text-primary"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {tab}
                      {caseDetailTab === tab && (
                        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-t" />
                      )}
                    </button>
                  ))}
                </div>
                <div className="p-4">
                {/* ═══ OVERVIEW TAB ═══ */}
                {caseDetailTab === "overview" && (
                  <div className="space-y-4">
                    {/* RAG Escalation Recommender */}
                    <RagRecommendationPanel
                      caseId={c.id}
                      caseType="case"
                      title={c.title ?? ""}
                      description={c.notes ?? ""}
                      severity={c.priority === "high" ? "high" : "medium"}
                      category={c.template ?? c.region ?? ""}
                    />
                    {/* SOP Recommendations — contextual SOPs based on case metadata */}
                    <SopRecommendations
                      context={[c.title, c.notes, c.template, c.region].filter(Boolean).join(" ")}
                      serviceType={(c as any).serviceType}
                      template={c.template ?? undefined}
                    />
                {/* Workflow Progress Bar — shown when case has a service type */}
                {(c as any).serviceType && (
                  <div className="mb-4 p-3 rounded-lg bg-card border border-border">
                    <WorkflowProgressBar
                      serviceType={(c as any).serviceType}
                      currentStage={(c as any).workflowStage}
                    />
                  </div>
                )}
                {/* SLA & Elapsed Time Bar */}
                {((c as any).startedAt || c.dueDate) && (
                  <div className="mb-4 p-3 rounded-lg" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
                    <div className="flex items-center gap-1.5 mb-2">
                      <Timer size={12} className="text-muted-foreground" />
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Timers</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {/* Elapsed */}
                      {(c as any).startedAt && (
                        <div className="flex items-center gap-2">
                          <Clock size={14} className="text-primary flex-shrink-0" />
                          <div>
                            <div className="text-xs text-muted-foreground">Elapsed</div>
                            <div className="text-sm font-semibold text-foreground">{getElapsedInfo(c) ?? "—"}</div>
                          </div>
                        </div>
                      )}
                      {/* SLA Countdown */}
                      {c.dueDate && (() => {
                        const sla = getSlaInfo(c);
                        return sla ? (
                          <div className="flex items-center gap-2">
                            <Timer size={14} style={{ color: sla.color }} className="flex-shrink-0" />
                            <div>
                              <div className="text-xs text-muted-foreground">SLA</div>
                              <div className="text-sm font-semibold" style={{ color: sla.color }}>{sla.label}</div>
                            </div>
                          </div>
                        ) : null;
                      })()}
                      {/* Due Date */}
                      {c.dueDate && (
                        <div className="flex items-center gap-2">
                          <Calendar size={14} className="text-muted-foreground flex-shrink-0" />
                          <div>
                            <div className="text-xs text-muted-foreground">Due Date</div>
                            <div className="text-sm font-semibold text-foreground">{new Date(c.dueDate).toLocaleDateString()}</div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Stage Timeline */}
                {stageTransitions.length > 0 && (
                  <div className="mb-4 p-3 rounded-lg" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
                    <div className="flex items-center gap-1.5 mb-3">
                      <History size={12} className="text-muted-foreground" />
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Stage Timeline</span>
                    </div>
                    <div className="flex items-center gap-0 overflow-x-auto pb-1">
                      {stageTransitions.map((t, i) => (
                        <div key={t.id} className="flex items-center">
                          {/* Stage node */}
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className="flex flex-col items-center min-w-[70px]">
                                <div
                                  className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                                  style={{
                                    background: `${STATUS_COLORS[t.toStage] ?? "var(--muted)"}25`,
                                    color: STATUS_COLORS[t.toStage] ?? "var(--muted-foreground)",
                                    border: `2px solid ${STATUS_COLORS[t.toStage] ?? "var(--border)"}`,
                                  }}
                                >
                                  {i + 1}
                                </div>
                                <span className="text-[10px] text-muted-foreground mt-1 text-center leading-tight">
                                  {STATUS_LABELS[t.toStage] ?? t.toStage}
                                </span>
                                {t.durationMinutes != null && (
                                  <span className="text-[9px] font-mono mt-0.5" style={{ color: STATUS_COLORS[t.fromStage] ?? "var(--muted-foreground)" }}>
                                    {t.durationMinutes < 60 ? `${t.durationMinutes}m` : `${Math.floor(t.durationMinutes / 60)}h ${t.durationMinutes % 60}m`}
                                  </span>
                                )}
                              </div>
                            </TooltipTrigger>
                            <TooltipContent side="top" className="text-xs max-w-[200px]">
                              <div>{STATUS_LABELS[t.fromStage] ?? t.fromStage} → {STATUS_LABELS[t.toStage] ?? t.toStage}</div>
                              {t.changedBy && <div className="text-muted-foreground">By: {t.changedBy}</div>}
                              {t.transitionedAt && <div className="text-muted-foreground">{new Date(t.transitionedAt).toLocaleString()}</div>}
                              {t.durationMinutes != null && <div className="text-muted-foreground">Time in prev stage: {t.durationMinutes < 60 ? `${t.durationMinutes}m` : `${Math.floor(t.durationMinutes / 60)}h ${t.durationMinutes % 60}m`}</div>}
                            </TooltipContent>
                          </Tooltip>
                          {/* Connector line */}
                          {i < stageTransitions.length - 1 && (
                            <div className="w-6 h-0.5 mx-0.5" style={{ background: STATUS_COLORS[t.toStage] ?? "var(--border)" }} />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                  <div>
                    <Label className="text-xs text-muted-foreground">Status</Label>
                    <Select value={c.status ?? "new"} onValueChange={v => updateMut.mutate({ id: c.id, status: v as any })}>
                      <SelectTrigger className="mt-1 h-8 bg-card border-border text-foreground text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-card border-border">
                        {Object.entries(STATUS_LABELS).map(([v, l]) => <SelectItem key={v} value={v} className="text-xs">{l}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Priority</Label>
                    <Select value={c.priority ?? "regular"} onValueChange={v => updateMut.mutate({ id: c.id, priority: v as any })}>
                      <SelectTrigger className="mt-1 h-8 bg-card border-border text-foreground text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-card border-border">
                        <SelectItem value="regular" className="text-xs">Regular</SelectItem>
                        <SelectItem value="high" className="text-xs">High</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Template</Label>
                    <p className="text-sm text-foreground mt-1">{c.template ?? "—"}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Analyst</Label>
                    <p className="text-sm text-foreground mt-1 flex items-center gap-1.5">
                      {c.analyst ?? "—"}
                      {c.analyst && onShiftNames.has(c.analyst) && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-green-500 bg-green-500/10 px-1.5 py-0.5 rounded-full">
                          <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                          On Shift
                        </span>
                      )}
                    </p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Reviewer</Label>
                    <p className="text-sm text-foreground mt-1">{c.reviewer ?? "—"}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">PHC / AHC</Label>
                    <p className="text-sm text-foreground mt-1">{c.phc ?? 0}h / {c.ahc ?? 0}h</p>
                  </div>
                  {c.notes && (
                    <div className="col-span-1 sm:col-span-3">
                      <Label className="text-xs text-muted-foreground">Notes</Label>
                      <p className="text-sm text-foreground mt-1 whitespace-pre-wrap">{c.notes}</p>
                    </div>
                  )}
                </div>
                  </div>
                )}

                {/* ═══ INVESTIGATION TAB ═══ */}
                {caseDetailTab === "investigation" && (
                  <div className="space-y-4">
                {/* Template Checklist & Search Requirements */}
                {((c as any).templateChecklist || (c as any).templateSearchReqs) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                    {/* Review Checklist */}
                    {(c as any).templateChecklist && (() => {
                      let items: string[] = [];
                      let progress: boolean[] = [];
                      try { items = typeof (c as any).templateChecklist === 'string' ? JSON.parse((c as any).templateChecklist) : (c as any).templateChecklist; } catch { items = []; }
                      try { progress = typeof (c as any).checklistProgress === 'string' ? JSON.parse((c as any).checklistProgress) : ((c as any).checklistProgress ?? []); } catch { progress = []; }
                      if (!Array.isArray(items) || items.length === 0) return null;
                      const done = progress.filter(Boolean).length;
                      const pct = Math.round((done / items.length) * 100);
                      return (
                        <div className="rounded-lg border border-border bg-card/50 p-3">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                              <ListChecks size={12} /> Review Checklist
                            </span>
                            <span className={`text-xs font-medium ${pct === 100 ? 'text-[#2ed573]' : pct >= 50 ? 'text-[#ffa502]' : 'text-muted-foreground'}`}>
                              {done}/{items.length} ({pct}%)
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-muted rounded-full mb-2">
                            <div className={`h-full rounded-full transition-all ${pct === 100 ? 'bg-[#2ed573]' : pct >= 50 ? 'bg-[#ffa502]' : 'bg-[#1e90ff]'}`} style={{ width: `${pct}%` }} />
                          </div>
                          <div className="space-y-1">
                            {items.map((item, idx) => (
                              <button key={idx} className="flex items-center gap-2 w-full text-left hover:bg-muted/30 rounded px-1 py-0.5 transition-colors"
                                onClick={() => toggleCheckMut.mutate({ caseId: c.id, index: idx })}>
                                {progress[idx] ? <CheckSquare size={14} className="text-[#2ed573] flex-shrink-0" /> : <Square size={14} className="text-muted-foreground flex-shrink-0" />}
                                <span className={`text-xs ${progress[idx] ? 'line-through text-muted-foreground' : 'text-foreground'}`}>{item}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Search Requirements */}
                    {(c as any).templateSearchReqs && (() => {
                      let reqs: string[] = [];
                      try { reqs = typeof (c as any).templateSearchReqs === 'string' ? JSON.parse((c as any).templateSearchReqs) : (c as any).templateSearchReqs; } catch { reqs = []; }
                      if (!Array.isArray(reqs) || reqs.length === 0) return null;
                      return (
                        <div className="rounded-lg border border-border bg-card/50 p-3">
                          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5 mb-2">
                            <BookOpen size={12} /> Search Requirements
                          </span>
                          <ul className="space-y-1">
                            {reqs.map((r, idx) => (
                              <li key={idx} className="flex items-start gap-2 text-xs text-foreground">
                                <span className="text-[#1e90ff] mt-0.5">•</span>
                                <span>{r}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* Linked Reports Panel */}
                {linkedReports.length > 0 && (
                  <div className="mb-4 rounded-lg border border-border bg-card/50 p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                        <Link2 size={12} /> Linked Reports ({linkedReports.length})
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {(linkedReports as any[]).map((r: any) => (
                        <button
                          key={`${r.type}-${r.id}`}
                          onClick={() => navigate(r.url)}
                          className="w-full flex items-center gap-2 p-2 rounded-md hover:bg-muted/50 transition-colors text-left"
                        >
                          <FileText size={14} className="text-primary flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium text-foreground">{r.type}</span>
                              <span className="text-xs font-mono text-muted-foreground">{r.ref}</span>
                            </div>
                            <div className="text-xs text-muted-foreground truncate">{r.title}</div>
                          </div>
                          <Badge variant="outline" className="text-[10px] h-5 shrink-0">{(r.status ?? "").replace(/_/g, " ")}</Badge>
                          <ExternalLink size={12} className="text-muted-foreground flex-shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Evidence Locker */}
                <div className="mb-3 rounded-lg border border-border bg-card p-3">
                  <CaseEvidencePanel caseId={c.id} caseRef={c.caseRef} />
                </div>
                  </div>
                )}

                {/* ═══ ACTIVITY TAB ═══ */}
                {caseDetailTab === "activity" && (
                  <div className="space-y-4">
                {/* Notes */}
                <div className="mb-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Activity Log</span>
                    <Button size="sm" variant="outline" className="h-6 text-xs border-border text-muted-foreground hover:text-foreground bg-transparent" onClick={() => setNoteOpen(c.id)}>
                      + Add Note
                    </Button>
                  </div>
                  {notes.length === 0 && <p className="text-xs text-muted-foreground italic">No notes yet.</p>}
                  {notes.map(n => (
                    <div key={n.id} className="flex gap-2 mb-2">
                      <div className="w-1 rounded-full bg-muted flex-shrink-0" />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-foreground">{n.authorName ?? "Unknown"}</span>
                          {n.type && <Badge variant="outline" className="text-xs h-4 px-1">{n.type}</Badge>}
                          <span className="text-xs text-muted-foreground">{new Date(n.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">{n.content}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* AI Assist Panel */}
                <div className="mb-3 rounded-lg border border-purple-900/40 bg-purple-950/20 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-purple-300 flex items-center gap-1.5">
                      <Bot size={12} /> AI Assist
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-6 text-xs border-purple-700/50 text-purple-300 hover:bg-purple-900/30 bg-transparent"
                        disabled={summariseMut.isPending}
                        onClick={() => summariseMut.mutate({ caseId: c.id })}
                      >
                        {summariseMut.isPending && summariseMut.variables?.caseId === c.id ? <RefreshCw size={10} className="animate-spin mr-1" /> : <Sparkles size={10} className="mr-1" />}
                        Summarise
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-6 text-xs border-blue-700/50 text-primary hover:bg-primary/10 bg-transparent"
                        disabled={nextActionMut.isPending}
                        onClick={() => nextActionMut.mutate({ caseId: c.id })}
                      >
                        {nextActionMut.isPending && nextActionMut.variables?.caseId === c.id ? <RefreshCw size={10} className="animate-spin mr-1" /> : <Zap size={10} className="mr-1" />}
                        Next Action
                      </Button>
                      <Select value={aiDraftType} onValueChange={(v) => setAiDraftType(v as any)}>
                        <SelectTrigger className="h-6 text-xs w-28 border-green-700/50 text-green-300 bg-transparent">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="update">Update</SelectItem>
                          <SelectItem value="escalation">Escalation</SelectItem>
                          <SelectItem value="closure">Closure</SelectItem>
                          <SelectItem value="interview_request">Interview Req.</SelectItem>
                          <SelectItem value="referral">Referral</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-6 text-xs border-green-700/50 text-green-300 hover:bg-green-900/30 bg-transparent"
                        disabled={draftCommsMut.isPending}
                        onClick={() => draftCommsMut.mutate({ caseId: c.id, commType: aiDraftType, recipientType: "senior_management" })}
                      >
                        {draftCommsMut.isPending && draftCommsMut.variables?.caseId === c.id ? <RefreshCw size={10} className="animate-spin mr-1" /> : <FileText size={10} className="mr-1" />}
                        Draft Comms
                      </Button>
                    </div>
                  </div>
                  {aiSummary[c.id] && (
                    <div className="mt-2">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-purple-400 font-medium">Case Summary</span>
                        <div className="flex gap-1">
                          <Button size="sm" variant="ghost" className="h-5 text-xs text-muted-foreground hover:text-foreground px-1" onClick={() => copyToClipboard(aiSummary[c.id])}>
                            {aiCopied ? <CheckCheck size={10} /> : <Copy size={10} />}
                          </Button>
                          <Button size="sm" variant="ghost" className="h-5 text-xs text-purple-400 hover:text-purple-200 px-1" disabled={saveToNoteMut.isPending} onClick={() => saveToNoteMut.mutate({ caseId: c.id, content: aiSummary[c.id], aiSource: "summariser", noteType: "note" })}>
                            <Archive size={10} className="mr-0.5" /> Save
                          </Button>
                        </div>
                      </div>
                      <div className="text-xs text-foreground whitespace-pre-wrap leading-relaxed bg-background rounded p-2 max-h-40 overflow-y-auto">{aiSummary[c.id]}</div>
                    </div>
                  )}
                  {aiNextAction[c.id] && (
                    <div className="mt-2">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-primary font-medium">Recommended Next Action</span>
                        <div className="flex gap-1">
                          <Button size="sm" variant="ghost" className="h-5 text-xs text-muted-foreground hover:text-foreground px-1" onClick={() => copyToClipboard(aiNextAction[c.id])}>
                            {aiCopied ? <CheckCheck size={10} /> : <Copy size={10} />}
                          </Button>
                          <Button size="sm" variant="ghost" className="h-5 text-xs text-primary hover:text-blue-200 px-1" disabled={saveToNoteMut.isPending} onClick={() => saveToNoteMut.mutate({ caseId: c.id, content: aiNextAction[c.id], aiSource: "next_action", noteType: "note" })}>
                            <Archive size={10} className="mr-0.5" /> Save
                          </Button>
                        </div>
                      </div>
                      <div className="text-xs text-foreground whitespace-pre-wrap leading-relaxed bg-background rounded p-2 max-h-32 overflow-y-auto">{aiNextAction[c.id]}</div>
                    </div>
                  )}
                  {aiDraft[c.id] && (
                    <div className="mt-2">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-green-400 font-medium">Drafted Communication</span>
                        <div className="flex gap-1">
                          <Button size="sm" variant="ghost" className="h-5 text-xs text-muted-foreground hover:text-foreground px-1" onClick={() => copyToClipboard(aiDraft[c.id])}>
                            {aiCopied ? <CheckCheck size={10} /> : <Copy size={10} />}
                          </Button>
                          <Button size="sm" variant="ghost" className="h-5 text-xs text-green-400 hover:text-green-200 px-1" disabled={saveToNoteMut.isPending} onClick={() => saveToNoteMut.mutate({ caseId: c.id, content: aiDraft[c.id], aiSource: "comms_drafter", noteType: "update" })}>
                            <Archive size={10} className="mr-0.5" /> Save
                          </Button>
                        </div>
                      </div>
                      <div className="text-xs text-foreground whitespace-pre-wrap leading-relaxed bg-background rounded p-2 max-h-40 overflow-y-auto">{aiDraft[c.id]}</div>
                    </div>
                  )}
                </div>

                {/* Agentic AI Full Investigation */}
                <div className="rounded-lg border border-purple-900/40 bg-purple-950/20 p-3">
                  <AgenticInvestigationPanel caseId={c.id} caseRef={c.caseRef ?? `CASE-${c.id}`} />
                </div>
                  </div>
                )}

                {/* ═══ ACTIONS TAB ═══ */}
                {caseDetailTab === "actions" && (
                  <div className="space-y-4">
                {/* Actions */}
                <div className="flex items-center gap-2 pt-2 border-t border-border">
                  <Button size="sm" variant="outline" className="h-7 text-xs border-border text-primary hover:bg-primary/10 bg-transparent" onClick={() => openEdit(c)}>
                    <Pencil size={12} className="mr-1" /> Edit
                  </Button>
                  {c.status === "completed" && (
                    <Button size="sm" variant="outline" className="h-7 text-xs border-border text-muted-foreground hover:text-foreground bg-transparent" onClick={() => archiveMut.mutate({ id: c.id })}>
                      <Archive size={12} className="mr-1" /> Archive
                    </Button>
                  )}
                  {c.razorEntryId ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs border-orange-500/40 text-orange-400 hover:bg-orange-900/20 bg-transparent"
                      onClick={() => navigate("/razor")}
                    >
                      <Zap size={12} className="mr-1" /> View in RAZOR #{c.razorEntryId}
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs border-orange-900/50 text-orange-400 hover:bg-orange-900/20 bg-transparent"
                      disabled={escalateToRazorMut.isPending}
                      onClick={() => {
                        if (confirm(`Escalate "${c.caseRef}" to RAZOR Intelligence? This will create a new OSINT entry.`)) {
                          handleEscalateToRazor(c);
                        }
                      }}
                    >
                      <Zap size={12} className="mr-1" /> Escalate to RAZOR
                    </Button>
                  )}
                  <Button size="sm" variant="outline" className="h-7 text-xs border-blue-900/50 text-primary hover:bg-primary/10 bg-transparent" onClick={() => {
                    navigate(`/automated-reports?caseRef=${encodeURIComponent(c.caseRef)}&caseTitle=${encodeURIComponent(c.title)}&caseId=${c.id}`);
                  }}>
                    <FileText size={12} className="mr-1" /> Generate Report
                  </Button>
                  <GuardrailConfirmDialog
                    actionLabel={`Delete case ${c.caseRef}`}
                    actionDescription={`delete case ${c.caseRef}`}
                    onConfirm={() => deleteMut.mutate({ id: c.id })}
                  >
                    <Button size="sm" variant="outline" className="h-7 text-xs border-red-900/50 text-red-400 hover:bg-red-900/20 bg-transparent ml-auto">
                      <Trash2 size={12} className="mr-1" /> Delete
                    </Button>
                  </GuardrailConfirmDialog>
                </div>
                {/* Cross-Module Quick Links */}
                <div className="mt-3 pt-3 border-t border-border">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5"><Link2 size={11} /> Quick Links</span>
                  <div className="flex flex-wrap gap-2 mt-2">
                    <Button size="sm" variant="outline" className="h-7 text-xs border-cyan-700/40 text-cyan-400 hover:bg-cyan-900/20 bg-transparent" onClick={() => navigate(`/entity-graph?caseRef=${encodeURIComponent(c.caseRef)}`)}>
                      <Globe size={12} className="mr-1" /> Entity Graph
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 text-xs border-emerald-700/40 text-emerald-400 hover:bg-emerald-900/20 bg-transparent" onClick={() => navigate(`/kyc-aml?subject=${encodeURIComponent(c.title)}`)}>
                      <Shield size={12} className="mr-1" /> KYC / AML
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 text-xs border-amber-700/40 text-amber-400 hover:bg-amber-900/20 bg-transparent" onClick={() => navigate(`/investigation-case-files?caseRef=${encodeURIComponent(c.caseRef)}&title=${encodeURIComponent(c.title)}`)}>
                      <FileText size={12} className="mr-1" /> Case File (5 W's)
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 text-xs border-purple-700/40 text-purple-400 hover:bg-purple-900/20 bg-transparent" onClick={() => navigate(`/investigation-report?caseRef=${encodeURIComponent(c.caseRef)}&title=${encodeURIComponent(c.title)}`)}>
                      <FileText size={12} className="mr-1" /> Investigation Report
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 text-xs border-rose-700/40 text-rose-400 hover:bg-rose-900/20 bg-transparent" onClick={() => navigate(`/risk-assessment?caseRef=${encodeURIComponent(c.caseRef)}&title=${encodeURIComponent(c.title)}`)}>
                      <AlertTriangle size={12} className="mr-1" /> Risk Assessment
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 text-xs border-pink-700/40 text-pink-400 hover:bg-pink-900/20 bg-transparent" onClick={() => navigate(`/hr-investigations?caseRef=${encodeURIComponent(c.caseRef)}`)}>
                      <Users size={12} className="mr-1" /> HR Investigation
                    </Button>
                  </div>
                </div>
                  </div>
                )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Pagination Controls */}
      {!isLoading && cases.length > 0 && (
        <div className="flex items-center justify-between mt-4 px-1">
          <span className="text-xs text-muted-foreground">
            Showing {((casePage - 1) * casePageSize) + 1}–{Math.min(casePage * casePageSize, caseTotal)} of {caseTotal} cases
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={casePage <= 1} onClick={() => setCasePage(p => Math.max(1, p - 1))}>
              <ChevronLeft size={14} className="mr-1" /> Previous
            </Button>
            <span className="text-xs text-muted-foreground">
              Page {casePage} of {caseTotalPages}
            </span>
            <Button variant="outline" size="sm" disabled={casePage >= caseTotalPages} onClick={() => setCasePage(p => p + 1)}>
              Next <ChevronRight size={14} className="ml-1" />
            </Button>
          </div>
        </div>
      )}

      {/* Recycle Bin Panel */}
      {showRecycleBin && (
        <div className="mt-6 rounded-xl border border-orange-500/30 bg-orange-500/5 p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Recycle size={16} className="text-orange-400" />
              <h2 className="text-sm font-semibold text-orange-300">Recycle Bin</h2>
              <span className="text-xs text-orange-400/60 bg-orange-500/10 px-2 py-0.5 rounded-full">{deletedCases.length} item{deletedCases.length !== 1 ? 's' : ''}</span>
            </div>
            <p className="text-xs text-muted-foreground">Cases are permanently deleted after 90 days</p>
          </div>
          {deletedCases.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              <Recycle size={32} className="mx-auto mb-2 opacity-20" />
              Recycle Bin is empty
            </div>
          ) : (
            <div className="space-y-2">
              {deletedCases.map((c: any) => (
                <div key={c.id} className="flex items-center justify-between rounded-lg px-3 py-2.5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs font-mono text-muted-foreground shrink-0">{c.caseRef}</span>
                    <span className="text-sm text-foreground truncate">{c.title}</span>
                    {c.deletedAt && (
                      <span className="text-xs text-orange-400/60 shrink-0">
                        Deleted {new Date(c.deletedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs border-green-600/50 text-green-400 hover:bg-green-900/20 bg-transparent"
                      onClick={() => restoreMut.mutate({ id: c.id })}
                      disabled={restoreMut.isPending}
                    >
                      <RotateCcw size={11} className="mr-1" /> Restore
                    </Button>
                    {user?.role === 'admin' && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs border-red-700/50 text-red-400 hover:bg-red-900/20 bg-transparent"
                        onClick={() => {
                          if (confirm(`Permanently delete "${c.title}"? This cannot be undone.`)) {
                            hardDeleteMut.mutate({ id: c.id });
                          }
                        }}
                        disabled={hardDeleteMut.isPending}
                      >
                        <Trash2 size={11} className="mr-1" /> Purge
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create Case Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="bg-card border-border text-foreground max-w-lg">
          <DialogHeader>
            <DialogTitle>New Case</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div>
              <Label className="text-xs text-muted-foreground">Title *</Label>
              <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Case title" className="mt-1 bg-background border-border text-foreground" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Template</Label>
                <Select value={form.template} onValueChange={v => {
                  const tpl = templates.find(t => t.name === v);
                  setForm(f => ({ ...f, template: v, phc: tpl?.defaultPhc?.toString() ?? f.phc, ahc: f.ahc }));
                }}>
                  <SelectTrigger className="mt-1 bg-background border-border text-foreground">
                    <SelectValue placeholder="Select template" />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {templates.map(t => <SelectItem key={t.id} value={t.name}>{t.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Region *</Label>
                <Select value={form.region} onValueChange={v => setForm(f => ({ ...f, region: v as any }))}>
                  <SelectTrigger className="mt-1 bg-background border-border text-foreground">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Analyst</Label>
                <div className="flex gap-1.5 mt-1">
                  <Input value={form.analyst} onChange={e => setForm(f => ({ ...f, analyst: e.target.value }))} placeholder="Name" className="bg-background border-border text-foreground" />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="border-purple-700 text-purple-400 hover:bg-purple-900/20 bg-transparent px-2 flex-shrink-0"
                    disabled={smartAssignMut.isPending || !form.title}
                    title="AI Smart Assign"
                    onClick={() => smartAssignMut.mutate({ title: form.title, template: form.template || undefined, region: form.region })}
                  >
                    {smartAssignMut.isPending ? <RefreshCw size={12} className="animate-spin" /> : <Sparkles size={12} />}
                  </Button>
                </div>
                {/* On-shift quick-pick */}
                {onShiftAnalysts.length > 0 && (
                  <div className="mt-2">
                    <div className="flex items-center gap-1.5 mb-1">
                      <UserCheck size={10} className="text-green-500" />
                      <span className="text-[10px] text-green-500 font-medium uppercase tracking-wider">On Shift Today</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {onShiftAnalysts.map(a => {
                        const activeCases = (cases ?? []).filter(cc => cc.analyst === a.name && cc.status !== 'completed' && cc.status !== 'closed').length;
                        return (
                          <button
                            key={a.name}
                            type="button"
                            className={`text-[10px] px-2 py-1 rounded-lg border transition-colors flex items-center gap-1.5 ${
                              form.analyst === a.name
                                ? "bg-green-500/20 border-green-500/50 text-green-400"
                                : "border-border text-muted-foreground hover:border-green-500/30 hover:text-foreground"
                            }`}
                            onClick={() => setForm(f => ({ ...f, analyst: a.name, analystEmail: a.email }))}
                            title={`${a.shiftType} shift · ${a.region} · ${a.smeProducts || "General"} · ${activeCases} active cases`}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500 flex-shrink-0" />
                            <span>{a.name}</span>
                            <span className="text-[9px] opacity-60">{a.shiftType}</span>
                            {activeCases > 0 && <span className="text-[9px] bg-muted/50 px-1 rounded">{activeCases} cases</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                {smartAssignResult && (
                  <div className="mt-2 space-y-2">
                    <p className="text-xs text-purple-400 leading-tight">
                      <Sparkles size={10} className="inline mr-1" />{smartAssignResult.reason}
                    </p>
                    {smartAssignResult.workload && smartAssignResult.workload.length > 0 && (
                      <div className="rounded border border-border overflow-hidden">
                        <table className="w-full text-[10px]">
                          <thead>
                            <tr className="bg-card text-muted-foreground">
                              <th className="text-left px-2 py-1 font-medium">Analyst</th>
                              <th className="text-center px-2 py-1 font-medium">Cases</th>
                              <th className="text-left px-2 py-1 font-medium">SME</th>
                            </tr>
                          </thead>
                          <tbody>
                            {[...smartAssignResult.workload].sort((a, b) => a.activeCases - b.activeCases).map((m) => (
                              <tr key={m.name} className={`border-t border-border ${m.name === smartAssignResult.analyst ? 'bg-purple-900/20' : ''}`}>
                                <td className="px-2 py-1 text-foreground">
                                  {m.name === smartAssignResult.analyst && <span className="text-purple-400 mr-1">★</span>}
                                  {m.name}
                                </td>
                                <td className="px-2 py-1 text-center">
                                  <span className={`font-bold ${m.activeCases === 0 ? 'text-green-400' : m.activeCases <= 2 ? 'text-yellow-400' : 'text-red-400'}`}>{m.activeCases}</span>
                                </td>
                                <td className="px-2 py-1 text-muted-foreground truncate max-w-[80px]">{m.sme}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Reviewer</Label>
                <Input value={form.reviewer} onChange={e => setForm(f => ({ ...f, reviewer: e.target.value }))} placeholder="Name" className="mt-1 bg-background border-border text-foreground" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Priority</Label>
                <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v as any }))}>
                  <SelectTrigger className="mt-1 bg-background border-border text-foreground">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    <SelectItem value="regular">Regular</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">PHC (hrs)</Label>
                <Input type="number" value={form.phc} onChange={e => setForm(f => ({ ...f, phc: e.target.value }))} placeholder="0" className="mt-1 bg-background border-border text-foreground" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">AHC (hrs)</Label>
                <Input type="number" value={form.ahc} onChange={e => setForm(f => ({ ...f, ahc: e.target.value }))} placeholder="0" className="mt-1 bg-background border-border text-foreground" />
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Due Date <span className="text-muted-foreground font-normal">(SLA tracking)</span></Label>
              <Input
                type="date"
                value={form.dueDate}
                onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))}
                className="mt-1 bg-background border-border text-foreground [color-scheme:dark]"
              />
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                <input type="checkbox" checked={form.isMonitoring} onChange={e => setForm(f => ({ ...f, isMonitoring: e.target.checked }))} className="rounded" />
                Monitoring
              </label>
              <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                <input type="checkbox" checked={form.isLis} onChange={e => setForm(f => ({ ...f, isLis: e.target.checked }))} className="rounded" />
                LIS
              </label>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Notes</Label>
              <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Initial notes..." rows={3} className="mt-1 bg-background border-border text-foreground" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setCreateOpen(false)} className="border-border text-muted-foreground bg-transparent">Cancel</Button>
              <Button onClick={handleCreate} disabled={createMut.isPending} className="bg-primary hover:bg-[#1a7fd4] text-foreground">
                {createMut.isPending ? "Creating..." : "Create Case"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Case Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="bg-card border-border text-foreground max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Case — {editCase?.caseRef}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div>
              <Label className="text-xs text-muted-foreground">Title</Label>
              <Input value={editForm.title} onChange={e => setEditForm(f => ({ ...f, title: e.target.value }))} placeholder="Case title" className="mt-1 bg-background border-border text-foreground" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Template</Label>
                <Select value={editForm.template} onValueChange={v => setEditForm(f => ({ ...f, template: v }))}>
                  <SelectTrigger className="mt-1 bg-background border-border text-foreground">
                    <SelectValue placeholder="Select template" />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {templates.map((t: any) => <SelectItem key={t.id} value={t.name}>{t.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Region</Label>
                <Select value={editForm.region} onValueChange={v => setEditForm(f => ({ ...f, region: v as any }))}>
                  <SelectTrigger className="mt-1 bg-background border-border text-foreground">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Analyst</Label>
                <Input value={editForm.analyst} onChange={e => setEditForm(f => ({ ...f, analyst: e.target.value }))} placeholder="Name" className="mt-1 bg-background border-border text-foreground" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Reviewer</Label>
                <Input value={editForm.reviewer} onChange={e => setEditForm(f => ({ ...f, reviewer: e.target.value }))} placeholder="Name" className="mt-1 bg-background border-border text-foreground" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Priority</Label>
                <Select value={editForm.priority} onValueChange={v => setEditForm(f => ({ ...f, priority: v as any }))}>
                  <SelectTrigger className="mt-1 bg-background border-border text-foreground">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    <SelectItem value="regular">Regular</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">PHC (hrs)</Label>
                <Input type="number" value={editForm.phc} onChange={e => setEditForm(f => ({ ...f, phc: e.target.value }))} placeholder="0" className="mt-1 bg-background border-border text-foreground" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">AHC (hrs)</Label>
                <Input type="number" value={editForm.ahc} onChange={e => setEditForm(f => ({ ...f, ahc: e.target.value }))} placeholder="0" className="mt-1 bg-background border-border text-foreground" />
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Due Date <span className="text-muted-foreground font-normal">(SLA tracking)</span></Label>
              <Input type="date" value={editForm.dueDate} onChange={e => setEditForm(f => ({ ...f, dueDate: e.target.value }))} className="mt-1 bg-background border-border text-foreground [color-scheme:dark]" />
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                <input type="checkbox" checked={editForm.isMonitoring} onChange={e => setEditForm(f => ({ ...f, isMonitoring: e.target.checked }))} className="rounded" />
                Monitoring
              </label>
              <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                <input type="checkbox" checked={editForm.isLis} onChange={e => setEditForm(f => ({ ...f, isLis: e.target.checked }))} className="rounded" />
                LIS
              </label>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Notes</Label>
              <Textarea value={editForm.notes} onChange={e => setEditForm(f => ({ ...f, notes: e.target.value }))} placeholder="Notes..." rows={3} className="mt-1 bg-background border-border text-foreground" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditOpen(false)} className="border-border text-muted-foreground bg-transparent">Cancel</Button>
              <Button onClick={handleEdit} disabled={updateMut.isPending} className="bg-primary hover:bg-[#1a7fd4] text-foreground">
                {updateMut.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Note Dialog */}
      <Dialog open={noteOpen !== null} onOpenChange={open => !open && setNoteOpen(null)}>
        <DialogContent className="bg-card border-border text-foreground">
          <DialogHeader>
            <DialogTitle>Add Note</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div>
              <Label className="text-xs text-muted-foreground">Type</Label>
              <Select value={noteType} onValueChange={v => setNoteType(v as any)}>
                <SelectTrigger className="mt-1 bg-background border-border text-foreground">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {["note", "passdown", "update", "escalation"].map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="relative">
              <Label className="text-xs text-muted-foreground">Content <span className="text-muted-foreground/60">(type @ to mention a team member)</span></Label>
              <Textarea
                value={noteContent}
                onChange={e => {
                  setNoteContent(e.target.value);
                  // Check for @mention trigger
                  const cursorPos = e.target.selectionStart;
                  const textBefore = e.target.value.substring(0, cursorPos);
                  const atMatch = textBefore.match(/@([\w.]*)$/);
                  if (atMatch) {
                    setMentionQuery(atMatch[1].toLowerCase());
                    setMentionActive(true);
                  } else {
                    setMentionActive(false);
                  }
                }}
                placeholder="Note content... (use @name to mention team members)"
                rows={4}
                className="mt-1 bg-background border-border text-foreground"
              />
              {mentionActive && teamList && (() => {
                const filtered = teamList.filter((m: any) =>
                  m.name?.toLowerCase().includes(mentionQuery) ||
                  m.email?.toLowerCase().includes(mentionQuery)
                ).slice(0, 6);
                if (filtered.length === 0) return null;
                return (
                  <div className="absolute z-50 bottom-full mb-1 left-0 w-full bg-card border border-border rounded-md shadow-lg max-h-40 overflow-y-auto">
                    {filtered.map((m: any) => (
                      <button
                        key={m.id}
                        type="button"
                        className="w-full text-left px-3 py-1.5 text-xs hover:bg-muted/50 flex items-center gap-2 transition-colors"
                        onClick={() => {
                          // Replace the @query with @FullName
                          const regex = new RegExp(`@[\\w.]*$`);
                          const newContent = noteContent.replace(regex, `@${m.name} `);
                          setNoteContent(newContent);
                          setMentionActive(false);
                        }}
                      >
                        <Users size={12} className="text-primary flex-shrink-0" />
                        <span className="font-medium text-foreground">{m.name}</span>
                        <span className="text-muted-foreground truncate">{m.email}</span>
                        {m.region && <Badge variant="outline" className="text-[9px] h-4 px-1 ml-auto flex-shrink-0">{m.region}</Badge>}
                      </button>
                    ))}
                  </div>
                );
              })()}
            </div>
            {/* URL Preview Enrichment */}
            <CmsUrlPreview content={noteContent} />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setNoteOpen(null)} className="border-border text-muted-foreground bg-transparent">Cancel</Button>
              <Button onClick={() => {
                if (!noteContent.trim() || noteOpen === null) return;
                addNoteMut.mutate({ caseId: noteOpen, content: noteContent, type: noteType });
              }} disabled={addNoteMut.isPending} className="bg-primary hover:bg-[#1a7fd4] text-foreground">
                {addNoteMut.isPending ? "Adding..." : "Add Note"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}


/* ─── URL Preview Enrichment ──────────────────────────────────────────────── */
function CmsUrlPreview({ content }: { content: string }) {
  const urlMatch = content.match(/https?:\/\/[^\s]+/);
  const url = urlMatch?.[0] ?? "";

  const previewQ = trpc.publicApis.getLinkPreview.useQuery(
    { url }, { staleTime: STALE_STANDARD, enabled: !!url && url.startsWith("http") });

  if (!url || !previewQ.data) return null;
  const d = previewQ.data as any;

  return (
    <div className="bg-background/50 border border-border rounded-lg p-3 flex gap-3 items-start">
      {d.image && (
        <img src={d.image} alt="" className="w-16 h-16 rounded object-cover flex-shrink-0" />
      )}
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold text-foreground line-clamp-1">{d.title || "Link Preview"}</div>
        <div className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{d.description || url}</div>
        <div className="text-xs text-primary/60 truncate mt-1">{new URL(url).hostname}</div>
      </div>
    </div>
  );
}
