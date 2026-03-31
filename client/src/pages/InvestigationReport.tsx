import { useState, useEffect, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  FileText, IdCard, MapPin, Share2, Newspaper, Users, ShieldAlert,
  BookOpen, ChevronDown, ChevronRight, Plus, Search, Clock,
  CheckCircle, Circle, ExternalLink, Bot, Trash2, Loader2,
  RefreshCw, Send, ArrowLeft, Shield
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

type WorkflowStatus = "analyst_draft" | "sme_review" | "analyst_accept" | "ready";

interface IrReport {
  id: number;
  reportRef: string;
  subjectName: string;
  titleCompany: string | null;
  caseRef: string | null;
  reportDate: string | null;
  workflowStatus: WorkflowStatus;
  execSummary: string | null;
  subjectNotes: string | null;
  addressNotes: string | null;
  socialMediaNotes: string | null;
  mediaNegative: string | null;
  mediaAffiliations: string | null;
  familyNotes: string | null;
  cyberNotes: string | null;
  piiAka: string | null;
  piiDob: string | null;
  piiResAddress: string | null;
  piiBusAddress: string | null;
  piiPhones: string | null;
  piiEmails: string | null;
  piiSpouse: string | null;
  piiChildren: string | null;
  doneExec: boolean | null;
  doneSubject: boolean | null;
  doneAddress: boolean | null;
  doneSocial: boolean | null;
  doneMedia: boolean | null;
  doneFamily: boolean | null;
  doneCyber: boolean | null;
  timeSpentSeconds: number | null;
  analyst: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const WF_STEPS: { key: WorkflowStatus; label: string }[] = [
  { key: "analyst_draft", label: "Analyst Draft" },
  { key: "sme_review", label: "SME Review" },
  { key: "analyst_accept", label: "Analyst Accept" },
  { key: "ready", label: "Ready for Completion" },
];

const OSINT_LIBRARY = [
  { cat: "PEOPLE SEARCH", items: [
    { label: "TruePeopleSearch", url: "https://www.truepeoplesearch.com" },
    { label: "WhitePages", url: "https://www.whitepages.com" },
    { label: "FastPeopleSearch", url: "https://www.fastpeoplesearch.com" },
    { label: "Spokeo", url: "https://www.spokeo.com" },
    { label: "FamilyTreeNow", url: "https://www.familytreenow.com" },
  ]},
  { cat: "SOCIAL MEDIA", items: [
    { label: "Facebook", url: "https://www.facebook.com" },
    { label: "Instagram", url: "https://www.instagram.com" },
    { label: "LinkedIn", url: "https://www.linkedin.com" },
    { label: "Twitter / X", url: "https://x.com" },
    { label: "TikTok", url: "https://www.tiktok.com" },
  ]},
  { cat: "NEGATIVE MEDIA", items: [
    { label: "Google News", url: "https://news.google.com" },
    { label: "Factiva", url: "https://www.factiva.com" },
    { label: "LexisNexis", url: "https://www.lexisnexis.com" },
  ]},
  { cat: "PROPERTY", items: [
    { label: "Zillow", url: "https://www.zillow.com" },
    { label: "Rehold", url: "https://rehold.com" },
    { label: "Homemetry", url: "https://homemetry.com" },
    { label: "Trulia", url: "https://www.trulia.com" },
  ]},
  { cat: "CYBER / BREACH", items: [
    { label: "WiGLE.net", url: "https://wigle.net" },
    { label: "Shodan", url: "https://www.shodan.io" },
    { label: "WHOIS", url: "https://who.is" },
    { label: "HaveIBeenPwned", url: "https://haveibeenpwned.com" },
  ]},
];

function openUrl(url: string) { window.open(url, "_blank", "noopener"); }

function buildSearchUrl(section: string, name: string): string {
  const n = encodeURIComponent(name);
  const neg = "Lawsuit OR Fraud OR Accused OR Warrant OR Crime OR Settlement OR Sued OR Corruption OR Arrest OR Investigation OR Alleged OR Charged OR Scam";
  switch (section) {
    case "google": return `https://www.google.com/search?q=${n}`;
    case "googlenews": return `https://news.google.com/search?q=${n}`;
    case "negative": return `https://www.google.com/search?q=${n}+${encodeURIComponent(neg)}`;
    case "facebook": return `https://www.facebook.com/search/top?q=${n}`;
    case "instagram": return `https://www.instagram.com/explore/search/keyword/?q=${n}`;
    case "linkedin": return `https://www.linkedin.com/search/results/people/?keywords=${n}`;
    case "twitter": return `https://x.com/search?q=${n}`;
    case "tiktok": return `https://www.tiktok.com/search?q=${n}`;
    default: return `https://www.google.com/search?q=${n}`;
  }
}

// ── Section Component ──────────────────────────────────────────────────────────
function Section({ id, icon, title, done, children }: {
  id: string; icon: React.ReactNode; title: string; done: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(id === "exec");
  return (
    <div className="bg-white rounded-lg border border-gray-200 mb-4 overflow-hidden shadow-sm">
      <div
        className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-gray-50 transition-colors"
        onClick={() => setOpen(o => !o)}
      >
        <div className="flex items-center gap-3 font-semibold text-gray-800">
          <span className="text-blue-600">{icon}</span>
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

// ── Search Button Row ──────────────────────────────────────────────────────────
function SearchButtons({ name, buttons }: { name: string; buttons: { label: string; key: string; icon?: React.ReactNode }[] }) {
  return (
    <div className="flex flex-wrap gap-2 mb-3">
      {buttons.map(b => (
        <button
          key={b.key}
          onClick={() => name ? openUrl(buildSearchUrl(b.key, name)) : toast.warning("Enter subject name first")}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-gray-200 rounded-full bg-white hover:bg-blue-50 hover:border-blue-400 hover:text-blue-700 transition-colors"
        >
          {b.icon && <span>{b.icon}</span>}
          {b.label}
        </button>
      ))}
    </div>
  );
}

// ── Compliance Item ────────────────────────────────────────────────────────────
function ComplianceItem({ done, label, desc }: { done: boolean; label: string; desc: string }) {
  return (
    <div className="flex items-start gap-2.5 py-2">
      {done
        ? <CheckCircle size={18} className="text-green-500 mt-0.5 flex-shrink-0" />
        : <Circle size={18} className="text-gray-300 mt-0.5 flex-shrink-0" />}
      <div>
        <div className="text-sm font-medium text-gray-800">{label}</div>
        <div className="text-xs text-gray-500">{desc}</div>
      </div>
    </div>
  );
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
function ReportDashboard({ onOpen, onCreate }: {
  onOpen: (r: IrReport) => void;
  onCreate: () => void;
}) {
  const [search, setSearch] = useState("");
  const { data: reports = [], isLoading, refetch } = trpc.ir.list.useQuery({ search: search || undefined });
  const deleteMut = trpc.ir.delete.useMutation({ onSuccess: () => { refetch(); toast.success("Report deleted"); } });

  const wfColor: Record<WorkflowStatus, string> = {
    analyst_draft: "bg-blue-100 text-blue-700",
    sme_review: "bg-yellow-100 text-yellow-700",
    analyst_accept: "bg-purple-100 text-purple-700",
    ready: "bg-green-100 text-green-700",
  };
  const wfLabel: Record<WorkflowStatus, string> = {
    analyst_draft: "Analyst Draft", sme_review: "SME Review",
    analyst_accept: "Analyst Accept", ready: "Ready",
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Shield size={24} className="text-blue-600" /> Investigation Report Builder
          </h1>
          <p className="text-gray-500 text-sm mt-1">Create and manage investigation reports with OSINT research tools</p>
        </div>
        <Button onClick={onCreate} className="bg-blue-600 hover:bg-blue-700 text-white gap-2">
          <Plus size={16} /> New Report
        </Button>
      </div>

      <div className="flex gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Search by subject name or case ref..."
            className="pl-9"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <Button variant="outline" onClick={() => refetch()} className="gap-2">
          <RefreshCw size={14} /> Refresh
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="animate-spin text-blue-500" size={32} /></div>
      ) : reports.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <FileText size={48} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No reports yet</p>
          <p className="text-sm mt-1">Click "New Report" to create your first investigation report</p>
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map(r => (
            <div key={r.id} className="bg-white border border-gray-200 rounded-lg p-4 flex items-center justify-between hover:border-blue-300 transition-colors shadow-sm">
              <div className="flex-1 min-w-0 cursor-pointer" onClick={() => onOpen(r as IrReport)}>
                <div className="flex items-center gap-3 mb-1">
                  <span className="font-semibold text-gray-900">{r.subjectName}</span>
                  <Badge className={`text-xs border-0 ${wfColor[r.workflowStatus as WorkflowStatus]}`}>
                    {wfLabel[r.workflowStatus as WorkflowStatus]}
                  </Badge>
                </div>
                <div className="flex items-center gap-4 text-xs text-gray-500">
                  <span className="font-mono text-blue-600">{r.reportRef}</span>
                  {r.caseRef && <span>Case: {r.caseRef}</span>}
                  {r.titleCompany && <span>{r.titleCompany}</span>}
                  <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 ml-4">
                <Button size="sm" variant="outline" onClick={() => onOpen(r as IrReport)} className="gap-1.5">
                  <FileText size={13} /> Open
                </Button>
                <Button
                  size="sm" variant="outline"
                  className="text-red-500 hover:bg-red-50 border-red-200"
                  onClick={() => { if (confirm("Delete this report?")) deleteMut.mutate({ id: r.id }); }}
                >
                  <Trash2 size={13} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Editor ────────────────────────────────────────────────────────────────────
function ReportEditor({ report, onBack }: { report: IrReport; onBack: () => void }) {
  const utils = trpc.useUtils();
  const [local, setLocal] = useState<IrReport>(report);
  const [saving, setSaving] = useState(false);
  const [elapsed, setElapsed] = useState(report.timeSpentSeconds ?? 0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiSection, setAiSection] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiResult, setAiResult] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  const updateMut = trpc.ir.update.useMutation({
    onSuccess: () => { utils.ir.list.invalidate(); setSaving(false); toast.success("Saved"); },
    onError: () => { setSaving(false); toast.error("Save failed"); },
  });

  // Timer
  useEffect(() => {
    timerRef.current = setInterval(() => setElapsed(e => e + 1), 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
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
      titleCompany: local.titleCompany ?? undefined,
      caseRef: local.caseRef ?? undefined,
      reportDate: local.reportDate ?? undefined,
      workflowStatus: local.workflowStatus,
      execSummary: local.execSummary ?? undefined,
      subjectNotes: local.subjectNotes ?? undefined,
      addressNotes: local.addressNotes ?? undefined,
      socialMediaNotes: local.socialMediaNotes ?? undefined,
      mediaNegative: local.mediaNegative ?? undefined,
      mediaAffiliations: local.mediaAffiliations ?? undefined,
      familyNotes: local.familyNotes ?? undefined,
      cyberNotes: local.cyberNotes ?? undefined,
      piiAka: local.piiAka ?? undefined,
      piiDob: local.piiDob ?? undefined,
      piiResAddress: local.piiResAddress ?? undefined,
      piiBusAddress: local.piiBusAddress ?? undefined,
      piiPhones: local.piiPhones ?? undefined,
      piiEmails: local.piiEmails ?? undefined,
      piiSpouse: local.piiSpouse ?? undefined,
      piiChildren: local.piiChildren ?? undefined,
      doneExec: local.doneExec ?? undefined,
      doneSubject: local.doneSubject ?? undefined,
      doneAddress: local.doneAddress ?? undefined,
      doneSocial: local.doneSocial ?? undefined,
      doneMedia: local.doneMedia ?? undefined,
      doneFamily: local.doneFamily ?? undefined,
      doneCyber: local.doneCyber ?? undefined,
      timeSpentSeconds: elapsed,
    });
  }, [local, elapsed]);

  // Auto-save every 60s
  useEffect(() => {
    const t = setInterval(save, 60000);
    return () => clearInterval(t);
  }, [save]);

  const set = (field: keyof IrReport, value: string | boolean) =>
    setLocal(l => ({ ...l, [field]: value }));

  const progress = [local.doneExec, local.doneSubject, local.doneAddress, local.doneSocial, local.doneMedia, local.doneFamily, local.doneCyber]
    .filter(Boolean).length;
  const pct = Math.round((progress / 7) * 100);

  const aiAssist = async () => {
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    try {
      const res = await fetch("/api/trpc/sop.aiAssist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ json: { prompt: aiPrompt, context: `Investigation report for ${local.subjectName}` } }),
      });
      const data = await res.json();
      setAiResult(data?.result?.data?.json?.result ?? "No response");
    } catch {
      setAiResult("AI assistant unavailable");
    }
    setAiLoading(false);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-900 to-blue-700 text-white px-6 py-3 flex items-center justify-between sticky top-0 z-40 shadow-lg">
        <div className="flex items-center gap-3">
          <button onClick={() => { save(); onBack(); }} className="flex items-center gap-1.5 text-sm opacity-80 hover:opacity-100">
            <ArrowLeft size={16} /> Back
          </button>
          <div className="w-px h-5 bg-white/30" />
          <Shield size={20} />
          <div>
            <div className="font-bold text-base">{local.subjectName || "Untitled Report"}</div>
            <div className="text-xs opacity-75">{local.reportRef} · Investigation Report</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs bg-white/10 px-3 py-1.5 rounded-full font-mono">
            <Clock size={12} /> {formatTime(elapsed)}
          </div>
          <Select value={local.workflowStatus} onValueChange={v => set("workflowStatus", v)}>
            <SelectTrigger className="w-44 h-8 text-xs bg-white/10 border-white/30 text-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WF_STEPS.map(s => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button size="sm" onClick={save} disabled={saving} className="bg-white text-blue-800 hover:bg-blue-50 gap-1.5">
            {saving ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
            Save
          </Button>
        </div>
      </div>

      {/* Workflow bar */}
      <div className="bg-white border-b border-gray-200 px-6 py-2 flex items-center gap-2 overflow-x-auto">
        {WF_STEPS.map((s, i) => (
          <div key={s.key} className="flex items-center gap-2">
            {i > 0 && <ChevronRight size={14} className="text-gray-300 flex-shrink-0" />}
            <button
              onClick={() => set("workflowStatus", s.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                local.workflowStatus === s.key
                  ? "bg-blue-600 text-white"
                  : WF_STEPS.indexOf(WF_STEPS.find(x => x.key === local.workflowStatus)!) > i
                  ? "bg-green-100 text-green-700"
                  : "bg-gray-100 text-gray-500"
              }`}
            >
              {s.label}
            </button>
          </div>
        ))}
        <div className="ml-auto flex items-center gap-2 text-xs text-gray-500">
          <span className="font-medium text-blue-600">{pct}% complete</span>
          <div className="w-24 h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <div className="h-full bg-green-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      <div className="flex">
        {/* Left sidebar - checklist */}
        <aside className="w-52 bg-white border-r border-gray-200 p-4 sticky top-24 h-[calc(100vh-6rem)] overflow-y-auto flex-shrink-0">
          <div className="text-xs font-bold text-orange-600 mb-3 flex items-center gap-1.5 bg-orange-50 px-2 py-1.5 rounded">
            ✓ Compliance Checklist
          </div>
          <ComplianceItem done={!!local.subjectName} label="Subject Name" desc="Enter subject name" />
          <ComplianceItem done={!!local.doneExec} label="Executive Summary" desc="Complete summary" />
          <ComplianceItem done={!!local.doneSubject} label="Subject Profile" desc="Complete PII details" />
          <ComplianceItem done={!!local.doneAddress} label="Associated Address" desc="Property research" />
          <ComplianceItem done={!!local.doneSocial} label="Social Media" desc="Assess presence" />
          <ComplianceItem done={!!local.doneMedia} label="Media & Affiliations" desc="Check mentions" />
          <ComplianceItem done={!!local.doneFamily} label="Family Connections" desc="Identify family" />
          <ComplianceItem done={!!local.doneCyber} label="Cyber Risk" desc="Assess exposure" />
        </aside>

        {/* Main content */}
        <main className="flex-1 p-6 max-w-3xl">
          {/* Subject bar */}
          <div className="bg-white rounded-lg border border-gray-200 p-4 mb-5 grid grid-cols-2 gap-4 shadow-sm">
            <div>
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Subject Name</Label>
              <Input value={local.subjectName} onChange={e => set("subjectName", e.target.value)} placeholder="Enter person name" className="mt-1" />
            </div>
            <div>
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Title / Company</Label>
              <Input value={local.titleCompany ?? ""} onChange={e => set("titleCompany", e.target.value)} placeholder="VP Engineering | Meta" className="mt-1" />
            </div>
            <div>
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Case Reference</Label>
              <Input value={local.caseRef ?? ""} onChange={e => set("caseRef", e.target.value)} placeholder="CASE-2026-XXX" className="mt-1" />
            </div>
            <div>
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Report Date</Label>
              <Input type="date" value={local.reportDate ?? ""} onChange={e => set("reportDate", e.target.value)} className="mt-1" />
            </div>
          </div>

          {/* Executive Summary */}
          <Section id="exec" icon={<FileText size={16} />} title="Executive Summary" done={!!local.doneExec}>
            <SearchButtons name={local.subjectName} buttons={[
              { label: "Google", key: "google" },
              { label: "Google News", key: "googlenews" },
              { label: "Negative Mentions", key: "negative" },
            ]} />
            <Textarea
              value={local.execSummary ?? ""}
              onChange={e => set("execSummary", e.target.value)}
              placeholder="Paste Metamate response or enter your executive summary findings here..."
              className="min-h-[140px] mb-3"
            />
            <div className="flex items-center gap-2">
              <input type="checkbox" id="doneExec" checked={!!local.doneExec} onChange={e => set("doneExec", e.target.checked)} />
              <label htmlFor="doneExec" className="text-sm text-gray-600">Mark as complete</label>
              <Button size="sm" variant="outline" className="ml-auto gap-1.5 text-blue-600" onClick={() => { setAiSection("exec"); setAiOpen(true); }}>
                <Bot size={13} /> AI Assist
              </Button>
            </div>
          </Section>

          {/* Subject Profile */}
          <Section id="subject" icon={<IdCard size={16} />} title="Subject Profile" done={!!local.doneSubject}>
            <SearchButtons name={local.subjectName} buttons={[
              { label: "People Search", key: "people" },
              { label: "Phone Lookup", key: "phone" },
              { label: "Email Search", key: "email" },
            ]} />
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div><Label className="text-xs text-gray-500">AKA / Aliases</Label><Input value={local.piiAka ?? ""} onChange={e => set("piiAka", e.target.value)} placeholder="Known aliases..." className="mt-1" /></div>
              <div><Label className="text-xs text-gray-500">DOB (Age)</Label><Input value={local.piiDob ?? ""} onChange={e => set("piiDob", e.target.value)} placeholder="15 Mar 1980 (46)" className="mt-1" /></div>
              <div><Label className="text-xs text-gray-500">Residential Address</Label><Input value={local.piiResAddress ?? ""} onChange={e => set("piiResAddress", e.target.value)} placeholder="Home address..." className="mt-1" /></div>
              <div><Label className="text-xs text-gray-500">Business Address</Label><Input value={local.piiBusAddress ?? ""} onChange={e => set("piiBusAddress", e.target.value)} placeholder="Work address..." className="mt-1" /></div>
              <div><Label className="text-xs text-gray-500">Phone(s)</Label><Input value={local.piiPhones ?? ""} onChange={e => set("piiPhones", e.target.value)} placeholder="Semicolon separated..." className="mt-1" /></div>
              <div><Label className="text-xs text-gray-500">Email(s)</Label><Input value={local.piiEmails ?? ""} onChange={e => set("piiEmails", e.target.value)} placeholder="Semicolon separated..." className="mt-1" /></div>
              <div><Label className="text-xs text-gray-500">Spouse / Partner</Label><Input value={local.piiSpouse ?? ""} onChange={e => set("piiSpouse", e.target.value)} placeholder="Name; source" className="mt-1" /></div>
              <div><Label className="text-xs text-gray-500">Children</Label><Input value={local.piiChildren ?? ""} onChange={e => set("piiChildren", e.target.value)} placeholder="Names; source" className="mt-1" /></div>
            </div>
            <Textarea value={local.subjectNotes ?? ""} onChange={e => set("subjectNotes", e.target.value)} placeholder="Additional profile notes..." className="min-h-[100px] mb-3" />
            <div className="flex items-center gap-2">
              <input type="checkbox" id="doneSubject" checked={!!local.doneSubject} onChange={e => set("doneSubject", e.target.checked)} />
              <label htmlFor="doneSubject" className="text-sm text-gray-600">Mark as complete</label>
            </div>
          </Section>

          {/* Associated Address */}
          <Section id="address" icon={<MapPin size={16} />} title="Associated Address" done={!!local.doneAddress}>
            <div className="flex flex-wrap gap-2 mb-3">
              {[["Zillow","https://www.zillow.com"],["Rehold","https://rehold.com"],["Homemetry","https://homemetry.com"],["Trulia","https://www.trulia.com"]].map(([l,u]) => (
                <button key={l} onClick={() => openUrl(u)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-gray-200 rounded-full bg-white hover:bg-blue-50 hover:border-blue-400 hover:text-blue-700 transition-colors">
                  <ExternalLink size={11} /> {l}
                </button>
              ))}
            </div>
            <Textarea value={local.addressNotes ?? ""} onChange={e => set("addressNotes", e.target.value)} placeholder="Property details, lot size, bed/bath, taxes, crime data..." className="min-h-[120px] mb-3" />
            <div className="flex items-center gap-2">
              <input type="checkbox" id="doneAddress" checked={!!local.doneAddress} onChange={e => set("doneAddress", e.target.checked)} />
              <label htmlFor="doneAddress" className="text-sm text-gray-600">Mark as complete</label>
            </div>
          </Section>

          {/* Social Media */}
          <Section id="social" icon={<Share2 size={16} />} title="Social Media Presence" done={!!local.doneSocial}>
            <SearchButtons name={local.subjectName} buttons={[
              { label: "Facebook", key: "facebook" },
              { label: "Instagram", key: "instagram" },
              { label: "LinkedIn", key: "linkedin" },
              { label: "Twitter/X", key: "twitter" },
              { label: "TikTok", key: "tiktok" },
            ]} />
            <Textarea value={local.socialMediaNotes ?? ""} onChange={e => set("socialMediaNotes", e.target.value)} placeholder="Document each platform: handle, followers, sentiment, privacy settings..." className="min-h-[160px] mb-3" />
            <div className="flex items-center gap-2">
              <input type="checkbox" id="doneSocial" checked={!!local.doneSocial} onChange={e => set("doneSocial", e.target.checked)} />
              <label htmlFor="doneSocial" className="text-sm text-gray-600">Mark as complete</label>
            </div>
          </Section>

          {/* Media & Affiliations */}
          <Section id="media" icon={<Newspaper size={16} />} title="Media Presence & Affiliations" done={!!local.doneMedia}>
            <SearchButtons name={local.subjectName} buttons={[
              { label: "Negative Dork", key: "negative" },
              { label: "Google News", key: "googlenews" },
            ]} />
            <div className="mb-2">
              <Label className="text-xs text-gray-500 mb-1 block">Negative Media Mentions</Label>
              <Textarea value={local.mediaNegative ?? ""} onChange={e => set("mediaNegative", e.target.value)} placeholder="Document negative media mentions..." className="min-h-[100px]" />
            </div>
            <div className="mb-3">
              <Label className="text-xs text-gray-500 mb-1 block">Affiliations (Business, Political, Licenses, Publications, Patents)</Label>
              <Textarea value={local.mediaAffiliations ?? ""} onChange={e => set("mediaAffiliations", e.target.value)} placeholder="Document affiliations..." className="min-h-[100px]" />
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" id="doneMedia" checked={!!local.doneMedia} onChange={e => set("doneMedia", e.target.checked)} />
              <label htmlFor="doneMedia" className="text-sm text-gray-600">Mark as complete</label>
            </div>
          </Section>

          {/* Family Connections */}
          <Section id="family" icon={<Users size={16} />} title="Family Connections" done={!!local.doneFamily}>
            <SearchButtons name={local.subjectName} buttons={[
              { label: "Family Dork", key: "family" },
              { label: "People Search", key: "people" },
            ]} />
            <Textarea value={local.familyNotes ?? ""} onChange={e => set("familyNotes", e.target.value)} placeholder="Document family connections (Name / Relationship / DOB / Address / Social Media)..." className="min-h-[160px] mb-3" />
            <div className="flex items-center gap-2">
              <input type="checkbox" id="doneFamily" checked={!!local.doneFamily} onChange={e => set("doneFamily", e.target.checked)} />
              <label htmlFor="doneFamily" className="text-sm text-gray-600">Mark as complete</label>
            </div>
          </Section>

          {/* Cyber Risk */}
          <Section id="cyber" icon={<ShieldAlert size={16} />} title="Cyber Risk" done={!!local.doneCyber}>
            <div className="flex flex-wrap gap-2 mb-3">
              {[["WiGLE.net","https://wigle.net"],["Shodan","https://www.shodan.io"],["WHOIS","https://who.is"],["HaveIBeenPwned","https://haveibeenpwned.com"]].map(([l,u]) => (
                <button key={l} onClick={() => openUrl(u)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-gray-200 rounded-full bg-white hover:bg-blue-50 hover:border-blue-400 hover:text-blue-700 transition-colors">
                  <ExternalLink size={11} /> {l}
                </button>
              ))}
            </div>
            <Textarea value={local.cyberNotes ?? ""} onChange={e => set("cyberNotes", e.target.value)} placeholder="Document router information (WiGLE), data breaches, exposed credentials..." className="min-h-[120px] mb-3" />
            <div className="flex items-center gap-2">
              <input type="checkbox" id="doneCyber" checked={!!local.doneCyber} onChange={e => set("doneCyber", e.target.checked)} />
              <label htmlFor="doneCyber" className="text-sm text-gray-600">Mark as complete</label>
            </div>
          </Section>
        </main>

        {/* Right sidebar - OSINT Library */}
        <aside className="w-56 bg-white border-l border-gray-200 p-4 sticky top-24 h-[calc(100vh-6rem)] overflow-y-auto flex-shrink-0">
          <div className="flex items-center gap-2 font-bold text-sm text-blue-700 mb-3">
            <BookOpen size={15} /> OSINT Library
          </div>
          {OSINT_LIBRARY.map(cat => (
            <div key={cat.cat} className="mb-4">
              <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">{cat.cat}</div>
              {cat.items.map(item => (
                <button key={item.label} onClick={() => openUrl(item.url)} className="flex items-center gap-2 w-full text-left px-2 py-1.5 text-xs text-gray-700 rounded hover:bg-blue-50 hover:text-blue-700 transition-colors">
                  <ExternalLink size={11} className="flex-shrink-0" /> {item.label}
                </button>
              ))}
            </div>
          ))}
        </aside>
      </div>

      {/* AI Assist Dialog */}
      <Dialog open={aiOpen} onOpenChange={setAiOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Bot size={18} className="text-blue-600" /> AI Writing Assistant</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Label className="text-sm">Prompt for {aiSection} section</Label>
            <Textarea
              value={aiPrompt}
              onChange={e => setAiPrompt(e.target.value)}
              placeholder="Describe what you need help writing..."
              className="min-h-[100px]"
            />
            {aiResult && (
              <div className="bg-gray-50 border border-gray-200 rounded p-3 text-sm whitespace-pre-wrap max-h-48 overflow-y-auto">{aiResult}</div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAiOpen(false)}>Close</Button>
            <Button onClick={aiAssist} disabled={aiLoading} className="gap-2">
              {aiLoading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Generate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── New Report Dialog ──────────────────────────────────────────────────────────
function NewReportDialog({ open, onClose, onCreate }: {
  open: boolean; onClose: () => void; onCreate: (r: IrReport) => void;
}) {
  const [subjectName, setSubjectName] = useState("");
  const [titleCompany, setTitleCompany] = useState("");
  const [caseRef, setCaseRef] = useState("");
  const createMut = trpc.ir.create.useMutation({
    onSuccess: (r) => { if (r) onCreate(r as IrReport); onClose(); toast.success("Report created"); },
    onError: () => toast.error("Failed to create report"),
  });
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>New Investigation Report</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Subject Name *</Label><Input value={subjectName} onChange={e => setSubjectName(e.target.value)} placeholder="Full name of subject" className="mt-1" /></div>
          <div><Label>Title / Company</Label><Input value={titleCompany} onChange={e => setTitleCompany(e.target.value)} placeholder="VP Engineering | Meta" className="mt-1" /></div>
          <div><Label>Case Reference</Label><Input value={caseRef} onChange={e => setCaseRef(e.target.value)} placeholder="CASE-2026-XXX" className="mt-1" /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => createMut.mutate({ subjectName, titleCompany, caseRef })} disabled={!subjectName.trim() || createMut.isPending} className="gap-2">
            {createMut.isPending && <Loader2 size={14} className="animate-spin" />} Create Report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Main Export ────────────────────────────────────────────────────────────────
export default function InvestigationReport() {
  const [activeReport, setActiveReport] = useState<IrReport | null>(null);
  const [newOpen, setNewOpen] = useState(false);

  if (activeReport) {
    return <ReportEditor report={activeReport} onBack={() => setActiveReport(null)} />;
  }

  return (
    <>
      <ReportDashboard onOpen={setActiveReport} onCreate={() => setNewOpen(true)} />
      <NewReportDialog
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreate={r => { setNewOpen(false); setActiveReport(r); }}
      />
    </>
  );
}
