import SopDownloadButton from "@/components/SopDownloadButton";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { useLocation } from "wouter";
import {
  FileText, Search, Shield, Globe, AlertTriangle,
  Plus, ArrowRight, ExternalLink, Loader2,
  Clock, CheckCircle2, FileEdit, Archive,
  BarChart2, Zap, BookOpen, TrendingUp, Download, Link
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const REPORT_TYPES = ["orp", "ddrs", "era", "tra", "intel", "investigation", "other"] as const;
const STATUSES = ["draft", "in_review", "approved", "published", "archived"] as const;
const PRIORITIES = ["low", "medium", "high", "critical"] as const;

const STATUS_COLORS: Record<string, string> = {
  draft: "#8b949e",
  in_review: "#ffa502",
  approved: "#2ed573",
  published: "#1e90ff",
  archived: "#444",
};

const TYPE_LABELS: Record<string, string> = {
  investigation: "Investigation",
  ddrs: "Due Diligence",
  orp: "ORP",
  tra: "TRA",
  era: "ERA",
  intel: "Intel",
  other: "Other",
};

const TYPE_COLORS: Record<string, string> = {
  investigation: "#1e90ff",
  ddrs: "#1a3c6e",
  orp: "#7c3aed",
  tra: "#FF6B35",
  era: "#FF6B35",
  intel: "#2ed573",
  other: "#8b949e",
};

interface ReportCard {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  accentClass: string;
  accentColor: string;
  iconBg: string;
  iconColor: string;
  features: string[];
  statsKey: "investigation" | "ddrs" | "orp" | "ra" | "fincrime" | "crypto";
  newType: typeof REPORT_TYPES[number];
  toolPath: string;
}

const REPORT_CARDS: ReportCard[] = [
  {
    id: "investigation",
    title: "Investigation Report",
    description: "Build comprehensive investigation reports with CCTV timeline, badge access analysis, AI-generated executive summaries, and Google Docs export.",
    icon: <Search className="w-7 h-7" />,
    accentClass: "investigation",
    accentColor: "linear-gradient(90deg, #1a5fb4, #4a90d9)",
    iconBg: "linear-gradient(135deg, #e8f0fe, #d0e1fd)",
    iconColor: "#1a5fb4",
    features: [
      "Timeline builder from CCTV notes",
      "AI executive summary generation",
      "Grammar & tone checker",
      "Google Docs export",
      "Workflow: Draft → Review → Complete",
      "Collaborator management",
    ],
    statsKey: "investigation",
    newType: "investigation",
    toolPath: "/tool/investigation-report",
  },
  {
    id: "ddrs",
    title: "Due Diligence Report",
    description: "Due Diligence Risk Scanner — structured research tool with AI-powered prompts, OSINT search launchers, and professional report export.",
    icon: <Shield className="w-7 h-7" />,
    accentClass: "ddrs",
    accentColor: "linear-gradient(90deg, #1a3c6e, #1a5fb4)",
    iconBg: "linear-gradient(135deg, #e8f0fe, #c5d9f5)",
    iconColor: "#1a3c6e",
    features: [
      "Entity & individual due diligence",
      "AI research prompt library",
      "OSINT search launchers",
      "Adverse media screening",
      "Workflow: Draft → SME Review → Final",
      "Google Docs export with custom branding",
    ],
    statsKey: "ddrs",
    newType: "ddrs",
    toolPath: "/tool/ddrs-report",
  },
  {
    id: "orp",
    title: "Online Risk Profile",
    description: "Comprehensive online presence assessment — social media, negative media, family connections, cyber risks, and PII management with compliance checklist.",
    icon: <Globe className="w-7 h-7" />,
    accentClass: "orp",
    accentColor: "linear-gradient(90deg, #7c3aed, #a78bfa)",
    iconBg: "linear-gradient(135deg, #f3e8ff, #e0cffc)",
    iconColor: "#7c3aed",
    features: [
      "7-section compliance checklist",
      "PII management (encrypted)",
      "50+ OSINT search launchers",
      "Risk badge auto-calculation",
      "Workflow timer & audit log",
      "Google Docs export",
    ],
    statsKey: "orp",
    newType: "orp",
    toolPath: "/tool/online-risk-profile",
  },
  {
    id: "ra",
    title: "Risk Assessment",
    description: "Travel Risk Assessment (TRA) and Event Risk Assessment (ERA) — structured threat analysis with AI-powered risk scoring and professional report generation.",
    icon: <AlertTriangle className="w-7 h-7" />,
    accentClass: "ra",
    accentColor: "linear-gradient(90deg, #FF6B35, #ff9f6b)",
    iconBg: "linear-gradient(135deg, #fff0e8, #ffe0cc)",
    iconColor: "#FF6B35",
    features: [
      "TRA: Travel Risk Assessment",
      "ERA: Event Risk Assessment",
      "AI threat analysis prompts",
      "Risk rating: Low → Critical",
      "Workflow: Draft → Review → Final",
      "Google Docs export with branding",
    ],
    statsKey: "ra",
    newType: "tra",
    toolPath: "/tool/risk-assessment",
  },
  {
    id: "fincrime",
    title: "Financial Crime Investigation",
    description: "Structured financial crime investigation reports — entity mapping, transaction timelines, UBO analysis, sanctions screening, and AI-powered typology identification with automated OSINT searches.",
    icon: <Shield className="w-7 h-7" />,
    accentClass: "fincrime",
    accentColor: "linear-gradient(90deg, #065f46, #10b981)",
    iconBg: "linear-gradient(135deg, #d1fae5, #a7f3d0)",
    iconColor: "#065f46",
    features: [
      "Entity & corporate structure mapping",
      "Transaction timeline & fund flow analysis",
      "UBO / beneficial ownership tracing",
      "Sanctions & PEP screening (OFAC, UN, EU)",
      "AI typology identification",
      "Automated OSINT search launchers",
    ],
    statsKey: "fincrime",
    newType: "investigation",
    toolPath: "/tool/financial-crime-report",
  },
  {
    id: "crypto",
    title: "Crypto Investigation",
    description: "Blockchain forensics and on-chain financial crime reports — wallet profiling, transaction graph analysis, mixer/tumbler detection, exchange counterparty identification, and risk scoring.",
    icon: <Link className="w-7 h-7" />,
    accentClass: "crypto",
    accentColor: "linear-gradient(90deg, #4c1d95, #7c3aed)",
    iconBg: "linear-gradient(135deg, #ede9fe, #ddd6fe)",
    iconColor: "#4c1d95",
    features: [
      "Wallet / address profiling",
      "Transaction graph & fund flow tracing",
      "Mixer / tumbler / bridge detection",
      "Exchange & counterparty identification",
      "On/off ramp analysis",
      "AI-powered risk scoring & attribution",
    ],
    statsKey: "crypto",
    newType: "investigation",
    toolPath: "/tool/crypto-report",
  },
];

const QUICK_ACTIONS = [
  { label: "New Investigation", icon: <Search className="w-4 h-4" />, type: "investigation", path: "/tool/investigation-report" },
  { label: "New Due Diligence", icon: <Shield className="w-4 h-4" />, type: "ddrs", path: "/tool/ddrs-report" },
  { label: "New ORP", icon: <Globe className="w-4 h-4" />, type: "orp", path: "/tool/online-risk-profile" },
  { label: "New TRA", icon: <AlertTriangle className="w-4 h-4" />, type: "tra", path: "/tool/risk-assessment" },
  { label: "New FinCrime", icon: <Shield className="w-4 h-4" />, type: "investigation", path: "/tool/financial-crime-report" },
  { label: "New Crypto", icon: <Link className="w-4 h-4" />, type: "investigation", path: "/tool/crypto-report" },
];

export default function Reports() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [addOpen, setAddOpen] = useState(false);
  const [newType, setNewType] = useState<typeof REPORT_TYPES[number]>("investigation");
  const [form, setForm] = useState({
    title: "",
    type: "investigation" as typeof REPORT_TYPES[number],
    subject: "",
    region: "",
    priority: "medium" as typeof PRIORITIES[number],
    summary: "",
    assignedTo: user?.name ?? "",
    docsUrl: "",
  });

  const [selectedReports, setSelectedReports] = useState<Set<number>>(new Set());
  const [batchExporting, setBatchExporting] = useState(false);
  const { data: stats, isLoading: statsLoading } = trpc.report.stats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: recentReports, refetch } = trpc.report.recent.useQuery({ limit: 8 });
  const { data: recentExports = [], refetch: refetchExports } = trpc.exports.list.useQuery({ limit: 10 });
  const logExportMut = trpc.exports.log.useMutation({ onSuccess: () => refetchExports() });

  const handleBatchOpen = async () => {
    if (selectedReports.size === 0) return;
    setBatchExporting(true);
    const selected = (recentReports ?? []).filter(r => selectedReports.has(r.id) && r.docsUrl);
    if (selected.length === 0) { toast.error("No selected reports have a Google Docs URL."); setBatchExporting(false); return; }
    selected.forEach(r => window.open(r.docsUrl!, "_blank"));
    for (const r of selected) {
      await logExportMut.mutateAsync({ reportType: r.type ?? "other", title: r.title, docsUrl: r.docsUrl!, fileCount: 1 });
    }
    toast.success(`Opened ${selected.length} report${selected.length > 1 ? "s" : ""} in new tabs`);
    setSelectedReports(new Set());
    setBatchExporting(false);
  };

  const createMut = trpc.report.create.useMutation({
    onSuccess: () => {
      refetch();
      setAddOpen(false);
      setForm({ title: "", type: "investigation", subject: "", region: "", priority: "medium", summary: "", assignedTo: user?.name ?? "", docsUrl: "" });
      toast.success("Report created successfully");
    },
    onError: () => toast.error("Failed to create report"),
  });

  const handleQuickAction = (path: string) => {
    navigate(path);
  };

  const getStatsForCard = (key: ReportCard["statsKey"]) => {
    if (!stats) return { drafts: 0, pending: 0, completed: 0 };
    if (key === "fincrime" || key === "crypto") return { drafts: 0, pending: 0, completed: 0 };
    return (stats as any)[key] ?? { drafts: 0, pending: 0, completed: 0 };
  };

  const formatDate = (d: Date | string) => {
    const date = new Date(d);
    return date.toLocaleDateString("en-IE", { day: "2-digit", month: "short", year: "numeric" });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-8">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div
        className="rounded-2xl overflow-hidden relative"
        style={{
          background: "linear-gradient(135deg, #1a3c6e 0%, #1a5fb4 50%, #4a90d9 100%)",
          padding: "48px 40px 56px",
        }}
      >
        {/* decorative circles */}
        <div className="absolute top-0 right-0 w-96 h-96 rounded-full opacity-10"
          style={{ background: "radial-gradient(circle, white 0%, transparent 70%)", transform: "translate(30%, -30%)" }} />
        <div className="absolute bottom-0 left-10 w-72 h-72 rounded-full opacity-5"
          style={{ background: "radial-gradient(circle, white 0%, transparent 70%)", transform: "translateY(40%)" }} />

        <div className="relative z-10 text-center">
          <div className="flex items-center justify-center gap-4 mb-5">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
              style={{ background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.2)", backdropFilter: "blur(10px)" }}>
              <FileText className="w-8 h-8 text-foreground" />
            </div>
            <div className="text-left">
              <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Report Builder Suite</h1>
            <SopDownloadButton sopKey="reports-dashboard" label="SOP & Working Instructions" variant="compact" />
              <p className="text-sm text-foreground/80 mt-1">Professional Report Generation</p>
            </div>
          </div>
          <p className="text-foreground/75 text-sm max-w-xl mx-auto leading-relaxed">
            Build, manage, and export professional security reports — Investigation, Due Diligence, Online Risk Profile, and Risk Assessment.
          </p>
          <div className="inline-flex items-center gap-2 mt-4 px-4 py-1.5 rounded-full text-xs font-medium text-foreground"
            style={{ background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.2)" }}>
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            {statsLoading ? "Loading…" : `${stats?.total ?? 0} total reports in system`}
          </div>
        </div>
      </div>

      {/* ── Quick Actions ──────────────────────────────────────────────────── */}
      <div className="bg-card rounded-2xl border border-border p-6">
        <h3 className="text-sm font-semibold text-muted-foreground mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-blue-500" />
          Quick Actions
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {QUICK_ACTIONS.map(action => (
            <button
              key={action.type}
              onClick={() => handleQuickAction(action.path)}
              className="flex items-center gap-3 px-4 py-3 rounded-xl border border-border bg-muted/40 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition-all text-sm font-medium text-foreground group"
            >
              <span className="text-muted-foreground group-hover:text-blue-600 transition-colors">{action.icon}</span>
              {action.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── 4 Report-Type Cards ────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
        {REPORT_CARDS.map(card => {
          const s = getStatsForCard(card.statsKey);
          return (
            <div
              key={card.id}
              className="bg-card rounded-2xl border-2 border-border overflow-hidden hover:border-blue-400 hover:shadow-xl transition-all duration-300 cursor-pointer group"
              onClick={() => navigate(card.toolPath)}
            >
              {/* accent bar */}
              <div className="h-1.5 w-full" style={{ background: card.accentColor }} />

              <div className="p-8">
                {/* icon row */}
                <div className="flex items-start justify-between mb-5">
                  <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
                    style={{ background: card.iconBg, color: card.iconColor }}>
                    {card.icon}
                  </div>
                  <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center group-hover:bg-blue-600 transition-colors">
                    <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                  </div>
                </div>

                {/* title + description */}
                <h2 className="text-xl font-bold text-foreground mb-2">{card.title}</h2>
                <p className="text-sm text-muted-foreground leading-relaxed mb-6">{card.description}</p>

                {/* feature grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-6">
                  {card.features.map(f => (
                    <div key={f} className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded-lg px-3 py-2">
                      <CheckCircle2 className="w-3 h-3 text-green-500 flex-shrink-0" />
                      {f}
                    </div>
                  ))}
                </div>

                {/* stats bar */}
                <div className="flex gap-4 pt-5 border-t border-border">
                  <div className="flex-1 text-center">
                    <div className="text-2xl font-bold" style={{ color: card.iconColor }}>{s.drafts}</div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wide mt-0.5">Drafts</div>
                  </div>
                  <div className="flex-1 text-center">
                    <div className="text-2xl font-bold text-amber-500">{s.pending}</div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wide mt-0.5">Pending</div>
                  </div>
                  <div className="flex-1 text-center">
                    <div className="text-2xl font-bold text-green-500">{s.completed}</div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wide mt-0.5">Completed</div>
                  </div>
                  {card.statsKey === "ra" && "tra" in s && (
                    <>
                      <div className="flex-1 text-center">
                        <div className="text-2xl font-bold text-orange-400">{(s as any).tra}</div>
                        <div className="text-xs text-muted-foreground uppercase tracking-wide mt-0.5">TRA</div>
                      </div>
                      <div className="flex-1 text-center">
                        <div className="text-2xl font-bold text-orange-600">{(s as any).era}</div>
                        <div className="text-xs text-muted-foreground uppercase tracking-wide mt-0.5">ERA</div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Recent Activity + Add Report ──────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Recent Reports */}
        <div className="lg:col-span-2 bg-card rounded-2xl border border-border overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <div className="flex items-center gap-3">
              <h3 className="font-semibold text-foreground flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-500" />
                Recent Reports
              </h3>
              {selectedReports.size > 0 && (
                <button
                  onClick={handleBatchOpen}
                  disabled={batchExporting}
                  className="flex items-center gap-1.5 text-xs px-3 py-1 rounded-lg font-medium bg-blue-500/10 text-primary border border-blue-500/30 hover:bg-blue-500/20 transition-colors disabled:opacity-50"
                >
                  {batchExporting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                  Open {selectedReports.size} in Docs
                </button>
              )}
            </div>
            <Dialog open={addOpen} onOpenChange={setAddOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-1.5">
                  <Plus className="w-3.5 h-3.5" />
                  Log Report
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Log New Report</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-2">
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Title *</label>
                    <Input placeholder="Report title" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Type</label>
                      <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v as any }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {REPORT_TYPES.map(t => <SelectItem key={t} value={t}>{TYPE_LABELS[t] ?? t}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Priority</label>
                      <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v as any }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {PRIORITIES.map(p => <SelectItem key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Subject</label>
                      <Input placeholder="Subject name" value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Region</label>
                      <Input placeholder="e.g. EMEA" value={form.region} onChange={e => setForm(f => ({ ...f, region: e.target.value }))} />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Assigned To</label>
                    <Input placeholder="Analyst name" value={form.assignedTo} onChange={e => setForm(f => ({ ...f, assignedTo: e.target.value }))} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Summary</label>
                    <Textarea placeholder="Brief summary…" rows={3} value={form.summary} onChange={e => setForm(f => ({ ...f, summary: e.target.value }))} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Google Docs URL</label>
                    <Input placeholder="https://docs.google.com/…" value={form.docsUrl} onChange={e => setForm(f => ({ ...f, docsUrl: e.target.value }))} />
                  </div>
                  <Button
                    className="w-full"
                    disabled={!form.title || createMut.isPending}
                    onClick={() => createMut.mutate(form)}
                  >
                    {createMut.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                    Create Report
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          <div className="divide-y divide-border">
            {!recentReports || recentReports.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <FileEdit className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No reports logged yet.</p>
                <p className="text-xs text-muted-foreground/60 mt-1">Use the builder tools above or click "Log Report" to add one.</p>
              </div>
            ) : (
              recentReports.map(r => (
                <div
                  key={r.id}
                  className={`flex items-center gap-4 px-6 py-3.5 hover:bg-muted/30 transition-colors cursor-pointer ${
                    selectedReports.has(r.id) ? "bg-blue-500/5 border-l-2 border-blue-500" : ""
                  }`}
                  onClick={() => setSelectedReports(prev => {
                    const next = new Set(prev);
                    next.has(r.id) ? next.delete(r.id) : next.add(r.id);
                    return next;
                  })}
                >
                  <input
                    type="checkbox"
                    checked={selectedReports.has(r.id)}
                    onChange={() => {}}
                    className="w-3.5 h-3.5 rounded accent-blue-500 flex-shrink-0"
                    onClick={e => e.stopPropagation()}
                  />
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ background: `${TYPE_COLORS[r.type ?? "other"]}18`, color: TYPE_COLORS[r.type ?? "other"] }}>
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{r.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {r.subject ? `${r.subject} · ` : ""}{r.assignedTo ?? "Unassigned"} · {formatDate(r.updatedAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Badge variant="outline" className="text-xs" style={{ borderColor: TYPE_COLORS[r.type ?? "other"], color: TYPE_COLORS[r.type ?? "other"] }}>
                      {TYPE_LABELS[r.type ?? "other"]}
                    </Badge>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                      style={{ background: `${STATUS_COLORS[r.status ?? "draft"]}20`, color: STATUS_COLORS[r.status ?? "draft"] }}>
                      {r.status?.replace("_", " ")}
                    </span>
                    {r.docsUrl && (
                      <a href={r.docsUrl} target="_blank" rel="noopener noreferrer"
                        onClick={e => e.stopPropagation()}
                        className="text-muted-foreground hover:text-blue-500 transition-colors">
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Summary sidebar */}
        <div className="space-y-4">
          {/* Total stats */}
          <div className="bg-card rounded-2xl border border-border p-5">
            <h3 className="font-semibold text-foreground flex items-center gap-2 mb-4">
              <BarChart2 className="w-4 h-4 text-blue-500" />
              Report Summary
            </h3>
            <div className="space-y-3">
              {[
                { label: "Investigation", key: "investigation", color: "#1a5fb4" },
                { label: "Due Diligence", key: "ddrs", color: "#1a3c6e" },
                { label: "ORP", key: "orp", color: "#7c3aed" },
                { label: "Risk Assessments", key: "ra", color: "#FF6B35" },
              ].map(row => {
                const s = getStatsForCard(row.key as ReportCard["statsKey"]);
                const total = s.drafts + s.pending + s.completed;
                return (
                  <div key={row.key} className="flex items-center gap-3">
                    <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: row.color }} />
                    <span className="text-sm text-foreground flex-1">{row.label}</span>
                    <span className="text-sm font-bold text-foreground">{statsLoading ? "…" : total}</span>
                  </div>
                );
              })}
              <div className="pt-3 mt-3 border-t border-border flex items-center justify-between">
                <span className="text-sm font-semibold text-foreground">Total</span>
                <span className="text-lg font-extrabold text-blue-600">{statsLoading ? "…" : stats?.total ?? 0}</span>
              </div>
            </div>
          </div>

          {/* Builder shortcuts */}
          <div className="bg-card rounded-2xl border border-border p-5">
            <h3 className="font-semibold text-foreground flex items-center gap-2 mb-4">
              <BookOpen className="w-4 h-4 text-purple-500" />
              Open Builder
            </h3>
            <div className="space-y-2">
              {REPORT_CARDS.map(card => (
                <button
                  key={card.id}
                  onClick={() => navigate(card.toolPath)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-muted/50 transition-colors text-left group"
                >
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ background: card.iconBg, color: card.iconColor }}>
                    <span className="scale-75">{card.icon}</span>
                  </div>
                  <span className="text-sm font-medium text-foreground flex-1">{card.title}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground transition-colors" />
                </button>
              ))}
            </div>
          </div>

          {/* Recent Exports History */}
          <div className="bg-card rounded-2xl border border-border overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-border">
              <h3 className="font-semibold text-foreground flex items-center gap-2 text-sm">
                <Download className="w-4 h-4 text-green-500" />
                Recent Exports
              </h3>
              <button onClick={() => refetchExports()} className="text-xs text-muted-foreground hover:text-foreground">
                Refresh
              </button>
            </div>
            <div className="divide-y divide-border">
              {recentExports.length === 0 ? (
                <div className="px-5 py-6 text-center">
                  <Download className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground">No exports yet.</p>
                </div>
              ) : (
                recentExports.map(ex => (
                  <div key={ex.id} className="flex items-center gap-3 px-5 py-2.5 hover:bg-muted/30 transition-colors">
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 bg-green-500/10">
                      <FileText className="w-3.5 h-3.5 text-green-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-foreground truncate">{ex.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {ex.reportType.toUpperCase()} · {ex.exportedBy ?? "Unknown"} · {new Date(ex.createdAt).toLocaleDateString("en-IE", { day: "2-digit", month: "short" })}
                      </p>
                    </div>
                    <a href={ex.docsUrl} target="_blank" rel="noopener noreferrer"
                      className="text-muted-foreground hover:text-green-500 transition-colors flex-shrink-0">
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Tips */}
          <div className="bg-blue-50 dark:bg-blue-950/20 rounded-2xl border border-blue-200 dark:border-blue-800 p-5">
            <h3 className="font-semibold text-blue-800 dark:text-primary flex items-center gap-2 mb-3">
              <TrendingUp className="w-4 h-4" />
              Workflow Tips
            </h3>
            <ul className="space-y-2 text-xs text-blue-700 dark:text-primary">
              <li className="flex gap-2"><span className="font-bold">1.</span> Open the builder tool for your report type</li>
              <li className="flex gap-2"><span className="font-bold">2.</span> Complete all sections using AI-assisted prompts</li>
              <li className="flex gap-2"><span className="font-bold">3.</span> Export to Google Docs with one click</li>
              <li className="flex gap-2"><span className="font-bold">4.</span> Log the completed report here for tracking</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
