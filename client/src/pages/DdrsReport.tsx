import { useState, useEffect, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Building2, TrendingDown, Scale, Newspaper, AlertTriangle, Users, Globe, ShieldAlert,
  FileText, ChevronDown, ChevronRight, Plus, Search, Clock, CheckCircle, Circle,
  ExternalLink, Bot, Trash2, Loader2, RefreshCw, Send, ArrowLeft
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

type WorkflowStatus = "analyst_draft" | "sme_review" | "analyst_accept" | "ready";
type RiskRating = "Low" | "Medium" | "High" | "Critical";
type ReportType = "Standard" | "Enhanced" | "Expedited" | "Continuous";

interface DdrsReport {
  id: number;
  reportRef: string;
  subjectName: string;
  reportType: ReportType;
  company: string | null;
  region: string | null;
  workflowStatus: WorkflowStatus;
  riskRating: RiskRating;
  corporateNotes: string | null;
  financialNotes: string | null;
  legalNotes: string | null;
  reputationalNotes: string | null;
  sanctionsNotes: string | null;
  adverseMediaNotes: string | null;
  pepsNotes: string | null;
  cyberNotes: string | null;
  execSummary: string | null;
  doneCorporate: boolean | null;
  doneFinancial: boolean | null;
  doneLegal: boolean | null;
  doneReputational: boolean | null;
  doneSanctions: boolean | null;
  doneAdverseMedia: boolean | null;
  donePeps: boolean | null;
  doneCyber: boolean | null;
  analyst: string | null;
  timeSpentSeconds: number | null;
  createdAt: Date;
  updatedAt: Date;
}

const WF_STEPS: { key: WorkflowStatus; label: string }[] = [
  { key: "analyst_draft", label: "Analyst Draft" },
  { key: "sme_review", label: "SME Review" },
  { key: "analyst_accept", label: "Analyst Accept" },
  { key: "ready", label: "Ready for Completion" },
];

const RISK_COLORS: Record<RiskRating, { bg: string; text: string }> = {
  Low: { bg: "bg-green-100", text: "text-green-700" },
  Medium: { bg: "bg-yellow-100", text: "text-yellow-700" },
  High: { bg: "bg-red-100", text: "text-red-700" },
  Critical: { bg: "bg-red-600", text: "text-white" },
};

const DDRS_SOURCES = [
  { cat: "CORPORATE", items: [
    { label: "Companies House (UK)", url: "https://find-and-update.company-information.service.gov.uk" },
    { label: "SEC EDGAR", url: "https://www.sec.gov/cgi-bin/browse-edgar" },
    { label: "OpenCorporates", url: "https://opencorporates.com" },
    { label: "Dun & Bradstreet", url: "https://www.dnb.com" },
  ]},
  { cat: "FINANCIAL", items: [
    { label: "Bloomberg", url: "https://www.bloomberg.com" },
    { label: "Reuters", url: "https://www.reuters.com" },
    { label: "Crunchbase", url: "https://www.crunchbase.com" },
  ]},
  { cat: "LEGAL / COURTS", items: [
    { label: "PACER (US)", url: "https://pacer.uscourts.gov" },
    { label: "CourtListener", url: "https://www.courtlistener.com" },
    { label: "Justia", url: "https://www.justia.com" },
  ]},
  { cat: "SANCTIONS", items: [
    { label: "OFAC SDN List", url: "https://sanctionssearch.ofac.treas.gov" },
    { label: "EU Sanctions", url: "https://eeas.europa.eu/headquarters/headquarters-homepage/8442/consolidated-list-sanctions_en" },
    { label: "UN Sanctions", url: "https://scsanctions.un.org" },
    { label: "World-Check", url: "https://www.refinitiv.com/en/financial-crime-and-risk-management/world-check" },
  ]},
  { cat: "ADVERSE MEDIA", items: [
    { label: "Google News", url: "https://news.google.com" },
    { label: "LexisNexis", url: "https://www.lexisnexis.com" },
    { label: "Factiva", url: "https://www.factiva.com" },
  ]},
  { cat: "PEPs", items: [
    { label: "Interpol Notices", url: "https://www.interpol.int/en/How-we-work/Notices/View-Red-Notices" },
    { label: "OpenSanctions", url: "https://www.opensanctions.org" },
  ]},
];

function openUrl(url: string) { window.open(url, "_blank", "noopener"); }

function Section({ id, icon, title, done, children }: {
  id: string; icon: React.ReactNode; title: string; done: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(id === "exec");
  return (
    <div className="bg-white rounded-lg border border-gray-200 mb-4 overflow-hidden shadow-sm">
      <div className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-gray-50 transition-colors" onClick={() => setOpen(o => !o)}>
        <div className="flex items-center gap-3 font-semibold text-gray-800">
          <span className="text-purple-600">{icon}</span>
          {title}
          {done
            ? <Badge className="bg-green-100 text-green-700 border-0 text-xs">Complete</Badge>
            : <Badge className="bg-orange-100 text-orange-700 border-0 text-xs">Pending</Badge>}
        </div>
        {open ? <ChevronDown size={16} className="text-gray-400" /> : <ChevronRight size={16} className="text-gray-400" />}
      </div>
      {open && <div className="px-5 pb-5 pt-1 border-t border-gray-100">{children}</div>}
    </div>
  );
}

function ComplianceItem({ done, label, desc }: { done: boolean; label: string; desc: string }) {
  return (
    <div className="flex items-start gap-2.5 py-2">
      {done ? <CheckCircle size={18} className="text-green-500 mt-0.5 flex-shrink-0" /> : <Circle size={18} className="text-gray-300 mt-0.5 flex-shrink-0" />}
      <div>
        <div className="text-sm font-medium text-gray-800">{label}</div>
        <div className="text-xs text-gray-500">{desc}</div>
      </div>
    </div>
  );
}

function ReportDashboard({ onOpen, onCreate }: { onOpen: (r: DdrsReport) => void; onCreate: () => void }) {
  const [search, setSearch] = useState("");
  const { data: reports = [], isLoading, refetch } = trpc.ddrs.list.useQuery({ search: search || undefined });
  const deleteMut = trpc.ddrs.delete.useMutation({ onSuccess: () => { refetch(); toast.success("Report deleted"); } });

  const wfColor: Record<WorkflowStatus, string> = {
    analyst_draft: "bg-blue-100 text-blue-700", sme_review: "bg-yellow-100 text-yellow-700",
    analyst_accept: "bg-purple-100 text-purple-700", ready: "bg-green-100 text-green-700",
  };
  const wfLabel: Record<WorkflowStatus, string> = {
    analyst_draft: "Analyst Draft", sme_review: "SME Review", analyst_accept: "Analyst Accept", ready: "Ready",
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Building2 size={24} className="text-purple-600" /> DDRS Report Builder
          </h1>
          <p className="text-gray-500 text-sm mt-1">Due Diligence Risk Scanner — corporate, financial, legal, sanctions, and adverse media research</p>
        </div>
        <Button onClick={onCreate} className="bg-purple-600 hover:bg-purple-700 text-white gap-2">
          <Plus size={16} /> New DDRS Report
        </Button>
      </div>

      <div className="flex gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input placeholder="Search by subject or company..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Button variant="outline" onClick={() => refetch()} className="gap-2"><RefreshCw size={14} /> Refresh</Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="animate-spin text-purple-500" size={32} /></div>
      ) : reports.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Building2 size={48} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No DDRS reports yet</p>
          <p className="text-sm mt-1">Click "New DDRS Report" to begin due diligence research</p>
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map(r => (
            <div key={r.id} className="bg-white border border-gray-200 rounded-lg p-4 flex items-center justify-between hover:border-purple-300 transition-colors shadow-sm">
              <div className="flex-1 min-w-0 cursor-pointer" onClick={() => onOpen(r as DdrsReport)}>
                <div className="flex items-center gap-3 mb-1">
                  <span className="font-semibold text-gray-900">{r.subjectName}</span>
                  <Badge className={`text-xs border-0 ${wfColor[r.workflowStatus as WorkflowStatus]}`}>{wfLabel[r.workflowStatus as WorkflowStatus]}</Badge>
                  <Badge className={`text-xs border-0 ${RISK_COLORS[r.riskRating as RiskRating]?.bg} ${RISK_COLORS[r.riskRating as RiskRating]?.text}`}>{r.riskRating}</Badge>
                </div>
                <div className="flex items-center gap-4 text-xs text-gray-500">
                  <span className="font-mono text-purple-600">{r.reportRef}</span>
                  {r.company && <span>{r.company}</span>}
                  {r.region && <span>{r.region}</span>}
                  <span>{r.reportType}</span>
                  <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 ml-4">
                <Button size="sm" variant="outline" onClick={() => onOpen(r as DdrsReport)} className="gap-1.5"><FileText size={13} /> Open</Button>
                <Button size="sm" variant="outline" className="text-red-500 hover:bg-red-50 border-red-200" onClick={() => { if (confirm("Delete this report?")) deleteMut.mutate({ id: r.id }); }}><Trash2 size={13} /></Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ReportEditor({ report, onBack }: { report: DdrsReport; onBack: () => void }) {
  const utils = trpc.useUtils();
  const [local, setLocal] = useState<DdrsReport>(report);
  const [saving, setSaving] = useState(false);
  const [elapsed, setElapsed] = useState(report.timeSpentSeconds ?? 0);

  const updateMut = trpc.ddrs.update.useMutation({
    onSuccess: () => { utils.ddrs.list.invalidate(); setSaving(false); toast.success("Saved"); },
    onError: () => { setSaving(false); toast.error("Save failed"); },
  });

  useEffect(() => {
    const t = setInterval(() => setElapsed(e => e + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const formatTime = (s: number) => {
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  };

  const save = useCallback(() => {
    setSaving(true);
    updateMut.mutate({
      id: local.id,
      subjectName: local.subjectName,
      company: local.company ?? undefined,
      region: local.region ?? undefined,
      reportType: local.reportType,
      riskRating: local.riskRating,
      workflowStatus: local.workflowStatus,
      execSummary: local.execSummary ?? undefined,
      corporateNotes: local.corporateNotes ?? undefined,
      financialNotes: local.financialNotes ?? undefined,
      legalNotes: local.legalNotes ?? undefined,
      reputationalNotes: local.reputationalNotes ?? undefined,
      sanctionsNotes: local.sanctionsNotes ?? undefined,
      adverseMediaNotes: local.adverseMediaNotes ?? undefined,
      pepsNotes: local.pepsNotes ?? undefined,
      cyberNotes: local.cyberNotes ?? undefined,
      doneCorporate: local.doneCorporate ?? undefined,
      doneFinancial: local.doneFinancial ?? undefined,
      doneLegal: local.doneLegal ?? undefined,
      doneReputational: local.doneReputational ?? undefined,
      doneSanctions: local.doneSanctions ?? undefined,
      doneAdverseMedia: local.doneAdverseMedia ?? undefined,
      donePeps: local.donePeps ?? undefined,
      doneCyber: local.doneCyber ?? undefined,
      timeSpentSeconds: elapsed,
    });
  }, [local, elapsed]);

  useEffect(() => {
    const t = setInterval(save, 60000);
    return () => clearInterval(t);
  }, [save]);

  const set = (field: keyof DdrsReport, value: string | boolean) => setLocal(l => ({ ...l, [field]: value }));

  const progress = [local.doneCorporate, local.doneFinancial, local.doneLegal, local.doneReputational, local.doneSanctions, local.doneAdverseMedia, local.donePeps, local.doneCyber].filter(Boolean).length;
  const pct = Math.round((progress / 8) * 100);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-900 to-purple-700 text-white px-6 py-3 flex items-center justify-between sticky top-0 z-40 shadow-lg">
        <div className="flex items-center gap-3">
          <button onClick={() => { save(); onBack(); }} className="flex items-center gap-1.5 text-sm opacity-80 hover:opacity-100">
            <ArrowLeft size={16} /> Back
          </button>
          <div className="w-px h-5 bg-white/30" />
          <Building2 size={20} />
          <div>
            <div className="font-bold text-base">{local.subjectName}</div>
            <div className="text-xs opacity-75">{local.reportRef} · DDRS · {local.reportType}</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs bg-white/10 px-3 py-1.5 rounded-full font-mono">
            <Clock size={12} /> {formatTime(elapsed)}
          </div>
          <Select value={local.riskRating} onValueChange={v => set("riskRating", v)}>
            <SelectTrigger className={`w-32 h-8 text-xs border-white/30 ${RISK_COLORS[local.riskRating]?.bg} ${RISK_COLORS[local.riskRating]?.text}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(["Low","Medium","High","Critical"] as RiskRating[]).map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={local.workflowStatus} onValueChange={v => set("workflowStatus", v)}>
            <SelectTrigger className="w-44 h-8 text-xs bg-white/10 border-white/30 text-white"><SelectValue /></SelectTrigger>
            <SelectContent>
              {WF_STEPS.map(s => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button size="sm" onClick={save} disabled={saving} className="bg-white text-purple-800 hover:bg-purple-50 gap-1.5">
            {saving ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Save
          </Button>
        </div>
      </div>

      {/* Workflow bar */}
      <div className="bg-white border-b border-gray-200 px-6 py-2 flex items-center gap-2 overflow-x-auto">
        {WF_STEPS.map((s, i) => (
          <div key={s.key} className="flex items-center gap-2">
            {i > 0 && <ChevronRight size={14} className="text-gray-300 flex-shrink-0" />}
            <button onClick={() => set("workflowStatus", s.key)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${local.workflowStatus === s.key ? "bg-purple-600 text-white" : WF_STEPS.indexOf(WF_STEPS.find(x => x.key === local.workflowStatus)!) > i ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
              {s.label}
            </button>
          </div>
        ))}
        <div className="ml-auto flex items-center gap-2 text-xs text-gray-500">
          <span className="font-medium text-purple-600">{pct}% complete</span>
          <div className="w-24 h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <div className="h-full bg-green-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      <div className="flex">
        {/* Left sidebar */}
        <aside className="w-52 bg-white border-r border-gray-200 p-4 sticky top-24 h-[calc(100vh-6rem)] overflow-y-auto flex-shrink-0">
          <div className="text-xs font-bold text-orange-600 mb-3 flex items-center gap-1.5 bg-orange-50 px-2 py-1.5 rounded">✓ Compliance Checklist</div>
          <ComplianceItem done={!!local.doneCorporate} label="Corporate Structure" desc="Ownership, directors" />
          <ComplianceItem done={!!local.doneFinancial} label="Financial Standing" desc="Financials, credit" />
          <ComplianceItem done={!!local.doneLegal} label="Legal & Litigation" desc="Lawsuits, judgments" />
          <ComplianceItem done={!!local.doneReputational} label="Reputational Risk" desc="Controversies" />
          <ComplianceItem done={!!local.doneSanctions} label="Sanctions & Watchlists" desc="OFAC, EU, UN" />
          <ComplianceItem done={!!local.doneAdverseMedia} label="Adverse Media" desc="Negative press" />
          <ComplianceItem done={!!local.donePeps} label="PEPs & Interpol" desc="Political exposure" />
          <ComplianceItem done={!!local.doneCyber} label="Cyber Risk" desc="Digital exposure" />
        </aside>

        {/* Main content */}
        <main className="flex-1 p-6 max-w-3xl">
          {/* Subject bar */}
          <div className="bg-white rounded-lg border border-gray-200 p-4 mb-5 grid grid-cols-2 gap-4 shadow-sm">
            <div><Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Subject / Entity Name</Label><Input value={local.subjectName} onChange={e => set("subjectName", e.target.value)} placeholder="Person or company name" className="mt-1" /></div>
            <div><Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Company</Label><Input value={local.company ?? ""} onChange={e => set("company", e.target.value)} placeholder="Associated company" className="mt-1" /></div>
            <div><Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Region</Label><Input value={local.region ?? ""} onChange={e => set("region", e.target.value)} placeholder="EMEA, APAC, NA..." className="mt-1" /></div>
            <div>
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Report Type</Label>
              <Select value={local.reportType} onValueChange={v => set("reportType", v)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(["Standard","Enhanced","Expedited","Continuous"] as ReportType[]).map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Executive Summary */}
          <Section id="exec" icon={<FileText size={16} />} title="Executive Summary" done={false}>
            <Textarea value={local.execSummary ?? ""} onChange={e => set("execSummary", e.target.value)} placeholder="Overall risk summary and key findings..." className="min-h-[140px]" />
          </Section>

          {/* Corporate Structure */}
          <Section id="corporate" icon={<Building2 size={16} />} title="Corporate Structure" done={!!local.doneCorporate}>
            <div className="flex flex-wrap gap-2 mb-3">
              {[["Companies House","https://find-and-update.company-information.service.gov.uk"],["OpenCorporates","https://opencorporates.com"],["SEC EDGAR","https://www.sec.gov/cgi-bin/browse-edgar"],["D&B","https://www.dnb.com"]].map(([l,u]) => (
                <button key={l} onClick={() => openUrl(u)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-gray-200 rounded-full bg-white hover:bg-purple-50 hover:border-purple-400 hover:text-purple-700 transition-colors"><ExternalLink size={11} /> {l}</button>
              ))}
            </div>
            <Textarea value={local.corporateNotes ?? ""} onChange={e => set("corporateNotes", e.target.value)} placeholder="Ownership structure, directors, subsidiaries, incorporation details..." className="min-h-[120px] mb-3" />
            <div className="flex items-center gap-2"><input type="checkbox" id="doneCorporate" checked={!!local.doneCorporate} onChange={e => set("doneCorporate", e.target.checked)} /><label htmlFor="doneCorporate" className="text-sm text-gray-600">Mark as complete</label></div>
          </Section>

          {/* Financial Standing */}
          <Section id="financial" icon={<TrendingDown size={16} />} title="Financial Standing" done={!!local.doneFinancial}>
            <div className="flex flex-wrap gap-2 mb-3">
              {[["Bloomberg","https://www.bloomberg.com"],["Reuters","https://www.reuters.com"],["Crunchbase","https://www.crunchbase.com"]].map(([l,u]) => (
                <button key={l} onClick={() => openUrl(u)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-gray-200 rounded-full bg-white hover:bg-purple-50 hover:border-purple-400 hover:text-purple-700 transition-colors"><ExternalLink size={11} /> {l}</button>
              ))}
            </div>
            <Textarea value={local.financialNotes ?? ""} onChange={e => set("financialNotes", e.target.value)} placeholder="Revenue, credit rating, financial statements, bankruptcy history..." className="min-h-[120px] mb-3" />
            <div className="flex items-center gap-2"><input type="checkbox" id="doneFinancial" checked={!!local.doneFinancial} onChange={e => set("doneFinancial", e.target.checked)} /><label htmlFor="doneFinancial" className="text-sm text-gray-600">Mark as complete</label></div>
          </Section>

          {/* Legal & Litigation */}
          <Section id="legal" icon={<Scale size={16} />} title="Legal & Litigation" done={!!local.doneLegal}>
            <div className="flex flex-wrap gap-2 mb-3">
              {[["PACER","https://pacer.uscourts.gov"],["CourtListener","https://www.courtlistener.com"],["Justia","https://www.justia.com"]].map(([l,u]) => (
                <button key={l} onClick={() => openUrl(u)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-gray-200 rounded-full bg-white hover:bg-purple-50 hover:border-purple-400 hover:text-purple-700 transition-colors"><ExternalLink size={11} /> {l}</button>
              ))}
            </div>
            <Textarea value={local.legalNotes ?? ""} onChange={e => set("legalNotes", e.target.value)} placeholder="Lawsuits, judgments, regulatory actions, criminal proceedings..." className="min-h-[120px] mb-3" />
            <div className="flex items-center gap-2"><input type="checkbox" id="doneLegal" checked={!!local.doneLegal} onChange={e => set("doneLegal", e.target.checked)} /><label htmlFor="doneLegal" className="text-sm text-gray-600">Mark as complete</label></div>
          </Section>

          {/* Reputational Risk */}
          <Section id="reputational" icon={<Newspaper size={16} />} title="Reputational Risk" done={!!local.doneReputational}>
            <Textarea value={local.reputationalNotes ?? ""} onChange={e => set("reputationalNotes", e.target.value)} placeholder="Controversies, public scandals, ESG concerns, executive misconduct..." className="min-h-[120px] mb-3" />
            <div className="flex items-center gap-2"><input type="checkbox" id="doneReputational" checked={!!local.doneReputational} onChange={e => set("doneReputational", e.target.checked)} /><label htmlFor="doneReputational" className="text-sm text-gray-600">Mark as complete</label></div>
          </Section>

          {/* Sanctions */}
          <Section id="sanctions" icon={<AlertTriangle size={16} />} title="Sanctions & Watchlists" done={!!local.doneSanctions}>
            <div className="flex flex-wrap gap-2 mb-3">
              {[["OFAC SDN","https://sanctionssearch.ofac.treas.gov"],["EU Sanctions","https://eeas.europa.eu"],["UN Sanctions","https://scsanctions.un.org"],["OpenSanctions","https://www.opensanctions.org"]].map(([l,u]) => (
                <button key={l} onClick={() => openUrl(u)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-gray-200 rounded-full bg-white hover:bg-purple-50 hover:border-purple-400 hover:text-purple-700 transition-colors"><ExternalLink size={11} /> {l}</button>
              ))}
            </div>
            <Textarea value={local.sanctionsNotes ?? ""} onChange={e => set("sanctionsNotes", e.target.value)} placeholder="OFAC, EU, UN, HMT sanctions checks; watchlist results..." className="min-h-[120px] mb-3" />
            <div className="flex items-center gap-2"><input type="checkbox" id="doneSanctions" checked={!!local.doneSanctions} onChange={e => set("doneSanctions", e.target.checked)} /><label htmlFor="doneSanctions" className="text-sm text-gray-600">Mark as complete</label></div>
          </Section>

          {/* Adverse Media */}
          <Section id="adverseMedia" icon={<Newspaper size={16} />} title="Adverse Media" done={!!local.doneAdverseMedia}>
            <div className="flex flex-wrap gap-2 mb-3">
              {[["Google News","https://news.google.com"],["LexisNexis","https://www.lexisnexis.com"],["Factiva","https://www.factiva.com"]].map(([l,u]) => (
                <button key={l} onClick={() => openUrl(u)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-gray-200 rounded-full bg-white hover:bg-purple-50 hover:border-purple-400 hover:text-purple-700 transition-colors"><ExternalLink size={11} /> {l}</button>
              ))}
            </div>
            <Textarea value={local.adverseMediaNotes ?? ""} onChange={e => set("adverseMediaNotes", e.target.value)} placeholder="Negative media coverage, fraud allegations, corruption reports..." className="min-h-[120px] mb-3" />
            <div className="flex items-center gap-2"><input type="checkbox" id="doneAdverseMedia" checked={!!local.doneAdverseMedia} onChange={e => set("doneAdverseMedia", e.target.checked)} /><label htmlFor="doneAdverseMedia" className="text-sm text-gray-600">Mark as complete</label></div>
          </Section>

          {/* PEPs */}
          <Section id="peps" icon={<Users size={16} />} title="PEPs & Interpol Notices" done={!!local.donePeps}>
            <div className="flex flex-wrap gap-2 mb-3">
              {[["Interpol Notices","https://www.interpol.int/en/How-we-work/Notices/View-Red-Notices"],["OpenSanctions","https://www.opensanctions.org"]].map(([l,u]) => (
                <button key={l} onClick={() => openUrl(u)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-gray-200 rounded-full bg-white hover:bg-purple-50 hover:border-purple-400 hover:text-purple-700 transition-colors"><ExternalLink size={11} /> {l}</button>
              ))}
            </div>
            <Textarea value={local.pepsNotes ?? ""} onChange={e => set("pepsNotes", e.target.value)} placeholder="Politically exposed person status, Interpol notices, government connections..." className="min-h-[120px] mb-3" />
            <div className="flex items-center gap-2"><input type="checkbox" id="donePeps" checked={!!local.donePeps} onChange={e => set("donePeps", e.target.checked)} /><label htmlFor="donePeps" className="text-sm text-gray-600">Mark as complete</label></div>
          </Section>

          {/* Cyber Risk */}
          <Section id="cyber" icon={<ShieldAlert size={16} />} title="Cyber Risk" done={!!local.doneCyber}>
            <div className="flex flex-wrap gap-2 mb-3">
              {[["Shodan","https://www.shodan.io"],["WHOIS","https://who.is"],["HaveIBeenPwned","https://haveibeenpwned.com"]].map(([l,u]) => (
                <button key={l} onClick={() => openUrl(u)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-gray-200 rounded-full bg-white hover:bg-purple-50 hover:border-purple-400 hover:text-purple-700 transition-colors"><ExternalLink size={11} /> {l}</button>
              ))}
            </div>
            <Textarea value={local.cyberNotes ?? ""} onChange={e => set("cyberNotes", e.target.value)} placeholder="Digital footprint, data breaches, exposed infrastructure, domain registrations..." className="min-h-[120px] mb-3" />
            <div className="flex items-center gap-2"><input type="checkbox" id="doneCyber" checked={!!local.doneCyber} onChange={e => set("doneCyber", e.target.checked)} /><label htmlFor="doneCyber" className="text-sm text-gray-600">Mark as complete</label></div>
          </Section>
        </main>

        {/* Right sidebar - sources */}
        <aside className="w-56 bg-white border-l border-gray-200 p-4 sticky top-24 h-[calc(100vh-6rem)] overflow-y-auto flex-shrink-0">
          <div className="flex items-center gap-2 font-bold text-sm text-purple-700 mb-3"><Globe size={15} /> Research Sources</div>
          {DDRS_SOURCES.map(cat => (
            <div key={cat.cat} className="mb-4">
              <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">{cat.cat}</div>
              {cat.items.map(item => (
                <button key={item.label} onClick={() => openUrl(item.url)} className="flex items-center gap-2 w-full text-left px-2 py-1.5 text-xs text-gray-700 rounded hover:bg-purple-50 hover:text-purple-700 transition-colors">
                  <ExternalLink size={11} className="flex-shrink-0" /> {item.label}
                </button>
              ))}
            </div>
          ))}
        </aside>
      </div>
    </div>
  );
}

function NewReportDialog({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (r: DdrsReport) => void }) {
  const [subjectName, setSubjectName] = useState("");
  const [company, setCompany] = useState("");
  const [region, setRegion] = useState("");
  const [reportType, setReportType] = useState<ReportType>("Standard");
  const createMut = trpc.ddrs.create.useMutation({
    onSuccess: (r) => { if (r) onCreate(r as DdrsReport); onClose(); toast.success("DDRS report created"); },
    onError: () => toast.error("Failed to create report"),
  });
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>New DDRS Report</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Subject / Entity Name *</Label><Input value={subjectName} onChange={e => setSubjectName(e.target.value)} placeholder="Person or company name" className="mt-1" /></div>
          <div><Label>Company</Label><Input value={company} onChange={e => setCompany(e.target.value)} placeholder="Associated company" className="mt-1" /></div>
          <div><Label>Region</Label><Input value={region} onChange={e => setRegion(e.target.value)} placeholder="EMEA, APAC, NA..." className="mt-1" /></div>
          <div>
            <Label>Report Type</Label>
            <Select value={reportType} onValueChange={v => setReportType(v as ReportType)}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(["Standard","Enhanced","Expedited","Continuous"] as ReportType[]).map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => createMut.mutate({ subjectName, company, region, reportType })} disabled={!subjectName.trim() || createMut.isPending} className="gap-2">
            {createMut.isPending && <Loader2 size={14} className="animate-spin" />} Create Report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function DdrsReport() {
  const [activeReport, setActiveReport] = useState<DdrsReport | null>(null);
  const [newOpen, setNewOpen] = useState(false);

  if (activeReport) return <ReportEditor report={activeReport} onBack={() => setActiveReport(null)} />;

  return (
    <>
      <ReportDashboard onOpen={setActiveReport} onCreate={() => setNewOpen(true)} />
      <NewReportDialog open={newOpen} onClose={() => setNewOpen(false)} onCreate={r => { setNewOpen(false); setActiveReport(r); }} />
    </>
  );
}
