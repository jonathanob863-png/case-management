import { useState, useEffect, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { usePdfExport } from "@/hooks/usePdfExport";
import { useReportExport } from "@/hooks/useReportExport";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { SectionEditor } from "@/components/SectionEditor";
import AiTimelinePanel from "@/components/AiTimelinePanel";
import {
  Search, Plus, Trash2, Edit2, Save, ChevronRight, ChevronLeft,
  AlertTriangle, Clock, FileText, User, Brain, Wand2, Copy,
  RefreshCw, X, CheckCircle, Info, Loader2, ArrowRight, ArrowLeft,
  ClipboardList, ListChecks, Star, Recycle, RotateCcw, Download, ArrowDownToLine, Zap
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";
import { SopRecommendations } from "@/components/SopRecommendations";

// ─── Types ────────────────────────────────────────────────────────────────────
type WorkflowStage = "analyst_draft" | "sme_review_1" | "rtl_review" | "finalized";

interface TimelineEntry {
  id: string;
  timestamp: string;
  description: string;
  source?: string;
}

interface IrReportLocal {
  id?: number;
  caseName: string;
  incidentDate?: string;
  businessUnit?: string;
  caseRef?: string;
  secondaryRef?: string;
  incidentLocation?: string;
  investigator?: string;
  department?: string;
  category?: string;
  subcategory?: string;
  workflowStatus?: WorkflowStage;
  isHighPriority?: boolean;
  basisOfInvestigation?: string;
  summaryOfInvestigation?: string;
  findings?: string;
  timeline?: string;
  timelineDescription?: string;
  evidence?: string;
  additionalEvidence?: string;
}

const WORKFLOW_STAGES: { id: WorkflowStage; label: string; icon: string }[] = [
  { id: "analyst_draft", label: "Analyst Draft", icon: "✏️" },
  { id: "sme_review_1", label: "SME Review +1", icon: "👤" },
  { id: "rtl_review", label: "Manager Review", icon: "🏛️" },
  { id: "finalized", label: "Finalized", icon: "✅" },
];

const CATEGORIES = [
  "Workplace Violence", "Theft", "Fraud", "Data Breach", "Harassment",
  "Misconduct", "Policy Violation", "Physical Security", "Cyber Incident", "Other"
];

const INCIDENT_LOCATIONS = [
  "HQ / Main Office",
  "Regional Office – EMEA",
  "Regional Office – APAC",
  "Regional Office – Americas",
  "Remote / Work from Home",
  "Off-site / External",
  "Other (specify in notes)",
];

// ─── Component ────────────────────────────────────────────────────────────────
export default function InvestigationReport() {
  const { user } = useAuth();
  const utils = trpc.useUtils();

  // List view state
  const [view, setView] = useState<"list" | "editor">("list");
  const { exportToPdf, exporting } = usePdfExport();
  const { exportIr } = useReportExport();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  // Editor state
  const [report, setReport] = useState<IrReportLocal>({
    caseName: "",
    businessUnit: "",
    department: "",
    workflowStatus: "analyst_draft",
    isHighPriority: false,
  });
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [planSummary, setPlanSummary] = useState("");
  const [planResult, setPlanResult] = useState("");
  const [showPlan, setShowPlan] = useState(false);
  const [aiField, setAiField] = useState<string | null>(null);
  const [aiNotes, setAiNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const autoSaveRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Queries
  const listQuery = trpc.ir.list.useQuery({ search });
  const getQuery = trpc.ir.get.useQuery(
    { id: selectedId! }, { staleTime: STALE_STANDARD, enabled: !!selectedId });

  // Mutations
  const saveMut = trpc.ir.save.useMutation({
    onSuccess: (data) => {
      if (data && !report.id) {
        setReport(prev => ({ ...prev, id: data.id }));
        setSelectedId(data.id);
      }
      setLastSaved(new Date());
      setIsSaving(false);
      utils.ir.list.invalidate();
      toast.success("Report saved");
    },
    onError: (err) => {
      setIsSaving(false);
      toast.error("Save failed: " + err.message);
    },
  });

  const deleteMut = trpc.ir.delete.useMutation({
    onSuccess: () => {
      utils.ir.list.invalidate();
      utils.ir.listDeleted.invalidate();
      toast.success("Report moved to Recycle Bin");
    },
  });

  const [showIrRecycleBin, setShowIrRecycleBin] = useState(false);
  const [showDdrsImport, setShowDdrsImport] = useState(false);
  const [selectedDdrsId, setSelectedDdrsId] = useState<number | null>(null);
  const { data: deletedIrReports = [] } = trpc.ir.listDeleted.useQuery(undefined, { staleTime: STALE_STANDARD, enabled: showIrRecycleBin });
  const restoreIrMut = trpc.ir.restore.useMutation({
    onSuccess: () => {
      utils.ir.list.invalidate();
      utils.ir.listDeleted.invalidate();
      toast.success('Report restored');
    },
  });

  const { data: ddrsReports = [] } = trpc.ddrs.list.useQuery({}, { staleTime: STALE_STANDARD, enabled: showDdrsImport });
  const importDdrsMut = trpc.ir.importFromDdrs.useMutation({
    onSuccess: (data) => {
      if (data) {
        setReport(prev => ({ ...prev, ...data }));
        setShowDdrsImport(false);
        setSelectedDdrsId(null);
        toast.success("Due Diligence findings imported into this report");
      }
    },
    onError: (err) => toast.error("Import failed: " + err.message),
  });

  const aiAssistMut = trpc.ir.aiAssist.useMutation({
    onSuccess: (data) => {
      if (aiField) {
        setReport(prev => ({ ...prev, [aiField]: data.text }));
        setAiField(null);
        setAiNotes("");
        toast.success("AI text generated");
      }
    },
    onError: (err) => toast.error("AI error: " + err.message),
  });

  const generatePlanMut = trpc.ir.generatePlan.useMutation({
    onSuccess: (data) => {
      setPlanResult(String(data.plan ?? ''));
      setShowPlan(true);
    },
    onError: (err) => toast.error("Plan generation failed: " + err.message),
  });

  const irUtils = trpc.useUtils();
  const agentRunMut = trpc.ir.agentRunInvestigation.useMutation({
    onSuccess: (data) => {
      toast.dismiss("ir-pipeline");
      toast.success(`Investigation complete — ${data.completedSteps}/${data.totalSteps} sections written`);
      if (report.id) irUtils.ir.get.invalidate({ id: report.id });
    },
    onError: (err) => {
      toast.dismiss("ir-pipeline");
      toast.error("Investigation failed: " + err.message);
    },
  });
  const exportDocsMut = trpc.ir.exportToGoogleDocs.useMutation({
    onSuccess: (data) => {
      toast.success("Exported to Google Docs — opening now");
      window.open(data.url, "_blank");
    },
    onError: (err) => toast.error("Export failed: " + err.message),
  });

  // Load report when selected
  useEffect(() => {
    if (getQuery.data && selectedId) {
      const d = getQuery.data as any;
      setReport({
        id: d.id,
        caseName: d.caseName || "",
        incidentDate: d.incidentDate || "",
        businessUnit: d.businessUnit || "",
        caseRef: d.caseRef || "",
        secondaryRef: d.secondaryRef || "",
        incidentLocation: d.incidentLocation || "",
        investigator: d.investigator || "",
        department: d.department || "",
        category: d.category || "",
        subcategory: d.subcategory || "",
        workflowStatus: (d.workflowStatus as WorkflowStage) || "analyst_draft",
        isHighPriority: d.isHighPriority || false,
        basisOfInvestigation: d.basisOfInvestigation || "",
        summaryOfInvestigation: d.summaryOfInvestigation || "",
        findings: d.findings || "",
        timeline: d.timeline || "",
        timelineDescription: d.timelineDescription || "",
        evidence: d.evidence || "",
        additionalEvidence: d.additionalEvidence || "",
      });
      // Parse timeline JSON
      try {
        const tl = JSON.parse(d.timeline || "[]");
        setTimeline(Array.isArray(tl) ? tl : []);
      } catch { setTimeline([]); }
    }
  }, [getQuery.data, selectedId]);

  // Auto-save
  const triggerAutoSave = useCallback(() => {
    if (autoSaveRef.current) clearTimeout(autoSaveRef.current);
    autoSaveRef.current = setTimeout(() => {
      if (report.caseName && report.id) {
        handleSave(true);
      }
    }, 30000);
  }, [report]);

  const handleFieldChange = (field: keyof IrReportLocal, value: any) => {
    setReport(prev => ({ ...prev, [field]: value }));
    triggerAutoSave();
  };

  const handleSave = (silent = false) => {
    if (!report.caseName.trim()) {
      if (!silent) toast.error("Case Name is required");
      return;
    }
    setIsSaving(true);
    const timelineJson = JSON.stringify(timeline);
    saveMut.mutate({
      ...report,
      timeline: timelineJson,
      caseName: report.caseName,
    });
  };

  const openNew = () => {
    setSelectedId(null);
    setReport({
      caseName: "",
      businessUnit: "",
      department: "",
      workflowStatus: "analyst_draft",
      isHighPriority: false,
      investigator: user?.name || user?.email || "",
    });
    setTimeline([]);
    setPlanResult("");
    setShowPlan(false);
    setView("editor");
  };

  const openReport = (id: number) => {
    setSelectedId(id);
    setView("editor");
  };

  const addTimelineEntry = () => {
    const entry: TimelineEntry = {
      id: Date.now().toString(),
      timestamp: new Date().toISOString().slice(0, 16),
      description: "",
      source: "",
    };
    setTimeline(prev => [...prev, entry]);
  };

  const updateTimelineEntry = (id: string, field: keyof TimelineEntry, value: string) => {
    setTimeline(prev => prev.map(e => e.id === id ? { ...e, [field]: value } : e));
    triggerAutoSave();
  };

  const removeTimelineEntry = (id: string) => {
    setTimeline(prev => prev.filter(e => e.id !== id));
  };

  const advanceWorkflow = () => {
    const stages = report.isHighPriority
      ? ["analyst_draft", "sme_review_1", "rtl_review", "finalized"]
      : ["analyst_draft", "sme_review_1", "rtl_review", "finalized"];
    const idx = stages.indexOf(report.workflowStatus || "analyst_draft");
    if (idx < stages.length - 1) {
      handleFieldChange("workflowStatus", stages[idx + 1] as WorkflowStage);
    }
  };

  const revertWorkflow = () => {
    const stages: WorkflowStage[] = ["analyst_draft", "sme_review_1", "rtl_review", "finalized"];
    const idx = stages.indexOf(report.workflowStatus || "analyst_draft");
    if (idx > 0) {
      handleFieldChange("workflowStatus", stages[idx - 1]);
    }
  };

  const currentStageIdx = WORKFLOW_STAGES.findIndex(s => s.id === report.workflowStatus);

  // ─── List View ──────────────────────────────────────────────────────────────
  if (view === "list") {
    return (
      <div className="p-6 max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <span className="text-blue-500">🔍</span> Investigation Report Builder
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Create and manage formal investigation reports with AI-assisted writing
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className={`h-8 text-xs ${showIrRecycleBin ? 'border-orange-500 text-orange-400 bg-orange-500/10' : ''}`}
              onClick={() => setShowIrRecycleBin(v => !v)}
            >
              <Recycle size={13} className="mr-1.5" /> Recycle Bin {(deletedIrReports as any[]).length > 0 && `(${(deletedIrReports as any[]).length})`}
            </Button>
            <Button onClick={openNew} className="bg-blue-600 hover:bg-blue-700 text-foreground">
              <Plus className="w-4 h-4 mr-2" /> New Investigation
            </Button>
          </div>
        </div>

        {/* Search */}
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search by case name, CCN, or investigator..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {/* Reports list */}
        {listQuery.isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-blue-500 mr-2" />
            <span className="text-muted-foreground">Loading reports...</span>
          </div>
        ) : (listQuery.data?.length ?? 0) === 0 ? (
          <div className="text-center py-16 border-2 border-dashed border-border rounded-xl">
            <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-50" />
            <p className="text-muted-foreground font-medium">No investigation reports yet</p>
            <p className="text-sm text-muted-foreground mt-1">Click "New Investigation" to create your first report</p>
          </div>
        ) : (
          <div className="space-y-3">
            {listQuery.data?.map((r: any) => (
              <div
                key={r.id}
                className="bg-card border border-border rounded-xl p-4 flex items-center gap-4 hover:border-blue-500/50 cursor-pointer transition-colors"
                onClick={() => openReport(r.id)}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-foreground truncate">{r.caseName}</span>
                    {r.isHighPriority && (
                      <Badge className="bg-red-500/20 text-red-400 border-red-500/30 text-xs">HIGH PRI</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    {r.caseRef && <span>Ref: {r.caseRef}</span>}
                    {r.investigator && <span>👤 {r.investigator}</span>}
                    {r.incidentDate && <span>📅 {r.incidentDate}</span>}
                    {r.incidentLocation && <span>📍 {r.incidentLocation}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge
                    className={
                      r.workflowStatus === "finalized" ? "bg-green-500/20 text-green-400 border-green-500/30" :
                      r.workflowStatus === "rtl_review" ? "bg-purple-500/20 text-purple-400 border-purple-500/30" :
                      r.workflowStatus === "sme_review_1" ? "bg-yellow-500/20 text-yellow-400 border-yellow-500/30" :
                      "bg-blue-500/20 text-primary border-blue-500/30"
                    }
                  >
                    {WORKFLOW_STAGES.find(s => s.id === r.workflowStatus)?.label || "Draft"}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={e => { e.stopPropagation(); deleteMut.mutate({ id: r.id }); }}
                    className="text-muted-foreground hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
        {/* IR Reports Recycle Bin */}
        {showIrRecycleBin && (

            <div className="mt-6 rounded-xl border border-orange-500/30 bg-orange-500/5 p-4">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Recycle size={16} className="text-orange-400" />
                  <h2 className="text-sm font-semibold text-orange-300">IR Reports Recycle Bin</h2>
                  <span className="text-xs text-orange-400/60 bg-orange-500/10 px-2 py-0.5 rounded-full">{(deletedIrReports as any[]).length} item{(deletedIrReports as any[]).length !== 1 ? 's' : ''}</span>
                </div>
                <p className="text-xs text-muted-foreground">Reports are permanently deleted after 90 days</p>
              </div>
              {(deletedIrReports as any[]).length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  <Recycle size={32} className="mx-auto mb-2 opacity-20" />
                  Recycle Bin is empty
                </div>
              ) : (
                <div className="space-y-2">
                  {(deletedIrReports as any[]).map((r: any) => (
                    <div key={r.id} className="flex items-center justify-between rounded-lg px-3 py-2.5 bg-card border border-border">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-sm text-foreground truncate font-medium">{r.caseName || 'Untitled'}</span>
                        {r.investigator && <span className="text-xs text-muted-foreground shrink-0">👤 {r.investigator}</span>}
                        {r.deletedAt && (
                          <span className="text-xs text-orange-400/60 shrink-0">
                            Deleted {new Date(r.deletedAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs border-green-600/50 text-green-400 hover:bg-green-900/20 bg-transparent shrink-0"
                        onClick={() => restoreIrMut.mutate({ id: r.id })}
                        disabled={restoreIrMut.isPending}
                      >
                        <RotateCcw size={11} className="mr-1" /> Restore
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
        )}
      </div>
    );
  }

  // ─── Due Diligence Import Dialog ──────────────────────────────────────────────────────
  const ddrsImportDialog = showDdrsImport && (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-card border border-border rounded-xl w-full max-w-2xl max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3 border-b border-border">
          <h2 className="text-base font-semibold text-foreground">Import from Due Diligence Report</h2>
          <Button variant="ghost" size="sm" onClick={() => { setShowDdrsImport(false); setSelectedDdrsId(null); }}>
            <X className="w-4 h-4" />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {ddrsReports.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No Due Diligence reports found</p>
          ) : (
            ddrsReports.map((d: any) => (
              <div
                key={d.id}
                onClick={() => setSelectedDdrsId(d.id)}
                className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                  selectedDdrsId === d.id
                    ? 'border-amber-500 bg-amber-500/10'
                    : 'border-border hover:border-muted-foreground/30'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-medium text-foreground">{d.subjectName}</span>
                    <span className="ml-2 text-xs text-muted-foreground">{d.reportRef}</span>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                    d.riskRating === 'Critical' ? 'bg-red-500/20 text-red-400' :
                    d.riskRating === 'High' ? 'bg-orange-500/20 text-orange-400' :
                    d.riskRating === 'Medium' ? 'bg-yellow-500/20 text-yellow-400' :
                    'bg-green-500/20 text-green-400'
                  }`}>{d.riskRating}</span>
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  {d.ddrsType} &middot; {d.company || 'No company'} &middot; {d.region || 'No region'}
                </div>
              </div>
            ))
          )}
        </div>
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border">
          <Button variant="outline" size="sm" onClick={() => { setShowDdrsImport(false); setSelectedDdrsId(null); }}>Cancel</Button>
          <Button
            size="sm"
            disabled={!selectedDdrsId || !report.id || importDdrsMut.isPending}
            className="bg-amber-600 hover:bg-amber-700 text-foreground"
            onClick={() => {
              if (selectedDdrsId && report.id) {
                importDdrsMut.mutate({ irId: report.id, ddrsId: selectedDdrsId });
              }
            }}
          >
            {importDdrsMut.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <ArrowDownToLine className="w-4 h-4 mr-1" />}
            Import Findings
          </Button>
        </div>
      </div>
    </div>
  );

  // ─── Editor View ────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full">
      {ddrsImportDialog}
      {/* Top bar */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-border bg-card/50">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setView("list")} className="text-muted-foreground">
            <ChevronLeft className="w-4 h-4 mr-1" /> All Reports
          </Button>
          <span className="text-muted-foreground">/</span>
          <span className="font-semibold text-foreground truncate max-w-xs">
            {report.caseName || "New Investigation"}
          </span>
          {report.isHighPriority && (
            <Badge className="bg-red-500/20 text-red-400 border-red-500/30 text-xs">HIGH PRIORITY</Badge>
          )}
        </div>
        <div className="flex items-center gap-3">
          {lastSaved && (
            <span className="text-xs text-muted-foreground">
              Saved {lastSaved.toLocaleTimeString()}
            </span>
          )}
          <Button
            onClick={() => handleSave(false)}
            disabled={isSaving}
            className="bg-blue-600 hover:bg-blue-700 text-foreground"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
            Save Draft
          </Button>
          <Button
            onClick={() => {
              if (!report.id) { toast.error("Save the report first"); return; }
              toast.loading("Running full investigation pipeline...", { id: "ir-pipeline" });
              agentRunMut.mutate({ id: report.id! });
            }}
            disabled={!report.id || agentRunMut.isPending}
            variant="outline"
            className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
          >
            {agentRunMut.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Zap className="w-4 h-4 mr-2" />}
            {agentRunMut.isPending ? "Running Investigation..." : "Run Full Investigation"}
          </Button>
          <Button
            onClick={() => {
              if (!report.id) { toast.error("Save the report first"); return; }
              toast.loading("Exporting to Google Docs...");
              exportDocsMut.mutate({ id: report.id! });
            }}
            disabled={!report.id || exportDocsMut.isPending}
            variant="outline"
            className="border-green-500/30 text-green-400 hover:bg-green-500/10"
          >
            <FileText className="w-4 h-4 mr-2" />
            Export to Google Docs
          </Button>
          <Button
            onClick={() => {
              if (!report.id) { toast.error("Save the report first"); return; }
              exportIr.mutate({ id: report.id! });
            }}
            disabled={!report.id || exportIr.isPending}
            variant="outline"
            className="border-purple-500/30 text-purple-400 hover:bg-purple-500/10"
          >
            <Download className="w-4 h-4 mr-2" />
            {exportIr.isPending ? "Generating..." : "Download PDF"}
          </Button>
          <Button
            onClick={() => setShowDdrsImport(true)}
            variant="outline"
            className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
          >
            <ArrowDownToLine className="w-4 h-4 mr-2" />
            Import from Due Diligence
          </Button>
        </div>
      </div>

      {/* Workflow bar */}
      <div className="px-6 py-3 bg-card border-b border-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {WORKFLOW_STAGES.map((stage, idx) => (
              <div key={stage.id} className="flex items-center gap-2">
                <div
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    idx === currentStageIdx
                      ? "bg-blue-600 text-foreground"
                      : idx < currentStageIdx
                      ? "bg-green-500/20 text-green-400"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  <span>{stage.icon}</span>
                  <span>{stage.label}</span>
                </div>
                {idx < WORKFLOW_STAGES.length - 1 && (
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                )}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer text-sm">
              <span className="text-muted-foreground font-medium">High Priority</span>
              <div
                className={`w-10 h-5 rounded-full transition-colors cursor-pointer ${report.isHighPriority ? "bg-red-500" : "bg-muted"}`}
                onClick={() => handleFieldChange("isHighPriority", !report.isHighPriority)}
              >
                <div className={`w-4 h-4 bg-white rounded-full mt-0.5 transition-transform ${report.isHighPriority ? "translate-x-5 ml-0.5" : "translate-x-0.5"}`} />
              </div>
            </label>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={revertWorkflow}
                disabled={currentStageIdx === 0}
              >
                <ArrowLeft className="w-3 h-3 mr-1" /> Previous
              </Button>
              <Button
                size="sm"
                onClick={advanceWorkflow}
                disabled={currentStageIdx === WORKFLOW_STAGES.length - 1}
                className="bg-blue-600 hover:bg-blue-700 text-foreground"
              >
                Advance <ArrowRight className="w-3 h-3 ml-1" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">

        {/* SOP Recommendations */}
        <SopRecommendations
          context={[report.caseName, report.businessUnit, report.investigationType, report.summary].filter(Boolean).join(" ")}
          serviceType="IR"
        />

        {/* Case Information */}
        <div className="bg-card border border-border rounded-xl p-5">
          <h2 className="text-base font-semibold text-foreground flex items-center gap-2 mb-4">
            <Info className="w-4 h-4 text-primary" /> Case Information
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">
                Case Name <span className="text-red-400">*</span>
              </label>
              <Input
                placeholder="e.g., VR - Employee Concern"
                value={report.caseName}
                onChange={e => handleFieldChange("caseName", e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">
                Incident Date <span className="text-red-400">*</span>
              </label>
              <Input
                type="date"
                value={report.incidentDate || ""}
                onChange={e => handleFieldChange("incidentDate", e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Business Unit</label>
              <Input
                value={report.businessUnit || ""}
                onChange={e => handleFieldChange("businessUnit", e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">
                Case Reference # <span className="text-red-400">*</span>
              </label>
              <Input
                placeholder="CCN0000001"
                value={report.caseRef || ""}
                onChange={e => handleFieldChange("caseRef", e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Incident Location</label>
              <Input
                list="locationList"
                placeholder="Type or select location..."
                value={report.incidentLocation || ""}
                onChange={e => handleFieldChange("incidentLocation", e.target.value)}
              />
              <datalist id="locationList">
                {INCIDENT_LOCATIONS.map(l => <option key={l} value={l} />)}
              </datalist>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Secondary Reference #</label>
              <Input
                placeholder="CCN0000002"
                value={report.secondaryRef || ""}
                onChange={e => handleFieldChange("secondaryRef", e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">
                Assigned Investigator <span className="text-red-400">*</span>
              </label>
              <Input
                placeholder="Your name"
                value={report.investigator || ""}
                onChange={e => handleFieldChange("investigator", e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Category</label>
              <select
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground"
                value={report.category || ""}
                onChange={e => handleFieldChange("category", e.target.value)}
              >
                <option value="">Select category...</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Department</label>
              <Input
                value={report.department || ""}
                onChange={e => handleFieldChange("department", e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Subcategory</label>
              <Input
                placeholder="Select or type subcategory..."
                value={report.subcategory || ""}
                onChange={e => handleFieldChange("subcategory", e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Basis of Investigation */}
        <SectionEditor
          label="Basis of Investigation"
          value={report.basisOfInvestigation || ""}
          onChange={(v) => handleFieldChange("basisOfInvestigation", v)}
          placeholder="Describe the basis/reason this investigation was opened. Include the source of the complaint or referral, the nature of the alleged incident, and any initial information received..."
          context="investigation report basis of investigation section"
          rows={5}
          guidance="Include: source of complaint/referral, nature of alleged incident, initial information received, relevant dates and parties involved."
          archiveConfig={report.id ? { module: "investigation_report", recordId: report.id, sectionKey: "basisOfInvestigation" } : undefined}
          searchLaunchers={[
            { label: "Google", buildUrl: (t) => `https://www.google.com/search?q=${encodeURIComponent(t)}` },
            { label: "Companies House", buildUrl: (t) => `https://find-and-update.company-information.service.gov.uk/search?q=${encodeURIComponent(t)}` },
          ]}
        />

        {/* Summary of Investigation */}
        <SectionEditor
          label="Summary of Investigation"
          value={report.summaryOfInvestigation || ""}
          onChange={(v) => handleFieldChange("summaryOfInvestigation", v)}
          placeholder="Provide a comprehensive summary of the investigation including all steps taken, interviews conducted, evidence reviewed, and key findings..."
          context="investigation report summary of investigation section"
          rows={6}
          guidance="Include: all investigative steps taken, interviews conducted, evidence reviewed, key findings, and any patterns identified."
          archiveConfig={report.id ? { module: "investigation_report", recordId: report.id, sectionKey: "summaryOfInvestigation" } : undefined}
          searchLaunchers={[
            { label: "Google", buildUrl: (t) => `https://www.google.com/search?q=${encodeURIComponent(t)}` },
            { label: "Court Records", buildUrl: (t) => `https://www.gov.uk/search/all?keywords=${encodeURIComponent(t)}` },
          ]}
        />

        {/* Timeline of Events */}
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" /> Timeline of Events
            </h2>
            <Button
              variant="outline"
              size="sm"
              onClick={addTimelineEntry}
              className="text-primary border-blue-500/30"
            >
              <Plus className="w-3 h-3 mr-1" /> Add Entry
            </Button>
          </div>
          <div className="mb-3">
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Timeline Description</label>
            <Input
              placeholder="This description will appear as a heading under 'Timeline of Events' in the exported document."
              value={report.timelineDescription || ""}
              onChange={e => handleFieldChange("timelineDescription", e.target.value)}
            />
          </div>
          {timeline.length === 0 ? (
            <div className="text-center py-8 border border-dashed border-border rounded-lg">
              <Clock className="w-8 h-8 text-muted-foreground mx-auto mb-2 opacity-50" />
              <p className="text-sm text-muted-foreground">No timeline entries yet. Click "Add Entry" to begin.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {timeline.map((entry, idx) => (
                <div key={entry.id} className="flex gap-3 items-start p-3 bg-muted/30 rounded-lg border border-border">
                  <div className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-500/20 text-primary text-xs flex items-center justify-center font-bold mt-1">
                    {idx + 1}
                  </div>
                  <div className="flex-1 grid grid-cols-3 gap-2">
                    <Input
                      type="datetime-local"
                      value={entry.timestamp}
                      onChange={e => updateTimelineEntry(entry.id, "timestamp", e.target.value)}
                      className="col-span-1 text-xs"
                    />
                    <Textarea
                      rows={2}
                      placeholder="Describe what happened at this time..."
                      value={entry.description}
                      onChange={e => updateTimelineEntry(entry.id, "description", e.target.value)}
                      className="col-span-2 text-sm"
                    />
                    <Input
                      placeholder="Source (e.g., CCTV, Witness, Email)"
                      value={entry.source || ""}
                      onChange={e => updateTimelineEntry(entry.id, "source", e.target.value)}
                      className="col-span-3 text-xs"
                    />
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeTimelineEntry(entry.id)}
                    className="text-muted-foreground hover:text-red-400 flex-shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* AI Timeline from Video / Images */}
        <AiTimelinePanel
          onInsertEntries={(entries) => {
            const newEntries = entries.map(e => ({
              id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
              timestamp: e.timestamp,
              description: e.description,
              source: e.source,
            }));
            setTimeline(prev => [...prev, ...newEntries]);
            triggerAutoSave();
          }}
        />

        {/* Findings */}
        <SectionEditor
          label="Findings (Restricted)"
          value={report.findings || ""}
          onChange={(v) => handleFieldChange("findings", v)}
          placeholder="Based on the review of available evidence, the investigation determined that..."
          context="investigation report findings section — formal, evidence-based conclusions"
          rows={5}
          guidance="Include: evidence-based conclusions, corroborated facts, identified patterns, and any mitigating or aggravating factors."
          archiveConfig={report.id ? { module: "investigation_report", recordId: report.id, sectionKey: "findings" } : undefined}
          searchLaunchers={[
            { label: "Google", buildUrl: (t) => `https://www.google.com/search?q=${encodeURIComponent(t)}` },
            { label: "Case Law", buildUrl: (t) => `https://www.bailii.org/cgi-bin/find.cgi?query=${encodeURIComponent(t)}` },
          ]}
        />

        {/* Investigation Plan Builder (AI-Powered 5 W's) */}
        <div className="bg-card border-2 border-blue-500/40 rounded-xl p-5" style={{ background: "rgba(59,130,246,0.03)" }}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-blue-500" /> Investigation Plan Builder
            </h2>
            <Badge className="bg-blue-500/20 text-primary border-blue-500/30">
              <Brain className="w-3 h-3 mr-1" /> AI-Powered
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mb-4">
            💡 Paste your case summary below and the AI will generate an investigation plan based on the <strong>5 W's</strong> (Who, What, When, Where, Why/How).
          </p>
          <div className="mb-3">
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Case Summary</label>
            <Textarea
              rows={4}
              placeholder="Paste or type the case summary here. Include as much detail as possible about the incident..."
              value={planSummary}
              onChange={e => setPlanSummary(e.target.value)}
            />
          </div>
          <Button
            onClick={() => generatePlanMut.mutate({ caseSummary: planSummary })}
            disabled={generatePlanMut.isPending || !planSummary.trim()}
            className="bg-blue-600 hover:bg-blue-700 text-foreground"
          >
            {generatePlanMut.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : (
              <Wand2 className="w-4 h-4 mr-2" />
            )}
            Generate Investigation Plan
          </Button>

          {showPlan && planResult && (
            <div className="mt-5">
              <div className="bg-muted/30 border border-border rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-400" /> Generated Investigation Plan
                  </h3>
                </div>
                <pre className="text-sm text-foreground whitespace-pre-wrap leading-relaxed font-sans">{planResult}</pre>
              </div>
              <div className="flex gap-3 mt-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => { navigator.clipboard.writeText(planResult); toast.success("Copied to clipboard"); }}
                >
                  <Copy className="w-3 h-3 mr-1" /> Copy Plan
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    handleFieldChange("basisOfInvestigation", (report.basisOfInvestigation || "") + "\n\n" + planResult);
                    toast.success("Plan added to Basis of Investigation");
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-foreground"
                >
                  <Plus className="w-3 h-3 mr-1" /> Add to Notes
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom save */}
        <div className="flex justify-end pt-2 pb-6">
          <Button
            onClick={() => handleSave(false)}
            disabled={isSaving}
            className="bg-blue-600 hover:bg-blue-700 text-foreground px-8"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
            Save Report
          </Button>
        </div>
      </div>
    </div>
  );
}
