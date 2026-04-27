/**
 * KYC / AML Intelligence Hub
 * Subject profiling, AML red flags, social media search, crypto wallet lookup
 * All text sections use SectionEditor with add/edit/delete, AI writing, archive, undo, and search launchers
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { SectionEditor } from "@/components/SectionEditor";
import {
  Shield, Search, Plus, AlertTriangle, CheckCircle, XCircle,
  User, Building2, Globe, Smartphone, Mail, Bitcoin, Twitter,
  Facebook, Linkedin, Instagram, Youtube, ExternalLink, Brain,
  FileText, TrendingUp, Eye, ChevronRight, RefreshCw, Trash2,
  AlertOctagon, Info, Lock, Unlock
} from "lucide-react";
import { PageLoadingState } from "@/components/PageLoadingState";
import { STALE_STANDARD } from "../lib/queryConfig";
import { InfoTooltip, type TooltipDescriptor } from "@/components/InfoTooltip";

// ── Tooltip descriptions for KYC/AML tabs ──
const KYC_TOOLTIPS: Record<string, TooltipDescriptor> = {
  profiles: {
    title: "KYC Profiles",
    summary: "Create and manage Know Your Customer profiles with risk scoring, PEP checks, and sanctions screening.",
    details: "Each profile captures subject identity, nationality, occupation, PEP status, sanctions hits, and adverse media flags. Profiles progress through a workflow (Draft → In Review → Approved/Escalated → Closed) with full audit trail. Includes AI-powered risk scoring and SectionEditor for structured documentation.",
  },
  "aml-search": {
    title: "AML & Social Media Search",
    summary: "Launch cross-platform searches across sanctions lists, corporate registries, social media, and crypto explorers.",
    details: "Enter a subject name or entity and launch searches across 18+ platforms including OFAC, UN/EU sanctions, Companies House, OpenCorporates, LinkedIn, Twitter, blockchain explorers (Bitcoin, Ethereum), and specialist AML databases (World-Check, LexisNexis, Dow Jones). Results open in new browser tabs for manual review.",
  },
  "red-flags": {
    title: "AML Red Flags Reference",
    summary: "Reference library of common anti-money laundering red flag indicators categorised by type and severity.",
    details: "Comprehensive list of AML red flags covering transaction patterns (structuring, smurfing), corporate structures (shell companies, nominee directors), geographic risk (FATF grey/black list jurisdictions), subject indicators (PEPs, adverse media), and crypto-specific flags (darknet wallets, privacy coins). Use during profile assessment to tag applicable red flags.",
  },
  "ai-analysis": {
    title: "AI Risk Analysis",
    summary: "LLM-powered analysis that evaluates a subject’s risk profile and generates a structured risk narrative.",
    details: "Submit a subject name and context for AI analysis. The system generates a comprehensive risk assessment covering identity verification confidence, source of wealth plausibility, sanctions exposure, PEP proximity, adverse media sentiment, and an overall risk recommendation with supporting rationale.",
  },
  "osint-verify": {
    title: "OSINT Verification",
    summary: "Open-source intelligence verification tools for cross-referencing KYC data against public records.",
    details: "Automated and manual OSINT verification workflows to validate subject-provided information against public databases, corporate registries, property records, and social media profiles. Helps identify discrepancies between declared and actual circumstances.",
  },
};

// ─── Constants ────────────────────────────────────────────────────────────────
const RISK_COLORS: Record<string, string> = {
  Low: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  Medium: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  High: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  Critical: "bg-red-500/15 text-red-400 border-red-500/30",
};

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-muted/15 text-muted-foreground",
  in_review: "bg-blue-500/15 text-primary",
  approved: "bg-emerald-500/15 text-emerald-400",
  escalated: "bg-red-500/15 text-red-400",
  closed: "bg-muted/15 text-foreground",
};

// AML Social Media & Known Site Search Platforms
const AML_PLATFORMS = [
  { id: "twitter", label: "X / Twitter", icon: <Twitter size={14} />, color: "#1DA1F2", searchUrl: (q: string) => `https://x.com/search?q=${encodeURIComponent(q)}` },
  { id: "linkedin", label: "LinkedIn", icon: <Linkedin size={14} />, color: "#0A66C2", searchUrl: (q: string) => `https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(q)}` },
  { id: "facebook", label: "Facebook", icon: <Facebook size={14} />, color: "#1877F2", searchUrl: (q: string) => `https://www.facebook.com/search/top?q=${encodeURIComponent(q)}` },
  { id: "instagram", label: "Instagram", icon: <Instagram size={14} />, color: "#E4405F", searchUrl: (q: string) => `https://www.instagram.com/explore/search/keyword/?q=${encodeURIComponent(q)}` },
  { id: "youtube", label: "YouTube", icon: <Youtube size={14} />, color: "#FF0000", searchUrl: (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}` },
  { id: "companies_house", label: "Companies House", icon: <Building2 size={14} />, color: "#00703C", searchUrl: (q: string) => `https://find-and-update.company-information.service.gov.uk/search?q=${encodeURIComponent(q)}` },
  { id: "opencorporates", label: "OpenCorporates", icon: <Building2 size={14} />, color: "#FF6B35", searchUrl: (q: string) => `https://opencorporates.com/companies?q=${encodeURIComponent(q)}` },
  { id: "ofac", label: "OFAC SDN List", icon: <AlertOctagon size={14} />, color: "#DC2626", searchUrl: (_q: string) => `https://sanctionssearch.ofac.treas.gov/` },
  { id: "un_sanctions", label: "UN Sanctions", icon: <Globe size={14} />, color: "#009EDB", searchUrl: (_q: string) => `https://main.un.org/securitycouncil/en/content/un-sc-consolidated-list` },
  { id: "eu_sanctions", label: "EU Sanctions", icon: <Globe size={14} />, color: "#003399", searchUrl: (_q: string) => `https://www.sanctionsmap.eu/` },
  { id: "worldcheck", label: "World-Check (Refinitiv)", icon: <Shield size={14} />, color: "#FF6600", searchUrl: (_q: string) => `https://www.refinitiv.com/en/financial-crime-and-risk-management/know-your-customer/world-check-one` },
  { id: "lexisnexis", label: "LexisNexis Risk", icon: <Search size={14} />, color: "#E31837", searchUrl: (_q: string) => `https://risk.lexisnexis.com/` },
  { id: "dow_jones", label: "Dow Jones Risk", icon: <TrendingUp size={14} />, color: "#0080C6", searchUrl: (_q: string) => `https://www.dowjones.com/professional/risk/` },
  { id: "btc_explorer", label: "Bitcoin Explorer", icon: <Bitcoin size={14} />, color: "#F7931A", searchUrl: (q: string) => `https://www.blockchain.com/explorer/search?search=${encodeURIComponent(q)}` },
  { id: "etherscan", label: "Etherscan", icon: <Bitcoin size={14} />, color: "#627EEA", searchUrl: (q: string) => `https://etherscan.io/search?q=${encodeURIComponent(q)}` },
  { id: "chainalysis", label: "Chainalysis Reactor", icon: <Bitcoin size={14} />, color: "#00B4D8", searchUrl: (_q: string) => `https://www.chainalysis.com/chainalysis-reactor/` },
  { id: "elliptic", label: "Elliptic", icon: <Bitcoin size={14} />, color: "#7C3AED", searchUrl: (_q: string) => `https://www.elliptic.co/` },
  { id: "court_records", label: "UK Court Records", icon: <FileText size={14} />, color: "#6B7280", searchUrl: (_q: string) => `https://www.find-court-tribunal.service.gov.uk/` },
  { id: "land_registry", label: "Land Registry", icon: <Building2 size={14} />, color: "#1D4ED8", searchUrl: (q: string) => `https://search-property-information.service.gov.uk/search/search-by-owner-name?ownerName=${encodeURIComponent(q)}` },
];

const AML_RED_FLAGS = [
  { flag: "Unusual transaction patterns (structuring / smurfing)", category: "Transaction", severity: "High" },
  { flag: "Transactions inconsistent with stated source of funds", category: "Transaction", severity: "High" },
  { flag: "Rapid movement of funds through multiple accounts", category: "Transaction", severity: "High" },
  { flag: "Use of shell companies or complex ownership structures", category: "Corporate", severity: "High" },
  { flag: "Beneficial ownership obscured or nominee directors used", category: "Corporate", severity: "High" },
  { flag: "Business registered in high-risk jurisdiction", category: "Geographic", severity: "Medium" },
  { flag: "Transactions involving high-risk jurisdictions (FATF grey/black list)", category: "Geographic", severity: "High" },
  { flag: "PEP status — current or former", category: "Subject", severity: "High" },
  { flag: "Adverse media — financial crime, fraud, corruption", category: "Subject", severity: "High" },
  { flag: "Sanctions hit — OFAC, UN, EU, OFSI", category: "Subject", severity: "Critical" },
  { flag: "Reluctance to provide identification documents", category: "Subject", severity: "Medium" },
  { flag: "Inconsistent or implausible source of wealth explanation", category: "Subject", severity: "High" },
  { flag: "Crypto wallet linked to darknet markets or mixers", category: "Crypto", severity: "Critical" },
  { flag: "Use of privacy coins (Monero, Zcash) without explanation", category: "Crypto", severity: "High" },
  { flag: "Large cash transactions or cash-intensive business", category: "Transaction", severity: "High" },
  { flag: "Real estate used as investment without clear business rationale", category: "Transaction", severity: "Medium" },
  { flag: "Third-party payments with no apparent connection", category: "Transaction", severity: "Medium" },
  { flag: "Unusual interest in transaction reporting thresholds", category: "Behaviour", severity: "High" },
];

// Search launchers for SectionEditor
const PERSON_SEARCH = [
  { label: "Google", buildUrl: (t: string) => `https://www.google.com/search?q=${encodeURIComponent(t)}`, icon: <Globe size={10} /> },
  { label: "LinkedIn", buildUrl: (t: string) => `https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(t)}` },
  { label: "Companies House", buildUrl: (t: string) => `https://find-and-update.company-information.service.gov.uk/search?q=${encodeURIComponent(t)}` },
];

const WEALTH_SEARCH = [
  { label: "Google", buildUrl: (t: string) => `https://www.google.com/search?q=${encodeURIComponent(t + " source of wealth")}`, icon: <Globe size={10} /> },
  { label: "Land Registry", buildUrl: (t: string) => `https://search-property-information.service.gov.uk/search/search-by-owner-name?ownerName=${encodeURIComponent(t)}` },
  { label: "OpenCorporates", buildUrl: (t: string) => `https://opencorporates.com/companies?q=${encodeURIComponent(t)}` },
];

// ─── Types ────────────────────────────────────────────────────────────────────
interface Profile {
  id: number;
  profileRef: string;
  subjectName: string;
  subjectType: string;
  overallRisk: string;
  workflowStatus: string;
  pepStatus: string;
  sanctionsHit: boolean;
  adverseMediaHit: boolean;
  nationality: string;
  occupation: string;
  createdAt: string;
}

// ─── Profile Detail Component ────────────────────────────────────────────────
function ProfileDetail({ profile, onClose, onSave, onDelete, onGenerateSar }: {
  profile: any; onClose: () => void; onSave: (data: any) => void; onDelete: () => void; onGenerateSar: () => void;
}) {
  const [form, setForm] = useState({ ...profile });
  const [hasChanges, setHasChanges] = useState(false);
  const [detailTab, setDetailTab] = useState("info");

  const updateField = (key: string, value: string | boolean) => {
    setForm((f: any) => ({ ...f, [key]: value }));
    setHasChanges(true);
  };

  const archiveFor = (sectionKey: string) => ({
    module: "kyc_profiles",
    recordId: profile.id,
    sectionKey,
  });


  return (
    <div className="mt-4 bg-white/5 border border-white/10 rounded-xl p-5">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-lg font-bold text-foreground">{form.subjectName}</h3>
          <p className="text-foreground/40 text-sm">{form.profileRef} · {form.subjectType}</p>
        </div>
        <div className="flex gap-2">
          {hasChanges && (
            <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-foreground text-xs" onClick={() => { onSave(form); setHasChanges(false); }}>
              Save Changes
            </Button>
          )}
          <Button size="sm" variant="outline" className="border-amber-500/30 text-amber-300 hover:text-amber-200 gap-1" onClick={onGenerateSar}>
            <AlertTriangle size={14} /> Generate SAR
          </Button>
          <Button size="sm" variant="outline" className="border-white/10 text-foreground/60 hover:text-foreground" onClick={onDelete}>
            <Trash2 size={14} />
          </Button>
          <Button size="sm" variant="outline" className="border-white/10 text-foreground/60 hover:text-foreground" onClick={onClose}>
            ✕
          </Button>
        </div>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        {[
          { label: "Risk Rating", value: form.overallRisk, badge: true },
          { label: "PEP Status", value: form.pepStatus || "None" },
          { label: "Sanctions Hit", value: form.sanctionsHit ? "YES" : "No" },
          { label: "Adverse Media", value: form.adverseMediaHit ? "YES" : "No" },
        ].map(f => (
          <div key={f.label} className="bg-white/5 rounded-lg p-3">
            <div className="text-foreground/40 text-xs mb-1">{f.label}</div>
            {f.badge ? (
              <Badge className={`${RISK_COLORS[form.overallRisk] || ""} border text-sm`}>{f.value}</Badge>
            ) : (
              <div className={`text-sm font-medium ${f.value === "YES" ? "text-red-400" : "text-foreground/80"}`}>{f.value}</div>
            )}
          </div>
        ))}
      </div>

      {/* Detail Tabs */}
      <Tabs value={detailTab} onValueChange={setDetailTab}>
        <TabsList className="bg-transparent border-b border-white/10 rounded-none mb-4 gap-1">
          {[
            { value: "info", label: "Subject Info" },
            { value: "wealth", label: "Source of Wealth / Funds" },
            { value: "risk", label: "Risk Narrative" },
            { value: "notes", label: "Notes & Analysis" },
          ].map(t => (
            <TabsTrigger key={t.value} value={t.value}
              className="data-[state=active]:border-b-2 data-[state=active]:border-emerald-500 data-[state=active]:text-emerald-400 rounded-none text-foreground/50 text-xs px-3">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Subject Info */}
        <TabsContent value="info" className="mt-0 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-foreground/50 text-xs mb-1 block">Subject Name</label>
              <Input value={form.subjectName} onChange={e => updateField("subjectName", e.target.value)} className="bg-white/5 border-white/10 text-foreground text-sm" />
            </div>
            <div>
              <label className="text-foreground/50 text-xs mb-1 block">Subject Type</label>
              <Select value={form.subjectType} onValueChange={v => updateField("subjectType", v)}>
                <SelectTrigger className="bg-white/5 border-white/10 text-foreground text-sm"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card border-white/10">
                  {["Individual", "Entity", "Trust", "Fund", "PEP", "Unknown"].map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-foreground/50 text-xs mb-1 block">Date of Birth</label>
              <Input type="date" value={form.dateOfBirth || ""} onChange={e => updateField("dateOfBirth", e.target.value)} className="bg-white/5 border-white/10 text-foreground text-sm" />
            </div>
            <div>
              <label className="text-foreground/50 text-xs mb-1 block">Nationality</label>
              <Input value={form.nationality || ""} onChange={e => updateField("nationality", e.target.value)} className="bg-white/5 border-white/10 text-foreground text-sm" />
            </div>
            <div>
              <label className="text-foreground/50 text-xs mb-1 block">Residence Country</label>
              <Input value={form.residenceCountry || ""} onChange={e => updateField("residenceCountry", e.target.value)} className="bg-white/5 border-white/10 text-foreground text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-foreground/50 text-xs mb-1 block">Occupation</label>
              <Input value={form.occupation || ""} onChange={e => updateField("occupation", e.target.value)} className="bg-white/5 border-white/10 text-foreground text-sm" />
            </div>
            <div>
              <label className="text-foreground/50 text-xs mb-1 block">Employer</label>
              <Input value={form.employer || ""} onChange={e => updateField("employer", e.target.value)} className="bg-white/5 border-white/10 text-foreground text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-foreground/50 text-xs mb-1 block">PEP Status</label>
              <Select value={form.pepStatus || "None"} onValueChange={v => updateField("pepStatus", v)}>
                <SelectTrigger className="bg-white/5 border-white/10 text-foreground text-sm"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card border-white/10">
                  {["None", "Domestic PEP", "Foreign PEP", "International Organisation", "PEP Associate", "PEP Family Member"].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-foreground/50 text-xs">Sanctions Hit</label>
              <button onClick={() => updateField("sanctionsHit", !form.sanctionsHit)}
                className={`flex items-center gap-2 p-2 rounded-lg border text-sm transition-all ${form.sanctionsHit ? "bg-red-500/20 border-red-500/30 text-red-400" : "bg-white/5 border-white/10 text-foreground/50"}`}>
                {form.sanctionsHit ? <AlertOctagon size={14} /> : <CheckCircle size={14} />}
                {form.sanctionsHit ? "YES" : "No"}
              </button>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-foreground/50 text-xs">Adverse Media</label>
              <button onClick={() => updateField("adverseMediaHit", !form.adverseMediaHit)}
                className={`flex items-center gap-2 p-2 rounded-lg border text-sm transition-all ${form.adverseMediaHit ? "bg-orange-500/20 border-orange-500/30 text-orange-400" : "bg-white/5 border-white/10 text-foreground/50"}`}>
                {form.adverseMediaHit ? <AlertTriangle size={14} /> : <CheckCircle size={14} />}
                {form.adverseMediaHit ? "YES" : "No"}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-foreground/50 text-xs mb-1 block">Workflow Status</label>
              <Select value={form.workflowStatus || "draft"} onValueChange={v => updateField("workflowStatus", v)}>
                <SelectTrigger className="bg-white/5 border-white/10 text-foreground text-sm"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card border-white/10">
                  {["draft", "in_review", "approved", "escalated", "closed"].map(s => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-foreground/50 text-xs mb-1 block">Overall Risk</label>
              <Select value={form.overallRisk || "Low"} onValueChange={v => updateField("overallRisk", v)}>
                <SelectTrigger className="bg-white/5 border-white/10 text-foreground text-sm"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card border-white/10">
                  {["Low", "Medium", "High", "Critical"].map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </TabsContent>

        {/* Source of Wealth / Funds */}
        <TabsContent value="wealth" className="mt-0 space-y-4">
          <SectionEditor
            label="Source of Wealth"
            value={form.sourceOfWealth || ""}
            onChange={(v) => updateField("sourceOfWealth", v)}
            context="KYC profile — source of wealth documentation"
            guidance="How did the subject accumulate their wealth? Include employment history, business interests, inheritance, investments."
            rows={4}
            archiveConfig={archiveFor("sourceOfWealth")}
            searchLaunchers={WEALTH_SEARCH}
          />
          <SectionEditor
            label="Source of Funds"
            value={form.sourceOfFunds || ""}
            onChange={(v) => updateField("sourceOfFunds", v)}
            context="KYC profile — source of funds for specific transactions"
            guidance="Where do the funds for the specific transaction or relationship come from? Include account details, transfer origins, supporting documentation."
            rows={4}
            archiveConfig={archiveFor("sourceOfFunds")}
            searchLaunchers={WEALTH_SEARCH}
          />
        </TabsContent>

        {/* Risk Narrative */}
        <TabsContent value="risk" className="mt-0 space-y-4">
          <SectionEditor
            label="Risk Narrative"
            value={form.riskNarrative || ""}
            onChange={(v) => updateField("riskNarrative", v)}
            context="KYC profile — risk narrative explaining the overall risk assessment"
            guidance="Explain the rationale for the risk rating. Reference specific red flags, PEP status, sanctions results, and adverse media findings."
            rows={5}
            accentClass="text-amber-400"
            archiveConfig={archiveFor("riskNarrative")}
          />

          {/* AML Red Flags display */}
          {form.amlRedFlags && (() => {
            try {
              const flags = JSON.parse(form.amlRedFlags);
              return flags.length > 0 ? (
                <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                  <div className="text-foreground/50 text-xs font-medium uppercase mb-2">AML Red Flags ({flags.length})</div>
                  <div className="space-y-1">
                    {flags.map((f: any, i: number) => (
                      <div key={i} className="flex items-center gap-2 text-sm">
                        <AlertTriangle size={12} className={f.severity === "High" || f.severity === "Critical" ? "text-red-400" : "text-amber-400"} />
                        <span className="text-foreground/70 flex-1">{f.flag}</span>
                        <Badge className={`text-xs ${f.severity === "Critical" ? "bg-red-500/20 text-red-400" : f.severity === "High" ? "bg-orange-500/20 text-orange-400" : "bg-amber-500/20 text-amber-400"}`}>{f.severity}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null;
            } catch { return null; }
          })()}

          <SectionEditor
            label="Enhanced Due Diligence (EDD) Notes"
            value={form.eddNotes || ""}
            onChange={(v) => updateField("eddNotes", v)}
            context="KYC profile — enhanced due diligence notes and additional checks"
            guidance="Document any enhanced due diligence steps taken: additional identity verification, source of wealth verification, site visits, third-party reports."
            rows={4}
            archiveConfig={archiveFor("eddNotes")}
            listMode
          />
        </TabsContent>

        {/* Notes & Analysis */}
        <TabsContent value="notes" className="mt-0 space-y-4">
          <SectionEditor
            label="Investigator Notes"
            value={form.notes || ""}
            onChange={(v) => updateField("notes", v)}
            context="KYC profile — investigator notes and observations"
            guidance="General notes, observations, and analysis. Include dates and initials for each entry."
            rows={5}
            archiveConfig={archiveFor("notes")}
            searchLaunchers={PERSON_SEARCH}
          />
          <SectionEditor
            label="Compliance Officer Review"
            value={form.complianceReview || ""}
            onChange={(v) => updateField("complianceReview", v)}
            context="KYC profile — compliance officer review and sign-off"
            guidance="Compliance officer review, comments, and sign-off. Include reviewer name, date, and decision."
            rows={3}
            archiveConfig={archiveFor("complianceReview")}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function KycAmlHub() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedProfile, setSelectedProfile] = useState<any>(null);
  const [showNewProfile, setShowNewProfile] = useState(false);
  const [activeTab, setActiveTab] = useState("profiles");
  const [amlSearch, setAmlSearch] = useState("");
  const [aiAnalysing, setAiAnalysing] = useState(false);
  const [aiResult, setAiResult] = useState<any>(null);
  const [selectedFlags, setSelectedFlags] = useState<string[]>([]);

  // Form state for new profile / AI analysis
  const [form, setForm] = useState({
    subjectName: "", subjectType: "Individual", dateOfBirth: "", nationality: "",
    residenceCountry: "", occupation: "", employer: "", sourceOfWealth: "",
    sourceOfFunds: "", pepStatus: "None", sanctionsHit: false, adverseMediaHit: false,
    overallRisk: "Low", notes: "",
  });

  const { data: profiles = [], refetch , isLoading: _mainLoading, error: _mainError } = trpc.kycAml.listProfiles.useQuery({ search, status: (statusFilter && statusFilter !== "all") ? statusFilter : undefined });
  const { data: stats } = trpc.kycAml.getStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: profileDetail, refetch: refetchDetail } = trpc.kycAml.getProfile.useQuery(
    { id: selectedProfile?.id ?? 0 }, { staleTime: STALE_STANDARD, enabled: !!selectedProfile?.id });

  const saveMutation = trpc.kycAml.saveProfile.useMutation({
    onSuccess: () => { toast.success("Profile saved"); refetch(); setShowNewProfile(false); if (selectedProfile) refetchDetail(); },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.kycAml.deleteProfile.useMutation({
    onSuccess: () => { toast.success("Profile deleted"); refetch(); setSelectedProfile(null); },
  });

  const analyseRiskMutation = trpc.kycAml.analyseRisk.useMutation({
    onSuccess: (data) => { setAiResult(data); setAiAnalysing(false); },
    onError: (e) => { toast.error(e.message); setAiAnalysing(false); },
  });

  const logSearchMutation = trpc.kycAml.logSearch.useMutation();

  const [sarReport, setSarReport] = useState<any>(null);
  const [showSarDialog, setShowSarDialog] = useState(false);
  const sarMutation = trpc.sarGenerator.generateFromProfile.useMutation({
    onSuccess: (data) => {
      setSarReport(data);
      setShowSarDialog(true);
      toast.success("SAR report generated");
    },
    onError: (e) => toast.error(e.message),
  });

  const handleAiAnalyse = () => {
    setAiAnalysing(true);
    setAiResult(null);
    analyseRiskMutation.mutate({
      subjectName: form.subjectName || selectedProfile?.subjectName || "Unknown",
      subjectType: form.subjectType || selectedProfile?.subjectType || "Individual",
      nationality: form.nationality || selectedProfile?.nationality,
      occupation: form.occupation || selectedProfile?.occupation,
      employer: form.employer || selectedProfile?.employer,
      sourceOfWealth: form.sourceOfWealth || selectedProfile?.sourceOfWealth,
      pepStatus: form.pepStatus || selectedProfile?.pepStatus,
      sanctionsHit: form.sanctionsHit || selectedProfile?.sanctionsHit,
      adverseMediaHit: form.adverseMediaHit || selectedProfile?.adverseMediaHit,
      notes: form.notes || selectedProfile?.notes,
      amlRedFlags: selectedFlags.join("; "),
    });
  };

  const handlePlatformSearch = (platform: typeof AML_PLATFORMS[0]) => {
    if (!amlSearch.trim()) return;
    logSearchMutation.mutate({
      searchQuery: amlSearch,
      searchType: "social_media",
      platform: platform.id,
      linkedProfileId: selectedProfile?.id,
      gdprLawfulBasis: "Legitimate Interest",
    });
    window.open(platform.searchUrl(amlSearch), "_blank", "noopener,noreferrer");
  };

  if (_mainLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/30 to-teal-500/30 border border-emerald-500/30 flex items-center justify-center">
            <Shield size={20} className="text-emerald-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">KYC / AML Intelligence Hub</h1>
            <p className="text-foreground/40 text-sm">Subject profiling · AI risk scoring · AML search · Archive & audit trail</p>
          </div>
        </div>
        <Button onClick={() => setShowNewProfile(true)} className="bg-emerald-600 hover:bg-emerald-700 text-foreground gap-2">
          <Plus size={16} /> New KYC Profile
        </Button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
          {[
            { label: "Total Profiles", value: stats.total, icon: <User size={16} />, color: "text-primary" },
            { label: "High / Critical Risk", value: stats.highRisk, icon: <AlertTriangle size={16} />, color: "text-red-400" },
            { label: "PEPs", value: stats.peps, icon: <Shield size={16} />, color: "text-amber-400" },
            { label: "Sanctions Hits", value: stats.sanctions, icon: <AlertOctagon size={16} />, color: "text-red-500" },
            { label: "Searches (30d)", value: stats.recentSearches, icon: <Search size={16} />, color: "text-emerald-400" },
          ].map(s => (
            <div key={s.label} className="bg-white/5 border border-white/10 rounded-xl p-3">
              <div className={`flex items-center gap-2 ${s.color} mb-1`}>{s.icon}<span className="text-xs text-foreground/50">{s.label}</span></div>
              <div className="text-2xl font-bold text-foreground">{s.value}</div>
            </div>
          ))}
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="bg-white/5 border border-white/10 mb-4">
          {(["profiles", "aml-search", "red-flags", "ai-analysis", "osint-verify"] as const).map(tabId => (
            <div key={tabId} className="flex items-center gap-0.5">
              <TabsTrigger value={tabId} className="data-[state=active]:bg-emerald-600/30 data-[state=active]:text-emerald-300">
                {KYC_TOOLTIPS[tabId]?.title ?? tabId}
              </TabsTrigger>
              {KYC_TOOLTIPS[tabId] && <InfoTooltip descriptor={KYC_TOOLTIPS[tabId]} />}
            </div>
          ))}
        </TabsList>

        {/* ─── KYC Profiles Tab ─────────────────────────────────────────────── */}
        <TabsContent value="profiles">
          <div className="flex gap-3 mb-4">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/40" />
              <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or reference..." className="pl-9 bg-white/5 border-white/10 text-foreground placeholder:text-foreground/30" />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40 bg-white/5 border-white/10 text-foreground">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent className="bg-card border-white/10">
                <SelectItem value="all">All statuses</SelectItem>
                {["draft", "in_review", "approved", "escalated", "closed"].map(s => (
                  <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {(profiles as Profile[]).length === 0 ? (
              <div className="text-center py-16 text-foreground/30">
                <Shield size={40} className="mx-auto mb-3 opacity-30" />
                <p>No KYC profiles yet. Create your first profile to begin.</p>
              </div>
            ) : (
              (profiles as Profile[]).map(p => (
                <div key={p.id} role="button" tabIndex={0} onClick={() => setSelectedProfile(p)}
                  className={`flex items-center gap-4 p-4 rounded-xl border cursor-pointer transition-all ${selectedProfile?.id === p.id ? "bg-emerald-500/10 border-emerald-500/30" : "bg-white/3 border-white/8 hover:bg-white/6 hover:border-white/15"}`}>
                  <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-foreground/60 flex-shrink-0">
                    {p.subjectType === "Individual" ? <User size={16} /> : <Building2 size={16} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground truncate">{p.subjectName}</span>
                      {p.sanctionsHit && <Badge className="bg-red-500/20 text-red-400 border-red-500/30 text-xs px-1">SANCTIONS</Badge>}
                      {p.pepStatus && p.pepStatus !== "None" && <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 text-xs px-1">PEP</Badge>}
                    </div>
                    <div className="text-foreground/40 text-xs mt-0.5">{p.profileRef} · {p.subjectType} · {p.nationality || "Unknown nationality"}</div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Badge className={`${RISK_COLORS[p.overallRisk] || ""} border text-xs`}>{p.overallRisk}</Badge>
                    <Badge className={`${STATUS_COLORS[p.workflowStatus] || ""} text-xs`}>{p.workflowStatus?.replace("_", " ")}</Badge>
                    <ChevronRight size={14} className="text-foreground/30" />
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Profile Detail Panel */}
          {selectedProfile && profileDetail && (
            <ProfileDetail
              profile={profileDetail}
              onClose={() => setSelectedProfile(null)}
              onSave={(data) => saveMutation.mutate({ id: selectedProfile.id, ...data })}
              onDelete={() => deleteMutation.mutate({ id: selectedProfile.id })}
              onGenerateSar={() => {
                sarMutation.mutate({ profileId: selectedProfile.id });
              }}
            />
          )}
        </TabsContent>

        {/* ─── AML & Social Media Search Tab ────────────────────────────────── */}
        <TabsContent value="aml-search">
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 mb-5">
            <div className="flex items-start gap-3">
              <AlertTriangle size={18} className="text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-amber-400 font-medium text-sm mb-1">GDPR / Data Protection Notice</div>
                <p className="text-foreground/60 text-xs">All searches must have a documented lawful basis under GDPR Article 6. Searches are logged for audit purposes. Only conduct searches where you have a legitimate investigative purpose. Do not search for personal data without authorisation.</p>
              </div>
            </div>
          </div>

          <div className="flex gap-3 mb-5">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/40" />
              <Input value={amlSearch} onChange={e => setAmlSearch(e.target.value)}
                placeholder="Enter name, company, wallet address, email, phone, domain..."
                className="pl-9 bg-white/5 border-white/10 text-foreground placeholder:text-foreground/30 text-sm" />
            </div>
            {amlSearch.trim() && (
              <Button size="sm" variant="outline" className="border-white/10 text-foreground/60 gap-1 text-xs"
                onClick={() => {
                  // Launch all social media platforms at once
                  const socials = AML_PLATFORMS.filter(p => ["twitter", "linkedin", "facebook", "instagram", "youtube"].includes(p.id));
                  socials.forEach((p, i) => setTimeout(() => handlePlatformSearch(p), i * 300));
                  toast.success(`Launching ${socials.length} social media searches...`);
                }}>
                <Globe size={12} /> Launch All Social
              </Button>
            )}
          </div>

          {/* Platform Grid */}
          <div className="space-y-4">
            {[
              { section: "Social Media", platforms: AML_PLATFORMS.filter(p => ["twitter", "linkedin", "facebook", "instagram", "youtube"].includes(p.id)) },
              { section: "Sanctions & PEP Screening", platforms: AML_PLATFORMS.filter(p => ["ofac", "un_sanctions", "eu_sanctions", "worldcheck", "lexisnexis", "dow_jones"].includes(p.id)) },
              { section: "Corporate & Registry", platforms: AML_PLATFORMS.filter(p => ["companies_house", "opencorporates", "court_records", "land_registry"].includes(p.id)) },
              { section: "Crypto / Blockchain Intelligence", platforms: AML_PLATFORMS.filter(p => ["btc_explorer", "etherscan", "chainalysis", "elliptic"].includes(p.id)) },
            ].map(group => (
              <div key={group.section}>
                <div className="flex items-center justify-between mb-2">
                  <div className="text-foreground/50 text-xs font-medium uppercase tracking-wider">{group.section}</div>
                  {amlSearch.trim() && (
                    <button onClick={() => {
                      group.platforms.forEach((p, i) => setTimeout(() => handlePlatformSearch(p), i * 300));
                      toast.success(`Launching ${group.platforms.length} ${group.section} searches...`);
                    }}
                      className="text-emerald-400/60 hover:text-emerald-400 text-xs flex items-center gap-1 transition-colors">
                      <ExternalLink size={10} /> Launch All
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                  {group.platforms.map(platform => (
                    <button key={platform.id} onClick={() => handlePlatformSearch(platform)}
                      className="flex items-center gap-2 p-3 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 hover:border-white/20 transition-all text-left group">
                      <span style={{ color: platform.color }}>{platform.icon}</span>
                      <span className="text-foreground/70 text-sm group-hover:text-foreground transition-colors">{platform.label}</span>
                      <ExternalLink size={10} className="ml-auto text-foreground/20 group-hover:text-foreground/50" />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 bg-white/5 border border-white/10 rounded-xl p-4">
            <div className="text-foreground/50 text-xs font-medium uppercase tracking-wider mb-3">AML Typologies to Look For</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-foreground/60">
              {[
                "Unusual lifestyle inconsistent with known income",
                "References to offshore accounts or tax havens",
                "Connections to known criminal networks or sanctioned individuals",
                "Promotion of investment schemes or financial products",
                "Crypto wallet addresses posted publicly",
                "Business activity inconsistent with stated occupation",
                "Travel patterns to high-risk jurisdictions",
                "Association with shell companies or nominee directors",
              ].map((tip, i) => (
                <div key={i} className="flex items-start gap-2">
                  <ChevronRight size={12} className="text-emerald-400 flex-shrink-0 mt-0.5" />
                  <span>{tip}</span>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* ─── AML Red Flags Reference Tab ──────────────────────────────────── */}
        <TabsContent value="red-flags">
          <div className="mb-4 text-foreground/50 text-sm">
            Reference checklist of AML red flags based on FATF guidance, JMLSG, and FinCEN advisories. Select flags to include in AI risk analysis.
          </div>
          {["Transaction", "Corporate", "Geographic", "Subject", "Crypto", "Behaviour"].map(category => {
            const flags = AML_RED_FLAGS.filter(f => f.category === category);
            return (
              <div key={category} className="mb-4">
                <div className="text-foreground/50 text-xs font-medium uppercase tracking-wider mb-2">{category} Red Flags</div>
                <div className="space-y-1">
                  {flags.map((f, i) => (
                    <div key={i} role="button" tabIndex={0} onClick={() => setSelectedFlags(prev => prev.includes(f.flag) ? prev.filter(x => x !== f.flag) : [...prev, f.flag])}
                      className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${selectedFlags.includes(f.flag) ? "bg-red-500/15 border-red-500/30" : "bg-white/3 border-white/8 hover:bg-white/6"}`}>
                      <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${selectedFlags.includes(f.flag) ? "bg-red-500 border-red-500" : "border-white/30"}`}>
                        {selectedFlags.includes(f.flag) && <CheckCircle size={12} className="text-foreground" />}
                      </div>
                      <span className="text-foreground/80 text-sm flex-1">{f.flag}</span>
                      <Badge className={`text-xs flex-shrink-0 ${f.severity === "Critical" ? "bg-red-500/20 text-red-400" : f.severity === "High" ? "bg-orange-500/20 text-orange-400" : "bg-amber-500/20 text-amber-400"}`}>{f.severity}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          {selectedFlags.length > 0 && (
            <div className="sticky bottom-4 bg-red-900/80 border border-red-500/30 rounded-xl p-3 flex items-center justify-between backdrop-blur">
              <span className="text-red-300 text-sm">{selectedFlags.length} red flag(s) selected</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="border-red-500/30 text-red-300" onClick={() => setSelectedFlags([])}>Clear</Button>
                <Button size="sm" className="bg-red-600 hover:bg-red-700 text-foreground" onClick={() => { setActiveTab("ai-analysis"); handleAiAnalyse(); }}>
                  <Brain size={14} className="mr-1" /> Run AI Analysis
                </Button>
              </div>
            </div>
          )}
        </TabsContent>

        {/* ─── AI Risk Analysis Tab ──────────────────────────────────────────── */}
        <TabsContent value="ai-analysis">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-4">
              <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                <h3 className="text-foreground font-medium mb-3 flex items-center gap-2"><Brain size={16} className="text-emerald-400" /> Subject Details for AI Analysis</h3>
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-foreground/50 text-xs mb-1 block">Subject Name *</label>
                      <Input value={form.subjectName} onChange={e => setForm(f => ({ ...f, subjectName: e.target.value }))} className="bg-white/5 border-white/10 text-foreground text-sm" placeholder="Full name or entity name" />
                    </div>
                    <div>
                      <label className="text-foreground/50 text-xs mb-1 block">Subject Type</label>
                      <Select value={form.subjectType} onValueChange={v => setForm(f => ({ ...f, subjectType: v }))}>
                        <SelectTrigger className="bg-white/5 border-white/10 text-foreground text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-card border-white/10">
                          {["Individual", "Entity", "Trust", "Fund", "PEP", "Unknown"].map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-foreground/50 text-xs mb-1 block">Nationality</label>
                      <Input value={form.nationality} onChange={e => setForm(f => ({ ...f, nationality: e.target.value }))} className="bg-white/5 border-white/10 text-foreground text-sm" placeholder="e.g. British" />
                    </div>
                    <div>
                      <label className="text-foreground/50 text-xs mb-1 block">Occupation</label>
                      <Input value={form.occupation} onChange={e => setForm(f => ({ ...f, occupation: e.target.value }))} className="bg-white/5 border-white/10 text-foreground text-sm" placeholder="e.g. Director" />
                    </div>
                  </div>
                  <SectionEditor
                    label="Source of Wealth"
                    value={form.sourceOfWealth}
                    onChange={(v) => setForm(f => ({ ...f, sourceOfWealth: v }))}
                    context="KYC AI analysis — source of wealth input"
                    guidance="How did the subject accumulate their wealth?"
                    rows={2}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-foreground/50 text-xs mb-1 block">PEP Status</label>
                      <Select value={form.pepStatus} onValueChange={v => setForm(f => ({ ...f, pepStatus: v }))}>
                        <SelectTrigger className="bg-white/5 border-white/10 text-foreground text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-card border-white/10">
                          {["None", "Domestic PEP", "Foreign PEP", "International Organisation", "PEP Associate", "PEP Family Member"].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-foreground/50 text-xs">Sanctions Hit</label>
                      <button onClick={() => setForm(f => ({ ...f, sanctionsHit: !f.sanctionsHit }))}
                        className={`flex items-center gap-2 p-2 rounded-lg border text-sm transition-all ${form.sanctionsHit ? "bg-red-500/20 border-red-500/30 text-red-400" : "bg-white/5 border-white/10 text-foreground/50"}`}>
                        {form.sanctionsHit ? <AlertOctagon size={14} /> : <CheckCircle size={14} />}
                        {form.sanctionsHit ? "YES" : "No"}
                      </button>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-foreground/50 text-xs">Adverse Media</label>
                      <button onClick={() => setForm(f => ({ ...f, adverseMediaHit: !f.adverseMediaHit }))}
                        className={`flex items-center gap-2 p-2 rounded-lg border text-sm transition-all ${form.adverseMediaHit ? "bg-orange-500/20 border-orange-500/30 text-orange-400" : "bg-white/5 border-white/10 text-foreground/50"}`}>
                        {form.adverseMediaHit ? <AlertTriangle size={14} /> : <CheckCircle size={14} />}
                        {form.adverseMediaHit ? "YES" : "No"}
                      </button>
                    </div>
                  </div>
                  {selectedFlags.length > 0 && (
                    <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3">
                      <div className="text-red-400 text-xs font-medium mb-1">Selected Red Flags ({selectedFlags.length})</div>
                      <div className="text-foreground/60 text-xs">{selectedFlags.slice(0, 3).join("; ")}{selectedFlags.length > 3 ? ` +${selectedFlags.length - 3} more` : ""}</div>
                    </div>
                  )}
                  <SectionEditor
                    label="Additional Notes"
                    value={form.notes}
                    onChange={(v) => setForm(f => ({ ...f, notes: v }))}
                    context="KYC AI analysis — additional context notes"
                    rows={2}
                    placeholder="Any additional context for the AI analysis..."
                  />
                  <Button onClick={handleAiAnalyse} disabled={aiAnalysing || !form.subjectName}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-foreground gap-2">
                    {aiAnalysing ? <><RefreshCw size={14} className="animate-spin" /> Analysing...</> : <><Brain size={14} /> Run AI Risk Analysis</>}
                  </Button>
                </div>
              </div>
            </div>

            {/* AI Results */}
            <div>
              {!aiResult && !aiAnalysing && (
                <div className="h-full flex items-center justify-center text-foreground/20 text-sm text-center p-8">
                  <div>
                    <Brain size={40} className="mx-auto mb-3 opacity-30" />
                    <p>Enter subject details and click "Run AI Risk Analysis" to generate an AI-powered KYC risk assessment</p>
                  </div>
                </div>
              )}
              {aiAnalysing && (
                <div className="h-full flex items-center justify-center">
                  <div className="text-center">
                    <RefreshCw size={32} className="animate-spin text-emerald-400 mx-auto mb-3" />
                    <p className="text-foreground/50 text-sm">AI is analysing risk profile...</p>
                  </div>
                </div>
              )}
              {aiResult && (
                <div className="space-y-4">
                  <div className={`p-4 rounded-xl border ${RISK_COLORS[aiResult.riskRating] || "bg-white/5 border-white/10"}`}>
                    <div className="text-xs font-medium opacity-70 mb-1">AI Risk Assessment</div>
                    <div className="text-2xl font-bold mb-2">{aiResult.riskRating} Risk</div>
                    <p className="text-sm opacity-80">{aiResult.riskNarrative}</p>
                  </div>

                  {aiResult.redFlags?.length > 0 && (
                    <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                      <div className="text-foreground/50 text-xs font-medium uppercase mb-2">Red Flags Identified ({aiResult.redFlags.length})</div>
                      <div className="space-y-2">
                        {aiResult.redFlags.map((f: any, i: number) => (
                          <div key={i} className="flex items-start gap-2 text-sm">
                            <AlertTriangle size={12} className={`flex-shrink-0 mt-0.5 ${f.severity === "High" || f.severity === "Critical" ? "text-red-400" : "text-amber-400"}`} />
                            <div className="flex-1">
                              <div className="text-foreground/80">{f.flag}</div>
                              {f.notes && <div className="text-foreground/40 text-xs">{f.notes}</div>}
                            </div>
                            <Badge className={`ml-auto flex-shrink-0 text-xs ${f.severity === "Critical" ? "bg-red-500/20 text-red-400" : f.severity === "High" ? "bg-orange-500/15 text-orange-400" : "bg-amber-500/15 text-amber-400"}`}>{f.severity}</Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {aiResult.eddSteps?.length > 0 && (
                    <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                      <div className="text-foreground/50 text-xs font-medium uppercase mb-2">Recommended EDD Steps</div>
                      <div className="space-y-1">
                        {aiResult.eddSteps.map((s: string, i: number) => (
                          <div key={i} className="flex items-start gap-2 text-sm text-foreground/70">
                            <span className="text-emerald-400 flex-shrink-0">{i + 1}.</span>{s}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {aiResult.typologies?.length > 0 && (
                    <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                      <div className="text-foreground/50 text-xs font-medium uppercase mb-2">Applicable Typologies</div>
                      <div className="flex flex-wrap gap-2">
                        {aiResult.typologies.map((t: string, i: number) => (
                          <Badge key={i} className="bg-purple-500/15 text-purple-400 border-purple-500/30 border text-xs">{t}</Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  <Button onClick={() => {
                    saveMutation.mutate({
                      subjectName: form.subjectName,
                      subjectType: form.subjectType as any,
                      nationality: form.nationality,
                      occupation: form.occupation,
                      sourceOfWealth: form.sourceOfWealth,
                      pepStatus: form.pepStatus,
                      sanctionsHit: form.sanctionsHit,
                      adverseMediaHit: form.adverseMediaHit,
                      overallRisk: aiResult.riskRating as any,
                      riskNarrative: aiResult.riskNarrative,
                      amlRedFlags: JSON.stringify(aiResult.redFlags || []),
                      notes: form.notes,
                    });
                  }} className="w-full bg-emerald-600 hover:bg-emerald-700 text-foreground gap-2">
                    <Plus size={14} /> Save as KYC Profile
                  </Button>
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        {/* ─── OSINT Verification Tab ─────────────────────────────────────── */}
        <TabsContent value="osint-verify">
          <KycOsintPanel />
        </TabsContent>
      </Tabs>

      {/* New Profile Dialog */}
      <Dialog open={showNewProfile} onOpenChange={setShowNewProfile}>
        <DialogContent className="bg-background border-white/10 text-foreground max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-foreground flex items-center gap-2"><Shield size={18} className="text-emerald-400" /> New KYC Profile</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-foreground/50 text-xs mb-1 block">Subject Name *</label>
              <Input value={form.subjectName} onChange={e => setForm(f => ({ ...f, subjectName: e.target.value }))} className="bg-white/5 border-white/10 text-foreground" placeholder="Full name or entity name" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-foreground/50 text-xs mb-1 block">Subject Type</label>
                <Select value={form.subjectType} onValueChange={v => setForm(f => ({ ...f, subjectType: v }))}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-foreground"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card border-white/10">
                    {["Individual", "Entity", "Trust", "Fund", "PEP", "Unknown"].map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-foreground/50 text-xs mb-1 block">Overall Risk</label>
                <Select value={form.overallRisk} onValueChange={v => setForm(f => ({ ...f, overallRisk: v }))}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-foreground"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card border-white/10">
                    {["Low", "Medium", "High", "Critical"].map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-foreground/50 text-xs mb-1 block">Nationality</label>
                <Input value={form.nationality} onChange={e => setForm(f => ({ ...f, nationality: e.target.value }))} className="bg-white/5 border-white/10 text-foreground" />
              </div>
              <div>
                <label className="text-foreground/50 text-xs mb-1 block">Occupation</label>
                <Input value={form.occupation} onChange={e => setForm(f => ({ ...f, occupation: e.target.value }))} className="bg-white/5 border-white/10 text-foreground" />
              </div>
            </div>
            <div>
              <label className="text-foreground/50 text-xs mb-1 block">Source of Wealth</label>
              <Textarea value={form.sourceOfWealth} onChange={e => setForm(f => ({ ...f, sourceOfWealth: e.target.value }))} className="bg-white/5 border-white/10 text-foreground resize-none" rows={2} />
            </div>
            <div className="flex gap-3">
              <Button onClick={() => saveMutation.mutate({ subjectName: form.subjectName, subjectType: form.subjectType as any, nationality: form.nationality, occupation: form.occupation, sourceOfWealth: form.sourceOfWealth, overallRisk: form.overallRisk as any })}
                disabled={!form.subjectName || saveMutation.isPending} className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-foreground">
                {saveMutation.isPending ? "Saving..." : "Create Profile"}
              </Button>
              <Button variant="outline" onClick={() => setShowNewProfile(false)} className="border-white/10 text-foreground/60">Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* SAR Report Dialog */}
      <Dialog open={showSarDialog} onOpenChange={setShowSarDialog}>
        <DialogContent className="bg-background border-white/10 text-foreground max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-400">
              <AlertTriangle size={20} /> Suspicious Activity Report (SAR)
            </DialogTitle>
          </DialogHeader>
          {sarReport && (
            <div className="space-y-4 mt-2">
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-xs text-red-300">
                <strong>RESTRICTED</strong> — This document contains sensitive financial intelligence. Handle in accordance with your organisation's SAR handling procedures. Do not disclose the existence of this SAR to the subject (tipping off is a criminal offence under POCA 2002 / Terrorism Act 2000).
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="bg-white/5 rounded-lg p-3">
                  <div className="text-foreground/40 text-xs mb-1">SAR Reference</div>
                  <div className="font-mono text-foreground">{sarReport.sarReference}</div>
                </div>
                <div className="bg-white/5 rounded-lg p-3">
                  <div className="text-foreground/40 text-xs mb-1">Generated</div>
                  <div className="text-foreground">{new Date(sarReport.generatedAt).toLocaleString()}</div>
                </div>
                <div className="bg-white/5 rounded-lg p-3">
                  <div className="text-foreground/40 text-xs mb-1">Subject</div>
                  <div className="text-foreground">{sarReport.subjectName}</div>
                </div>
                <div className="bg-white/5 rounded-lg p-3">
                  <div className="text-foreground/40 text-xs mb-1">Risk Level</div>
                  <Badge className={`${RISK_COLORS[sarReport.riskLevel] || ''} border text-xs`}>{sarReport.riskLevel}</Badge>
                </div>
              </div>
              {/* SAR Sections */}
              {["suspicionNarrative", "subjectDetails", "transactionDetails", "supportingEvidence", "actionTaken"].map(key => {
                const titles: Record<string, string> = {
                  suspicionNarrative: "Reason for Suspicion",
                  subjectDetails: "Subject Details",
                  transactionDetails: "Transaction Details",
                  supportingEvidence: "Supporting Evidence",
                  actionTaken: "Action Taken / Recommended",
                };
                return sarReport[key] ? (
                  <div key={key} className="bg-white/5 rounded-lg p-4">
                    <h4 className="text-sm font-semibold text-foreground mb-2">{titles[key]}</h4>
                    <p className="text-foreground/70 text-sm whitespace-pre-wrap">{sarReport[key]}</p>
                  </div>
                ) : null;
              })}
              <div className="flex gap-2 justify-end">
                <Button variant="outline" className="border-white/10 text-foreground/60" onClick={() => {
                  const text = `SAR REFERENCE: ${sarReport.sarReference}\n\nSUBJECT: ${sarReport.subjectName}\nRISK: ${sarReport.riskLevel}\n\nREASON FOR SUSPICION:\n${sarReport.suspicionNarrative || ''}\n\nSUBJECT DETAILS:\n${sarReport.subjectDetails || ''}\n\nTRANSACTION DETAILS:\n${sarReport.transactionDetails || ''}\n\nSUPPORTING EVIDENCE:\n${sarReport.supportingEvidence || ''}\n\nACTION TAKEN:\n${sarReport.actionTaken || ''}`;
                  navigator.clipboard.writeText(text);
                  toast.success("SAR copied to clipboard");
                }}>Copy to Clipboard</Button>
                <Button className="bg-amber-600 hover:bg-amber-700" onClick={() => setShowSarDialog(false)}>Close</Button>
              </div>
            </div>
          )}
          {sarMutation.isPending && (
            <div className="text-center py-10">
              <RefreshCw size={24} className="animate-spin mx-auto text-amber-400 mb-3" />
              <p className="text-foreground/60">Generating SAR from KYC profile data...</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}


/* ─── OSINT Verification Panel ────────────────────────────────────────────── */
function KycOsintPanel() {
  const [phone, setPhone] = useState("");
  const [bin, setBin] = useState("");
  const [email, setEmail] = useState("");
  const [phoneEnabled, setPhoneEnabled] = useState(false);
  const [binEnabled, setBinEnabled] = useState(false);
  const [emailEnabled, setEmailEnabled] = useState(false);

  const phoneQ = trpc.publicApis.validatePhone.useQuery(
    { phone: phone.trim() },
    { enabled: phoneEnabled && !!phone.trim() }
  );
  const binQ = trpc.publicApis.lookupBin.useQuery(
    { bin: bin.trim() },
    { enabled: binEnabled && bin.trim().length >= 6 }
  );
  const disposableQ = trpc.publicApis.checkDisposableEmail.useQuery(
    { email: email.trim() },
    { enabled: emailEnabled && email.includes("@") }
  );

  return (
    <div className="space-y-6">
      <div className="text-sm text-foreground/60 mb-2">
        Verify subject details against public OSINT sources — phone numbers, card BINs, and email addresses.
      </div>

      {/* Phone Validation */}
      <div className="bg-white/5 border border-white/10 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-3">
          <Smartphone size={16} className="text-emerald-400" /> Phone Number Validation
        </h3>
        <div className="flex gap-2 mb-3">
          <Input
            placeholder="e.g. +44 7700 900000"
            value={phone}
            onChange={(e) => { setPhone(e.target.value); setPhoneEnabled(false); }}
            onKeyDown={(e) => e.key === "Enter" && phone.trim() && setPhoneEnabled(true)}
            className="flex-1 bg-white/5 border-white/10 text-foreground h-9 text-sm"
          />
          <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 h-9" onClick={() => phone.trim() && setPhoneEnabled(true)}>
            <Search size={14} className="mr-1" /> Validate
          </Button>
        </div>
        {phoneEnabled && phoneQ.isLoading && <div className="text-xs text-foreground/40 flex items-center gap-1"><RefreshCw size={12} className="animate-spin" /> Validating...</div>}
        {phoneEnabled && phoneQ.data && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {Object.entries(phoneQ.data).filter(([k]) => !["error"].includes(k)).slice(0, 8).map(([k, v]) => (
              <div key={k} className="bg-white/5 rounded-lg p-2.5">
                <div className="text-xs text-foreground/40 capitalize">{k.replace(/_/g, " ")}</div>
                <div className="text-sm text-foreground font-medium truncate">{String(v ?? "—")}</div>
              </div>
            ))}
          </div>
        )}
        {phoneEnabled && phoneQ.error && <div className="text-xs text-red-400">Error: {phoneQ.error.message}</div>}
      </div>

      {/* BIN Lookup */}
      <div className="bg-white/5 border border-white/10 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-3">
          <Lock size={16} className="text-amber-400" /> Card BIN / IIN Lookup
        </h3>
        <div className="flex gap-2 mb-3">
          <Input
            placeholder="First 6-8 digits of card number"
            value={bin}
            onChange={(e) => { setBin(e.target.value.replace(/\D/g, "").slice(0, 8)); setBinEnabled(false); }}
            onKeyDown={(e) => e.key === "Enter" && bin.trim().length >= 6 && setBinEnabled(true)}
            className="flex-1 bg-white/5 border-white/10 text-foreground h-9 text-sm"
          />
          <Button size="sm" className="bg-amber-600 hover:bg-amber-700 h-9" onClick={() => bin.trim().length >= 6 && setBinEnabled(true)}>
            <Search size={14} className="mr-1" /> Lookup
          </Button>
        </div>
        {binEnabled && binQ.isLoading && <div className="text-xs text-foreground/40 flex items-center gap-1"><RefreshCw size={12} className="animate-spin" /> Looking up...</div>}
        {binEnabled && binQ.data && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {Object.entries(binQ.data).filter(([k]) => !["error"].includes(k)).slice(0, 8).map(([k, v]) => (
              <div key={k} className="bg-white/5 rounded-lg p-2.5">
                <div className="text-xs text-foreground/40 capitalize">{k.replace(/_/g, " ")}</div>
                <div className="text-sm text-foreground font-medium truncate">{typeof v === "object" && v !== null ? JSON.stringify(v) : String(v ?? "—")}</div>
              </div>
            ))}
          </div>
        )}
        {binEnabled && binQ.error && <div className="text-xs text-red-400">Error: {binQ.error.message}</div>}
      </div>

      {/* Disposable Email Check */}
      <div className="bg-white/5 border border-white/10 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-3">
          <Mail size={16} className="text-blue-400" /> Disposable Email Detection
        </h3>
        <div className="flex gap-2 mb-3">
          <Input
            placeholder="e.g. suspect@tempmail.com"
            value={email}
            onChange={(e) => { setEmail(e.target.value); setEmailEnabled(false); }}
            onKeyDown={(e) => e.key === "Enter" && email.includes("@") && setEmailEnabled(true)}
            className="flex-1 bg-white/5 border-white/10 text-foreground h-9 text-sm"
          />
          <Button size="sm" className="bg-blue-600 hover:bg-blue-700 h-9" onClick={() => email.includes("@") && setEmailEnabled(true)}>
            <Search size={14} className="mr-1" /> Check
          </Button>
        </div>
        {emailEnabled && disposableQ.isLoading && <div className="text-xs text-foreground/40 flex items-center gap-1"><RefreshCw size={12} className="animate-spin" /> Checking...</div>}
        {emailEnabled && disposableQ.data && (
          <div className="flex items-center gap-3 p-3 rounded-lg bg-white/5">
            {(disposableQ.data as any).disposable ? (
              <>
                <XCircle size={20} className="text-red-400" />
                <div>
                  <div className="text-sm font-semibold text-red-400">Disposable Email Detected</div>
                  <div className="text-xs text-foreground/40">This email address is from a known disposable/temporary email provider</div>
                </div>
              </>
            ) : (
              <>
                <CheckCircle size={20} className="text-emerald-400" />
                <div>
                  <div className="text-sm font-semibold text-emerald-400">Legitimate Email Provider</div>
                  <div className="text-xs text-foreground/40">No disposable email indicators found</div>
                </div>
              </>
            )}
          </div>
        )}
        {emailEnabled && disposableQ.error && <div className="text-xs text-red-400">Error: {disposableQ.error.message}</div>}
      </div>
    </div>
  );
}
