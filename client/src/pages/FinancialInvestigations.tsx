import { useState, useMemo, useEffect } from "react";
import { useRegions } from "@/hooks/useRegions";
import PublicApiPanel, { KvTable, ResultCards } from "@/components/PublicApiPanel";
import { useLocation } from "wouter";
import { CsvImportModal } from "@/components/CsvImportModal";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import {
  Search, Plus, Loader2, X, AlertTriangle, CheckCircle, Clock, Calendar,
  Shield, FileText, Users, Globe, BookOpen, Sparkles, ChevronDown,
  ChevronUp, ExternalLink, Eye, Trash2, RefreshCw, Filter, BarChart2,
  Flag, Scale, Building2, Zap, Upload, ClipboardList, Database, Activity, Download
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";
import { InfoTooltip, type TooltipDescriptor } from "@/components/InfoTooltip";

const FIN_INV_TOOLTIPS: Record<string, TooltipDescriptor> = {
  dd: {
    title: "Due Diligence",
    summary: "Manage financial due diligence reports with risk scoring, MLRO review, and regulatory compliance tracking.",
    details: "Create and manage due diligence reports for individuals and entities. Each report captures risk assessment, source of funds verification, PEP status, sanctions screening results, and MLRO sign-off. Supports AI-generated risk narratives, CSV import, and scheduled periodic reviews.",
  },
  pep: {
    title: "PEP Screening",
    summary: "Screen individuals against Politically Exposed Persons databases with match scoring and false-positive management.",
    details: "Submit names for automated PEP screening across global databases. Results include match confidence scores, position details, jurisdiction, and relationship proximity (direct PEP, family member, close associate). Manage confirmed matches, false positives, and under-review cases with full audit trail.",
  },
  sanc: {
    title: "Sanctions",
    summary: "Real-time sanctions list screening against OFAC, EU, UN, OFSI, and other global designations.",
    details: "Screen entities against major sanctions lists with fuzzy matching and alias detection. View designation details, list source, effective dates, and associated programmes. Supports batch screening, scheduled re-screening, and integration with due diligence workflows.",
  },
  reg: {
    title: "Regulatory Frameworks",
    summary: "Track compliance with financial crime regulatory frameworks including AML directives and FATF recommendations.",
    details: "Map your organisation\u2019s compliance posture against key regulatory frameworks (5AMLD/6AMLD, FATF 40 Recommendations, BSA/AML, JMLSG Guidance). Track implementation status per requirement, assign owners, attach evidence, and monitor gaps. Generates compliance readiness reports for regulators.",
  },
  peplist: {
    title: "PEP List",
    summary: "Maintain an internal PEP database with categorisation, risk levels, and monitoring status.",
    details: "Build and manage your organisation\u2019s internal PEP register. Categorise by position type (head of state, senior official, judicial, military), jurisdiction, and risk tier. Track monitoring frequency, last review date, and associated due diligence reports.",
  },
  audit: {
    title: "Audit Trail",
    summary: "Complete audit log of all financial investigation activities for regulatory compliance and internal review.",
    details: "Immutable record of all actions taken within the Financial Investigations module — report creation, status changes, screening requests, MLRO decisions, and data exports. Filterable by date range, user, action type, and entity. Supports export for regulatory examinations.",
  },
  osint: {
    title: "OSINT Sources",
    summary: "Directory of open-source intelligence resources for financial crime investigations.",
    details: "Curated collection of OSINT tools and databases relevant to financial investigations — corporate registries, beneficial ownership databases, court records, property registers, sanctions lists, and adverse media sources. Each source includes direct links, coverage notes, and usage guidance.",
  },
};

// ─── Colour helpers ──────────────────────────────────────────────────────────
const RISK_COLORS: Record<string, string> = {
  low:      "bg-green-900/40 text-green-300 border-green-700",
  medium:   "bg-yellow-900/40 text-yellow-300 border-yellow-700",
  high:     "bg-orange-900/40 text-orange-300 border-orange-700",
  critical: "bg-red-900/40 text-red-300 border-red-700",
};
const STATUS_COLORS: Record<string, string> = {
  draft:       "bg-muted text-foreground",
  in_progress: "bg-blue-900/40 text-primary",
  completed:   "bg-green-900/40 text-green-300",
  flagged:     "bg-red-900/40 text-red-300",
  archived:    "bg-card text-muted-foreground",
};
const IMPL_COLORS: Record<string, string> = {
  not_started:  "bg-muted text-muted-foreground",
  in_progress:  "bg-blue-900/40 text-primary",
  implemented:  "bg-green-900/40 text-green-300",
  needs_review: "bg-orange-900/40 text-orange-300",
};
const PRIORITY_COLORS: Record<string, string> = {
  critical: "text-red-400",
  high:     "text-orange-400",
  medium:   "text-yellow-400",
  low:      "text-green-400",
};
const SCREENING_STATUS_COLORS: Record<string, string> = {
  pending:          "bg-yellow-900/40 text-yellow-300",
  confirmed_match:  "bg-red-900/40 text-red-300",
  false_positive:   "bg-green-900/40 text-green-300",
  under_review:     "bg-blue-900/40 text-primary",
};

const TABS = [
  { id: "dd",      label: "Due Diligence",         icon: FileText },
  { id: "pep",     label: "PEP Screening",         icon: Users },
  { id: "sanc",    label: "Sanctions",             icon: Shield },
  { id: "reg",     label: "Regulatory Frameworks", icon: Scale },
  { id: "peplist", label: "PEP List",              icon: Flag },
  { id: "audit",   label: "Audit Trail",           icon: ClipboardList },
  { id: "osint",   label: "OSINT Sources",          icon: Globe },
];

// ─── Due Diligence Tab ───────────────────────────────────────────────────────
function DueDiligenceTab({ autoMlroPending = false }: { autoMlroPending?: boolean }) {
  const { regions: REGIONS } = useRegions();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [riskFilter, setRiskFilter] = useState("");
  const [mlroPendingOnly, setMlroPendingOnly] = useState(autoMlroPending);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [showNarrative, setShowNarrative] = useState(false);
  const [screeningResult, setScreeningResult] = useState<any>(null);
  const [editingReviewDate, setEditingReviewDate] = useState(false);
  const [reviewDateInput, setReviewDateInput] = useState("");
  const [regulationInput, setRegulationInput] = useState("");
  const [translation, setTranslation] = useState("");
  const [showMlroPanel, setShowMlroPanel] = useState(false);
  const [mlroDecision, setMlroDecision] = useState<"approved" | "escalated" | "rejected">("approved");
  const [mlroNotes, setMlroNotes] = useState("");
  const [mlroEscalateTo, setMlroEscalateTo] = useState("");
  const [showSanctionsDrill, setShowSanctionsDrill] = useState(false);

  const [form, setForm] = useState({
    report_ref: "", subject_name: "", subject_type: "individual" as any,
    subject_nationality: "", subject_dob: "", subject_id_number: "",
    report_type: "standard" as any, gdpr_consent: false,
    data_retention_region: "EU", assigned_to: "", summary: "", review_date: "",
  });

  const utils = trpc.useUtils();
  const reportsQ = trpc.finInvestigations.listReports.useQuery({ search: search || undefined, status: statusFilter || undefined, riskRating: riskFilter || undefined });
  const reportQ = trpc.finInvestigations.getReport.useQuery({ reportId: selectedId! }, { staleTime: STALE_STANDARD, enabled: !!selectedId });
  const statsQ = trpc.finInvestigations.getDashboardStats.useQuery(undefined, { staleTime: STALE_STANDARD });

  const createMut = trpc.finInvestigations.createReport.useMutation({
    onSuccess: () => { utils.finInvestigations.listReports.invalidate(); utils.finInvestigations.getDashboardStats.invalidate(); setShowNew(false); setForm({ report_ref: "", subject_name: "", subject_type: "individual", subject_nationality: "", subject_dob: "", subject_id_number: "", report_type: "standard", gdpr_consent: false, data_retention_region: "EU", assigned_to: "", summary: "", review_date: "" }); }
  });
  const screenMut = trpc.finInvestigations.runScreening.useMutation({
    onSuccess: (data) => { setScreeningResult(data); utils.finInvestigations.getReport.invalidate(); utils.finInvestigations.listReports.invalidate(); utils.finInvestigations.getDashboardStats.invalidate(); }
  });
  const narrativeMut = trpc.finInvestigations.generateNarrative.useMutation({
    onSuccess: () => { utils.finInvestigations.getReport.invalidate(); setShowNarrative(true); }
  });
  const updateScreenMut = trpc.finInvestigations.updateScreeningResult.useMutation({
    onSuccess: () => utils.finInvestigations.getReport.invalidate()
  });
  const deleteMut = trpc.finInvestigations.deleteReport.useMutation({
    onSuccess: () => { utils.finInvestigations.listReports.invalidate(); utils.finInvestigations.getDashboardStats.invalidate(); setSelectedId(null); }
  });
  const updateReviewDateMut = trpc.finInvestigations.updateReport.useMutation({
    onSuccess: () => { utils.finInvestigations.getReport.invalidate(); setEditingReviewDate(false); }
  });
  const mlroMut = trpc.finInvestigations.mlroSignOff.useMutation({
    onSuccess: () => { utils.finInvestigations.getReport.invalidate(); utils.finInvestigations.listReports.invalidate(); setShowMlroPanel(false); setMlroNotes(""); setMlroEscalateTo(""); }
  });
  const sanctionsDrillQ = trpc.finInvestigations.getSanctionsHitDetails.useQuery(
    { reportId: selectedId! }, { staleTime: STALE_STANDARD, enabled: !!selectedId && showSanctionsDrill });

  const allReports = (reportsQ.data as any[]) || [];
  const reports = mlroPendingOnly
    ? allReports.filter((r: any) => !r.mlro_status || r.mlro_status === 'pending')
    : allReports;
  const stats = statsQ.data as any;
  const report = reportQ.data;

  return (
    <div className="flex h-full">
      {/* Left: Report List */}
      <div className="w-80 flex-shrink-0 border-r border-white/10 flex flex-col bg-background">
        {/* Stats bar */}
        {stats && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 border-b border-white/10">
            <div className="bg-white/5 rounded p-2 text-center">
              <div className="text-foreground text-lg font-bold">{stats.total_reports ?? 0}</div>
              <div className="text-muted-foreground text-xs">Total Reports</div>
            </div>
            <div className="bg-red-950/30 rounded p-2 text-center">
              <div className="text-red-400 text-lg font-bold">{(stats.critical_risk ?? 0) + (stats.high_risk ?? 0)}</div>
              <div className="text-muted-foreground text-xs">High/Critical</div>
            </div>
            <div className="bg-orange-950/20 rounded p-2 text-center">
              <div className="text-orange-400 text-lg font-bold">{stats.pep_matches ?? 0}</div>
              <div className="text-muted-foreground text-xs">PEP Matches</div>
            </div>
            <div className="bg-red-950/20 rounded p-2 text-center">
              <div className="text-red-400 text-lg font-bold">{stats.sanctions_matches ?? 0}</div>
              <div className="text-muted-foreground text-xs">Sanctions Hits</div>
            </div>
          </div>
        )}

        {/* Search + filters */}
        <div className="p-3 border-b border-white/10 space-y-2">
          <div className="flex items-center gap-2">
            <div className="flex-1 flex items-center gap-2 bg-white/5 border border-white/10 rounded px-2 py-1">
              <Search size={12} className="text-muted-foreground" />
              <input className="flex-1 bg-transparent text-foreground text-xs placeholder-gray-500 outline-none" placeholder="Search reports..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <Button size="sm" variant="ghost" className="text-primary h-7 px-2" onClick={() => setShowNew(true)}><Plus size={14} /></Button>
          </div>
          <div className="flex gap-1">
            <select className="flex-1 bg-white/5 border border-white/10 rounded px-2 py-1 text-foreground text-xs" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="">All Status</option>
              <option value="draft">Draft</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="flagged">Flagged</option>
            </select>
            <select className="flex-1 bg-white/5 border border-white/10 rounded px-2 py-1 text-foreground text-xs" value={riskFilter} onChange={e => setRiskFilter(e.target.value)}>
              <option value="">All Risk</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
          <button
            onClick={() => setMlroPendingOnly(v => !v)}
            className={`w-full text-xs py-1 rounded border transition-colors ${
              mlroPendingOnly
                ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 font-semibold'
                : 'bg-white/5 border-white/10 text-muted-foreground hover:text-amber-300'
            }`}
          >
            {mlroPendingOnly ? '✓ MLRO Pending Sign-off Only' : '⏳ Show MLRO Pending Sign-off'}
          </button>
        </div>

        {/* New report form */}
        {showNew && (
          <div className="p-3 border-b border-white/10 bg-blue-950/10 space-y-2">
            <p className="text-primary text-xs font-semibold">New Due Diligence Report</p>
            <input className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-foreground text-xs placeholder-gray-500" placeholder="Report Ref (e.g. DDR-2026-001)" value={form.report_ref} onChange={e => setForm(f => ({ ...f, report_ref: e.target.value }))} />
            <input className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-foreground text-xs placeholder-gray-500" placeholder="Subject Full Name" value={form.subject_name} onChange={e => setForm(f => ({ ...f, subject_name: e.target.value }))} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
              <select className="bg-white/5 border border-white/10 rounded px-2 py-1 text-foreground text-xs" value={form.subject_type} onChange={e => setForm(f => ({ ...f, subject_type: e.target.value }))}>
                <option value="individual">Individual</option>
                <option value="entity">Entity</option>
                <option value="organisation">Organisation</option>
              </select>
              <select className="bg-white/5 border border-white/10 rounded px-2 py-1 text-foreground text-xs" value={form.report_type} onChange={e => setForm(f => ({ ...f, report_type: e.target.value }))}>
                <option value="standard">Standard DD</option>
                <option value="enhanced">Enhanced DD</option>
                <option value="simplified">Simplified DD</option>
                <option value="adverse_media">Adverse Media</option>
              </select>
            </div>
            <input className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-foreground text-xs placeholder-gray-500" placeholder="Nationality / Country" value={form.subject_nationality} onChange={e => setForm(f => ({ ...f, subject_nationality: e.target.value }))} />
            <input className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-foreground text-xs placeholder-gray-500" placeholder="Date of Birth (DD/MM/YYYY)" value={form.subject_dob} onChange={e => setForm(f => ({ ...f, subject_dob: e.target.value }))} />
            <div className="flex items-center gap-2">
              <label className="text-muted-foreground text-xs">Data Retention Region:</label>
              <select className="flex-1 bg-white/5 border border-white/10 rounded px-2 py-1 text-foreground text-xs" value={form.data_retention_region} onChange={e => setForm(f => ({ ...f, data_retention_region: e.target.value }))}>
                <option value="EU">EU (GDPR)</option>
                <option value="UK">UK (UK GDPR)</option>
                <option value="US">US</option>
                {REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
                <option value="Global">Global</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-muted-foreground text-xs">Next Review Date:</label>
              <input type="date" className="flex-1 bg-white/5 border border-white/10 rounded px-2 py-1 text-foreground text-xs" value={form.review_date} onChange={e => setForm(f => ({ ...f, review_date: e.target.value }))} />
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setForm(f => ({ ...f, gdpr_consent: !f.gdpr_consent }))}
                className={`w-8 h-4 rounded-full transition-colors ${form.gdpr_consent ? "bg-green-600" : "bg-muted"}`}>
                <div className={`w-3 h-3 rounded-full bg-white mx-0.5 transition-transform ${form.gdpr_consent ? "translate-x-4" : ""}`} />
              </button>
              <span className="text-muted-foreground text-xs">GDPR Consent Obtained</span>
            </div>
            <div className="flex gap-2">
              <Button size="sm" className="flex-1 h-7 text-xs bg-blue-600 hover:bg-blue-700" disabled={!form.report_ref || !form.subject_name || createMut.isPending}
                onClick={() => createMut.mutate({ ...form, subject_nationality: form.subject_nationality || undefined, subject_dob: form.subject_dob || undefined, assigned_to: form.assigned_to || undefined, summary: form.summary || undefined, data_retention_region: form.data_retention_region || undefined })}>
                {createMut.isPending ? <Loader2 size={12} className="animate-spin" /> : "Create Report"}
              </Button>
              <Button size="sm" variant="ghost" className="h-7 text-xs text-muted-foreground" onClick={() => setShowNew(false)}><X size={12} /></Button>
            </div>
          </div>
        )}

        {/* Report list */}
        <div className="flex-1 overflow-y-auto">
          {reportsQ.isLoading ? <div className="p-4 text-center text-muted-foreground text-xs"><Loader2 size={14} className="animate-spin mx-auto" /></div>
            : reports.length === 0 ? <div className="p-4 text-center text-muted-foreground text-xs">No reports yet.<br />Create your first due diligence report.</div>
            : reports.map((r: any) => (
              <button key={r.id} onClick={() => { setSelectedId(r.id); setScreeningResult(null); setShowNarrative(false); }}
                className={`w-full text-left p-3 border-b border-white/5 hover:bg-white/5 transition-colors ${selectedId === r.id ? "bg-blue-950/20 border-l-2 border-l-blue-500" : ""}`}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-primary text-xs font-mono">{r.report_ref}</span>
                  <span className={`text-xs px-1.5 py-0.5 rounded border ${RISK_COLORS[r.risk_rating] ?? ""}`}>{r.risk_rating?.toUpperCase()}</span>
                </div>
                <p className="text-foreground text-xs font-medium truncate">{r.subject_name}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS_COLORS[r.status] ?? ""}`}>{r.status?.replace("_", " ")}</span>
                  {r.pep_match ? <span className="text-xs text-orange-400">⚠ PEP</span> : null}
                  {r.sanctions_match ? <span className="text-xs text-red-400">⛔ Sanctions</span> : null}
                </div>
                <div className="mt-1 flex items-center gap-1">
                  <div className="flex-1 bg-white/10 rounded-full h-1">
                    <div className="h-1 rounded-full" style={{ width: `${r.risk_score}%`, background: r.risk_score >= 70 ? "#ef4444" : r.risk_score >= 45 ? "#f97316" : r.risk_score >= 20 ? "#eab308" : "#22c55e" }} />
                  </div>
                  <span className="text-muted-foreground text-xs">{r.risk_score}</span>
                </div>
              </button>
            ))}
        </div>
      </div>

      {/* Right: Report Detail */}
      <div className="flex-1 overflow-y-auto p-6">
        {!selectedId ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <FileText size={40} className="text-primary mx-auto mb-4" />
              <h3 className="text-foreground font-semibold text-lg mb-2">Due Diligence Reports</h3>
              <p className="text-muted-foreground text-sm max-w-md">Create and manage due diligence reports with automated PEP & sanctions screening, AI-generated narratives, and risk scoring.</p>
              <Button className="mt-4 bg-blue-600 hover:bg-blue-700" onClick={() => setShowNew(true)}><Plus size={16} className="mr-2" />New Report</Button>
            </div>
          </div>
        ) : reportQ.isLoading ? (
          <div className="flex items-center justify-center h-full"><Loader2 className="animate-spin text-primary" size={24} /></div>
        ) : report ? (
          <div className="max-w-4xl space-y-6">
            {/* Header */}
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <span className="text-primary font-mono text-sm">{report.report.report_ref}</span>
                  <span className={`text-xs px-2 py-0.5 rounded border ${RISK_COLORS[report.report.risk_rating] ?? ""}`}>{report.report.risk_rating?.toUpperCase()} RISK</span>
                  <span className={`text-xs px-2 py-0.5 rounded ${STATUS_COLORS[report.report.status] ?? ""}`}>{report.report.status?.replace("_", " ").toUpperCase()}</span>
                </div>
                <h2 className="text-foreground text-2xl font-bold">{report.report.subject_name}</h2>
                <p className="text-muted-foreground text-sm mt-1">{report.report.subject_type} · {report.report.report_type?.replace("_", " ")} due diligence · {report.report.subject_nationality ?? "Unknown nationality"}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" className="text-red-400 h-8" onClick={() => { if (confirm("Delete this report?")) deleteMut.mutate({ reportId: selectedId }); }}>
                  <Trash2 size={14} />
                </Button>
              </div>
            </div>

            {/* Risk Score Bar */}
            <div className="bg-white/5 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-foreground text-sm font-semibold">Risk Score</span>
                <span className="text-foreground text-2xl font-bold">{report.report.risk_score}<span className="text-muted-foreground text-sm">/100</span></span>
              </div>
              <div className="w-full bg-white/10 rounded-full h-3">
                <div className="h-3 rounded-full transition-all" style={{ width: `${report.report.risk_score}%`, background: report.report.risk_score >= 70 ? "#ef4444" : report.report.risk_score >= 45 ? "#f97316" : report.report.risk_score >= 20 ? "#eab308" : "#22c55e" }} />
              </div>
              <div className="flex gap-4 mt-3 text-xs">
                <span className={`flex items-center gap-1 ${report.report.pep_match ? "text-orange-400" : "text-muted-foreground"}`}>
                  {report.report.pep_match ? "⚠" : "✓"} PEP {report.report.pep_match ? "MATCH" : "Clear"}
                </span>
                <span className={`flex items-center gap-1 ${report.report.sanctions_match ? "text-red-400" : "text-muted-foreground"}`}>
                  {report.report.sanctions_match ? "⛔" : "✓"} Sanctions {report.report.sanctions_match ? "MATCH" : "Clear"}
                </span>
                <span className={`flex items-center gap-1 ${report.report.gdpr_consent ? "text-green-400" : "text-yellow-400"}`}>
                  {report.report.gdpr_consent ? "✓" : "⚠"} GDPR {report.report.gdpr_consent ? "Consent" : "No Consent"}
                </span>
                <span className="text-muted-foreground">Region: {report.report.data_retention_region ?? "EU"}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 flex-wrap">
              <Button className="bg-purple-700 hover:bg-purple-600"
                disabled={screenMut.isPending}
                onClick={() => screenMut.mutate({ reportId: selectedId, subjectName: report.report.subject_name, subjectNationality: report.report.subject_nationality, subjectDob: report.report.subject_dob, subjectType: report.report.subject_type, reportType: report.report.report_type })}>
                {screenMut.isPending ? <><Loader2 size={14} className="animate-spin mr-2" />Screening...</> : <><Shield size={14} className="mr-2" />Run PEP & Sanctions Screening</>}
              </Button>
              <Button className="bg-blue-700 hover:bg-blue-600"
                disabled={narrativeMut.isPending}
                onClick={() => narrativeMut.mutate({ reportId: selectedId })}>
                {narrativeMut.isPending ? <><Loader2 size={14} className="animate-spin mr-2" />Generating...</> : <><Sparkles size={14} className="mr-2" />Generate AI Narrative</>}
              </Button>
              <Button variant="outline" className="border-green-700/50 text-green-400 hover:bg-green-950/20"
                onClick={() => window.open(`/api/dd-report/${selectedId}/pdf`, "_blank")}>
                <FileText size={14} className="mr-2" />Download PDF
              </Button>
              <Button variant="outline" className="border-yellow-700/50 text-yellow-400 hover:bg-yellow-950/20"
                onClick={() => { setReviewDateInput(report.report.review_date ?? ""); setEditingReviewDate(true); }}>
                <Calendar size={14} className="mr-2" />Edit Review Date
              </Button>
              <Button variant="outline" className="border-cyan-700/50 text-cyan-400 hover:bg-cyan-950/20"
                onClick={() => setShowMlroPanel(p => !p)}>
                <ClipboardList size={14} className="mr-2" />MLRO Sign-off
              </Button>
              {(screeningResult?.sanctionsHits?.length > 0 || report.report.sanctions_match) && (
                <Button variant="outline" className="border-red-700/50 text-red-400 hover:bg-red-950/20"
                  onClick={() => setShowSanctionsDrill(p => !p)}>
                  <Scale size={14} className="mr-2" />Sanctions Drill-down
                </Button>
              )}
            </div>

            {/* Edit Review Date inline panel */}
            {editingReviewDate && (
              <div className="bg-yellow-950/20 border border-yellow-800/40 rounded-lg p-4 flex items-center gap-4">
                <Calendar size={16} className="text-yellow-400 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-yellow-300 text-sm font-semibold mb-1">Set Next Review Date</p>
                  <input type="date" className="bg-white/5 border border-white/10 rounded px-3 py-1.5 text-foreground text-sm w-full" value={reviewDateInput} onChange={e => setReviewDateInput(e.target.value)} />
                </div>
                <div className="flex gap-2">
                  <Button size="sm" className="bg-yellow-700 hover:bg-yellow-600 text-foreground"
                    disabled={updateReviewDateMut.isPending}
                    onClick={() => updateReviewDateMut.mutate({ reportId: selectedId!, review_date: reviewDateInput || undefined })}>
                    {updateReviewDateMut.isPending ? <Loader2 size={12} className="animate-spin" /> : "Save"}
                  </Button>
                  <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => setEditingReviewDate(false)}>Cancel</Button>
                </div>
              </div>
            )}

            {/* MLRO Sign-off Panel */}
            {showMlroPanel && (
              <div className="bg-cyan-950/20 border border-cyan-800/40 rounded-lg p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <ClipboardList size={16} className="text-cyan-400" />
                  <h3 className="text-cyan-300 font-semibold text-sm">MLRO Sign-off Decision</h3>
                  {report.report.mlro_status && report.report.mlro_status !== 'pending' && (
                    <span className={`ml-auto text-xs px-2 py-0.5 rounded-full font-semibold ${
                      report.report.mlro_status === 'approved' ? 'bg-green-900/50 text-green-300' :
                      report.report.mlro_status === 'escalated' ? 'bg-orange-900/50 text-orange-300' :
                      'bg-red-900/50 text-red-300'
                    }`}>
                      {report.report.mlro_status.toUpperCase()} by {report.report.mlro_decision_by}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(['approved', 'escalated', 'rejected'] as const).map(d => (
                    <button key={d} onClick={() => setMlroDecision(d)}
                      className={`py-2 rounded text-xs font-semibold border transition-colors ${
                        mlroDecision === d
                          ? d === 'approved' ? 'bg-green-700 border-green-600 text-foreground'
                            : d === 'escalated' ? 'bg-orange-700 border-orange-600 text-foreground'
                            : 'bg-red-700 border-red-600 text-foreground'
                          : 'bg-white/5 border-white/10 text-muted-foreground hover:bg-white/10'
                      }`}>
                      {d === 'approved' ? '✓ Approve' : d === 'escalated' ? '↑ Escalate' : '✗ Reject'}
                    </button>
                  ))}
                </div>
                {mlroDecision === 'escalated' && (
                  <input className="w-full bg-white/5 border border-white/10 rounded px-3 py-1.5 text-foreground text-xs placeholder-gray-500"
                    placeholder="Escalate to (name / role)" value={mlroEscalateTo} onChange={e => setMlroEscalateTo(e.target.value)} />
                )}
                <textarea className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-foreground text-xs placeholder-gray-500 resize-none"
                  rows={2} placeholder="MLRO notes (rationale, conditions, instructions)..."
                  value={mlroNotes} onChange={e => setMlroNotes(e.target.value)} />
                <div className="flex gap-2">
                  <Button size="sm" className={`${
                    mlroDecision === 'approved' ? 'bg-green-700 hover:bg-green-600' :
                    mlroDecision === 'escalated' ? 'bg-orange-700 hover:bg-orange-600' :
                    'bg-red-700 hover:bg-red-600'
                  } text-foreground`}
                    disabled={mlroMut.isPending}
                    onClick={() => mlroMut.mutate({ reportId: selectedId!, decision: mlroDecision, notes: mlroNotes || undefined, escalatedTo: mlroEscalateTo || undefined })}>
                    {mlroMut.isPending ? <Loader2 size={12} className="animate-spin" /> : `Confirm ${mlroDecision.charAt(0).toUpperCase() + mlroDecision.slice(1)}`}
                  </Button>
                  <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => setShowMlroPanel(false)}>Cancel</Button>
                </div>
              </div>
            )}

            {/* Sanctions Drill-down Panel */}
            {showSanctionsDrill && (
              <div className="bg-red-950/20 border border-red-800/40 rounded-lg p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Scale size={16} className="text-red-400" />
                  <h3 className="text-red-300 font-semibold text-sm">Sanctions Hit Drill-down</h3>
                  <Button size="sm" variant="ghost" className="ml-auto text-muted-foreground h-6 px-2" onClick={() => setShowSanctionsDrill(false)}>✕</Button>
                </div>
                {sanctionsDrillQ.isLoading ? (
                  <div className="flex items-center gap-2 text-muted-foreground text-xs"><Loader2 size={12} className="animate-spin" />Loading sanctions details...</div>
                ) : (
                  <>
                    {(sanctionsDrillQ.data?.matchedEntries as any[] || []).length === 0 ? (
                      <p className="text-muted-foreground text-xs">No exact sanctions list matches found for this subject. Review screening results above for fuzzy matches.</p>
                    ) : (
                      <div className="space-y-2">
                        {(sanctionsDrillQ.data?.matchedEntries as any[] || []).map((e: any, i: number) => (
                          <div key={i} className="bg-red-950/30 rounded p-3 text-xs space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-foreground font-semibold">{e.full_name}</span>
                              <span className="bg-red-800/60 text-red-200 px-2 py-0.5 rounded-full text-xs font-semibold">{e.matched_list || e.list_source}</span>
                              {e.list_name && <span className="text-muted-foreground">{e.list_name}</span>}
                            </div>
                            {e.aliases && <p className="text-muted-foreground">Aliases: {e.aliases}</p>}
                            {e.nationality && <p className="text-muted-foreground">Nationality: {e.nationality}</p>}
                            {e.date_of_birth && <p className="text-muted-foreground">DOB: {e.date_of_birth}</p>}
                            {e.reason && <p className="text-orange-300">Reason: {e.reason}</p>}
                            {e.listed_on && <p className="text-muted-foreground">Listed: {new Date(e.listed_on).toLocaleDateString()}</p>}
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Screening Results */}
            {screeningResult && (
              <div className={`rounded-lg p-4 border ${screeningResult.totalHits > 0 ? "bg-red-950/20 border-red-900/40" : "bg-green-950/20 border-green-900/40"}`}>
                <div className="flex items-center gap-2 mb-3">
                  {screeningResult.totalHits > 0 ? <AlertTriangle size={16} className="text-red-400" /> : <CheckCircle size={16} className="text-green-400" />}
                  <span className={`font-semibold text-sm ${screeningResult.totalHits > 0 ? "text-red-300" : "text-green-300"}`}>
                    Screening Complete — {screeningResult.totalHits} hit{screeningResult.totalHits !== 1 ? "s" : ""} found
                  </span>
                  <span className="ml-auto text-xs text-muted-foreground">Risk Score: {screeningResult.riskScore}/100 · {screeningResult.riskRating?.toUpperCase()}</span>
                </div>
                {screeningResult.pepHits.length > 0 && (
                  <div className="mb-3">
                    <p className="text-orange-400 text-xs font-semibold mb-1">PEP Matches ({screeningResult.pepHits.length})</p>
                    {screeningResult.pepHits.map((h: any, i: number) => (
                      <div key={i} className="bg-orange-950/20 rounded p-2 mb-1 text-xs">
                        <span className="text-foreground font-medium">{h.name}</span>
                        <span className="text-muted-foreground ml-2">{h.score}% match · {h.matchType}</span>
                        {h.entity?.position && <span className="text-orange-300 ml-2">{h.entity.position}</span>}
                      </div>
                    ))}
                  </div>
                )}
                {screeningResult.sanctionsHits.length > 0 && (
                  <div>
                    <p className="text-red-400 text-xs font-semibold mb-1">Sanctions Matches ({screeningResult.sanctionsHits.length})</p>
                    {screeningResult.sanctionsHits.map((h: any, i: number) => (
                      <div key={i} className="bg-red-950/20 rounded p-2 mb-1 text-xs">
                        <span className="text-foreground font-medium">{h.name}</span>
                        <span className="text-muted-foreground ml-2">{h.score}% match · {h.matchType}</span>
                        {h.entity?.list_name && <span className="text-red-300 ml-2">List: {h.entity.list_name}</span>}
                      </div>
                    ))}
                  </div>
                )}
                {screeningResult.highRiskCountry && (
                  <div className="mt-2 text-xs text-orange-300 flex items-center gap-1"><Globe size={10} /> High-risk country identified</div>
                )}
              </div>
            )}

            {/* Adverse Media */}
            {screeningResult?.adverseMedia && (screeningResult.adverseMedia as any[]).length > 0 && (
              <div className="bg-red-950/20 border border-red-800/30 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                  <AlertTriangle size={14} className="text-red-400" />
                  <h3 className="text-red-300 font-semibold text-sm">Adverse Media Hits ({(screeningResult.adverseMedia as any[]).length})</h3>
                </div>
                <div className="space-y-2">
                  {(screeningResult.adverseMedia as any[]).map((hit: any, i: number) => (
                    <div key={i} className="bg-white/5 rounded p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-xs px-2 py-0.5 rounded font-semibold ${
                          hit.severity === 'critical' ? 'bg-red-900/60 text-red-300' :
                          hit.severity === 'high'     ? 'bg-orange-900/60 text-orange-300' :
                          hit.severity === 'medium'   ? 'bg-yellow-900/60 text-yellow-300' :
                                                        'bg-muted text-foreground'
                        }`}>{hit.severity?.toUpperCase()}</span>
                        <span className="text-muted-foreground text-xs">{hit.category}</span>
                      </div>
                      <p className="text-foreground text-xs">{hit.summary}</p>
                      {hit.source && <p className="text-muted-foreground text-xs mt-1">Source: {hit.source}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Screening History */}
            {(report.screening_results as any[])?.length > 0 && (
              <div>
                <h3 className="text-foreground font-semibold text-sm mb-3">Screening History ({(report.screening_results as any[])?.length} results)</h3>
                <div className="space-y-2">
                  {(report.screening_results as any[])?.map((s: any) => (
                    <div key={s.id} className="bg-white/5 rounded-lg p-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className={`text-xs px-2 py-0.5 rounded font-semibold ${s.screen_type === "pep" ? "bg-orange-900/40 text-orange-300" : "bg-red-900/40 text-red-300"}`}>
                          {s.screen_type.toUpperCase()}
                        </span>
                        <div>
                          <p className="text-foreground text-xs font-medium">{s.match_name}</p>
                          <p className="text-muted-foreground text-xs">{s.match_score}% match · {s.match_type} · {s.matched_list ?? "Internal"}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs px-2 py-0.5 rounded ${SCREENING_STATUS_COLORS[s.status] ?? ""}`}>{s.status?.replace("_", " ")}</span>
                        {s.status === "pending" && (
                          <div className="flex gap-1">
                            <button className="text-xs text-red-400 hover:text-red-300 px-2 py-0.5 rounded bg-red-950/30" onClick={() => updateScreenMut.mutate({ resultId: s.id, status: "confirmed_match" })}>Confirm</button>
                            <button className="text-xs text-green-400 hover:text-green-300 px-2 py-0.5 rounded bg-green-950/30" onClick={() => updateScreenMut.mutate({ resultId: s.id, status: "false_positive" })}>False +</button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* AI Narrative */}
            {(report.report.ai_narrative || showNarrative) && (
              <div className="bg-white/5 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles size={14} className="text-primary" />
                  <h3 className="text-foreground font-semibold text-sm">AI Due Diligence Narrative</h3>
                </div>
                <pre className="text-foreground text-xs leading-relaxed whitespace-pre-wrap font-sans">{report.report.ai_narrative}</pre>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

// ─── PEP Screening Tab ───────────────────────────────────────────────────────
function PEPScreeningTab() {
  const [search, setSearch] = useState("");
  const [screenName, setScreenName] = useState("");
  const [screenResult, setScreenResult] = useState<any>(null);
  const [screening, setScreening] = useState(false);

  const [batchResult, setBatchResult] = useState<any>(null);
  const [batchRunning, setBatchRunning] = useState(false);

  const pepQ = trpc.finInvestigations.listPEPs.useQuery({ search: search || undefined, limit: 100 });
  const peps = (pepQ.data as any[]) || [];

  const { data: adverseAlerts } = trpc.finInvestigations.getAdverseMediaAlerts.useQuery({ limit: 20 }, { staleTime: STALE_STANDARD, refetchInterval: 60000 });
  const { data: tierUpgradeAlerts } = trpc.finInvestigations.getTierUpgradeAlerts.useQuery(undefined, { staleTime: STALE_STANDARD, refetchInterval: 120000 });

  const batchScreenMut = trpc.finInvestigations.batchScreenPEPs.useMutation({
    onSuccess: (result) => {
      setBatchResult(result);
      setBatchRunning(false);
    },
    onError: () => setBatchRunning(false),
  });

  const handleBatchScreen = () => {
    setBatchRunning(true);
    setBatchResult(null);
    batchScreenMut.mutate({ limit: 50 });
  };

  const handleQuickScreen = async () => {
    if (!screenName.trim()) return;
    setScreening(true);
    setScreenResult(null);
    try {
      // Quick screen: just show matching PEPs from the list
      const matches = peps.filter((p: any) => {
        const score = p.full_name.toLowerCase().includes(screenName.toLowerCase()) ||
          screenName.toLowerCase().includes(p.full_name.toLowerCase().split(" ")[0]);
        return score;
      });
      setScreenResult({ matches, name: screenName });
    } finally {
      setScreening(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* Quick Screen */}
      <div className="bg-white/5 rounded-xl p-5 border border-white/10">
        <div className="flex items-center gap-2 mb-4">
          <Shield size={16} className="text-purple-400" />
          <h3 className="text-foreground font-semibold">Quick PEP Screen</h3>
          <span className="text-muted-foreground text-xs ml-2">Instant name check against the PEP register</span>
        </div>
        <div className="flex gap-3">
          <input className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-foreground placeholder-gray-500 text-sm" placeholder="Enter full name to screen..." value={screenName} onChange={e => setScreenName(e.target.value)} onKeyDown={e => e.key === "Enter" && handleQuickScreen()} />
          <Button className="bg-purple-700 hover:bg-purple-600" onClick={handleQuickScreen} disabled={screening || !screenName.trim()}>
            {screening ? <Loader2 size={14} className="animate-spin" /> : <><Search size={14} className="mr-2" />Screen</>}
          </Button>
        </div>
        {screenResult && (
          <div className={`mt-4 rounded-lg p-4 ${screenResult.matches.length > 0 ? "bg-orange-950/20 border border-orange-900/40" : "bg-green-950/20 border border-green-900/40"}`}>
            <div className="flex items-center gap-2 mb-2">
              {screenResult.matches.length > 0 ? <AlertTriangle size={14} className="text-orange-400" /> : <CheckCircle size={14} className="text-green-400" />}
              <span className={`text-sm font-semibold ${screenResult.matches.length > 0 ? "text-orange-300" : "text-green-300"}`}>
                {screenResult.matches.length > 0 ? `${screenResult.matches.length} potential PEP match${screenResult.matches.length > 1 ? "es" : ""} found for "${screenResult.name}"` : `No PEP matches found for "${screenResult.name}"`}
              </span>
            </div>
            {screenResult.matches.map((p: any, i: number) => (
              <div key={i} className="bg-white/5 rounded p-2 mt-2 text-xs">
                <span className="text-foreground font-medium">{p.full_name}</span>
                <span className="text-muted-foreground ml-2">{p.position}</span>
                <span className={`ml-2 px-1.5 py-0.5 rounded ${RISK_COLORS[p.risk_level] ?? ""}`}>{p.risk_level?.toUpperCase()}</span>
                <span className="text-muted-foreground ml-2">{p.country} · {p.category?.replace("_", " ")}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Batch Screen Result Banner */}
      {batchResult && (
        <div className={`rounded-xl p-4 border flex items-center justify-between ${
          batchResult.errors > 0 ? 'bg-yellow-950/20 border-yellow-800/40' : 'bg-green-950/20 border-green-800/40'
        }`}>
          <div className="flex items-center gap-3">
            <CheckCircle size={16} className={batchResult.errors > 0 ? 'text-yellow-400' : 'text-green-400'} />
            <div>
              <p className={`text-sm font-semibold ${batchResult.errors > 0 ? 'text-yellow-300' : 'text-green-300'}`}>
                Batch Screening Complete
              </p>
              <p className="text-muted-foreground text-xs">
                {batchResult.screened} report{batchResult.screened !== 1 ? 's' : ''} screened
                {batchResult.skipped > 0 ? ` · ${batchResult.skipped} skipped` : ''}
                {batchResult.errors > 0 ? ` · ${batchResult.errors} error${batchResult.errors !== 1 ? 's' : ''}` : ''}
                {batchResult.screened === 0 ? ' — all reports already screened' : ''}
              </p>
            </div>
          </div>
          <button onClick={() => setBatchResult(null)} className="text-muted-foreground hover:text-foreground text-xs">✕</button>
        </div>
      )}

      {/* Adverse Media Alerts Panel */}
      {adverseAlerts && (adverseAlerts as any[]).length > 0 && (
        <div className="bg-red-950/20 border border-red-800/40 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle size={15} className="text-red-400" />
            <h3 className="text-red-300 font-semibold text-sm">Adverse Media Alerts ({(adverseAlerts as any[]).length})</h3>
            <span className="text-muted-foreground text-xs">Subjects with adverse media hits from recent screenings</span>
          </div>
          <div className="space-y-2">
            {(adverseAlerts as any[]).map((a: any) => (
              <div key={a.id} className="bg-white/5 rounded-lg p-3 flex items-center justify-between">
                <div>
                  <span className="text-foreground text-sm font-medium">{a.subject_name}</span>
                  <span className="text-muted-foreground text-xs ml-2">{a.subject_type}</span>
                  <p className="text-muted-foreground text-xs mt-0.5">{a.adverse_media_summary ?? 'Adverse media identified'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs px-2 py-0.5 rounded bg-red-900/50 text-red-300">{a.adverse_media_hits} hit{a.adverse_media_hits > 1 ? 's' : ''}</span>
                  <span className="text-muted-foreground text-xs">{a.screened_at ? new Date(a.screened_at).toLocaleDateString() : ''}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tier Upgrade Alerts Panel */}
      {tierUpgradeAlerts && (tierUpgradeAlerts as any[]).length > 0 && (
        <div className="bg-orange-950/20 border border-orange-800/40 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <Flag size={15} className="text-orange-400" />
            <h3 className="text-orange-300 font-semibold text-sm">PEP Tier Upgrade Alerts ({(tierUpgradeAlerts as any[]).length})</h3>
            <span className="text-muted-foreground text-xs">Subjects promoted to higher risk tier during automated re-screening</span>
          </div>
          <div className="space-y-2">
            {(tierUpgradeAlerts as any[]).map((a: any) => {
              const details = (() => { try { return JSON.parse(a.details ?? '{}'); } catch { return {}; } })();
              return (
                <div key={a.id} className="bg-white/5 rounded-lg p-3 flex items-center justify-between">
                  <div>
                    <span className="text-foreground text-sm font-medium">{a.full_name ?? 'Unknown Subject'}</span>
                    {a.position && <span className="text-muted-foreground text-xs ml-2">{a.position}</span>}
                    <p className="text-orange-300 text-xs mt-0.5 font-medium">
                      {details.previousRiskLevel?.toUpperCase() ?? '?'} → {details.newRiskLevel?.toUpperCase() ?? a.risk_level?.toUpperCase() ?? '?'}
                      {details.previousTier && details.newTier ? ` (Tier ${details.previousTier} → Tier ${details.newTier})` : ''}
                    </p>
                    {details.notes && <p className="text-muted-foreground text-xs mt-0.5 truncate max-w-md">{details.notes}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs px-2 py-0.5 rounded bg-orange-900/50 text-orange-300 font-semibold">TIER UPGRADE</span>
                    <span className="text-muted-foreground text-xs">{a.created_at ? new Date(a.created_at).toLocaleDateString() : ''}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PEP Register */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-foreground font-semibold">PEP Register ({peps.length})</h3>
          <div className="flex items-center gap-3">
            <Button size="sm" variant="outline"
              className="text-xs border-purple-500/40 text-purple-300 hover:bg-purple-950/40"
              onClick={handleBatchScreen} disabled={batchRunning}>
              {batchRunning ? <Loader2 size={12} className="animate-spin mr-1" /> : <Zap size={12} className="mr-1" />}
              Screen All Unscreened
            </Button>
            <PEPImportButton onRefresh={() => pepQ.refetch()} />
            <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-3 py-1.5">
              <Search size={12} className="text-muted-foreground" />
              <input className="bg-transparent text-foreground text-xs placeholder-gray-500 outline-none w-40" placeholder="Search PEPs..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
          </div>
        </div>
        {pepQ.isLoading ? <div className="text-center py-8"><Loader2 className="animate-spin text-primary mx-auto" size={20} /></div>
          : peps.length === 0 ? <div className="text-center py-8 text-muted-foreground text-sm">No PEP entries. Add entries via the PEP List tab.</div>
          : (
            <div className="grid gap-2">
              {peps.map((p: any) => (
                <div key={p.id} className="bg-white/5 rounded-lg p-3 flex items-center justify-between border border-white/5">
                  <div className="flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full ${p.risk_level === "critical" ? "bg-red-500" : p.risk_level === "high" ? "bg-orange-500" : p.risk_level === "medium" ? "bg-yellow-500" : "bg-green-500"}`} />
                    <div>
                      <p className="text-foreground text-sm font-medium">{p.full_name}</p>
                      <p className="text-muted-foreground text-xs">{p.position ?? "Unknown position"} · {p.country ?? "Unknown"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{p.category?.replace(/_/g, " ")}</span>
                    <span className={`text-xs px-2 py-0.5 rounded border ${RISK_COLORS[p.risk_level] ?? ""}`}>{p.risk_level?.toUpperCase()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
      </div>
    </div>
  );
}

// ─── Sanctions Tab ───────────────────────────────────────────────────────────
function SanctionsTab() {
  const [search, setSearch] = useState("");
  const [listFilter, setListFilter] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ list_name: "OFAC SDN", entry_ref: "", full_name: "", aliases: "", entity_type: "individual" as any, nationality: "", country: "", sanction_type: "", sanction_reason: "", listed_date: "", source: "" });

  const utils = trpc.useUtils();
  const sanctionsQ = trpc.finInvestigations.listSanctions.useQuery({ search: search || undefined, listName: listFilter || undefined, status: "active", limit: 200 });
  const createMut = trpc.finInvestigations.createSanction.useMutation({ onSuccess: () => { utils.finInvestigations.listSanctions.invalidate(); setShowAdd(false); } });
  const deleteMut = trpc.finInvestigations.deleteSanction.useMutation({ onSuccess: () => utils.finInvestigations.listSanctions.invalidate() });

  const sanctions = (sanctionsQ.data as any[]) || [];
  const lists = Array.from(new Set(sanctions.map((s: any) => s.list_name as string)));

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h3 className="text-foreground font-semibold">Sanctions Register</h3>
          <span className="text-muted-foreground text-xs">{sanctions.length} active entries</span>
        </div>
        <div className="flex gap-2">
          <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-3 py-1.5">
            <Search size={12} className="text-muted-foreground" />
            <input className="bg-transparent text-foreground text-xs placeholder-gray-500 outline-none w-32" placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-foreground text-xs" value={listFilter} onChange={e => setListFilter(e.target.value)}>
            <option value="">All Lists</option>
            {lists.map(l => <option key={l} value={l}>{l}</option>)}
          </select>
          <SanctionsImportButton onRefresh={() => sanctionsQ.refetch()} />
          <Button size="sm" className="bg-red-700 hover:bg-red-600" onClick={() => setShowAdd(v => !v)}><Plus size={14} className="mr-1" />Add Entry</Button>
        </div>
      </div>

      {showAdd && (
        <div className="bg-red-950/10 border border-red-900/30 rounded-xl p-4 grid grid-cols-3 gap-3">
          <select className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs" value={form.list_name} onChange={e => setForm(f => ({ ...f, list_name: e.target.value }))}>
            <option value="OFAC SDN">OFAC SDN</option>
            <option value="EU Consolidated">EU Consolidated</option>
            <option value="UK OFSI">UK OFSI</option>
            <option value="UN Sanctions">UN Sanctions</option>
            <option value="Internal">Internal</option>
          </select>
          <input className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs placeholder-gray-500" placeholder="Entry Ref" value={form.entry_ref} onChange={e => setForm(f => ({ ...f, entry_ref: e.target.value }))} />
          <input className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs placeholder-gray-500" placeholder="Full Name *" value={form.full_name} onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))} />
          <input className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs placeholder-gray-500" placeholder="Aliases (comma-separated)" value={form.aliases} onChange={e => setForm(f => ({ ...f, aliases: e.target.value }))} />
          <input className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs placeholder-gray-500" placeholder="Nationality" value={form.nationality} onChange={e => setForm(f => ({ ...f, nationality: e.target.value }))} />
          <input className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs placeholder-gray-500" placeholder="Country" value={form.country} onChange={e => setForm(f => ({ ...f, country: e.target.value }))} />
          <input className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs placeholder-gray-500" placeholder="Sanction Type" value={form.sanction_type} onChange={e => setForm(f => ({ ...f, sanction_type: e.target.value }))} />
          <input className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs placeholder-gray-500" placeholder="Listed Date" value={form.listed_date} onChange={e => setForm(f => ({ ...f, listed_date: e.target.value }))} />
          <input className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs placeholder-gray-500" placeholder="Source" value={form.source} onChange={e => setForm(f => ({ ...f, source: e.target.value }))} />
          <div className="col-span-3 flex gap-2">
            <Button size="sm" className="bg-red-700 hover:bg-red-600" disabled={!form.full_name || createMut.isPending} onClick={() => createMut.mutate({ ...form, entry_ref: form.entry_ref || undefined, aliases: form.aliases || undefined, nationality: form.nationality || undefined, country: form.country || undefined, sanction_type: form.sanction_type || undefined, listed_date: form.listed_date || undefined, source: form.source || undefined })}>
              {createMut.isPending ? <Loader2 size={12} className="animate-spin" /> : "Add to Sanctions List"}
            </Button>
            <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => setShowAdd(false)}><X size={12} /></Button>
          </div>
        </div>
      )}

      {sanctionsQ.isLoading ? <div className="text-center py-8"><Loader2 className="animate-spin text-primary mx-auto" size={20} /></div>
        : sanctions.length === 0 ? <div className="text-center py-8 text-muted-foreground text-sm">No sanctions entries. Add entries to build your internal sanctions register.</div>
        : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="text-left text-muted-foreground py-2 px-3 font-semibold">Name</th>
                  <th className="text-left text-muted-foreground py-2 px-3 font-semibold">List</th>
                  <th className="text-left text-muted-foreground py-2 px-3 font-semibold">Type</th>
                  <th className="text-left text-muted-foreground py-2 px-3 font-semibold">Country</th>
                  <th className="text-left text-muted-foreground py-2 px-3 font-semibold">Sanction Type</th>
                  <th className="text-left text-muted-foreground py-2 px-3 font-semibold">Listed</th>
                  <th className="text-left text-muted-foreground py-2 px-3 font-semibold"></th>
                </tr>
              </thead>
              <tbody>
                {sanctions.map((s: any) => (
                  <tr key={s.id} className="border-b border-white/5 hover:bg-white/5">
                    <td className="py-2 px-3">
                      <p className="text-foreground font-medium">{s.full_name}</p>
                      {s.aliases && <p className="text-muted-foreground text-xs">aka: {s.aliases}</p>}
                    </td>
                    <td className="py-2 px-3"><span className="bg-red-900/30 text-red-300 px-2 py-0.5 rounded text-xs">{s.list_name}</span></td>
                    <td className="py-2 px-3 text-muted-foreground">{s.entity_type}</td>
                    <td className="py-2 px-3 text-muted-foreground">{s.country ?? "—"}</td>
                    <td className="py-2 px-3 text-muted-foreground">{s.sanction_type ?? "—"}</td>
                    <td className="py-2 px-3 text-muted-foreground">{s.listed_date ?? "—"}</td>
                    <td className="py-2 px-3">
                      <button className="text-red-500 hover:text-red-400" onClick={() => { if (confirm("Remove this entry?")) deleteMut.mutate({ sanctionId: s.id }); }}><Trash2 size={12} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
    </div>
  );
}

// ─── Regulatory Frameworks Tab ────────────────────────────────────────────────
function RegulatoryFrameworksTab() {
  const [catFilter, setCatFilter] = useState("");
  const [jurFilter, setJurFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [translating, setTranslating] = useState(false);
  const [transInput, setTransInput] = useState("");
  const [transResult, setTransResult] = useState("");

  const utils = trpc.useUtils();
  const fwQ = trpc.finInvestigations.listRegFrameworks.useQuery({ category: catFilter || undefined, jurisdiction: jurFilter || undefined, status: statusFilter || undefined });
  const seedMut = trpc.finInvestigations.seedRegFrameworks.useMutation({ onSuccess: () => utils.finInvestigations.listRegFrameworks.invalidate() });
  const updateMut = trpc.finInvestigations.updateRegFramework.useMutation({ onSuccess: () => utils.finInvestigations.listRegFrameworks.invalidate() });
  const translateMut = trpc.finInvestigations.translateRegulation.useMutation({
    onSuccess: (data) => { setTransResult(data.translation); setTranslating(false); }
  });

  const frameworks = (fwQ.data as any[]) || [];
  const categories = Array.from(new Set(frameworks.map((f: any) => f.category as string)));
  const jurisdictions = Array.from(new Set(frameworks.map((f: any) => f.jurisdiction as string)));

  const stats = useMemo(() => ({
    total: frameworks.length,
    implemented: frameworks.filter((f: any) => f.implementation_status === "implemented").length,
    critical: frameworks.filter((f: any) => f.priority === "critical" && f.implementation_status !== "implemented").length,
  }), [frameworks]);

  return (
    <div className="p-6 space-y-5">
      {/* Stats + Seed */}
      <div className="flex items-center justify-between">
        <div className="flex gap-4">
          <div className="text-center">
            <div className="text-foreground text-xl font-bold">{stats.total}</div>
            <div className="text-muted-foreground text-xs">Requirements</div>
          </div>
          <div className="text-center">
            <div className="text-green-400 text-xl font-bold">{stats.implemented}</div>
            <div className="text-muted-foreground text-xs">Implemented</div>
          </div>
          <div className="text-center">
            <div className="text-red-400 text-xl font-bold">{stats.critical}</div>
            <div className="text-muted-foreground text-xs">Critical Gaps</div>
          </div>
          {stats.total > 0 && (
            <div className="flex items-center gap-2">
              <div className="w-32 bg-white/10 rounded-full h-2">
                <div className="h-2 rounded-full bg-green-500" style={{ width: `${Math.round((stats.implemented / stats.total) * 100)}%` }} />
              </div>
              <span className="text-muted-foreground text-xs">{Math.round((stats.implemented / stats.total) * 100)}%</span>
            </div>
          )}
        </div>
        {frameworks.length === 0 && (
          <Button className="bg-blue-700 hover:bg-blue-600" onClick={() => seedMut.mutate()} disabled={seedMut.isPending}>
            {seedMut.isPending ? <Loader2 size={14} className="animate-spin mr-2" /> : <BookOpen size={14} className="mr-2" />}
            Load Regulatory Frameworks
          </Button>
        )}
      </div>

      {/* AI Regulation Translator */}
      <div className="bg-purple-950/20 border border-purple-900/30 rounded-xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <Zap size={14} className="text-purple-400" />
          <h3 className="text-foreground font-semibold text-sm">AI Regulatory Translator</h3>
          <span className="text-muted-foreground text-xs">Translate any regulation into actionable, data-driven implementation steps</span>
        </div>
        <textarea className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-foreground text-xs placeholder-gray-500 resize-none mb-3" rows={3} placeholder="Paste a regulatory requirement, article, or rule here..." value={transInput} onChange={e => setTransInput(e.target.value)} />
        <Button className="bg-purple-700 hover:bg-purple-600" disabled={!transInput.trim() || translateMut.isPending}
          onClick={() => translateMut.mutate({ regulation: transInput })}>
          {translateMut.isPending ? <><Loader2 size={14} className="animate-spin mr-2" />Translating...</> : <><Sparkles size={14} className="mr-2" />Translate to Action Steps</>}
        </Button>
        {transResult && (
          <div className="mt-4 bg-white/5 rounded-lg p-4">
            <pre className="text-foreground text-xs leading-relaxed whitespace-pre-wrap font-sans">{transResult}</pre>
          </div>
        )}
      </div>

      {/* Filters */}
      {frameworks.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          <select className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-foreground text-xs" value={catFilter} onChange={e => setCatFilter(e.target.value)}>
            <option value="">All Categories</option>
            {categories.map(c => <option key={c} value={c}>{c?.toUpperCase()}</option>)}
          </select>
          <select className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-foreground text-xs" value={jurFilter} onChange={e => setJurFilter(e.target.value)}>
            <option value="">All Jurisdictions</option>
            {jurisdictions.map(j => <option key={j} value={j}>{j}</option>)}
          </select>
          <select className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-foreground text-xs" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="">All Status</option>
            <option value="not_started">Not Started</option>
            <option value="in_progress">In Progress</option>
            <option value="implemented">Implemented</option>
            <option value="needs_review">Needs Review</option>
          </select>
        </div>
      )}

      {/* Framework list */}
      {fwQ.isLoading ? <div className="text-center py-8"><Loader2 className="animate-spin text-primary mx-auto" size={20} /></div>
        : frameworks.length === 0 ? <div className="text-center py-8 text-muted-foreground text-sm">Click "Load Regulatory Frameworks" to seed the register with AML/KYC/PEP/Sanctions requirements.</div>
        : (
          <div className="space-y-2">
            {frameworks.map((fw: any) => (
              <div key={fw.id} className="bg-white/5 rounded-xl border border-white/5 overflow-hidden">
                <button className="w-full text-left p-4 flex items-start justify-between gap-3" onClick={() => setExpandedId(expandedId === fw.id ? null : fw.id)}>
                  <div className="flex items-start gap-3">
                    <span className={`text-xs font-bold mt-0.5 ${PRIORITY_COLORS[fw.priority] ?? ""}`}>●</span>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-foreground text-sm font-semibold">{fw.framework_name}</span>
                        <span className="text-muted-foreground text-xs">·</span>
                        <span className="text-muted-foreground text-xs">{fw.jurisdiction}</span>
                        <span className="bg-blue-900/30 text-primary text-xs px-1.5 py-0.5 rounded">{fw.category?.toUpperCase()}</span>
                      </div>
                      <p className="text-foreground text-xs leading-relaxed line-clamp-2">{fw.requirement}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-xs px-2 py-0.5 rounded ${IMPL_COLORS[fw.implementation_status] ?? ""}`}>{fw.implementation_status?.replace("_", " ")}</span>
                    {expandedId === fw.id ? <ChevronUp size={14} className="text-muted-foreground" /> : <ChevronDown size={14} className="text-muted-foreground" />}
                  </div>
                </button>
                {expandedId === fw.id && (
                  <div className="px-4 pb-4 border-t border-white/5 pt-3 space-y-3">
                    <p className="text-foreground text-xs leading-relaxed">{fw.requirement}</p>
                    <div className="flex gap-3 flex-wrap">
                      <div>
                        <label className="text-muted-foreground text-xs block mb-1">Status</label>
                        <select className="bg-white/5 border border-white/10 rounded px-2 py-1 text-foreground text-xs"
                          value={fw.implementation_status}
                          onChange={e => updateMut.mutate({ frameworkId: fw.id, implementation_status: e.target.value })}>
                          <option value="not_started">Not Started</option>
                          <option value="in_progress">In Progress</option>
                          <option value="implemented">Implemented</option>
                          <option value="needs_review">Needs Review</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-muted-foreground text-xs block mb-1">Owner</label>
                        <input className="bg-white/5 border border-white/10 rounded px-2 py-1 text-foreground text-xs w-32 placeholder-gray-600" placeholder="Assign owner..." defaultValue={fw.owner ?? ""} onBlur={e => updateMut.mutate({ frameworkId: fw.id, owner: e.target.value })} />
                      </div>
                      <div>
                        <label className="text-muted-foreground text-xs block mb-1">Deadline</label>
                        <input className="bg-white/5 border border-white/10 rounded px-2 py-1 text-foreground text-xs w-32 placeholder-gray-600" placeholder="DD/MM/YYYY" defaultValue={fw.deadline ?? ""} onBlur={e => updateMut.mutate({ frameworkId: fw.id, deadline: e.target.value })} />
                      </div>
                    </div>
                    <div>
                      <label className="text-muted-foreground text-xs block mb-1">Evidence / Notes</label>
                      <textarea className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-foreground text-xs resize-none placeholder-gray-600" rows={2} placeholder="Add evidence or implementation notes..." defaultValue={fw.evidence ?? ""} onBlur={e => updateMut.mutate({ frameworkId: fw.id, evidence: e.target.value })} />
                    </div>
                    {fw.effective_date && <p className="text-muted-foreground text-xs">Effective: {fw.effective_date}</p>}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

      {/* Regulatory Change Alerts */}
      <RegAlertsPanel />
    </div>
  );
}

// ─── Regulatory Change Alerts Panel ────────────────────────────────────────────────
function RegAlertsPanel() {
  const alertsQ = trpc.finInvestigations.getRegAlerts.useQuery({ limit: 30 });
  const runMut = trpc.finInvestigations.runRegMonitor.useMutation({ onSuccess: () => alertsQ.refetch() });
  const alerts = (alertsQ.data as any[]) || [];
  const highAlerts = alerts.filter((a: any) => a.relevance_score >= 70);
  const modAlerts = alerts.filter((a: any) => a.relevance_score >= 40 && a.relevance_score < 70);
  const lowAlerts = alerts.filter((a: any) => a.relevance_score < 40);

  return (
    <div className="mt-6 border-t border-white/10 pt-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Zap size={16} className="text-yellow-400" />
          <h3 className="text-foreground font-semibold">Regulatory Change Monitor</h3>
          <span className="text-muted-foreground text-xs">FATF · FCA · FinCEN · EBA — checked every 6 hours</span>
          {highAlerts.length > 0 && <span className="bg-red-700 text-foreground text-xs px-2 py-0.5 rounded-full">{highAlerts.length} critical</span>}
        </div>
        <Button size="sm" variant="ghost" className="text-yellow-400 border border-yellow-700/40 hover:bg-yellow-950/20 text-xs"
          onClick={() => runMut.mutate()} disabled={runMut.isPending}>
          {runMut.isPending ? <><Loader2 size={12} className="animate-spin mr-1" />Checking...</> : <><RefreshCw size={12} className="mr-1" />Check Now</>}
        </Button>
      </div>

      {alertsQ.isLoading ? (
        <div className="text-center py-6"><Loader2 className="animate-spin text-yellow-400 mx-auto" size={18} /></div>
      ) : alerts.length === 0 ? (
        <div className="text-center py-6 text-muted-foreground text-sm">No regulatory alerts yet. Click "Check Now" to run the first scan.</div>
      ) : (
        <div className="space-y-2">
          {alerts.map((a: any) => (
            <div key={a.id} className={`rounded-lg p-3 border flex items-start gap-3 ${
              a.relevance_score >= 70 ? "bg-red-950/15 border-red-900/40" :
              a.relevance_score >= 40 ? "bg-yellow-950/15 border-yellow-900/40" :
              "bg-white/3 border-white/8"
            }`}>
              <div className={`mt-0.5 w-2 h-2 rounded-full flex-shrink-0 ${
                a.relevance_score >= 70 ? "bg-red-500" :
                a.relevance_score >= 40 ? "bg-yellow-500" : "bg-muted"
              }`} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-bold text-primary">[{a.feed_name}]</span>
                  <span className="text-foreground text-xs font-medium truncate">{a.item_title}</span>
                  <span className={`text-xs px-1.5 py-0.5 rounded flex-shrink-0 ${
                    a.relevance_score >= 70 ? "bg-red-900/40 text-red-300" :
                    a.relevance_score >= 40 ? "bg-yellow-900/40 text-yellow-300" : "bg-white/10 text-muted-foreground"
                  }`}>{a.relevance_score}/100</span>
                </div>
                {a.relevance_summary && <p className="text-muted-foreground text-xs">{a.relevance_summary}</p>}
                {a.frameworks_affected && <p className="text-blue-500 text-xs mt-1">Frameworks: {a.frameworks_affected}</p>}
                {a.item_url && <a href={a.item_url} target="_blank" rel="noopener noreferrer" className="text-primary text-xs hover:underline mt-1 inline-flex items-center gap-1"><ExternalLink size={10} />View source</a>}
              </div>
              <span className="text-muted-foreground text-xs flex-shrink-0">{new Date(a.created_at).toLocaleDateString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── PEP List Management Tab ─────────────────────────────────────────────────
function PEPListTab() {
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [riskFilter, setRiskFilter] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ full_name: "", aliases: "", nationality: "", dob: "", position: "", category: "government_official" as any, country: "", region: "", risk_level: "high" as any, source: "", source_url: "", notes: "" });

  const utils = trpc.useUtils();
  const pepQ = trpc.finInvestigations.listPEPs.useQuery({ search: search || undefined, category: catFilter || undefined, riskLevel: riskFilter || undefined, limit: 200 });
  const createMut = trpc.finInvestigations.createPEP.useMutation({ onSuccess: () => { utils.finInvestigations.listPEPs.invalidate(); setShowAdd(false); } });
  const updateMut = trpc.finInvestigations.updatePEP.useMutation({ onSuccess: () => utils.finInvestigations.listPEPs.invalidate() });
  const deleteMut = trpc.finInvestigations.deletePEP.useMutation({ onSuccess: () => utils.finInvestigations.listPEPs.invalidate() });

  const peps = (pepQ.data as any[]) || [];

  const PEP_CATEGORIES = [
    { value: "head_of_state", label: "Head of State" },
    { value: "government_official", label: "Government Official" },
    { value: "judicial", label: "Judicial" },
    { value: "military", label: "Military" },
    { value: "state_owned_enterprise", label: "State-Owned Enterprise" },
    { value: "international_org", label: "International Organisation" },
    { value: "family_member", label: "Family Member" },
    { value: "close_associate", label: "Close Associate" },
  ];

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <h3 className="text-foreground font-semibold">PEP List Management</h3>
          <span className="text-muted-foreground text-xs">{peps.length} entries · FATF-aligned PEP definitions</span>
        </div>
        <div className="flex gap-2 flex-wrap">
          <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-3 py-1.5">
            <Search size={12} className="text-muted-foreground" />
            <input className="bg-transparent text-foreground text-xs placeholder-gray-500 outline-none w-32" placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-foreground text-xs" value={catFilter} onChange={e => setCatFilter(e.target.value)}>
            <option value="">All Categories</option>
            {PEP_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
          <select className="bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-foreground text-xs" value={riskFilter} onChange={e => setRiskFilter(e.target.value)}>
            <option value="">All Risk</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <Button size="sm" className="bg-orange-700 hover:bg-orange-600" onClick={() => setShowAdd(v => !v)}><Plus size={14} className="mr-1" />Add PEP</Button>
        </div>
      </div>

      {/* FATF PEP Definition Note */}
      <div className="bg-blue-950/20 border border-blue-900/30 rounded-lg p-3 text-xs text-primary">
        <span className="font-semibold">FATF Recommendation 12:</span> PEPs include individuals entrusted with prominent public functions — heads of state, senior politicians, senior government/judicial/military officials, senior executives of state-owned corporations, and important political party officials — plus their family members and close associates.
      </div>

      {showAdd && (
        <div className="bg-orange-950/10 border border-orange-900/30 rounded-xl p-4 grid grid-cols-3 gap-3">
          <input className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs placeholder-gray-500" placeholder="Full Name *" value={form.full_name} onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))} />
          <input className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs placeholder-gray-500" placeholder="Aliases (comma-separated)" value={form.aliases} onChange={e => setForm(f => ({ ...f, aliases: e.target.value }))} />
          <input className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs placeholder-gray-500" placeholder="Position / Title" value={form.position} onChange={e => setForm(f => ({ ...f, position: e.target.value }))} />
          <select className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
            {PEP_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
          <input className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs placeholder-gray-500" placeholder="Country" value={form.country} onChange={e => setForm(f => ({ ...f, country: e.target.value }))} />
          <input className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs placeholder-gray-500" placeholder="Nationality" value={form.nationality} onChange={e => setForm(f => ({ ...f, nationality: e.target.value }))} />
          <input className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs placeholder-gray-500" placeholder="Date of Birth" value={form.dob} onChange={e => setForm(f => ({ ...f, dob: e.target.value }))} />
          <select className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs" value={form.risk_level} onChange={e => setForm(f => ({ ...f, risk_level: e.target.value }))}>
            <option value="critical">Critical Risk</option>
            <option value="high">High Risk</option>
            <option value="medium">Medium Risk</option>
            <option value="low">Low Risk</option>
          </select>
          <input className="bg-white/5 border border-white/10 rounded px-2 py-1.5 text-foreground text-xs placeholder-gray-500" placeholder="Source (e.g. FATF, World-Check)" value={form.source} onChange={e => setForm(f => ({ ...f, source: e.target.value }))} />
          <div className="col-span-3 flex gap-2">
            <Button size="sm" className="bg-orange-700 hover:bg-orange-600" disabled={!form.full_name || createMut.isPending}
              onClick={() => createMut.mutate({ ...form, aliases: form.aliases || undefined, nationality: form.nationality || undefined, dob: form.dob || undefined, position: form.position || undefined, country: form.country || undefined, region: form.region || undefined, source: form.source || undefined, source_url: form.source_url || undefined, notes: form.notes || undefined })}>
              {createMut.isPending ? <Loader2 size={12} className="animate-spin" /> : "Add to PEP List"}
            </Button>
            <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => setShowAdd(false)}><X size={12} /></Button>
          </div>
        </div>
      )}

      {pepQ.isLoading ? <div className="text-center py-8"><Loader2 className="animate-spin text-primary mx-auto" size={20} /></div>
        : peps.length === 0 ? <div className="text-center py-8 text-muted-foreground text-sm">No PEP entries. Add entries to build your PEP register in line with FATF Recommendation 12.</div>
        : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="text-left text-muted-foreground py-2 px-3 font-semibold">Name</th>
                  <th className="text-left text-muted-foreground py-2 px-3 font-semibold">Position</th>
                  <th className="text-left text-muted-foreground py-2 px-3 font-semibold">Category</th>
                  <th className="text-left text-muted-foreground py-2 px-3 font-semibold">Country</th>
                  <th className="text-left text-muted-foreground py-2 px-3 font-semibold">Risk</th>
                  <th className="text-left text-muted-foreground py-2 px-3 font-semibold">Status</th>
                  <th className="text-left text-muted-foreground py-2 px-3 font-semibold">Source</th>
                  <th className="text-left text-muted-foreground py-2 px-3 font-semibold"></th>
                </tr>
              </thead>
              <tbody>
                {peps.map((p: any) => (
                  <tr key={p.id} className="border-b border-white/5 hover:bg-white/5">
                    <td className="py-2 px-3">
                      <p className="text-foreground font-medium">{p.full_name}</p>
                      {p.aliases && <p className="text-muted-foreground text-xs">aka: {p.aliases}</p>}
                    </td>
                    <td className="py-2 px-3 text-foreground">{p.position ?? "—"}</td>
                    <td className="py-2 px-3">
                      <span className="bg-orange-900/30 text-orange-300 px-1.5 py-0.5 rounded">{p.category?.replace(/_/g, " ")}</span>
                    </td>
                    <td className="py-2 px-3 text-muted-foreground">{p.country ?? "—"}</td>
                    <td className="py-2 px-3">
                      <span className={`px-2 py-0.5 rounded border text-xs ${RISK_COLORS[p.risk_level] ?? ""}`}>{p.risk_level?.toUpperCase()}</span>
                    </td>
                    <td className="py-2 px-3">
                      <select className="bg-white/5 border border-white/10 rounded px-1 py-0.5 text-foreground text-xs" value={p.status}
                        onChange={e => updateMut.mutate({ pepId: p.id, status: e.target.value })}>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                        <option value="deceased">Deceased</option>
                        <option value="under_investigation">Under Investigation</option>
                      </select>
                    </td>
                    <td className="py-2 px-3 text-muted-foreground">{p.source ?? "—"}</td>
                    <td className="py-2 px-3">
                      <button className="text-red-500 hover:text-red-400" onClick={() => { if (confirm("Remove this PEP entry?")) deleteMut.mutate({ pepId: p.id }); }}><Trash2 size={12} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
// ─── Import Button helpers ──────────────────────────────────────────────────
function PEPImportButton({ onRefresh }: { onRefresh: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" className="text-orange-400 hover:text-orange-300 border border-orange-700/40 hover:bg-orange-950/20 text-xs" onClick={() => setOpen(true)}>
        <Upload size={12} className="mr-1" />Bulk Import
      </Button>
      <CsvImportModal open={open} onClose={() => setOpen(false)} type="pep" onSuccess={() => { setOpen(false); onRefresh(); }} />
    </>
  );
}

function SanctionsImportButton({ onRefresh }: { onRefresh: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300 border border-red-700/40 hover:bg-red-950/20 text-xs" onClick={() => setOpen(true)}>
        <Upload size={12} className="mr-1" />Bulk Import
      </Button>
      <CsvImportModal open={open} onClose={() => setOpen(false)} type="sanctions" onSuccess={() => { setOpen(false); onRefresh(); }} />
    </>
  );
}

// ─── Audit Trail Tab ───────────────────────────────────────────────────────
function AuditTrailTab() {
  const [entityFilter, setEntityFilter] = useState("");
  const [reportId, setReportId] = useState("");
  const [exportMsg, setExportMsg] = useState("");

  const { data, isLoading, refetch } = trpc.finInvestigations.getAuditLog.useQuery(
    { reportId: reportId ? Number(reportId) : undefined, entityType: (entityFilter || undefined) as "report" | "pep_entity" | "sanctions_entry" | "screening_result" | undefined, limit: 100 },
    { refetchInterval: 30000 }
  );
  const runRefreshMut = trpc.finInvestigations.triggerSanctionsRefresh.useMutation({ onSuccess: () => refetch() });
  const { data: refreshLog } = trpc.finInvestigations.getSanctionsRefreshLog.useQuery(undefined, { staleTime: STALE_STANDARD, refetchInterval: 60000 });
  const exportQ = trpc.finInvestigations.exportAuditLogCsv.useQuery(
    { reportId: reportId ? Number(reportId) : undefined, entityType: (entityFilter || undefined) as any, limit: 1000 },
    { enabled: false }
  );

  // Adverse media critical alert check
  const { data: adverseAlerts } = trpc.finInvestigations.getAdverseMediaAlerts.useQuery({ limit: 10 }, { staleTime: STALE_STANDARD, refetchInterval: 120000 });
  const criticalAlerts = (adverseAlerts as any[] | undefined)?.filter((a: any) => a.adverse_media_hits >= 3) ?? [];

  const handleExportCsv = async () => {
    setExportMsg("Preparing export...");
    const result = await exportQ.refetch();
    if (result.data?.csv) {
      const blob = new Blob([result.data.csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `triveracore-audit-log-${new Date().toISOString().slice(0,10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setExportMsg(`Exported ${result.data.count} entries`);
      setTimeout(() => setExportMsg(""), 4000);
    }
  };

  const ACTION_COLORS: Record<string, string> = {
    created:        "bg-green-900/40 text-green-300",
    updated:        "bg-blue-900/40 text-primary",
    deleted:        "bg-red-900/40 text-red-300",
    screened:       "bg-purple-900/40 text-purple-300",
    status_changed: "bg-yellow-900/40 text-yellow-300",
    exported:       "bg-muted text-foreground",
    auto_rescreen:  "bg-indigo-900/40 text-indigo-300",
    tier_upgrade:   "bg-orange-900/40 text-orange-300",
    mlro_decision:  "bg-teal-900/40 text-teal-300",
    sanctions_refresh: "bg-cyan-900/40 text-cyan-300",
  };

  return (
    <div className="p-6 space-y-6">
      {/* Sanctions Refresh Status */}
      <div className="bg-background border border-white/10 rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Database size={16} className="text-primary" />
            <h2 className="text-foreground font-semibold text-sm">Sanctions List Auto-Refresh</h2>
            <span className="text-muted-foreground text-xs">(OFAC / UN / HMT / EU — runs daily at 02:00 UTC)</span>
          </div>
          <Button size="sm" variant="outline" className="text-xs border-blue-500/40 text-primary hover:bg-blue-950/40"
            onClick={() => runRefreshMut.mutate({})} disabled={runRefreshMut.isPending}>
            {runRefreshMut.isPending ? <Loader2 size={12} className="animate-spin mr-1" /> : <RefreshCw size={12} className="mr-1" />}
            Refresh Now
          </Button>
        </div>
        {refreshLog && (refreshLog as any[]).length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead><tr className="text-muted-foreground border-b border-white/10">
                <th className="text-left py-2 pr-4">List</th>
                <th className="text-left py-2 pr-4">Status</th>
                <th className="text-right py-2 pr-3">Before</th>
                <th className="text-right py-2 pr-3">After</th>
                <th className="text-right py-2 pr-3">Δ Net</th>
                <th className="text-right py-2 pr-3">Added</th>
                <th className="text-right py-2 pr-3">Updated</th>
                <th className="text-left py-2">Last Run</th>
              </tr></thead>
              <tbody>
                {(refreshLog as any[]).map((r: any) => {
                  const delta = r.net_delta ?? (r.after_count != null && r.before_count != null ? r.after_count - r.before_count : null);
                  return (
                  <tr key={r.id} className="border-b border-white/5 hover:bg-white/5">
                    <td className="py-2 pr-4 text-foreground font-medium">{r.list_name}</td>
                    <td className="py-2 pr-4">
                      <span className={`px-2 py-0.5 rounded text-xs ${r.status === 'success' ? 'bg-green-900/40 text-green-300' : r.status === 'partial' ? 'bg-yellow-900/40 text-yellow-300' : 'bg-red-900/40 text-red-300'}`}>{r.status}</span>
                    </td>
                    <td className="py-2 pr-3 text-right text-muted-foreground">{r.before_count ?? '—'}</td>
                    <td className="py-2 pr-3 text-right text-foreground">{r.after_count ?? '—'}</td>
                    <td className="py-2 pr-3 text-right font-semibold">
                      {delta != null ? (
                        <span className={delta > 0 ? 'text-green-300' : delta < 0 ? 'text-red-300' : 'text-muted-foreground'}>
                          {delta > 0 ? '+' : ''}{delta}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="py-2 pr-3 text-right text-green-300">{r.records_added ?? 0}</td>
                    <td className="py-2 pr-3 text-right text-primary">{r.records_updated ?? 0}</td>
                    <td className="py-2 text-muted-foreground">{r.refreshed_at ? new Date(r.refreshed_at).toLocaleString() : '—'}</td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-muted-foreground text-xs">No refresh runs yet. Click "Refresh Now" to pull the latest OFAC/UN/HMT/EU sanctions data.</p>
        )}
      </div>

      {/* Critical Adverse Media Alert Banner */}
      {criticalAlerts.length > 0 && (
        <div className="bg-red-950/30 border border-red-700/50 rounded-xl p-4 flex items-center gap-3">
          <AlertTriangle size={18} className="text-red-400 shrink-0" />
          <div className="flex-1">
            <p className="text-red-300 font-semibold text-sm">{criticalAlerts.length} Critical Adverse Media Alert{criticalAlerts.length > 1 ? 's' : ''}</p>
            <p className="text-muted-foreground text-xs mt-0.5">
              {criticalAlerts.slice(0, 3).map((a: any) => a.subject_name).join(', ')}{criticalAlerts.length > 3 ? ` +${criticalAlerts.length - 3} more` : ''} — high adverse media hit count. MLRO review recommended.
            </p>
          </div>
          <span className="text-red-400 text-xs font-bold px-2 py-1 bg-red-900/40 rounded">ACTION REQUIRED</span>
        </div>
      )}

      {/* Audit Log */}
      <div className="bg-background border border-white/10 rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Activity size={16} className="text-primary" />
            <h2 className="text-foreground font-semibold text-sm">Immutable Audit Log</h2>
            <span className="text-muted-foreground text-xs">(all actions logged for regulatory compliance)</span>
          </div>
          <div className="flex gap-2 items-center">
            {exportMsg && <span className="text-green-400 text-xs">{exportMsg}</span>}
            <Button size="sm" variant="outline" className="text-xs border-green-500/40 text-green-400 hover:bg-green-950/40" onClick={handleExportCsv}>
              <Download size={11} className="mr-1" />Export CSV
            </Button>
            <input value={reportId} onChange={e => setReportId(e.target.value)} placeholder="Filter by Report ID"
              className="bg-white/5 border border-white/10 rounded px-2 py-1 text-xs text-foreground placeholder-gray-500 w-32" />
            <select value={entityFilter} onChange={e => setEntityFilter(e.target.value)}
              className="bg-white/5 border border-white/10 rounded px-2 py-1 text-xs text-foreground">
              <option value="">All types</option>
              <option value="report">Reports</option>
              <option value="pep_entity">PEP Entities</option>
              <option value="sanctions_entry">Sanctions</option>
              <option value="screening_result">Screening</option>
            </select>
            <Button size="sm" variant="outline" className="text-xs border-white/20" onClick={() => refetch()}>
              <RefreshCw size={11} />
            </Button>
          </div>
        </div>
        {isLoading ? (
          <div className="flex justify-center py-8"><Loader2 size={20} className="animate-spin text-primary" /></div>
        ) : (data as any[])?.length === 0 ? (
          <p className="text-muted-foreground text-xs text-center py-8">No audit entries yet. Actions on reports, PEP entities, and screening results will appear here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead><tr className="text-muted-foreground border-b border-white/10">
                <th className="text-left py-2 pr-3">Time</th>
                <th className="text-left py-2 pr-3">Action</th>
                <th className="text-left py-2 pr-3">Entity Type</th>
                <th className="text-left py-2 pr-3">Entity ID</th>
                <th className="text-left py-2 pr-3">Actor</th>
                <th className="text-left py-2">Notes</th>
              </tr></thead>
              <tbody>
                {(data as any[])?.map((entry: any) => (
                  <tr key={entry.id} className="border-b border-white/5 hover:bg-white/5">
                    <td className="py-2 pr-3 text-muted-foreground whitespace-nowrap">{new Date(entry.created_at).toLocaleString()}</td>
                    <td className="py-2 pr-3">
                      <span className={`px-2 py-0.5 rounded text-xs ${ACTION_COLORS[entry.action] ?? 'bg-muted text-foreground'}`}>{entry.action?.replace('_', ' ')}</span>
                    </td>
                    <td className="py-2 pr-3 text-foreground">{entry.entity_type?.replace('_', ' ')}</td>
                    <td className="py-2 pr-3 text-muted-foreground">{entry.report_id ?? entry.entity_id ?? '—'}</td>
                    <td className="py-2 pr-3 text-foreground">{entry.actor_name ?? 'System'}</td>
                    <td className="py-2 text-muted-foreground max-w-xs truncate">{entry.notes ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function FinancialInvestigations() {
  const { regions: REGIONS } = useRegions();
  const [activeTab, setActiveTab] = useState("dd");
  const [location, navigate] = useLocation();

  // Auto-activate MLRO pending filter when navigated from dashboard KPI card
  const [autoMlroPending, setAutoMlroPending] = useState(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('mlroPending') === '1';
    }
    return false;
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mlroPending') === '1') {
      setActiveTab('dd');
      setAutoMlroPending(true);
    }
  }, [location]);

  return (

      <div className="flex flex-col h-full min-h-screen bg-background">
        {/* Page Header */}
        <div className="border-b border-white/10 px-6 py-4 bg-background">
          <div className="flex items-center justify-between gap-3 mb-1">
            <div className="flex items-center gap-3">
              <Building2 size={20} className="text-primary" />
              <h1 className="text-foreground text-xl font-bold">Financial Investigations</h1>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => navigate("/cms")} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-500/10 border border-blue-500/20 text-primary hover:bg-blue-500/20 transition-colors">
                <ExternalLink size={11} /> Case Management
              </button>
              <button onClick={() => navigate("/razor")} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-purple-500/10 border border-purple-500/20 text-purple-400 hover:bg-purple-500/20 transition-colors">
                <ExternalLink size={11} /> RAZOR
              </button>
              <button onClick={() => navigate("/country-risk")} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-500/10 border border-amber-500/20 text-amber-400 hover:bg-amber-500/20 transition-colors">
                <ExternalLink size={11} /> Country Risk
              </button>
              <button onClick={() => navigate("/exec-summary")} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20 transition-colors">
                <ExternalLink size={11} /> Exec Summary
              </button>
            </div>
          </div>
          <p className="text-muted-foreground text-sm">Due diligence reports, PEP & sanctions screening, regulatory compliance, and financial crime intelligence.</p>
        </div>

        {/* Tab Bar */}
        <div className="flex border-b border-white/10 bg-background px-6">
          {TABS.map(tab => {
            const Icon = tab.icon;
            return (
              <div key={tab.id} className="flex items-center gap-0.5">
                <button onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-3 text-xs font-medium border-b-2 transition-colors -mb-px ${activeTab === tab.id ? "border-blue-500 text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
                  <Icon size={13} />
                  {tab.label}
                </button>
                {FIN_INV_TOOLTIPS[tab.id] && <InfoTooltip descriptor={FIN_INV_TOOLTIPS[tab.id]} />}
              </div>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto">
          {activeTab === "dd"      && <DueDiligenceTab autoMlroPending={autoMlroPending} />}
          {activeTab === "pep"     && <PEPScreeningTab />}
          {activeTab === "sanc"    && <SanctionsTab />}
          {activeTab === "reg"     && <RegulatoryFrameworksTab />}
          {activeTab === "peplist" && <PEPListTab />}
          {activeTab === "audit"   && <AuditTrailTab />}
          {activeTab === "osint"   && <OsintSourcesTab />}
        </div>
      </div>

  );
}


/* ─── OSINT Sources Tab ─────────────────────────────────────────────────────── */
function OsintSourcesTab() {
  const [companySearch, setCompanySearch] = useState("");
  const [binSearch, setBinSearch] = useState("");
  const [btcSearch, setBtcSearch] = useState("");
  const [ethSearch, setEthSearch] = useState("");
  const [searchEnabled, setSearchEnabled] = useState({ company: false, bin: false, btc: false, eth: false });

  const openCorpQ = trpc.publicApis.searchOpenCorporates.useQuery(
    { query: companySearch }, { staleTime: STALE_STANDARD, enabled: searchEnabled.company && !!companySearch });
  const secQ = trpc.publicApis.getEdgarFilings.useQuery(
    { cik: companySearch }, { staleTime: STALE_STANDARD, enabled: searchEnabled.company && !!companySearch });
  const binQ = trpc.publicApis.lookupBin.useQuery(
    { bin: binSearch }, { staleTime: STALE_STANDARD, enabled: searchEnabled.bin && !!binSearch });
  const btcQ = trpc.publicApis.lookupBitcoinAddress.useQuery(
    { address: btcSearch }, { staleTime: STALE_STANDARD, enabled: searchEnabled.btc && !!btcSearch });
  const ethQ = trpc.publicApis.getEthBalance.useQuery(
    { address: ethSearch }, { staleTime: STALE_STANDARD, enabled: searchEnabled.eth && !!ethSearch });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-foreground mb-1">OSINT Data Sources</h2>
        <p className="text-sm text-muted-foreground">Query free and premium public APIs for corporate, financial, and crypto intelligence.</p>
      </div>

      {/* Company Search */}
      <div className="space-y-2">
        <label className="text-xs font-medium text-muted-foreground">Company / Entity Search</label>
        <div className="flex gap-2">
          <input
            value={companySearch}
            onChange={(e) => { setCompanySearch(e.target.value); setSearchEnabled(s => ({ ...s, company: false })); }}
            onKeyDown={(e) => e.key === "Enter" && setSearchEnabled(s => ({ ...s, company: true }))}
            placeholder="Search OpenCorporates & SEC EDGAR..."
            className="flex-1 h-9 px-3 text-sm rounded-md border border-white/10 bg-muted/30 text-foreground placeholder:text-muted-foreground"
          />
          <Button size="sm" onClick={() => setSearchEnabled(s => ({ ...s, company: true }))}>
            <Search size={14} className="mr-1" /> Search
          </Button>
        </div>
        {searchEnabled.company && (
          <PublicApiPanel
            title="Corporate Registry Results"
            defaultExpanded={true}
            sources={[
              {
                id: "opencorp", label: "OpenCorporates", tier: 2, authType: "apiKey",
                isLoading: openCorpQ.isLoading, error: openCorpQ.error?.message || null, data: openCorpQ.data,
                render: (d: any) => (
                  <ResultCards
                    items={d.results?.companies || []}
                    emptyMessage="No companies found"
                    renderItem={(item: any) => (
                      <div className="text-xs space-y-0.5">
                        <span className="text-zinc-200 font-medium">{item.company?.name}</span>
                        <p className="text-zinc-500">{item.company?.jurisdiction_code} — {item.company?.company_number}</p>
                        {item.company?.current_status && <p className="text-zinc-400">Status: {item.company.current_status}</p>}
                      </div>
                    )}
                  />
                ),
              },
              {
                id: "sec", label: "SEC EDGAR", tier: 1, authType: "none",
                isLoading: secQ.isLoading, error: secQ.error?.message || null, data: secQ.data,
                render: (d: any) => (
                  <ResultCards
                    items={d.filings || []}
                    emptyMessage="No SEC filings found"
                    renderItem={(item: any) => (
                      <div className="text-xs space-y-0.5">
                        <span className="text-zinc-200 font-medium">{item.companyName || item.entityName}</span>
                        <p className="text-zinc-500">CIK: {item.CIK || item.cik} — {item.form || item.type}</p>
                      </div>
                    )}
                  />
                ),
              },
            ]}
          />
        )}
      </div>

      {/* BIN Lookup */}
      <div className="space-y-2">
        <label className="text-xs font-medium text-muted-foreground">Card BIN / IIN Lookup</label>
        <div className="flex gap-2">
          <input
            value={binSearch}
            onChange={(e) => { setBinSearch(e.target.value); setSearchEnabled(s => ({ ...s, bin: false })); }}
            onKeyDown={(e) => e.key === "Enter" && setSearchEnabled(s => ({ ...s, bin: true }))}
            placeholder="Enter first 6-8 digits of card number..."
            className="flex-1 h-9 px-3 text-sm rounded-md border border-white/10 bg-muted/30 text-foreground placeholder:text-muted-foreground"
          />
          <Button size="sm" onClick={() => setSearchEnabled(s => ({ ...s, bin: true }))}>
            <Search size={14} className="mr-1" /> Lookup
          </Button>
        </div>
        {searchEnabled.bin && binQ.data && (
          <PublicApiPanel
            title="BIN Lookup Result"
            defaultExpanded={true}
            sources={[{
              id: "binlist", label: "Binlist", tier: 1, authType: "none",
              isLoading: binQ.isLoading, error: binQ.error?.message || null, data: binQ.data,
              render: (d: any) => <KvTable data={d} />,
            }]}
          />
        )}
      </div>

      {/* Crypto Lookups */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Bitcoin Address Lookup</label>
          <div className="flex gap-2">
            <input
              value={btcSearch}
              onChange={(e) => { setBtcSearch(e.target.value); setSearchEnabled(s => ({ ...s, btc: false })); }}
              onKeyDown={(e) => e.key === "Enter" && setSearchEnabled(s => ({ ...s, btc: true }))}
              placeholder="BTC address..."
              className="flex-1 h-9 px-3 text-sm rounded-md border border-white/10 bg-muted/30 text-foreground placeholder:text-muted-foreground"
            />
            <Button size="sm" onClick={() => setSearchEnabled(s => ({ ...s, btc: true }))}>Lookup</Button>
          </div>
          {searchEnabled.btc && btcQ.data && (
            <PublicApiPanel
              title="Bitcoin Intelligence"
              defaultExpanded={true}
              sources={[{
                id: "blockchain", label: "Blockchain.com", tier: 1, authType: "none",
                isLoading: btcQ.isLoading, error: btcQ.error?.message || null, data: btcQ.data,
                render: (d: any) => <KvTable data={{
                  address: d.address,
                  total_received: `${(d.total_received / 1e8).toFixed(8)} BTC`,
                  total_sent: `${(d.total_sent / 1e8).toFixed(8)} BTC`,
                  final_balance: `${(d.final_balance / 1e8).toFixed(8)} BTC`,
                  n_tx: d.n_tx,
                }} />,
              }]}
            />
          )}
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Ethereum Address Lookup</label>
          <div className="flex gap-2">
            <input
              value={ethSearch}
              onChange={(e) => { setEthSearch(e.target.value); setSearchEnabled(s => ({ ...s, eth: false })); }}
              onKeyDown={(e) => e.key === "Enter" && setSearchEnabled(s => ({ ...s, eth: true }))}
              placeholder="ETH address..."
              className="flex-1 h-9 px-3 text-sm rounded-md border border-white/10 bg-muted/30 text-foreground placeholder:text-muted-foreground"
            />
            <Button size="sm" onClick={() => setSearchEnabled(s => ({ ...s, eth: true }))}>Lookup</Button>
          </div>
          {searchEnabled.eth && ethQ.data && (
            <PublicApiPanel
              title="Ethereum Intelligence"
              defaultExpanded={true}
              sources={[{
                id: "etherscan", label: "Etherscan", tier: 2, authType: "apiKey",
                isLoading: ethQ.isLoading, error: ethQ.error?.message || null, data: ethQ.data,
                render: (d: any) => <KvTable data={d} />,
              }]}
            />
          )}
        </div>
      </div>
    </div>
  );
}
