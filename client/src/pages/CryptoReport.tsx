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
  AlertTriangle, FileText, Wand2,
  X, CheckCircle, Loader2, Zap, Link, Activity, Eye
} from "lucide-react";
import { SopRecommendations } from "@/components/SopRecommendations";

type WorkflowStatus = "analyst_draft" | "sme_review" | "analyst_accept" | "finalized";
type RiskRating = "Low" | "Medium" | "High" | "Critical";
type CryptoCategory = "Fraud / Scam" | "Money Laundering" | "Ransomware" | "Darknet Market" | "Sanctions Evasion" | "Theft / Hack" | "Mixer / Tumbler" | "NFT Fraud" | "Other";
type Network = "Bitcoin" | "Ethereum" | "Tron" | "Solana" | "BNB Chain" | "Polygon" | "Other";

interface CryptoLocal {
  id?: number;
  reportRef?: string;
  caseName: string;
  walletAddress: string;
  network: Network;
  category: CryptoCategory;
  riskRating: RiskRating;
  workflowStatus: WorkflowStatus;
  investigator?: string;
  isHighPriority: boolean;
  execSummary?: string;
  walletProfile?: string;
  transactionGraph?: string;
  exchangeCounterparty?: string;
  mixerTumblerDetection?: string;
  riskScoring?: string;
  attributionClustering?: string;
  onOffRampAnalysis?: string;
  findingsReferral?: string;
  doneExecSummary?: boolean;
  doneWalletProfile?: boolean;
  doneTransactionGraph?: boolean;
  doneExchangeCounterparty?: boolean;
  doneMixerTumbler?: boolean;
  doneRiskScoring?: boolean;
  doneAttribution?: boolean;
  doneOnOffRamp?: boolean;
  doneFindingsReferral?: boolean;
}

const CATEGORIES: CryptoCategory[] = [
  "Fraud / Scam", "Money Laundering", "Ransomware", "Darknet Market",
  "Sanctions Evasion", "Theft / Hack", "Mixer / Tumbler", "NFT Fraud", "Other"
];
const RISK_RATINGS: RiskRating[] = ["Low", "Medium", "High", "Critical"];
const NETWORKS: Network[] = ["Bitcoin", "Ethereum", "Tron", "Solana", "BNB Chain", "Polygon", "Other"];

const SECTIONS = [
  { id: "execSummary", label: "Executive Summary", doneKey: "doneExecSummary", icon: FileText },
  { id: "walletProfile", label: "Wallet / Address Profile", doneKey: "doneWalletProfile", icon: Link },
  { id: "transactionGraph", label: "Transaction Graph Analysis", doneKey: "doneTransactionGraph", icon: Activity },
  { id: "exchangeCounterparty", label: "Exchange & Counterparty ID", doneKey: "doneExchangeCounterparty", icon: Search },
  { id: "mixerTumblerDetection", label: "Mixer / Tumbler / Bridge Detection", doneKey: "doneMixerTumbler", icon: AlertTriangle },
  { id: "riskScoring", label: "Risk Scoring", doneKey: "doneRiskScoring", icon: Zap },
  { id: "attributionClustering", label: "Attribution & Clustering", doneKey: "doneAttribution", icon: Eye },
  { id: "onOffRampAnalysis", label: "On/Off Ramp Analysis", doneKey: "doneOnOffRamp", icon: Activity },
  { id: "findingsReferral", label: "Findings & Referral Recommendation", doneKey: "doneFindingsReferral", icon: CheckCircle },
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

const networkColor = (n: Network) =>
  n === "Bitcoin" ? "bg-orange-500/20 text-orange-400" :
  n === "Ethereum" ? "bg-blue-500/20 text-primary" :
  n === "Tron" ? "bg-red-500/20 text-red-400" :
  n === "Solana" ? "bg-purple-500/20 text-purple-400" :
  "bg-muted/20 text-muted-foreground";

const EMPTY: CryptoLocal = {
  caseName: "", walletAddress: "", network: "Ethereum",
  category: "Fraud / Scam", riskRating: "Medium",
  workflowStatus: "analyst_draft", isHighPriority: false,
};

export default function CryptoReport() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const [view, setView] = useState<"list" | "editor">("list");
  const { exportToPdf, exporting } = usePdfExport();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [report, setReport] = useState<CryptoLocal>({ ...EMPTY });
  const [activeSection, setActiveSection] = useState(0);
  const [aiLoading, setAiLoading] = useState<string | null>(null);
  const [agentRunning, setAgentRunning] = useState(false);
  const [chainRunning, setChainRunning] = useState(false);
  const [chainResults, setChainResults] = useState<any>(null);
  const [showChainPanel, setShowChainPanel] = useState(false);

  const { data: list = [], isLoading } = trpc.crypto.list.useQuery({ search });
  const saveMut = trpc.crypto.save.useMutation({ onSuccess: () => utils.crypto.list.invalidate() });
  const deleteMut = trpc.crypto.delete.useMutation({ onSuccess: () => utils.crypto.list.invalidate() });
  const aiSectionMut = trpc.crypto.aiWriteSection.useMutation();
  const agentMut = trpc.crypto.agentRunInvestigation.useMutation();
  const chainMut = trpc.crypto.runBlockchainSearch.useMutation();

  const openNew = () => {
    setReport({ ...EMPTY, investigator: user?.name ?? "" });
    setSelectedId(null);
    setActiveSection(0);
    setChainResults(null);
    setView("editor");
  };

  const openExisting = (row: any) => {
    setReport({ ...row });
    setSelectedId(row.id);
    setActiveSection(0);
    setChainResults(null);
    setView("editor");
  };

  const handleSave = useCallback(async () => {
    try {
      const saved = await saveMut.mutateAsync({ ...report, id: selectedId ?? undefined } as any);
      if (saved && !selectedId) setSelectedId((saved as any).id ?? null);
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
        walletAddress: report.walletAddress,
        blockchain: (report as any).blockchain ?? report.network ?? "Unknown",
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
        walletAddress: report.walletAddress,
        blockchain: (report as any).blockchain ?? report.network ?? "Unknown",
        category: report.category,
      });
      if (result) setReport({ ...result } as any);
      toast.success("Full blockchain investigation completed by AI agent");
    } catch {
      toast.error("Agent investigation failed");
    } finally {
      setAgentRunning(false);
    }
  };

  const handleChainSearch = async () => {
    setChainRunning(true);
    setShowChainPanel(true);
    try {
      const results = await chainMut.mutateAsync({
        walletAddress: report.walletAddress,
        blockchain: (report as any).blockchain ?? report.network ?? "Unknown",
        category: report.category,
      });
      setChainResults(results);
      toast.success("Blockchain searches complete");
    } catch {
      toast.error("Blockchain search failed");
    } finally {
      setChainRunning(false);
    }
  };

  const completedSections = SECTIONS.filter(s => (report as any)[s.doneKey]).length;
  const progress = Math.round((completedSections / SECTIONS.length) * 100);

  // ─── LIST VIEW ───────────────────────────────────────────────────────────────
  if (view === "list") {
    return (
      <div className="min-h-screen bg-background text-foreground p-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-violet-500 to-purple-700 flex items-center justify-center">
                  <Link className="w-5 h-5 text-foreground" />
                </div>
                <h1 className="text-2xl font-bold text-foreground">Crypto Investigations</h1>
              </div>
              <p className="text-muted-foreground text-sm">Blockchain forensics, wallet tracing, and on-chain financial crime reports</p>
            </div>
            <Button onClick={openNew} className="bg-violet-600 hover:bg-violet-700 text-foreground gap-2">
              <Plus className="w-4 h-4" /> New Crypto Investigation
            </Button>
          </div>

          <div className="relative mb-6">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search by case name, wallet address, or reference..."
              className="pl-10 bg-card/50 border-border text-foreground placeholder:text-muted-foreground" />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {[
              { label: "Total Cases", value: list.length, color: "text-foreground" },
              { label: "High / Critical", value: list.filter((r: any) => r.riskRating === "High" || r.riskRating === "Critical").length, color: "text-red-400" },
              { label: "In Progress", value: list.filter((r: any) => r.workflowStatus === "analyst_draft" || r.workflowStatus === "sme_review").length, color: "text-violet-400" },
              { label: "Finalized", value: list.filter((r: any) => r.workflowStatus === "finalized").length, color: "text-green-400" },
            ].map(stat => (
              <div key={stat.label} className="bg-card/40 border border-border/50 rounded-xl p-4">
                <p className="text-muted-foreground text-xs mb-1">{stat.label}</p>
                <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
              </div>
            ))}
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-violet-500" /></div>
          ) : list.length === 0 ? (
            <div className="text-center py-20 text-muted-foreground">
              <Link className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No crypto investigations yet. Create your first blockchain forensics report.</p>
            </div>
          ) : (
            <div className="bg-card/30 border border-border/50 rounded-xl overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border/50">
                    <th className="text-left p-4 text-muted-foreground text-xs font-medium uppercase tracking-wider">Reference</th>
                    <th className="text-left p-4 text-muted-foreground text-xs font-medium uppercase tracking-wider">Case / Wallet</th>
                    <th className="text-left p-4 text-muted-foreground text-xs font-medium uppercase tracking-wider">Network</th>
                    <th className="text-left p-4 text-muted-foreground text-xs font-medium uppercase tracking-wider">Category</th>
                    <th className="text-left p-4 text-muted-foreground text-xs font-medium uppercase tracking-wider">Risk</th>
                    <th className="text-left p-4 text-muted-foreground text-xs font-medium uppercase tracking-wider">Status</th>
                    <th className="p-4"></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((row: any) => (
                    <tr key={row.id}
                      className="border-b border-border/30 hover:bg-muted/20 cursor-pointer transition-colors"
                      onClick={() => openExisting(row)}>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          {row.isHighPriority && <AlertTriangle className="w-3 h-3 text-red-400" />}
                          <span className="text-violet-400 font-mono text-sm">{row.reportRef}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <p className="text-foreground font-medium text-sm">{row.caseName}</p>
                        <p className="text-muted-foreground text-xs font-mono truncate max-w-[200px]">{row.walletAddress}</p>
                      </td>
                      <td className="p-4">
                        <Badge className={`text-xs ${networkColor(row.network)}`}>{row.network}</Badge>
                      </td>
                      <td className="p-4 text-foreground text-sm">{row.category}</td>
                      <td className="p-4">
                        <Badge className={`text-xs border ${riskColor(row.riskRating)}`}>{row.riskRating}</Badge>
                      </td>
                      <td className="p-4">
                        <Badge className="text-xs bg-muted/20 text-muted-foreground">
                          {WORKFLOW_STAGES.find(s => s.id === row.workflowStatus)?.label ?? row.workflowStatus}
                        </Badge>
                      </td>
                      <td className="p-4">
                        <Button variant="ghost" size="sm"
                          onClick={e => { e.stopPropagation(); deleteMut.mutate({ id: row.id }); }}
                          className="text-muted-foreground hover:text-red-400">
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
      <div className="border-b border-border/50 bg-background/80 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setView("list")} className="text-muted-foreground hover:text-foreground gap-1">
            <ChevronLeft className="w-4 h-4" /> Back
          </Button>
          <div className="w-px h-5 bg-muted" />
          <Link className="w-4 h-4 text-violet-400" />
          <span className="text-foreground font-medium text-sm">{report.caseName || "New Crypto Investigation"}</span>
          {report.reportRef && <span className="text-violet-400 font-mono text-xs">{report.reportRef}</span>}
          {report.isHighPriority && <Badge className="bg-red-500/20 text-red-400 text-xs">HIGH PRIORITY</Badge>}
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 mr-4">
            <div className="w-24 h-1.5 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-violet-500 rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>
            <span className="text-muted-foreground text-xs">{progress}%</span>
          </div>
          <Button variant="outline" size="sm" onClick={handleChainSearch}
            disabled={chainRunning || !report.walletAddress}
            className="border-blue-500/40 text-primary hover:bg-blue-500/10 gap-1 text-xs">
            {chainRunning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Activity className="w-3 h-3" />}
            Blockchain Search
          </Button>
          <Button variant="outline" size="sm" onClick={handleAgentRun}
            disabled={agentRunning || !report.walletAddress}
            className="border-violet-500/40 text-violet-400 hover:bg-violet-500/10 gap-1 text-xs">
            {agentRunning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
            {agentRunning ? "Tracing Chain..." : "Run Full Investigation"}
          </Button>
          <Button size="sm" onClick={handleSave} disabled={saveMut.isPending} className="bg-violet-600 hover:bg-violet-700 gap-1 text-xs">
            {saveMut.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
            Save
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => exportToPdf("crypto-report-content", `Crypto-${report.caseName || "Report"}-${new Date().toISOString().slice(0,10)}`)}
            disabled={exporting}
            className="border-violet-500/40 text-primary hover:bg-violet-500/10 gap-1 text-xs"
          >
            {exporting ? <Loader2 className="w-3 h-3 animate-spin" /> : <span>📥</span>}
            {exporting ? "Exporting..." : "Download PDF"}
          </Button>
        </div>
      </div>

      <div id="crypto-report-content" className="flex flex-1 overflow-hidden">
        {/* Left sidebar */}
        <div className="w-72 border-r border-border/50 bg-background/40 p-4 overflow-y-auto flex-shrink-0">
          <h3 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider mb-3">Investigation Details</h3>
          <div className="space-y-3">
            <div>
              <label className="text-muted-foreground text-xs mb-1 block">Case Name *</label>
              <Input value={report.caseName} onChange={e => setReport(r => ({ ...r, caseName: e.target.value }))}
                className="bg-card/60 border-border text-foreground text-sm h-8" placeholder="e.g. Operation Darkchain" />
            </div>
            <div>
              <label className="text-muted-foreground text-xs mb-1 block">Wallet Address *</label>
              <Input value={report.walletAddress} onChange={e => setReport(r => ({ ...r, walletAddress: e.target.value }))}
                className="bg-card/60 border-border text-foreground text-sm h-8 font-mono" placeholder="0x... or bc1..." />
            </div>
            <div>
              <label className="text-muted-foreground text-xs mb-1 block">Network</label>
              <select value={report.network} onChange={e => setReport(r => ({ ...r, network: e.target.value as Network }))}
                className="w-full bg-card/60 border border-border text-foreground text-sm rounded-md px-2 py-1.5">
                {NETWORKS.map(n => <option key={n}>{n}</option>)}
              </select>
            </div>
            <div>
              <label className="text-muted-foreground text-xs mb-1 block">Category</label>
              <select value={report.category} onChange={e => setReport(r => ({ ...r, category: e.target.value as CryptoCategory }))}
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

          <h3 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider mt-6 mb-3">Sections</h3>
          <div className="space-y-1">
            {SECTIONS.map((s, i) => {
              const done = (report as any)[s.doneKey];
              return (
                <button key={s.id} onClick={() => setActiveSection(i)}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs transition-colors ${
                    i === activeSection ? "bg-violet-500/20 text-violet-300" : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                  }`}>
                  {done ? <CheckCircle className="w-3 h-3 text-green-400 flex-shrink-0" /> : <div className="w-3 h-3 rounded-full border border-border flex-shrink-0" />}
                  <span className="truncate">{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main editor */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 p-6 overflow-y-auto">
            {/* SOP Recommendations */}
            <div className="mb-4">
              <SopRecommendations
                context={[report.caseName, report.walletAddress, report.network, report.category].filter(Boolean).join(" ")}
                serviceType="Crypto"
                compact
              />
            </div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <currentSection.icon className="w-5 h-5 text-violet-400" />
                <h2 className="text-lg font-semibold text-foreground">{currentSection.label}</h2>
                {(report as any)[currentSection.doneKey] && (
                  <Badge className="bg-green-500/20 text-green-400 text-xs">Complete</Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm"
                  onClick={() => handleAiSection(currentSection.id)}
                  disabled={aiLoading === currentSection.id || !report.walletAddress}
                  className="border-violet-500/40 text-violet-400 hover:bg-violet-500/10 gap-1 text-xs">
                  {aiLoading === currentSection.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3" />}
                  AI Write
                </Button>
                <Button variant="ghost" size="sm"
                  onClick={() => setReport(r => ({ ...r, [currentSection.doneKey]: !(r as any)[currentSection.doneKey] }))}
                  className={`text-xs gap-1 ${(report as any)[currentSection.doneKey] ? "text-green-400" : "text-muted-foreground"}`}>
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
              context={`crypto investigation report ${currentSection.label} section`}
              archiveConfig={(report as any).id ? { module: "crypto_report", recordId: (report as any).id, sectionKey: currentSection.id } : undefined}
              searchLaunchers={[
                { label: "Blockchain Explorer", buildUrl: (t) => `https://www.blockchain.com/explorer/search?search=${encodeURIComponent(t)}` },
                { label: "Etherscan", buildUrl: (t) => `https://etherscan.io/search?f=0&q=${encodeURIComponent(t)}` },
                { label: "Chainalysis", buildUrl: () => `https://www.chainalysis.com` },
              ]}
            />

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

        {/* Right panel — blockchain results */}
        {showChainPanel && (
          <div className="w-80 border-l border-border/50 bg-background/40 p-4 overflow-y-auto flex-shrink-0">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-foreground font-semibold text-sm flex items-center gap-2">
                <Activity className="w-4 h-4 text-violet-400" /> Blockchain Analysis
              </h3>
              <Button variant="ghost" size="sm" onClick={() => setShowChainPanel(false)} className="text-muted-foreground h-6 w-6 p-0">
                <X className="w-3 h-3" />
              </Button>
            </div>

            {chainRunning ? (
              <div className="flex flex-col items-center py-10 gap-3">
                <Loader2 className="w-8 h-8 animate-spin text-violet-400" />
                <p className="text-muted-foreground text-xs text-center">Querying blockchain explorers, exchange databases, and mixer detection services...</p>
              </div>
            ) : chainResults ? (
              <div className="space-y-4">
                <div className="bg-card/60 rounded-lg p-3">
                  <p className="text-foreground text-xs leading-relaxed">{chainResults.summary}</p>
                </div>

                {/* Wallet Stats */}
                {chainResults.walletStats && (
                  <div>
                    <h4 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider mb-2">Wallet Statistics</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {Object.entries(chainResults.walletStats).map(([k, v]) => (
                        <div key={k} className="bg-card/60 rounded-lg p-2">
                          <p className="text-muted-foreground text-xs capitalize">{k.replace(/([A-Z])/g, ' $1')}</p>
                          <p className="text-foreground text-xs font-medium">{String(v)}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Risk Flags */}
                {chainResults.riskFlags?.length > 0 && (
                  <div>
                    <h4 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider mb-2">Risk Flags ({chainResults.riskFlags.length})</h4>
                    <div className="space-y-2">
                      {chainResults.riskFlags.map((flag: any, i: number) => (
                        <div key={i} className={`rounded-lg p-2 border ${flag.severity === "critical" ? "bg-red-500/10 border-red-500/30" : flag.severity === "high" ? "bg-orange-500/10 border-orange-500/30" : "bg-yellow-500/10 border-yellow-500/30"}`}>
                          <div className="flex justify-between">
                            <span className="text-xs font-medium text-foreground">{flag.type}</span>
                            <Badge className={`text-xs ${flag.severity === "critical" ? "bg-red-500/20 text-red-400" : "bg-orange-500/20 text-orange-400"}`}>{flag.severity}</Badge>
                          </div>
                          <p className="text-muted-foreground text-xs mt-1">{flag.details}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Exchange Hits */}
                {chainResults.exchangeHits?.length > 0 && (
                  <div>
                    <h4 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider mb-2">Exchange Interactions ({chainResults.exchangeHits.length})</h4>
                    <div className="space-y-2">
                      {chainResults.exchangeHits.map((ex: any, i: number) => (
                        <div key={i} className="bg-card/60 rounded-lg p-2">
                          <p className="text-foreground text-xs font-medium">{ex.exchange}</p>
                          <p className="text-muted-foreground text-xs">{ex.direction} · {ex.amount} · {ex.date}</p>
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
