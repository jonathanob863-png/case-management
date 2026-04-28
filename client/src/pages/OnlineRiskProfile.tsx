import { useState, useEffect, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import PublicApiPanel, { KvTable, ResultCards } from "@/components/PublicApiPanel";
import { toast } from "sonner";
import {
  Shield, FileText, IdCard, MapPin, Share2, Newspaper,
  Users, ShieldAlert, BookOpen, ChevronDown, ChevronRight,
  Plus, Search, Clock, CheckCircle, Circle, ExternalLink,
  Bot, Trash2, AlertTriangle, Loader2, RefreshCw, Send,
  Sparkles, FileCheck2, Zap
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SectionEditor } from "@/components/SectionEditor";
import { Badge } from "@/components/ui/badge";
import { useReportExport } from "@/hooks/useReportExport";
import { Streamdown } from "streamdown";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { STALE_STANDARD } from "../lib/queryConfig";
import { SopRecommendations } from "@/components/SopRecommendations";

// ── Types ──────────────────────────────────────────────────────────────────────
type RiskCategory = "UNASSESSED" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
type WorkflowStatus = "analyst_draft" | "sme_review" | "analyst_accept" | "ready";

interface Profile {
  id: number;
  profileRef: string;
  subjectName: string;
  titleCompany: string | null;
  caseRef: string | null;
  riskCategory: RiskCategory;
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
  doneRecommendations: boolean | null;
  recommendations: string | null;
  timeSpentSeconds: number | null;
  analyst: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// ── Constants ─────────────────────────────────────────────────────────────────
const RISK_COLORS: Record<RiskCategory, { bg: string; text: string; border: string }> = {
  UNASSESSED: { bg: "bg-secondary", text: "text-muted-foreground", border: "border-slate-300" },
  LOW:        { bg: "bg-green-100", text: "text-green-700", border: "border-green-400" },
  MEDIUM:     { bg: "bg-amber-100", text: "text-amber-700", border: "border-amber-400" },
  HIGH:       { bg: "bg-red-100",   text: "text-red-700",   border: "border-red-400" },
  CRITICAL:   { bg: "bg-red-600",   text: "text-foreground",     border: "border-red-700" },
};

const WF_STEPS: { key: WorkflowStatus; label: string }[] = [
  { key: "analyst_draft", label: "Analyst Draft" },
  { key: "sme_review",    label: "SME Review" },
  { key: "analyst_accept", label: "Analyst Accept" },
  { key: "ready",         label: "Ready for Completion" },
];

const OSINT_LIBRARY = [
  { cat: "PEOPLE SEARCH", items: [
    { label: "TruePeopleSearch", url: "https://www.truepeoplesearch.com" },
    { label: "WhitePages", url: "https://www.whitepages.com" },
    { label: "FastPeopleSearch", url: "https://www.fastpeoplesearch.com" },
    { label: "PeekYou", url: "https://www.peekyou.com" },
    { label: "Spokeo", url: "https://www.spokeo.com" },
    { label: "FamilyTreeNow", url: "https://www.familytreenow.com" },
    { label: "WebMii", url: "https://webmii.com" },
  ]},
  { cat: "SOCIAL MEDIA", items: [
    { label: "Facebook", url: "https://www.facebook.com" },
    { label: "Instagram", url: "https://www.instagram.com" },
    { label: "LinkedIn", url: "https://www.linkedin.com" },
    { label: "Twitter / X", url: "https://x.com" },
    { label: "TikTok", url: "https://www.tiktok.com" },
    { label: "Sherlock (username)", url: "https://sherlock-project.github.io" },
  ]},
  { cat: "NEGATIVE MEDIA", items: [
    { label: "Google News", url: "https://news.google.com" },
    { label: "Factiva", url: "https://www.factiva.com" },
    { label: "LexisNexis", url: "https://www.lexisnexis.com" },
    { label: "PACER (US courts)", url: "https://pacer.uscourts.gov" },
  ]},
  { cat: "PROPERTY", items: [
    { label: "Zillow", url: "https://www.zillow.com" },
    { label: "Rehold", url: "https://rehold.com" },
    { label: "Homemetry", url: "https://homemetry.com" },
    { label: "Trulia", url: "https://www.trulia.com" },
  ]},
  { cat: "CYBER / BREACH", items: [
    { label: "HaveIBeenPwned", url: "https://haveibeenpwned.com" },
    { label: "IntelligenceX", url: "https://intelx.io" },
    { label: "Dehashed", url: "https://dehashed.com" },
    { label: "WiGLE.net", url: "https://wigle.net" },
    { label: "Shodan", url: "https://www.shodan.io" },
    { label: "WHOIS", url: "https://who.is" },
    { label: "DNSDumpster", url: "https://dnsdumpster.com" },
    { label: "MXToolbox", url: "https://mxtoolbox.com" },
    { label: "Hybrid Analysis", url: "https://hybrid-analysis.com" },
    { label: "NVD (NIST)", url: "https://nvd.nist.gov" },
    { label: "FOFA", url: "https://en.fofa.info" },
    { label: "Lookyloo (CIRCL)", url: "https://lookyloo.circl.lu" },
  ]},
];

// ── PII-Specific OSINT Search Launchers ──────────────────────────────────────
// Matches the Google Sheet OSINT tool: auto-generates search URLs for each PII type

const PHONE_SEARCHES = [
  { label: "Google", url: (q: string) => `https://www.google.com/search?q="${encodeURIComponent(q)}"` },
  { label: "TruePeopleSearch", url: (q: string) => `https://www.truepeoplesearch.com/results?phoneno=${encodeURIComponent(q.replace(/[\s\-()]/g, ""))}` },
  { label: "FastPeopleSearch", url: (q: string) => `https://www.fastpeoplesearch.com/${encodeURIComponent(q.replace(/[\s\-()]/g, ""))}` },
  { label: "Pipl", url: (q: string) => `https://pipl.com/search/?q=${encodeURIComponent(q)}` },
  { label: "WhitePages", url: (q: string) => `https://www.whitepages.com/phone/${encodeURIComponent(q.replace(/[\s\-()]/g, ""))}` },
  { label: "Spokeo", url: (q: string) => `https://www.spokeo.com/phone/${encodeURIComponent(q.replace(/[\s\-()]/g, ""))}` },
  { label: "TrueCaller", url: (q: string) => `https://www.truecaller.com/search/${encodeURIComponent(q)}` },
  { label: "NumLookup", url: (q: string) => `https://www.numlookup.com/phone-number-lookup/${encodeURIComponent(q)}` },
  { label: "Sync.me", url: (q: string) => `https://sync.me/search/?number=${encodeURIComponent(q)}` },
  { label: "USPhoneBook", url: (q: string) => `https://www.usphonebook.com/${encodeURIComponent(q.replace(/[\s\-()]/g, ""))}` },
  { label: "SpyDialer", url: (q: string) => `https://www.spydialer.com/default.aspx?r=${encodeURIComponent(q)}` },
  { label: "OkCaller", url: (q: string) => `https://www.okcaller.com/detail.php?number=${encodeURIComponent(q.replace(/[\s\-()]/g, ""))}` },
  { label: "411", url: (q: string) => `https://www.411.com/phone/${encodeURIComponent(q.replace(/[\s\-()]/g, ""))}` },
];

const EMAIL_SEARCHES = [
  { label: "Google", url: (q: string) => `https://www.google.com/search?q="${encodeURIComponent(q)}"` },
  { label: "HaveIBeenPwned", url: (q: string) => `https://haveibeenpwned.com/unifiedsearch/${encodeURIComponent(q)}` },
  { label: "Hunter.io", url: (q: string) => `https://hunter.io/email-verifier/${encodeURIComponent(q)}` },
  { label: "Pipl", url: (q: string) => `https://pipl.com/search/?q=${encodeURIComponent(q)}` },
  { label: "ThatsThem", url: (q: string) => `https://thatsthem.com/email/${encodeURIComponent(q)}` },
  { label: "IntelligenceX", url: (q: string) => `https://intelx.io/?s=${encodeURIComponent(q)}` },
  { label: "Dehashed", url: (q: string) => `https://dehashed.com/search?query=${encodeURIComponent(q)}` },
  { label: "Epieos", url: (q: string) => `https://epieos.com/?q=${encodeURIComponent(q)}&t=email` },
  { label: "EmailRep", url: (q: string) => `https://emailrep.io/${encodeURIComponent(q)}` },
];

const USERNAME_SEARCHES = [
  { label: "Google", url: (q: string) => `https://www.google.com/search?q="${encodeURIComponent(q)}"` },
  { label: "Namechk", url: () => `https://namechk.com/` },
  { label: "WhatsMyName", url: (q: string) => `https://whatsmyname.app/?q=${encodeURIComponent(q)}` },
  { label: "KnowEm", url: (q: string) => `https://knowem.com/checkusernames.php?u=${encodeURIComponent(q)}` },
  { label: "PeekYou", url: (q: string) => `https://www.peekyou.com/${encodeURIComponent(q)}` },
  { label: "Twitter/X", url: (q: string) => `https://twitter.com/${encodeURIComponent(q)}` },
  { label: "GitHub", url: (q: string) => `https://github.com/${encodeURIComponent(q)}` },
  { label: "Reddit", url: (q: string) => `https://www.reddit.com/user/${encodeURIComponent(q)}` },
  { label: "Instagram", url: (q: string) => `https://www.instagram.com/${encodeURIComponent(q)}` },
];

const NAME_SEARCHES = [
  { label: "Google", url: (n: string) => `https://www.google.com/search?q="${encodeURIComponent(n)}"` },
  { label: "TruePeopleSearch", url: (n: string) => `https://www.truepeoplesearch.com/results?name=${encodeURIComponent(n)}` },
  { label: "WhitePages", url: (n: string) => `https://www.whitepages.com/name/${encodeURIComponent(n.replace(/ /g, "-"))}` },
  { label: "Spokeo", url: (n: string) => `https://www.spokeo.com/${encodeURIComponent(n.replace(/ /g, "-"))}` },
  { label: "Pipl", url: (n: string) => `https://pipl.com/search/?q=${encodeURIComponent(n)}` },
  { label: "LinkedIn", url: (n: string) => `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(n)}` },
  { label: "Facebook", url: (n: string) => `https://www.facebook.com/search/top?q=${encodeURIComponent(n)}` },
  { label: "Twitter/X", url: (n: string) => `https://twitter.com/search?q=${encodeURIComponent('"' + n + '"')}&f=live` },
  { label: "FamilyTreeNow", url: (n: string) => `https://www.familytreenow.com/search?first=${encodeURIComponent(n.split(' ')[0] ?? '')}&last=${encodeURIComponent(n.split(' ').slice(-1)[0] ?? '')}` },
  { label: "WebMii", url: (n: string) => `https://webmii.com/people?n="${encodeURIComponent(n)}"` },
];

const ADDRESS_SEARCHES = [
  { label: "Google Maps", url: (q: string) => `https://www.google.com/maps/search/${encodeURIComponent(q)}` },
  { label: "Zillow", url: (q: string) => `https://www.zillow.com/homes/${encodeURIComponent(q)}_rb/` },
  { label: "Trulia", url: (q: string) => `https://www.trulia.com/for_sale/${encodeURIComponent(q.replace(/ /g, "_"))}/` },
  { label: "Rehold", url: (q: string) => `https://rehold.com/search?q=${encodeURIComponent(q)}` },
  { label: "Homemetry", url: (q: string) => `https://homemetry.com/search?q=${encodeURIComponent(q)}` },
  { label: "Google", url: (q: string) => `https://www.google.com/search?q="${encodeURIComponent(q)}"` },
];

const NEG_TERMS = "Lawsuit OR Fraud OR Accused OR Warrant OR Crime OR Settlement OR Sued OR Corruption OR Arrest OR Investigation OR Alleged OR Charged OR Scam OR Embezzlement OR Guilty OR Jail OR Laundering OR Bankruptcy OR Resigned OR Suspicion OR Conviction OR Bribe OR Bribery OR DUI OR DWI OR Divorce";

// Launch all URLs in a PII search set
function launchAllSearches(searches: Array<{ label: string; url: (q: string) => string }>, query: string) {
  if (!query.trim()) { toast.error("Enter a value first"); return; }
  const urls = searches.map(s => s.url(query.trim()));
  urls.forEach((u, i) => setTimeout(() => window.open(u, "_blank"), i * 300));
  toast.success(`Launched ${urls.length} searches`);
}

// PII Launch Button component
function PiiLaunchButton({ label, searches, value, count }: {
  label: string; searches: Array<{ label: string; url: (q: string) => string }>;
  value: string; count?: number;
}) {
  const hasValue = (value ?? "").trim().length > 0;
  return (
    <button
      onClick={() => launchAllSearches(searches, value)}
      disabled={!hasValue}
      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold transition-all ${
        hasValue
          ? "bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
          : "bg-secondary text-muted-foreground cursor-not-allowed"
      }`}
      title={hasValue ? `Launch ${count ?? searches.length} searches for this value` : "Enter a value first"}
    >
      <Search size={10} />
      {label} ({count ?? searches.length})
    </button>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function formatTime(secs: number) {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;
}

// ── Sub-components ────────────────────────────────────────────────────────────
function ComplianceItem({ done, label, desc, onClick }: { done: boolean; label: string; desc: string; onClick: () => void }) {
  return (
    <div className="flex items-start gap-2 p-2 rounded-lg cursor-pointer hover:bg-secondary transition-colors" role="button" tabIndex={0} onClick={onClick}>
      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 ${done ? "bg-green-500 border-green-500" : "border-red-400"}`}>
        {done && <CheckCircle size={12} className="text-foreground" />}
      </div>
      <div>
        <div className="text-xs font-semibold text-foreground">{label}</div>
        <div className="text-[10px] text-muted-foreground">{desc}</div>
      </div>
    </div>
  );
}

function SearchButton({ label, url, icon }: { label: string; url: string; icon?: React.ReactNode }) {
  return (
    <a
      href={url} target="_blank" rel="noreferrer"
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-border bg-white text-foreground hover:bg-blue-50 hover:border-blue-400 hover:text-blue-700 transition-all cursor-pointer no-underline"
    >
      {icon}
      {label}
      <ExternalLink size={10} className="opacity-50" />
    </a>
  );
}

function Section({
  id, icon, title, done, defaultOpen, children,
  onToggleDone
}: {
  id: string; icon: React.ReactNode; title: string; done: boolean;
  defaultOpen?: boolean; children: React.ReactNode; onToggleDone: () => void;
}) {
  const [open, setOpen] = useState(defaultOpen ?? false);
  return (
    <div className="bg-white rounded-xl border border-border mb-3 overflow-hidden shadow-sm" id={`s-${id}`}>
      <div
        className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-secondary transition-colors"
        onClick={() => setOpen(o => !o)}
      >
        <div className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
          <span className="text-blue-600">{icon}</span>
          {title}
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${done ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}>
            {done ? "Complete" : "Pending"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            className={`text-[10px] font-bold px-2 py-0.5 rounded border transition-colors ${done ? "border-green-400 text-green-700 hover:bg-green-50" : "border-slate-300 text-muted-foreground hover:bg-secondary"}`}
            onClick={e => { e.stopPropagation(); onToggleDone(); }}
          >
            {done ? "✓ Done" : "Mark Done"}
          </button>
          {open ? <ChevronDown size={16} className="text-muted-foreground" /> : <ChevronRight size={16} className="text-muted-foreground" />}
        </div>
      </div>
      {open && <div className="px-4 pb-4 pt-1 border-t border-slate-100">{children}</div>}
    </div>
  );
}

// ── Dashboard (profile list) ──────────────────────────────────────────────────
function ProfileDashboard({ onOpen }: { onOpen: (p: Profile) => void }) {
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newCase, setNewCase] = useState("");

  const { data: profiles = [], refetch } = trpc.orp.list.useQuery({ search });
  const createMutation = trpc.orp.create.useMutation({
    onSuccess: (p) => { refetch(); setShowCreate(false); setNewName(""); setNewTitle(""); setNewCase(""); if (p) onOpen(p as Profile); },
    onError: (e) => toast.error(e.message),
  });
  const deleteMutation = trpc.orp.delete.useMutation({
    onSuccess: () => { refetch(); toast.success("Profile deleted"); },
    onError: (e) => toast.error(e.message),
  });

  const riskBadge = (r: RiskCategory) => {
    const c = RISK_COLORS[r];
    return <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${c.bg} ${c.text} ${c.border}`}>{r}</span>;
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Shield size={24} className="text-blue-600" /> Online Risk Profile
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Digital Footprint & Risk Analysis</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="bg-blue-600 hover:bg-blue-700 text-foreground gap-1.5">
          <Plus size={16} /> New Profile
        </Button>
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9 bg-white border-border"
          placeholder="Search by subject name or case reference..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {[
          { label: "Total Profiles", value: profiles.length, color: "text-blue-600" },
          { label: "Draft", value: profiles.filter(p => p.workflowStatus === "analyst_draft").length, color: "text-amber-600" },
          { label: "In Review", value: profiles.filter(p => p.workflowStatus === "sme_review" || p.workflowStatus === "analyst_accept").length, color: "text-purple-600" },
          { label: "Ready", value: profiles.filter(p => p.workflowStatus === "ready").length, color: "text-green-600" },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl border border-border p-4 text-center shadow-sm">
            <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-secondary">
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Subject</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Case Ref</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Risk</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Workflow</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Analyst</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Updated</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {profiles.length === 0 && (
              <tr><td colSpan={7} className="text-center py-12 text-muted-foreground text-sm">No profiles yet — create one to get started</td></tr>
            )}
            {(profiles as Profile[]).map(p => (
              <tr key={p.id} className="border-b border-slate-50 hover:bg-secondary transition-colors cursor-pointer" onClick={() => onOpen(p)}>
                <td className="px-4 py-3">
                  <div className="font-semibold text-foreground">{p.subjectName}</div>
                  {p.titleCompany && <div className="text-xs text-muted-foreground">{p.titleCompany}</div>}
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground font-mono">{p.caseRef || "—"}</td>
                <td className="px-4 py-3">{riskBadge(p.riskCategory as RiskCategory)}</td>
                <td className="px-4 py-3">
                  <span className="text-xs text-muted-foreground capitalize">{p.workflowStatus.replace(/_/g, " ")}</span>
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{p.analyst || "—"}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{new Date(p.updatedAt).toLocaleDateString()}</td>
                <td className="px-4 py-3">
                  <button
                    className="p-1.5 rounded hover:bg-red-50 text-muted-foreground hover:text-red-500 transition-colors"
                    onClick={e => { e.stopPropagation(); deleteMutation.mutate({ id: p.id }); }}
                  >
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>New Risk Profile</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div><Label className="text-xs font-semibold text-muted-foreground uppercase">Subject Name *</Label>
              <Input className="mt-1" placeholder="Full name..." value={newName} onChange={e => setNewName(e.target.value)} /></div>
            <div><Label className="text-xs font-semibold text-muted-foreground uppercase">Title / Company</Label>
              <Input className="mt-1" placeholder="VP Engineering | Acme Corp" value={newTitle} onChange={e => setNewTitle(e.target.value)} /></div>
            <div><Label className="text-xs font-semibold text-muted-foreground uppercase">Case Reference</Label>
              <Input className="mt-1" placeholder="CASE-2026-XXX" value={newCase} onChange={e => setNewCase(e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button
              className="bg-blue-600 hover:bg-blue-700 text-foreground"
              disabled={!newName.trim() || createMutation.isPending}
              onClick={() => createMutation.mutate({ subjectName: newName.trim(), titleCompany: newTitle, caseRef: newCase })}
            >
              {createMutation.isPending ? <Loader2 size={14} className="animate-spin mr-1" /> : null}
              Create Profile
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Profile Editor ────────────────────────────────────────────────────────────
function ProfileEditor({ profile: initialProfile, onBack }: { profile: Profile; onBack: () => void }) {
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({ exec: true });
  const [timerSecs, setTimerSecs] = useState(initialProfile.timeSpentSeconds ?? 0);
  const [osintFilter, setOsintFilter] = useState("");
  const [searchResults, setSearchResults] = useState<{ category: string; source: string; url: string }[]>([]);
  const [showSearchPanel, setShowSearchPanel] = useState(false);
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const utils = trpc.useUtils();
  const updateMutation = trpc.orp.update.useMutation();
  const searchMutation = trpc.orp.generateSearchUrls.useMutation({
    onSuccess: (results) => { setSearchResults(results); setShowSearchPanel(true); },
    onError: (e) => toast.error(e.message),
  });

  const [generatingRecs, setGeneratingRecs] = useState(false);
  const generateRecsMut = trpc.orp.generateRecommendations.useMutation({
    onSuccess: (data) => {
      setProfile(prev => prev ? { ...prev, recommendations: data.recommendations as string } : prev);
      toast.success("Recommendations generated successfully");
      setGeneratingRecs(false);
    },
    onError: (e) => { toast.error("Failed to generate: " + e.message); setGeneratingRecs(false); },
  });

  const { exportOrp } = useReportExport();
  const exportDocsMut = trpc.orp.exportToGoogleDocs.useMutation({
    onSuccess: (data) => {
      toast.success("Exported to Google Docs — opening now");
      window.open(data.url, "_blank");
    },
    onError: (err) => toast.error("Export failed: " + err.message),
  });

  const agentRunMut = trpc.orp.agentRunInvestigation.useMutation({
    onSuccess: (data) => {
      toast.dismiss("orp-pipeline");
      toast.success(`Investigation complete — ${data.completedSteps}/${data.totalSteps} sections written${data.riskRating ? `, risk: ${data.riskRating}` : ""}`);
      utils.orp.get.invalidate({ id: profile.id });
    },
    onError: (err) => {
      toast.dismiss("orp-pipeline");
      toast.error("Investigation failed: " + err.message);
    },
  });

  // Timer
  useEffect(() => {
    const interval = setInterval(() => setTimerSecs(s => s + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  // Auto-save with debounce
  const save = useCallback((updates: Partial<Profile>) => {
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(() => {
      updateMutation.mutate({ id: profile.id, ...updates, timeSpentSeconds: timerSecs } as Parameters<typeof updateMutation.mutate>[0]);
    }, 1200);
  }, [profile.id, timerSecs, updateMutation]);

  const update = (field: keyof Profile, value: string | boolean) => {
    const updated = { ...profile, [field]: value };
    setProfile(updated);
    save({ [field]: value });
  };

  // Risk auto-calc
  const calcRisk = (): RiskCategory => {
    let score = 0;
    const neg = profile.mediaNegative ?? "";
    const cyber = profile.cyberNotes ?? "";
    const social = profile.socialMediaNotes ?? "";
    if (neg.length > 20) score += 3;
    if (/lawsuit|arrest|fraud/i.test(neg)) score += 5;
    if (cyber.length > 20) score += 2;
    if (/breach|exposed/i.test(cyber)) score += 4;
    if (social.length > 50) score += 1;
    if (/public/i.test(social)) score += 1;
    if (score >= 8) return "CRITICAL";
    if (score >= 5) return "HIGH";
    if (score >= 3) return "MEDIUM";
    if (score >= 1) return "LOW";
    return "UNASSESSED";
  };

  const risk = calcRisk();
  const riskColors = RISK_COLORS[risk];

  const completedSections = [
    profile.doneExec, profile.doneSubject, profile.doneAddress,
    profile.doneSocial, profile.doneMedia, profile.doneFamily, profile.doneCyber, profile.doneRecommendations
  ].filter(Boolean).length;
  const progress = Math.round((completedSections / 8) * 100);

  const wfIndex = WF_STEPS.findIndex(s => s.key === profile.workflowStatus);

  const runAllSearches = () => {
    searchMutation.mutate({
      subjectName: profile.subjectName,
      phones: profile.piiPhones ?? "",
      emails: profile.piiEmails ?? "",
    });
  };

  const openSearch = (url: string) => window.open(url, "_blank");

  const buildSearchUrl = (type: string) => {
    const parts = profile.subjectName.trim().split(" ");
    const f = encodeURIComponent(parts[0] ?? "");
    const l = encodeURIComponent(parts[parts.length - 1] ?? "");
    const name = encodeURIComponent(profile.subjectName.trim());
    const neg = "Lawsuit OR Fraud OR Accused OR Warrant OR Crime OR Settlement OR Sued OR Corruption OR Arrest OR Investigation OR Alleged OR Charged OR Scam OR Embezzlement OR Guilty OR Jail OR Laundering OR Bankruptcy OR Resigned OR Suspicion OR Conviction OR Bribe OR DUI OR DWI OR Divorce";
    switch (type) {
      case "google": return `https://www.google.com/search?q=${name}`;
      case "googlenews": return `https://news.google.com/search?q=${name}`;
      case "negative": return `https://www.google.com/search?q=${encodeURIComponent('"' + profile.subjectName + '" ' + neg)}`;
      case "people": return `https://www.truepeoplesearch.com/results?name=${f}-${l}`;
      case "facebook": return `https://www.google.com/search?q=%22${name}%22+site%3Afacebook.com`;
      case "instagram": return `https://www.google.com/search?q=%22${name}%22+site%3Ainstagram.com`;
      case "linkedin": return `https://www.linkedin.com/search/results/people/?keywords=${name}`;
      case "twitter": return `https://x.com/search?q=${name}`;
      case "breach": return `https://haveibeenpwned.com`;
      case "family": return `https://www.google.com/search?q=${encodeURIComponent('"' + profile.subjectName + '" Wife OR Husband OR Child OR Family')}`;
      default: return `https://www.google.com/search?q=${name}`;
    }
  };

  const filteredOsint = OSINT_LIBRARY.map(cat => ({
    ...cat,
    items: cat.items.filter(i => i.label.toLowerCase().includes(osintFilter.toLowerCase()))
  })).filter(cat => cat.items.length > 0);

  const searchResultsByCategory = searchResults.reduce((acc, r) => {
    if (!acc[r.category]) acc[r.category] = [];
    acc[r.category].push(r);
    return acc;
  }, {} as Record<string, typeof searchResults>);

  return (
    <div className="flex flex-col h-screen bg-secondary">
      {/* Top header */}
      <div className="bg-gradient-to-r from-indigo-900 to-blue-800 text-foreground px-4 py-3 flex items-center justify-between flex-shrink-0 shadow-lg">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="text-foreground/70 hover:text-foreground text-sm flex items-center gap-1 transition-colors">
            ← Back
          </button>
          <div className="w-px h-5 bg-white/20" />
          <Shield size={20} />
          <div>
            <div className="font-bold text-base leading-tight">{profile.subjectName}</div>
            <div className="text-xs text-foreground/70">{profile.titleCompany || "Online Risk Profile"}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Workflow steps */}
          <div className="hidden lg:flex items-center gap-1">
            {WF_STEPS.map((step, i) => (
              <div key={step.key} className="flex items-center gap-1">
                <button
                  onClick={() => { update("workflowStatus", step.key); }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                    i < wfIndex ? "bg-green-500 text-foreground" :
                    i === wfIndex ? "bg-white text-blue-800" :
                    "bg-white/10 text-foreground/60 hover:bg-white/20"
                  }`}
                >
                  {step.label}
                </button>
                {i < WF_STEPS.length - 1 && <span className="text-foreground/30 text-xs">›</span>}
              </div>
            ))}
          </div>
          {/* Risk badge */}
          <span className={`px-3 py-1 rounded-full text-xs font-bold border ${riskColors.bg} ${riskColors.text} ${riskColors.border}`}>
            {risk}
          </span>
          {/* Timer */}
          <span className="font-mono text-xs bg-black/30 px-3 py-1 rounded-lg flex items-center gap-1">
            <Clock size={12} /> {formatTime(timerSecs)}
          </span>
          <Button
            size="sm"
            className="bg-blue-500 hover:bg-blue-400 text-foreground text-xs gap-1"
            onClick={() => { updateMutation.mutate({ id: profile.id, timeSpentSeconds: timerSecs }); toast.success("Saved"); }}
          >
            Save
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="border-amber-500/40 text-amber-600 hover:bg-amber-50 text-xs gap-1"
            onClick={() => {
              if (!profile.id) { toast.error("Save the profile first"); return; }
              toast.loading("Running full investigation pipeline...", { id: "orp-pipeline" });
              agentRunMut.mutate({ id: profile.id });
            }}
            disabled={agentRunMut.isPending}
          >
            {agentRunMut.isPending ? <Loader2 size={12} className="animate-spin" /> : <Zap size={12} />}
            {agentRunMut.isPending ? "Running Investigation..." : "Run Full Investigation"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="border-green-500/50 text-green-700 hover:bg-green-50 text-xs gap-1"
            onClick={() => {
              toast.loading("Exporting to Google Docs...");
              exportDocsMut.mutate({ id: profile.id });
            }}
            disabled={exportDocsMut.isPending}
          >
            📄 Export to Docs
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="border-purple-500/50 text-purple-700 hover:bg-purple-50 text-xs gap-1"
            onClick={() => exportOrp.mutate({ id: profile.id })}
            disabled={exportOrp.isPending}
          >
            {exportOrp.isPending ? "⏳ Generating..." : "📥 Download PDF"}
          </Button>
        </div>
      </div>

      {/* Subject bar */}
      <div className="bg-white border-b border-border px-4 py-3 flex-shrink-0">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-5xl">
          <div>
            <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Subject Name</label>
            <Input className="mt-0.5 h-8 text-sm" value={profile.subjectName} onChange={e => update("subjectName", e.target.value)} />
          </div>
          <div>
            <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Title / Company</label>
            <Input className="mt-0.5 h-8 text-sm" value={profile.titleCompany ?? ""} onChange={e => update("titleCompany", e.target.value)} />
          </div>
          <div>
            <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Case Reference</label>
            <Input className="mt-0.5 h-8 text-sm" value={profile.caseRef ?? ""} onChange={e => update("caseRef", e.target.value)} />
          </div>
          <div className="flex items-end">
            <Button
              className="w-full h-8 text-xs bg-indigo-700 hover:bg-indigo-800 text-foreground gap-1"
              onClick={runAllSearches}
              disabled={searchMutation.isPending}
            >
              {searchMutation.isPending ? <Loader2 size={12} className="animate-spin" /> : <Search size={12} />}
              Run All Searches
            </Button>
          </div>
        </div>
      </div>

      {/* 3-column layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* LEFT SIDEBAR — Compliance Checklist */}
        <aside className="w-52 bg-white border-r border-border flex-shrink-0 overflow-y-auto p-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 rounded-lg px-2.5 py-2 mb-3">
            <AlertTriangle size={13} /> Compliance Checklist
          </div>
          <ComplianceItem done={!!profile.doneExec} label="Executive Summary" desc="Complete summary" onClick={() => {}} />
          <ComplianceItem done={!!profile.doneSubject} label="Subject Profile" desc="Complete PII details" onClick={() => {}} />
          <ComplianceItem done={!!profile.doneAddress} label="Associated Address" desc="Property research" onClick={() => {}} />
          <ComplianceItem done={!!profile.doneSocial} label="Social Media" desc="Assess presence" onClick={() => {}} />
          <ComplianceItem done={!!profile.doneMedia} label="Media & Affiliations" desc="Check mentions" onClick={() => {}} />
          <ComplianceItem done={!!profile.doneFamily} label="Family Connections" desc="Identify family" onClick={() => {}} />
          <ComplianceItem done={!!profile.doneCyber} label="Cyber Risk" desc="Router, breaches" onClick={() => {}} />
          <ComplianceItem done={!!profile.doneRecommendations} label="Recommendations" desc="Mitigations & actions" onClick={() => {}} />
          {/* Progress bar */}
          <div className="mt-4 px-1">
            <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
              <div className="h-full bg-green-500 rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>
            <div className="text-[10px] text-muted-foreground text-center mt-1">{progress}% Complete</div>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <main className="flex-1 overflow-y-auto p-4">
          <div className="max-w-2xl">

            {/* SOP Recommendations */}
            <div className="mb-4">
              <SopRecommendations
                context={[profile.subjectName, profile.titleCompany, profile.caseRef].filter(Boolean).join(" ")}
                serviceType="ORP"
                compact
              />
            </div>

            {/* Search Results Panel */}
            {showSearchPanel && searchResults.length > 0 && (
              <div className="bg-white rounded-xl border border-blue-200 mb-4 shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-indigo-900 to-blue-800 text-foreground">
                  <span className="text-sm font-bold flex items-center gap-2"><Search size={14} /> Search Results — {searchResults.length} links generated</span>
                  <button onClick={() => setShowSearchPanel(false)} className="text-foreground/70 hover:text-foreground text-xs">✕ Close</button>
                </div>
                <div className="p-4 space-y-3 max-h-64 overflow-y-auto">
                  {Object.entries(searchResultsByCategory).map(([cat, items]) => (
                    <div key={cat}>
                      <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide mb-1.5">{cat}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {items.map((item, i) => (
                          <a key={i} href={item.url} target="_blank" rel="noreferrer"
                            className="text-xs px-2.5 py-1 rounded-full border border-border bg-secondary hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition-all cursor-pointer no-underline text-foreground">
                            {item.source} <ExternalLink size={9} className="inline ml-0.5 opacity-50" />
                          </a>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* EXECUTIVE SUMMARY */}
            <Section id="exec" icon={<FileText size={15} />} title="Executive Summary" done={!!profile.doneExec} defaultOpen onToggleDone={() => update("doneExec", !profile.doneExec)}>
              <div className="flex flex-wrap gap-1.5 mb-3 pt-2">
                <SearchButton label="Google" url={buildSearchUrl("google")} icon={<Search size={11} />} />
                <SearchButton label="Google News" url={buildSearchUrl("googlenews")} icon={<Newspaper size={11} />} />
                <SearchButton label="Negative Mentions" url={buildSearchUrl("negative")} icon={<AlertTriangle size={11} />} />
              </div>
              <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1 mb-1"><Bot size={11} /> Research Findings / AI Response</label>
              <Textarea
                className="text-sm min-h-[140px] resize-y"
                placeholder="Paste AI response or enter your executive summary findings here..."
                value={profile.execSummary ?? ""}
                onChange={e => update("execSummary", e.target.value)}
              />
            </Section>

            {/* SUBJECT PROFILE */}
            <Section id="subject" icon={<IdCard size={15} />} title="Subject Profile" done={!!profile.doneSubject} onToggleDone={() => update("doneSubject", !profile.doneSubject)}>
              <div className="flex flex-wrap gap-1.5 mb-3 pt-2">
                <SearchButton label="People Search" url={buildSearchUrl("people")} icon={<Search size={11} />} />
                <SearchButton label="Facebook" url={buildSearchUrl("facebook")} />
                <SearchButton label="LinkedIn" url={buildSearchUrl("linkedin")} />
                <SearchButton label="Twitter/X" url={buildSearchUrl("twitter")} />
                <PiiLaunchButton label="🚀 Launch All Name" searches={NAME_SEARCHES} value={profile.subjectName} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-3">
                {/* AKA */}
                <div>
                  <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">AKA / Aliases</label>
                  <Input className="mt-0.5 h-8 text-sm" placeholder="Known aliases..." value={profile.piiAka ?? ""} onChange={e => update("piiAka", e.target.value)} />
                </div>
                {/* DOB */}
                <div>
                  <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">DOB (Age)</label>
                  <Input className="mt-0.5 h-8 text-sm" placeholder="15 Mar 1980 (46)" value={profile.piiDob ?? ""} onChange={e => update("piiDob", e.target.value)} />
                </div>
                {/* Residential Address */}
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Residential Address</label>
                    <PiiLaunchButton label="Search" searches={ADDRESS_SEARCHES} value={profile.piiResAddress ?? ""} />
                  </div>
                  <Input className="mt-0.5 h-8 text-sm" placeholder="Home address..." value={profile.piiResAddress ?? ""} onChange={e => update("piiResAddress", e.target.value)} />
                </div>
                {/* Business Address */}
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Business Address</label>
                    <PiiLaunchButton label="Search" searches={ADDRESS_SEARCHES} value={profile.piiBusAddress ?? ""} />
                  </div>
                  <Input className="mt-0.5 h-8 text-sm" placeholder="Work address..." value={profile.piiBusAddress ?? ""} onChange={e => update("piiBusAddress", e.target.value)} />
                </div>
                {/* Phone(s) */}
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Phone(s)</label>
                    <PiiLaunchButton label="📞 Launch All" searches={PHONE_SEARCHES} value={profile.piiPhones ?? ""} />
                  </div>
                  <Input className="mt-0.5 h-8 text-sm" placeholder="Enter phone number..." value={profile.piiPhones ?? ""} onChange={e => update("piiPhones", e.target.value)} />
                  <div className="text-[9px] text-muted-foreground mt-0.5">Launches {PHONE_SEARCHES.length} searches: Google, TruePeople, WhitePages, TrueCaller, Spokeo, etc.</div>
                </div>
                {/* Email(s) */}
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Email(s)</label>
                    <PiiLaunchButton label="📧 Launch All" searches={EMAIL_SEARCHES} value={profile.piiEmails ?? ""} />
                  </div>
                  <Input className="mt-0.5 h-8 text-sm" placeholder="Enter email address..." value={profile.piiEmails ?? ""} onChange={e => update("piiEmails", e.target.value)} />
                  <div className="text-[9px] text-muted-foreground mt-0.5">Launches {EMAIL_SEARCHES.length} searches: HIBP, Hunter, Pipl, IntelX, Dehashed, etc.</div>
                </div>
                {/* Spouse */}
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Spouse / Partner</label>
                    <PiiLaunchButton label="Search" searches={NAME_SEARCHES} value={profile.piiSpouse ?? ""} />
                  </div>
                  <Input className="mt-0.5 h-8 text-sm" placeholder="Name; source" value={profile.piiSpouse ?? ""} onChange={e => update("piiSpouse", e.target.value)} />
                </div>
                {/* Children */}
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Children</label>
                    <PiiLaunchButton label="Search" searches={NAME_SEARCHES} value={profile.piiChildren ?? ""} />
                  </div>
                  <Input className="mt-0.5 h-8 text-sm" placeholder="Names; source" value={profile.piiChildren ?? ""} onChange={e => update("piiChildren", e.target.value)} />
                </div>
              </div>
              <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1 mb-1"><Bot size={11} /> Additional Notes</label>
              <SectionEditor label="" value={profile.subjectNotes ?? ""} onChange={(v) => update("subjectNotes", v)} placeholder="Additional profile notes..." rows={3} context="online risk profile subject notes" archiveConfig={profile.id ? { module: "online_risk_profile", recordId: profile.id, sectionKey: "subjectNotes" } : undefined} />
            </Section>

            {/* ASSOCIATED ADDRESS */}
            <Section id="address" icon={<MapPin size={15} />} title="Associated Address" done={!!profile.doneAddress} onToggleDone={() => update("doneAddress", !profile.doneAddress)}>
              <div className="flex flex-wrap gap-1.5 mb-3 pt-2">
                {(profile.piiResAddress ?? "").trim() ? (
                  <>
                    <PiiLaunchButton label="🏠 Launch Res. Address" searches={ADDRESS_SEARCHES} value={profile.piiResAddress ?? ""} />
                    {(profile.piiBusAddress ?? "").trim() && <PiiLaunchButton label="🏢 Launch Bus. Address" searches={ADDRESS_SEARCHES} value={profile.piiBusAddress ?? ""} />}
                  </>
                ) : (
                  <>
                    <SearchButton label="Zillow" url="https://www.zillow.com" />
                    <SearchButton label="Rehold" url="https://rehold.com" />
                    <SearchButton label="Homemetry" url="https://homemetry.com" />
                    <SearchButton label="Trulia" url="https://www.trulia.com" />
                  </>
                )}
              </div>
              <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1 mb-1"><Bot size={11} /> Address Details & Property Research</label>
              <SectionEditor label="" value={profile.addressNotes ?? ""} onChange={(v) => update("addressNotes", v)} placeholder="Property details, lot size, bed/bath, taxes, crime data..." rows={4} context="address and property research notes" archiveConfig={profile.id ? { module: "online_risk_profile", recordId: profile.id, sectionKey: "addressNotes" } : undefined} />
            </Section>

            {/* SOCIAL MEDIA */}
            <Section id="social" icon={<Share2 size={15} />} title="Social Media Presence" done={!!profile.doneSocial} onToggleDone={() => update("doneSocial", !profile.doneSocial)}>
              <div className="flex flex-wrap gap-1.5 mb-3 pt-2">
                <SearchButton label="Facebook" url={buildSearchUrl("facebook")} />
                <SearchButton label="Instagram" url={buildSearchUrl("instagram")} />
                <SearchButton label="LinkedIn" url={buildSearchUrl("linkedin")} />
                <SearchButton label="Twitter/X" url={buildSearchUrl("twitter")} />
                <PiiLaunchButton label="🚀 Launch All Social" searches={NAME_SEARCHES} value={profile.subjectName} />
              </div>
              <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1 mb-1"><Bot size={11} /> Social Media Findings (Platform / Presence / Sentiment / Privacy)</label>
              <SectionEditor label="" value={profile.socialMediaNotes ?? ""} onChange={(v) => update("socialMediaNotes", v)} placeholder="Document each platform: handle, followers, sentiment, privacy settings..." rows={6} context="social media presence findings" archiveConfig={profile.id ? { module: "online_risk_profile", recordId: profile.id, sectionKey: "socialMediaNotes" } : undefined} />
            </Section>

            {/* MEDIA & AFFILIATIONS */}
            <Section id="media" icon={<Newspaper size={15} />} title="Media Presence & Affiliations" done={!!profile.doneMedia} onToggleDone={() => update("doneMedia", !profile.doneMedia)}>
              <div className="flex flex-wrap gap-1.5 mb-3 pt-2">
                <SearchButton label="Negative Dork" url={buildSearchUrl("negative")} icon={<AlertTriangle size={11} />} />
                <SearchButton label="Google News" url={buildSearchUrl("googlenews")} icon={<Newspaper size={11} />} />
                <SearchButton label="Factiva" url="https://www.factiva.com" />
                <SearchButton label="LexisNexis" url="https://www.lexisnexis.com" />
              </div>
              <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1 mb-1"><Bot size={11} /> Negative Media Mentions</label>
              <SectionEditor label="" value={profile.mediaNegative ?? ""} onChange={(v) => update("mediaNegative", v)} placeholder="Document negative media mentions..." rows={4} context="negative media mentions" archiveConfig={profile.id ? { module: "online_risk_profile", recordId: profile.id, sectionKey: "mediaNegative" } : undefined} />
              <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1 mb-1"><Bot size={11} /> Affiliations (Business, Political, Licenses, Publications, Patents)</label>
              <SectionEditor label="" value={profile.mediaAffiliations ?? ""} onChange={(v) => update("mediaAffiliations", v)} placeholder="Document affiliations..." rows={4} context="affiliations and associations" archiveConfig={profile.id ? { module: "online_risk_profile", recordId: profile.id, sectionKey: "mediaAffiliations" } : undefined} />
            </Section>

            {/* FAMILY CONNECTIONS */}
            <Section id="family" icon={<Users size={15} />} title="Family Connections" done={!!profile.doneFamily} onToggleDone={() => update("doneFamily", !profile.doneFamily)}>
              <div className="flex flex-wrap gap-1.5 mb-3 pt-2">
                <SearchButton label="Family Dork" url={buildSearchUrl("family")} />
                <SearchButton label="People Search" url={buildSearchUrl("people")} />
              </div>
              <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1 mb-1"><Bot size={11} /> Family Members (Name / Relationship / DOB / Address / Social Media)</label>
              <SectionEditor label="" value={profile.familyNotes ?? ""} onChange={(v) => update("familyNotes", v)} placeholder="Document family connections..." rows={6} context="family connections and relationships" archiveConfig={profile.id ? { module: "online_risk_profile", recordId: profile.id, sectionKey: "familyNotes" } : undefined} />
            </Section>

            {/* CYBER RISK */}
            <Section id="cyber" icon={<ShieldAlert size={15} />} title="Cyber Risk" done={!!profile.doneCyber} onToggleDone={() => update("doneCyber", !profile.doneCyber)}>
              <div className="flex flex-wrap gap-1.5 mb-3 pt-2">
                <SearchButton label="WiGLE.net" url="https://wigle.net" />
                <SearchButton label="Breach Check" url={buildSearchUrl("breach")} />
                <SearchButton label="Shodan" url="https://www.shodan.io" />
                <SearchButton label="WHOIS" url="https://who.is" />
                {(profile.piiEmails ?? "").trim() && <PiiLaunchButton label="🔓 Breach Search (Email)" searches={EMAIL_SEARCHES} value={profile.piiEmails ?? ""} />}
              </div>
              <CyberRiskApiPanel email={(profile.piiEmails ?? "").split(/[,;\n]/)[0]?.trim()} domain={(profile.subjectName ?? "").toLowerCase().replace(/\s+/g, "")} />
              <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1 mb-1"><Bot size={11} /> Cyber Risk Findings (Router info, breaches, network analysis)</label>
              <SectionEditor label="" value={profile.cyberNotes ?? ""} onChange={(v) => update("cyberNotes", v)} placeholder="Document router information (WiGLE), data breaches, exposed credentials..." rows={5} context="cyber risk findings" archiveConfig={profile.id ? { module: "online_risk_profile", recordId: profile.id, sectionKey: "cyberNotes" } : undefined} />
            </Section>

            {/* ── Section 8: Recommendations & Mitigations ── */}
            <Section id="recommendations" icon={<FileCheck2 size={15} />} title="Recommendations & Mitigations" done={!!profile.doneRecommendations} onToggleDone={() => update("doneRecommendations", !profile.doneRecommendations)}>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                    <Sparkles size={11} className="text-amber-500" /> AI-Generated Recommendations
                  </label>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs gap-1.5 border-blue-300 text-blue-700 hover:bg-blue-50"
                    disabled={generatingRecs || generateRecsMut.isPending}
                    onClick={() => {
                      setGeneratingRecs(true);
                      generateRecsMut.mutate({ id: profile.id });
                    }}
                  >
                    {generatingRecs ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                    {profile.recommendations ? "Regenerate" : "Generate"} Recommendations
                  </Button>
                </div>
                {profile.recommendations ? (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm prose prose-sm max-w-none">
                    <Streamdown>{profile.recommendations}</Streamdown>
                  </div>
                ) : (
                  <div className="bg-slate-50 border border-dashed border-slate-300 rounded-lg p-6 text-center">
                    <Sparkles size={24} className="mx-auto text-muted-foreground mb-2" />
                    <p className="text-xs text-muted-foreground">Click "Generate Recommendations" to create AI-powered recommendations based on all completed sections.</p>
                    <p className="text-[10px] text-muted-foreground mt-1">The AI will analyse all findings and produce structured, actionable mitigations.</p>
                  </div>
                )}
                <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1 mt-2 mb-1"><Bot size={11} /> Manual Notes / Overrides</label>
                <SectionEditor label="" value={profile.recommendations ?? ""} onChange={(v) => update("recommendations", v)} placeholder="Add or edit recommendations manually..." rows={5} context="ORP recommendations and mitigations" archiveConfig={profile.id ? { module: "online_risk_profile", recordId: profile.id, sectionKey: "recommendations" } : undefined} />
              </div>
            </Section>

          </div>
        </main>

        {/* RIGHT SIDEBAR — OSINT Reference Library */}
        <aside className="w-56 bg-white border-l border-border flex-shrink-0 overflow-y-auto p-3 hidden xl:block">
          <div className="flex items-center gap-1.5 text-xs font-bold text-blue-700 mb-2">
            <BookOpen size={13} /> OSINT Reference Library
          </div>
          <Input
            className="h-7 text-xs mb-3"
            placeholder="Search sources..."
            value={osintFilter}
            onChange={e => setOsintFilter(e.target.value)}
          />
          {filteredOsint.map(cat => (
            <div key={cat.cat} className="mb-3">
              <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest mb-1">{cat.cat}</div>
              {cat.items.map(item => (
                <a key={item.label} href={item.url} target="_blank" rel="noreferrer"
                  className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs text-foreground hover:bg-blue-50 hover:text-blue-700 transition-colors cursor-pointer no-underline">
                  <ExternalLink size={10} className="text-muted-foreground flex-shrink-0" />
                  {item.label}
                </a>
              ))}
            </div>
          ))}
        </aside>
      </div>
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────

// ─── WordCount helper ─────────────────────────────────────────────────────────
function WordCount({ text, onCopy }: { text: string; onCopy: () => void }) {
  const count = text.trim().split(/\s+/).filter(Boolean).length;
  return (
    <div className="flex items-center justify-between mt-1 mb-1">
      <button
        onClick={onCopy}
        className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
      >
        📋 Copy
      </button>
      <span className="text-xs text-muted-foreground">{count} words</span>
    </div>
  );
}

export default function OnlineRiskProfile() {
  const [activeProfile, setActiveProfile] = useState<Profile | null>(null);

  if (activeProfile) {
    return <ProfileEditor profile={activeProfile} onBack={() => setActiveProfile(null)} />;
  }
  return <ProfileDashboard onOpen={setActiveProfile} />;
}


/* ─── Cyber Risk API Panel ──────────────────────────────────────────────────── */
function CyberRiskApiPanel({ email, domain }: { email: string; domain: string }) {
  const hasEmail = !!email && email.includes("@");
  const hasDomain = !!domain;

  const hibpQ = trpc.publicApis.checkHibpBreaches.useQuery({ email }, { staleTime: STALE_STANDARD, enabled: hasEmail });
  const secTrailsQ = trpc.publicApis.getSecurityTrailsDns.useQuery({ domain }, { staleTime: STALE_STANDARD, enabled: hasDomain });
  const intelXQ = trpc.publicApis.searchIntelligenceX.useQuery({ query: email || domain }, { staleTime: STALE_STANDARD, enabled: hasEmail || hasDomain });

  if (!hasEmail && !hasDomain) return null;

  const sources: any[] = [];
  if (hasEmail) {
    sources.push({
      id: "hibp", label: "HaveIBeenPwned", tier: 2 as const, authType: "apiKey" as const,
      isLoading: hibpQ.isLoading, error: hibpQ.error?.message || null, data: hibpQ.data,
      render: (d: any) => (
        <ResultCards
          items={Array.isArray(d) ? d : d.breaches || []}
          emptyMessage="No breaches found for this email"
          renderItem={(item: any) => (
            <div className="text-xs space-y-0.5">
              <span className="text-zinc-200 font-medium">{item.Name || item.name}</span>
              <p className="text-zinc-500">{item.BreachDate || item.breachDate} — {item.DataClasses?.join(", ") || "N/A"}</p>
            </div>
          )}
        />
      ),
    });
  }
  if (hasDomain) {
    sources.push({
      id: "securitytrails", label: "SecurityTrails", tier: 2 as const, authType: "apiKey" as const,
      isLoading: secTrailsQ.isLoading, error: secTrailsQ.error?.message || null, data: secTrailsQ.data,
      render: (d: any) => <KvTable data={d} />,
    });
  }
  sources.push({
    id: "intelx", label: "Intelligence X", tier: 3 as const, authType: "apiKey" as const,
    isLoading: intelXQ.isLoading, error: intelXQ.error?.message || null, data: intelXQ.data,
    render: (d: any) => <KvTable data={d} />,
  });

  return (
    <div className="mb-3">
      <PublicApiPanel
        title="Live Cyber Risk Intelligence"
        description="Breach checks, DNS history, and darknet exposure"
        sources={sources}
        defaultExpanded={false}
      />
    </div>
  );
}
