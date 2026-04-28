import { useState, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { usePdfExport } from "@/hooks/usePdfExport";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SectionEditor } from "@/components/SectionEditor";
import { Badge } from "@/components/ui/badge";
import {
  Search, Plus, Trash2, Save, ChevronLeft,
  AlertTriangle, FileText, User, Wand2,
  X, CheckCircle, Loader2, Shield, Building2,
  Zap, Eye, BarChart3
} from "lucide-react";
import { InfoTooltip, type TooltipDescriptor } from "@/components/InfoTooltip";
import { SopRecommendations } from "@/components/SopRecommendations";

const FCR_SECTION_TOOLTIPS: Record<string, TooltipDescriptor> = {
  execSummary: {
    title: "Executive Summary",
    summary: "High-level overview of the investigation findings, risk assessment, and recommended actions.",
    details: "Concise narrative summarising the subject, investigation scope, key findings, risk rating, and recommended next steps. This section is typically the last to be written but appears first in the report. AI assistance can generate a draft based on completed sections.",
  },
  subjectEntityOverview: {
    title: "Subject & Entity Overview",
    summary: "Profile of the investigated individual or entity including corporate structure and key relationships.",
    details: "Document the subject\u2019s identity details, corporate affiliations, directorship history, known associates, and jurisdictional footprint. Include beneficial ownership chains, nominee arrangements, and any complex corporate structures identified during the investigation.",
  },
  transactionTimeline: {
    title: "Transaction Timeline",
    summary: "Chronological record of financial transactions relevant to the investigation.",
    details: "Map the flow of funds across accounts, entities, and jurisdictions in chronological order. Highlight unusual patterns such as round-tripping, layering, structuring, or rapid movement of funds. Include transaction amounts, dates, counterparties, and stated purposes.",
  },
  sourceOfFundsAnalysis: {
    title: "Source of Funds Analysis",
    summary: "Assessment of the legitimacy and plausibility of declared sources of funds and wealth.",
    details: "Evaluate whether the subject\u2019s declared source of funds is consistent with their known income, assets, and lifestyle. Cross-reference against employment records, property holdings, corporate profits, and investment returns. Flag discrepancies and unexplained wealth.",
  },
  beneficialOwnership: {
    title: "Beneficial Ownership / UBO",
    summary: "Ultimate Beneficial Ownership analysis tracing through corporate layers to identify controlling persons.",
    details: "Document the ownership chain from the investigated entity through intermediate holding companies, trusts, and nominees to the ultimate beneficial owner(s). Include percentage stakes, control mechanisms, and jurisdictional analysis. Flag opaque structures designed to obscure ownership.",
  },
  adverseMediaSanctions: {
    title: "Adverse Media & Sanctions",
    summary: "Results of adverse media screening and sanctions list checks for the subject and associated entities.",
    details: "Compile adverse media findings from news sources, court records, and regulatory actions. Document sanctions screening results against OFAC, EU, UN, and OFSI lists. Include match details, false positive analysis, and risk implications of any confirmed hits.",
  },
  regulatoryFilings: {
    title: "Regulatory Filings",
    summary: "Record of regulatory filings, SARs, and compliance notifications related to the investigation.",
    details: "Track all regulatory filings associated with this case including Suspicious Activity Reports (SARs), Defence Against Money Laundering (DAML) requests, and notifications to the National Crime Agency or equivalent. Include filing dates, references, and outcomes.",
  },
  financialIntelligence: {
    title: "Financial Intelligence",
    summary: "Intelligence gathered from financial databases, transaction monitoring, and analytical tools.",
    details: "Document intelligence obtained from transaction monitoring alerts, bank records, trade finance documents, and financial analysis tools. Include pattern analysis results, anomaly detection findings, and cross-referencing with known typologies.",
  },
  findingsTypologies: {
    title: "Findings & Typologies",
    summary: "Summary of investigation findings mapped against known financial crime typologies.",
    details: "Present the key findings of the investigation and map observed behaviour against recognised financial crime typologies (FATF, Egmont Group, national FIU publications). Classify the suspected offence type, assess the strength of evidence, and identify any novel patterns.",
  },
  recommendations: {
    title: "Recommendations",
    summary: "Recommended actions including risk mitigation, regulatory filings, and relationship decisions.",
    details: "Provide clear, actionable recommendations based on the investigation findings. Cover relationship decisions (continue/exit/restrict), enhanced monitoring requirements, regulatory filing obligations, law enforcement referrals, and any process improvements identified.",
  },
};

type WorkflowStatus = "analyst_draft" | "sme_review" | "analyst_accept" | "finalized";
type RiskRating = "Low" | "Medium" | "High" | "Critical";
type Category = "Money Laundering" | "Fraud" | "Bribery & Corruption" | "Sanctions Evasion" | "Tax Evasion" | "Insider Trading" | "Embezzlement" | "Other";

interface FincrimeLocal {
  id?: number;
  reportRef?: string;
  caseName: string;
  subjectName: string;
  subjectType: "Individual" | "Entity" | "Both";
  investigator?: string;
  region?: string;
  category: Category;
  riskRating: RiskRating;
  workflowStatus: WorkflowStatus;
  isHighPriority: boolean;
  execSummary?: string;
  subjectEntityOverview?: string;
  transactionTimeline?: string;
  sourceOfFundsAnalysis?: string;
  beneficialOwnership?: string;
  adverseMediaSanctions?: string;
  regulatoryFilings?: string;
  financialIntelligence?: string;
  findingsTypologies?: string;
  recommendations?: string;
  doneExecSummary?: boolean;
  doneSubjectOverview?: boolean;
  doneTransactionTimeline?: boolean;
  doneSourceOfFunds?: boolean;
  doneBeneficialOwnership?: boolean;
  doneAdverseMedia?: boolean;
  doneRegulatoryFilings?: boolean;
  doneFinancialIntelligence?: boolean;
  doneFindingsTypologies?: boolean;
  doneRecommendations?: boolean;
}

const CATEGORIES: Category[] = [
  "Money Laundering", "Fraud", "Bribery & Corruption", "Sanctions Evasion",
  "Tax Evasion", "Insider Trading", "Embezzlement", "Other"
];

const RISK_RATINGS: RiskRating[] = ["Low", "Medium", "High", "Critical"];

const SECTIONS = [
  { id: "execSummary", label: "Executive Summary", doneKey: "doneExecSummary", icon: FileText },
  { id: "subjectEntityOverview", label: "Subject & Entity Overview", doneKey: "doneSubjectOverview", icon: User },
  { id: "transactionTimeline", label: "Transaction Timeline", doneKey: "doneTransactionTimeline", icon: BarChart3 },
  { id: "sourceOfFundsAnalysis", label: "Source of Funds Analysis", doneKey: "doneSourceOfFunds", icon: Zap },
  { id: "beneficialOwnership", label: "Beneficial Ownership / UBO", doneKey: "doneBeneficialOwnership", icon: Building2 },
  { id: "adverseMediaSanctions", label: "Adverse Media & Sanctions", doneKey: "doneAdverseMedia", icon: AlertTriangle },
  { id: "regulatoryFilings", label: "Regulatory Filings", doneKey: "doneRegulatoryFilings", icon: Eye },
  { id: "financialIntelligence", label: "Financial Intelligence", doneKey: "doneFinancialIntelligence", icon: Shield },
  { id: "findingsTypologies", label: "Findings & Typologies", doneKey: "doneFindingsTypologies", icon: Search },
  { id: "recommendations", label: "Recommendations", doneKey: "doneRecommendations", icon: CheckCircle },
];

const WORKFLOW_STAGES: { id: WorkflowStatus; label: string }[] = [
  { id: "analyst_draft", label: "Analyst Draft" },
  { id: "sme_review", label: "SME Review" },
  { id: "analyst_accept", label: "Analyst Accept" },
  { id: "finalized", label: "Finalized" },
];

const riskColor = (r: RiskRating) =>
  r === "Critical" ? "bg-red-500/20 text-red-400 border-red-500/40" :
  r === "High" ? "bg-orange-500/20 text-orange-400 border-orange-500/40" :
  r === "Medium" ? "bg-yellow-500/20 text-yellow-400 border-yellow-500/40" :
  "bg-green-500/20 text-green-400 border-green-500/40";

const statusColor = (s: WorkflowStatus) =>
  s === "finalized" ? "bg-green-500/20 text-green-400" :
  s === "analyst_accept" ? "bg-blue-500/20 text-primary" :
  s === "sme_review" ? "bg-purple-500/20 text-purple-400" :
  "bg-muted/20 text-muted-foreground";

const EMPTY: FincrimeLocal = {
  caseName: "", subjectName: "", subjectType: "Individual",
  category: "Money Laundering", riskRating: "Medium",
  workflowStatus: "analyst_draft", isHighPriority: false,
};

export default function FinancialCrimeReport() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const [view, setView] = useState<"list" | "editor">("list");
  const { exportToPdf, exporting } = usePdfExport();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [report, setReport] = useState<FincrimeLocal>({ ...EMPTY });
  const [activeSection, setActiveSection] = useState(0);
  const [aiLoading, setAiLoading] = useState<string | null>(null);
  const [agentRunning, setAgentRunning] = useState(false);
  const [searchRunning, setSearchRunning] = useState(false);
  const [searchResults, setSearchResults] = useState<any>(null);
  const [showSearchPanel, setShowSearchPanel] = useState(false);

  const { data: list = [], isLoading } = trpc.fincrime.list.useQuery({ search });
  const saveMut = trpc.fincrime.save.useMutation({ onSuccess: () => utils.fincrime.list.invalidate() });
  const deleteMut = trpc.fincrime.delete.useMutation({ onSuccess: () => utils.fincrime.list.invalidate() });
  const aiSectionMut = trpc.fincrime.aiWriteSection.useMutation();
  const agentMut = trpc.fincrime.agentRunInvestigation.useMutation();
  const searchMut = trpc.fincrime.runAutomatedSearches.useMutation();

  const openNew = () => {
    setReport({ ...EMPTY, investigator: user?.name ?? "" });
    setSelectedId(null);
    setActiveSection(0);
    setSearchResults(null);
    setView("editor");
  };

  const openExisting = (row: any) => {
    setReport({ ...row });
    setSelectedId(row.id);
    setActiveSection(0);
    setSearchResults(null);
    setView("editor");
  };

  const handleSave = useCallback(async () => {
    try {
      const saved = await saveMut.mutateAsync({ ...report, id: selectedId ?? undefined } as any);
      if (saved && !selectedId) setSelectedId(saved.id ?? null);
      toast.success("Report saved");
    } catch {
      toast.error("Failed to save");
    }
  }, [report, selectedId, saveMut]);

  const handleAiSection = async (sectionId: string) => {
    setAiLoading(sectionId);
    try {
      const res = await aiSectionMut.mutateAsync({
        sectionId,
        subjectName: report.subjectName,
        category: report.category,
        notes: (report as any)[sectionId] ?? "",
      });
      setReport(r => ({ ...r, [sectionId]: res.text }));
      toast.success("Section written by AI");
    } catch {
      toast.error("AI generation failed");
    } finally {
      setAiLoading(null);
    }
  };

  const handleAgentRun = async () => {
    if (!selectedId) { toast.error("Save the report first"); return; }
    setAgentRunning(true);
    try {
      const result = await agentMut.mutateAsync({
        id: selectedId,
        subjectName: report.subjectName,
        category: report.category,
        region: report.region,
      });
      if (result) setReport({ ...result } as any);
      toast.success("Full investigation completed by AI agent");
    } catch {
      toast.error("Agent investigation failed");
    } finally {
      setAgentRunning(false);
    }
  };

  const handleRunSearches = async () => {
    setSearchRunning(true);
    setShowSearchPanel(true);
    try {
      const results = await searchMut.mutateAsync({
        subjectName: report.subjectName,
        category: report.category,
        region: report.region,
      });
      setSearchResults(results);
      toast.success("Automated searches complete");
    } catch {
      toast.error("Search failed");
    } finally {
      setSearchRunning(false);
    }
  };

  const completedSections = SECTIONS.filter(s => (report as any)[s.doneKey]).length;
  const progress = Math.round((completedSections / SECTIONS.length) * 100);

  // ─── LIST VIEW ───────────────────────────────────────────────────────────────
  if (view === "list") {
    return (
      <div className="min-h-screen bg-background text-foreground p-6">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center">
                  <Shield className="w-5 h-5 text-foreground" />
                </div>
                <h1 className="text-2xl font-bold text-foreground">Financial Crime Investigations</h1>
              </div>
              <p className="text-muted-foreground text-sm ml-13">Money laundering, fraud, sanctions evasion & financial crime reports</p>
            </div>
            <Button onClick={openNew} className="bg-amber-600 hover:bg-amber-700 text-foreground gap-2">
              <Plus className="w-4 h-4" /> New Investigation
            </Button>
          </div>

          {/* Search */}
          <div className="relative mb-6">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by case name, subject, or reference..."
              className="pl-10 bg-card/50 border-border text-foreground placeholder:text-muted-foreground"
            />
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {[
              { label: "Total Cases", value: list.length, color: "text-foreground" },
              { label: "High / Critical", value: list.filter((r: any) => r.riskRating === "High" || r.riskRating === "Critical").length, color: "text-red-400" },
              { label: "In Progress", value: list.filter((r: any) => r.workflowStatus === "analyst_draft" || r.workflowStatus === "sme_review").length, color: "text-amber-400" },
              { label: "Finalized", value: list.filter((r: any) => r.workflowStatus === "finalized").length, color: "text-green-400" },
            ].map(stat => (
              <div key={stat.label} className="bg-card/40 border border-border/50 rounded-xl p-4">
                <p className="text-muted-foreground text-xs mb-1">{stat.label}</p>
                <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
              </div>
            ))}
          </div>

          {/* Table */}
          {isLoading ? (
            <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-amber-500" /></div>
          ) : list.length === 0 ? (
            <div className="text-center py-20 text-muted-foreground">
              <Shield className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No investigations yet. Create your first financial crime report.</p>
            </div>
          ) : (
            <div className="bg-card/30 border border-border/50 rounded-xl overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border/50">
                    <th className="text-left p-4 text-muted-foreground text-xs font-medium uppercase tracking-wider">Reference</th>
                    <th className="text-left p-4 text-muted-foreground text-xs font-medium uppercase tracking-wider">Case / Subject</th>
                    <th className="text-left p-4 text-muted-foreground text-xs font-medium uppercase tracking-wider">Category</th>
                    <th className="text-left p-4 text-muted-foreground text-xs font-medium uppercase tracking-wider">Risk</th>
                    <th className="text-left p-4 text-muted-foreground text-xs font-medium uppercase tracking-wider">Status</th>
                    <th className="text-left p-4 text-muted-foreground text-xs font-medium uppercase tracking-wider">Analyst</th>
                    <th className="p-4"></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((row: any) => (
                    <tr
                      key={row.id}
                      className="border-b border-border/30 hover:bg-muted/20 cursor-pointer transition-colors"
                      onClick={() => openExisting(row)}
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          {row.isHighPriority && <AlertTriangle className="w-3 h-3 text-red-400" />}
                          <span className="text-amber-400 font-mono text-sm">{row.reportRef}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <p className="text-foreground font-medium text-sm">{row.caseName}</p>
                        <p className="text-muted-foreground text-xs">{row.subjectName} · {row.subjectType}</p>
                      </td>
                      <td className="p-4 text-foreground text-sm">{row.category}</td>
                      <td className="p-4">
                        <Badge className={`text-xs border ${riskColor(row.riskRating)}`}>{row.riskRating}</Badge>
                      </td>
                      <td className="p-4">
                        <Badge className={`text-xs ${statusColor(row.workflowStatus)}`}>
                          {WORKFLOW_STAGES.find(s => s.id === row.workflowStatus)?.label ?? row.workflowStatus}
                        </Badge>
                      </td>
                      <td className="p-4 text-muted-foreground text-sm">{row.analyst ?? "—"}</td>
                      <td className="p-4">
                        <Button
                          variant="ghost" size="sm"
                          onClick={e => { e.stopPropagation(); deleteMut.mutate({ id: row.id }); }}
                          className="text-muted-foreground hover:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </td>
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

  // ─── EDITOR VIEW ─────────────────────────────────────────────────────────────
  const currentSection = SECTIONS[activeSection];
  const sectionValue = (report as any)[currentSection.id] ?? "";

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Top bar */}
      <div className="border-b border-border/50 bg-background/80 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setView("list")} className="text-muted-foreground hover:text-foreground gap-1">
            <ChevronLeft className="w-4 h-4" /> Back
          </Button>
          <div className="w-px h-5 bg-muted" />
          <Shield className="w-4 h-4 text-amber-400" />
          <span className="text-foreground font-medium text-sm">{report.caseName || "New Investigation"}</span>
          {report.reportRef && <span className="text-amber-400 font-mono text-xs">{report.reportRef}</span>}
          {report.isHighPriority && <Badge className="bg-red-500/20 text-red-400 text-xs">HIGH PRIORITY</Badge>}
        </div>
        <div className="flex items-center gap-2">
          {/* Progress */}
          <div className="flex items-center gap-2 mr-4">
            <div className="w-24 h-1.5 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-amber-500 rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>
            <span className="text-muted-foreground text-xs">{progress}%</span>
          </div>
          <Button
            variant="outline" size="sm"
            onClick={handleRunSearches}
            disabled={searchRunning || !report.subjectName}
            className="border-blue-500/40 text-primary hover:bg-blue-500/10 gap-1 text-xs"
          >
            {searchRunning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Search className="w-3 h-3" />}
            Auto-Search
          </Button>
          <Button
            variant="outline" size="sm"
            onClick={handleAgentRun}
            disabled={agentRunning || !report.subjectName}
            className="border-amber-500/40 text-amber-400 hover:bg-amber-500/10 gap-1 text-xs"
          >
            {agentRunning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
            {agentRunning ? "Running Investigation..." : "Run Full Investigation"}
          </Button>
          <Button size="sm" onClick={handleSave} disabled={saveMut.isPending} className="bg-amber-600 hover:bg-amber-700 gap-1 text-xs">
            {saveMut.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
            Save
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => exportToPdf("fincrime-report-content", `FinCrime-${report.subjectName || "Report"}-${new Date().toISOString().slice(0,10)}`)}
            disabled={exporting}
            className="border-blue-500/40 text-primary hover:bg-blue-500/10 gap-1 text-xs"
          >
            {exporting ? <Loader2 className="w-3 h-3 animate-spin" /> : <span>📥</span>}
            {exporting ? "Exporting..." : "Download PDF"}
          </Button>
        </div>
      </div>

      <div id="fincrime-report-content" className="flex flex-1 overflow-hidden">
        {/* Left sidebar — metadata */}
        <div className="w-72 border-r border-border/50 bg-background/40 p-4 overflow-y-auto flex-shrink-0">
          <h3 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider mb-3">Case Details</h3>
          <div className="space-y-3">
            <div>
              <label className="text-muted-foreground text-xs mb-1 block">Case Name *</label>
              <Input value={report.caseName} onChange={e => setReport(r => ({ ...r, caseName: e.target.value }))}
                className="bg-card/60 border-border text-foreground text-sm h-8" placeholder="e.g. Operation Silvergate" />
            </div>
            <div>
              <label className="text-muted-foreground text-xs mb-1 block">Subject Name *</label>
              <Input value={report.subjectName} onChange={e => setReport(r => ({ ...r, subjectName: e.target.value }))}
                className="bg-card/60 border-border text-foreground text-sm h-8" placeholder="Individual or entity name" />
            </div>
            <div>
              <label className="text-muted-foreground text-xs mb-1 block">Subject Type</label>
              <select value={report.subjectType} onChange={e => setReport(r => ({ ...r, subjectType: e.target.value as any }))}
                className="w-full bg-card/60 border border-border text-foreground text-sm rounded-md px-2 py-1.5">
                {["Individual", "Entity", "Both"].map(t => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="text-muted-foreground text-xs mb-1 block">Category</label>
              <select value={report.category} onChange={e => setReport(r => ({ ...r, category: e.target.value as Category }))}
                className="w-full bg-card/60 border border-border text-foreground text-sm rounded-md px-2 py-1.5">
                {CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="text-muted-foreground text-xs mb-1 block">Risk Rating</label>
              <select value={report.riskRating} onChange={e => setReport(r => ({ ...r, riskRating: e.target.value as RiskRating }))}
                className="w-full bg-card/60 border border-border text-foreground text-sm rounded-md px-2 py-1.5">
                {RISK_RATINGS.map(r => <option key={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label className="text-muted-foreground text-xs mb-1 block">Region</label>
              <Input value={report.region ?? ""} onChange={e => setReport(r => ({ ...r, region: e.target.value }))}
                className="bg-card/60 border-border text-foreground text-sm h-8" placeholder="e.g. EMEA, UK, Global" />
            </div>
            <div>
              <label className="text-muted-foreground text-xs mb-1 block">Investigator</label>
              <Input value={report.investigator ?? ""} onChange={e => setReport(r => ({ ...r, investigator: e.target.value }))}
                className="bg-card/60 border-border text-foreground text-sm h-8" />
            </div>
            <div>
              <label className="text-muted-foreground text-xs mb-1 block">Workflow Status</label>
              <select value={report.workflowStatus} onChange={e => setReport(r => ({ ...r, workflowStatus: e.target.value as WorkflowStatus }))}
                className="w-full bg-card/60 border border-border text-foreground text-sm rounded-md px-2 py-1.5">
                {WORKFLOW_STAGES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <input type="checkbox" id="hp" checked={report.isHighPriority}
                onChange={e => setReport(r => ({ ...r, isHighPriority: e.target.checked }))}
                className="w-3.5 h-3.5 accent-red-500" />
              <label htmlFor="hp" className="text-foreground text-xs">High Priority</label>
            </div>
          </div>

          {/* Section nav */}
          <h3 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider mt-6 mb-3">Sections</h3>
          <div className="space-y-1">
            {SECTIONS.map((s, i) => {
              const done = (report as any)[s.doneKey];
              return (
                <button
                  key={s.id}
                  onClick={() => setActiveSection(i)}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs transition-colors ${
                    i === activeSection ? "bg-amber-500/20 text-amber-300" : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                  }`}
                >
                  {done ? <CheckCircle className="w-3 h-3 text-green-400 flex-shrink-0" /> : <div className="w-3 h-3 rounded-full border border-border flex-shrink-0" />}
                  <span className="truncate">{s.label}</span>
                  {FCR_SECTION_TOOLTIPS[s.id] && <InfoTooltip descriptor={FCR_SECTION_TOOLTIPS[s.id]} />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main editor area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 p-6 overflow-y-auto">
            {/* SOP Recommendations */}
            <div className="mb-4">
              <SopRecommendations
                context={[report.caseName, report.subjectName, report.category].filter(Boolean).join(" ")}
                serviceType="FinCrime"
                compact
              />
            </div>
            {/* Section header */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <currentSection.icon className="w-5 h-5 text-amber-400" />
                <h2 className="text-lg font-semibold text-foreground">{currentSection.label}</h2>
                {(report as any)[currentSection.doneKey] && (
                  <Badge className="bg-green-500/20 text-green-400 text-xs">Complete</Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline" size="sm"
                  onClick={() => handleAiSection(currentSection.id)}
                  disabled={aiLoading === currentSection.id || !report.subjectName}
                  className="border-amber-500/40 text-amber-400 hover:bg-amber-500/10 gap-1 text-xs"
                >
                  {aiLoading === currentSection.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3" />}
                  AI Write
                </Button>
                <Button
                  variant="ghost" size="sm"
                  onClick={() => setReport(r => ({ ...r, [currentSection.doneKey]: !(r as any)[currentSection.doneKey] }))}
                  className={`text-xs gap-1 ${(report as any)[currentSection.doneKey] ? "text-green-400" : "text-muted-foreground"}`}
                >
                  <CheckCircle className="w-3 h-3" />
                  {(report as any)[currentSection.doneKey] ? "Mark Incomplete" : "Mark Complete"}
                </Button>
              </div>
            </div>

            <SectionEditor
              label=""
              value={sectionValue}
              onChange={(v) => setReport(r => ({ ...r, [currentSection.id]: v }))}
              placeholder={`Write the ${currentSection.label} section here, or use AI Write to generate it automatically...`}
              rows={14}
              context={`financial crime report ${currentSection.label} section`}
              archiveConfig={report.id ? { module: "fincrime_report", recordId: report.id, sectionKey: currentSection.id } : undefined}
              searchLaunchers={[
                { label: "Companies House", buildUrl: (t) => `https://find-and-update.company-information.service.gov.uk/search?q=${encodeURIComponent(t)}` },
                { label: "OpenCorporates", buildUrl: (t) => `https://opencorporates.com/companies?q=${encodeURIComponent(t)}` },
                { label: "OFSI Sanctions", buildUrl: (t) => `https://sanctionssearchapp.ofsi.hmtreasury.gov.uk/search?q=${encodeURIComponent(t)}` },
              ]}
            />

            {/* Navigation */}
            <div className="flex justify-between mt-4">
              <Button variant="ghost" size="sm" disabled={activeSection === 0} onClick={() => setActiveSection(i => i - 1)} className="text-muted-foreground gap-1 text-xs">
                <ChevronLeft className="w-3 h-3" /> Previous
              </Button>
              <Button variant="ghost" size="sm" disabled={activeSection === SECTIONS.length - 1} onClick={() => setActiveSection(i => i + 1)} className="text-muted-foreground gap-1 text-xs">
                Next <ChevronLeft className="w-3 h-3 rotate-180" />
              </Button>
            </div>
          </div>
        </div>

        {/* Right panel — search results */}
        {showSearchPanel && (
          <div className="w-80 border-l border-border/50 bg-background/40 p-4 overflow-y-auto flex-shrink-0">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-foreground font-semibold text-sm flex items-center gap-2">
                <Search className="w-4 h-4 text-primary" /> Automated Searches
              </h3>
              <Button variant="ghost" size="sm" onClick={() => setShowSearchPanel(false)} className="text-muted-foreground h-6 w-6 p-0">
                <X className="w-3 h-3" />
              </Button>
            </div>

            {searchRunning ? (
              <div className="flex flex-col items-center py-10 gap-3">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
                <p className="text-muted-foreground text-xs text-center">Running sanctions, adverse media, corporate registry, and PEP checks...</p>
              </div>
            ) : searchResults ? (
              <div className="space-y-4">
                {/* Summary */}
                <div className="bg-card/60 rounded-lg p-3">
                  <p className="text-foreground text-xs leading-relaxed">{searchResults.searchSummary}</p>
                </div>

                {/* PEP Status */}
                <div>
                  <h4 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider mb-2">PEP Status</h4>
                  <div className={`rounded-lg p-3 ${searchResults.pepStatus?.isPep ? "bg-red-500/10 border border-red-500/30" : "bg-green-500/10 border border-green-500/30"}`}>
                    <p className={`text-xs font-medium ${searchResults.pepStatus?.isPep ? "text-red-400" : "text-green-400"}`}>
                      {searchResults.pepStatus?.isPep ? "PEP IDENTIFIED" : "No PEP Match"}
                    </p>
                    {searchResults.pepStatus?.details && <p className="text-muted-foreground text-xs mt-1">{searchResults.pepStatus.details}</p>}
                  </div>
                </div>

                {/* Sanctions */}
                {searchResults.sanctionsHits?.length > 0 && (
                  <div>
                    <h4 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider mb-2">Sanctions Hits ({searchResults.sanctionsHits.length})</h4>
                    <div className="space-y-2">
                      {searchResults.sanctionsHits.map((hit: any, i: number) => (
                        <div key={i} className="bg-red-500/10 border border-red-500/20 rounded-lg p-2">
                          <div className="flex justify-between items-start">
                            <span className="text-red-400 text-xs font-medium">{hit.list}</span>
                            <span className="text-red-300 text-xs">{hit.confidence}%</span>
                          </div>
                          <p className="text-muted-foreground text-xs mt-1">{hit.details}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Adverse Media */}
                {searchResults.adverseMedia?.length > 0 && (
                  <div>
                    <h4 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider mb-2">Adverse Media ({searchResults.adverseMedia.length})</h4>
                    <div className="space-y-2">
                      {searchResults.adverseMedia.map((item: any, i: number) => (
                        <div key={i} className="bg-card/60 rounded-lg p-2">
                          <p className="text-foreground text-xs font-medium">{item.headline}</p>
                          <p className="text-muted-foreground text-xs">{item.source} · {item.date}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Corporate Filings */}
                {searchResults.corporateFilings?.length > 0 && (
                  <div>
                    <h4 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider mb-2">Corporate Filings ({searchResults.corporateFilings.length})</h4>
                    <div className="space-y-2">
                      {searchResults.corporateFilings.map((f: any, i: number) => (
                        <div key={i} className="bg-card/60 rounded-lg p-2">
                          <p className="text-foreground text-xs font-medium">{f.entityName}</p>
                          <p className="text-muted-foreground text-xs">{f.registry} · {f.role} · {f.status}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
