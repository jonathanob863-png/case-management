import { useState, useEffect, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  MapPin, Globe, Shield, AlertTriangle, Activity, Heart, Cloud,
  Truck, FileText, ChevronDown, ChevronRight, Plus, Search, Clock,
  CheckCircle, Circle, ExternalLink, Trash2, Loader2, RefreshCw, ArrowLeft, Zap, Sparkles
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SectionEditor } from "@/components/SectionEditor";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useReportExport } from "@/hooks/useReportExport";
import { SopRecommendations } from "@/components/SopRecommendations";

type WorkflowStatus = "analyst_draft" | "sme_review" | "analyst_accept" | "ready";
type RiskRating = "Low" | "Medium" | "High" | "Critical";
type ReportType = "TRA" | "ERA";

interface RaReport {
  id: number;
  reportRef: string;
  reportType: ReportType;
  location: string | null;
  country: string | null;
  eventName: string | null;
  venue: string | null;
  eventDate: string | null;
  pubDate: string | null;
  asOfDate: string | null;
  riskRating: RiskRating;
  workflowStatus: WorkflowStatus;
  execSummary: string | null;
  countryOverview: string | null;
  securityEnvironment: string | null;
  terrorismNotes: string | null;
  crimeNotes: string | null;
  civilUnrestNotes: string | null;
  healthNotes: string | null;
  naturalDisasterNotes: string | null;
  transportNotes: string | null;
  recommendations: string | null;
  // ERA-specific sections
  venueSecurityNotes: string | null;
  crowdManagementNotes: string | null;
  reputationalRiskNotes: string | null;
  doneExec: boolean | null;
  doneCountry: boolean | null;
  doneSecurity: boolean | null;
  doneTerrorism: boolean | null;
  doneCrime: boolean | null;
  doneCivilUnrest: boolean | null;
  doneHealth: boolean | null;
  doneNaturalDisaster: boolean | null;
  doneTransport: boolean | null;
  doneRecommendations: boolean | null;
  // ERA-specific completion flags
  doneVenueSecurity: boolean | null;
  doneCrowdManagement: boolean | null;
  doneReputationalRisk: boolean | null;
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

const RISK_COLORS: Record<RiskRating, { bg: string; text: string; border: string }> = {
  Low: { bg: "bg-green-100", text: "text-green-700", border: "border-green-400" },
  Medium: { bg: "bg-yellow-100", text: "text-yellow-700", border: "border-yellow-400" },
  High: { bg: "bg-red-100", text: "text-red-700", border: "border-red-400" },
  Critical: { bg: "bg-red-600", text: "text-foreground", border: "border-red-700" },
};

const RA_SOURCES = [
  { cat: "THREAT INTEL", items: [
    { label: "OSAC", url: "https://www.osac.gov" },
    { label: "FCO Travel Advice", url: "https://www.gov.uk/foreign-travel-advice" },
    { label: "US State Dept", url: "https://travel.state.gov/content/travel/en/traveladvisories/traveladvisories.html" },
    { label: "ACLED", url: "https://acleddata.com" },
  ]},
  { cat: "TERRORISM", items: [
    { label: "RAND Terrorism DB", url: "https://www.rand.org/nsrd/projects/terrorism-incidents.html" },
    { label: "GTD", url: "https://www.start.umd.edu/gtd" },
    { label: "SITE Intelligence", url: "https://ent.siteintelgroup.com" },
  ]},
  { cat: "HEALTH", items: [
    { label: "WHO Disease Alerts", url: "https://www.who.int/emergencies/disease-outbreak-news" },
    { label: "CDC Travelers Health", url: "https://wwwnc.cdc.gov/travel" },
    { label: "ECDC", url: "https://www.ecdc.europa.eu" },
  ]},
  { cat: "NATURAL DISASTERS", items: [
    { label: "USGS Earthquakes", url: "https://earthquake.usgs.gov" },
    { label: "GDACS", url: "https://www.gdacs.org" },
    { label: "ReliefWeb", url: "https://reliefweb.int" },
  ]},
  { cat: "CRIME", items: [
    { label: "Numbeo Crime Index", url: "https://www.numbeo.com/crime" },
    { label: "UNODC", url: "https://www.unodc.org" },
    { label: "Interpol", url: "https://www.interpol.int" },
  ]},
];

function openUrl(url: string) { window.open(url, "_blank", "noopener"); }

function Section({ id, icon, title, done, children }: {
  id: string; icon: React.ReactNode; title: string; done: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(id === "exec");
  return (
    <div className="bg-white rounded-lg border border-border mb-4 overflow-hidden shadow-sm">
      <div className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-gray-50 transition-colors" role="button" tabIndex={0} onClick={() => setOpen(o => !o)}>
        <div className="flex items-center gap-3 font-semibold text-foreground">
          <span className="text-orange-600">{icon}</span>
          {title}
          {done
            ? <Badge className="bg-green-100 text-green-700 border-0 text-xs">Complete</Badge>
            : <Badge className="bg-orange-100 text-orange-700 border-0 text-xs">Pending</Badge>}
        </div>
        {open ? <ChevronDown size={16} className="text-muted-foreground" /> : <ChevronRight size={16} className="text-muted-foreground" />}
      </div>
      {open && <div className="px-5 pb-5 pt-1 border-t border-gray-100">{children}</div>}
    </div>
  );
}

function ComplianceItem({ done, label, desc }: { done: boolean; label: string; desc: string }) {
  return (
    <div className="flex items-start gap-2.5 py-2">
      {done ? <CheckCircle size={18} className="text-green-500 mt-0.5 flex-shrink-0" /> : <Circle size={18} className="text-foreground mt-0.5 flex-shrink-0" />}
      <div>
        <div className="text-sm font-medium text-foreground">{label}</div>
        <div className="text-xs text-muted-foreground">{desc}</div>
      </div>
    </div>
  );
}

function ReportDashboard({ onOpen, onCreate }: { onOpen: (r: RaReport) => void; onCreate: () => void }) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "TRA" | "ERA">("all");
  const { data: reports = [], isLoading, refetch } = trpc.ra.list.useQuery({
    search: search || undefined,
    reportType: typeFilter !== "all" ? typeFilter : undefined,
  });
  const deleteMut = trpc.ra.delete.useMutation({ onSuccess: () => { refetch(); toast.success("Report deleted"); } });

  const wfLabel: Record<WorkflowStatus, string> = {
    analyst_draft: "Analyst Draft", sme_review: "SME Review", analyst_accept: "Analyst Accept", ready: "Ready",
  };
  const wfColor: Record<WorkflowStatus, string> = {
    analyst_draft: "bg-blue-100 text-blue-700", sme_review: "bg-yellow-100 text-yellow-700",
    analyst_accept: "bg-purple-100 text-purple-700", ready: "bg-green-100 text-green-700",
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Shield size={24} className="text-orange-600" /> Risk Assessment Builder
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Travel Risk Assessments (TRA) and Event Risk Assessments (ERA)</p>
        </div>
        <Button onClick={onCreate} className="bg-orange-600 hover:bg-orange-700 text-foreground gap-2">
          <Plus size={16} /> New Assessment
        </Button>
      </div>

      <div className="flex gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search by location, country, or event..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={typeFilter} onValueChange={v => setTypeFilter(v as "all" | "TRA" | "ERA")}>
          <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="TRA">TRA</SelectItem>
            <SelectItem value="ERA">ERA</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => refetch()} className="gap-2"><RefreshCw size={14} /> Refresh</Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="animate-spin text-orange-500" size={32} /></div>
      ) : reports.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Shield size={48} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No risk assessments yet</p>
          <p className="text-sm mt-1">Click "New Assessment" to create a TRA or ERA</p>
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map(r => (
            <div key={r.id} className="bg-white border border-border rounded-lg p-4 flex items-center justify-between hover:border-orange-300 transition-colors shadow-sm">
              <div className="flex-1 min-w-0 cursor-pointer" role="button" tabIndex={0} onClick={() => onOpen(r as RaReport)}>
                <div className="flex items-center gap-3 mb-1">
                  <span className="font-semibold text-foreground">
                    {r.reportType === "ERA" ? r.eventName || "Untitled Event" : r.location || r.country || "Untitled Location"}
                  </span>
                  <Badge className={`text-xs border-0 ${r.reportType === "TRA" ? "bg-blue-100 text-blue-700" : "bg-purple-100 text-purple-700"}`}>{r.reportType}</Badge>
                  <Badge className={`text-xs border-0 ${wfColor[r.workflowStatus as WorkflowStatus]}`}>{wfLabel[r.workflowStatus as WorkflowStatus]}</Badge>
                  <Badge className={`text-xs border-0 ${RISK_COLORS[r.riskRating as RiskRating]?.bg} ${RISK_COLORS[r.riskRating as RiskRating]?.text}`}>{r.riskRating}</Badge>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="font-mono text-orange-600">{r.reportRef}</span>
                  {r.country && <span>{r.country}</span>}
                  {r.eventDate && <span>Event: {r.eventDate}</span>}
                  <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 ml-4">
                <Button size="sm" variant="outline" onClick={() => onOpen(r as RaReport)} className="gap-1.5"><FileText size={13} /> Open</Button>
                <Button size="sm" variant="outline" className="text-red-500 hover:bg-red-50 border-red-200" onClick={() => { if (confirm("Delete this assessment?")) deleteMut.mutate({ id: r.id }); }}><Trash2 size={13} /></Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ReportEditor({ report, onBack }: { report: RaReport; onBack: () => void }) {
  const utils = trpc.useUtils();
  const [local, setLocal] = useState<RaReport>(report);
  const [saving, setSaving] = useState(false);
  const [elapsed, setElapsed] = useState(report.timeSpentSeconds ?? 0);

  const updateMut = trpc.ra.update.useMutation({
    onSuccess: () => { utils.ra.list.invalidate(); setSaving(false); toast.success("Saved"); },
    onError: () => { setSaving(false); toast.error("Save failed"); },
  });

  const agentRunMut = trpc.ra.agentRunInvestigation.useMutation({
    onSuccess: (data) => {
      toast.dismiss("ra-pipeline");
      toast.success(`Investigation complete — ${data.completedSteps}/${data.totalSteps} sections written${data.riskRating ? `, risk: ${data.riskRating}` : ""}`);
      utils.ra.get.invalidate({ id: local.id });
    },
    onError: (err) => {
      toast.dismiss("ra-pipeline");
      toast.error("Investigation failed: " + err.message);
    },
  });
  const autoPopulateMutation = trpc.countryRisk.aiAutoPopulate.useMutation();

  const exportDocsMut = trpc.ra.exportToGoogleDocs.useMutation({
    onSuccess: (data) => {
      toast.success("Exported to Google Docs — opening now");
      window.open(data.url, "_blank");
    },
    onError: (err) => toast.error("Export failed: " + err.message),
  });

  const { exportRa } = useReportExport();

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
      reportType: local.reportType,
      location: local.location ?? undefined,
      country: local.country ?? undefined,
      eventName: local.eventName ?? undefined,
      venue: local.venue ?? undefined,
      eventDate: local.eventDate ?? undefined,
      pubDate: local.pubDate ?? undefined,
      asOfDate: local.asOfDate ?? undefined,
      riskRating: local.riskRating,
      workflowStatus: local.workflowStatus,
      execSummary: local.execSummary ?? undefined,
      countryOverview: local.countryOverview ?? undefined,
      securityEnvironment: local.securityEnvironment ?? undefined,
      terrorismNotes: local.terrorismNotes ?? undefined,
      crimeNotes: local.crimeNotes ?? undefined,
      civilUnrestNotes: local.civilUnrestNotes ?? undefined,
      healthNotes: local.healthNotes ?? undefined,
      naturalDisasterNotes: local.naturalDisasterNotes ?? undefined,
      transportNotes: local.transportNotes ?? undefined,
      recommendations: local.recommendations ?? undefined,
      // ERA-specific sections
      venueSecurityNotes: local.venueSecurityNotes ?? undefined,
      crowdManagementNotes: local.crowdManagementNotes ?? undefined,
      reputationalRiskNotes: local.reputationalRiskNotes ?? undefined,
      doneExec: local.doneExec ?? undefined,
      doneCountry: local.doneCountry ?? undefined,
      doneSecurity: local.doneSecurity ?? undefined,
      doneTerrorism: local.doneTerrorism ?? undefined,
      doneCrime: local.doneCrime ?? undefined,
      doneCivilUnrest: local.doneCivilUnrest ?? undefined,
      doneHealth: local.doneHealth ?? undefined,
      doneNaturalDisaster: local.doneNaturalDisaster ?? undefined,
      doneTransport: local.doneTransport ?? undefined,
      doneRecommendations: local.doneRecommendations ?? undefined,
      // ERA-specific completion flags
      doneVenueSecurity: local.doneVenueSecurity ?? undefined,
      doneCrowdManagement: local.doneCrowdManagement ?? undefined,
      doneReputationalRisk: local.doneReputationalRisk ?? undefined,
      timeSpentSeconds: elapsed,
    });
  }, [local, elapsed]);

  useEffect(() => {
    const t = setInterval(save, 60000);
    return () => clearInterval(t);
  }, [save]);

  const set = (field: keyof RaReport, value: string | boolean) => setLocal(l => ({ ...l, [field]: value }));

  const isTRA = local.reportType === "TRA";

  // Dynamic section count: TRA has 10 sections, ERA has 13 (10 shared + 3 ERA-specific)
  const sharedDone = [local.doneExec, local.doneCountry, local.doneSecurity, local.doneTerrorism, local.doneCrime, local.doneCivilUnrest, local.doneHealth, local.doneNaturalDisaster, local.doneTransport, local.doneRecommendations].filter(Boolean).length;
  const eraDone = !isTRA ? [local.doneVenueSecurity, local.doneCrowdManagement, local.doneReputationalRisk].filter(Boolean).length : 0;
  const completedSections = sharedDone + eraDone;
  const totalSections = isTRA ? 10 : 13;
  const pct = Math.round((completedSections / totalSections) * 100);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-orange-900 to-orange-700 text-foreground px-6 py-3 flex items-center justify-between sticky top-0 z-40 shadow-lg">
        <div className="flex items-center gap-3">
          <button onClick={() => { save(); onBack(); }} className="flex items-center gap-1.5 text-sm opacity-80 hover:opacity-100">
            <ArrowLeft size={16} /> Back
          </button>
          <div className="w-px h-5 bg-white/30" />
          <Shield size={20} />
          <div>
            <div className="font-bold text-base">
              {isTRA ? (local.location || local.country || "Untitled Location") : (local.eventName || "Untitled Event")}
            </div>
            <div className="text-xs opacity-75">{local.reportRef} · {local.reportType}</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs bg-white/10 px-3 py-1.5 rounded-full font-mono">
            <Clock size={12} /> {formatTime(elapsed)}
          </div>
          <Select value={local.riskRating} onValueChange={v => set("riskRating", v)}>
            <SelectTrigger className={`w-32 h-8 text-xs border-white/30 ${RISK_COLORS[local.riskRating]?.bg} ${RISK_COLORS[local.riskRating]?.text}`}><SelectValue /></SelectTrigger>
            <SelectContent>
              {(["Low","Medium","High","Critical"] as RiskRating[]).map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={local.workflowStatus} onValueChange={v => set("workflowStatus", v)}>
            <SelectTrigger className="w-44 h-8 text-xs bg-white/10 border-white/30 text-foreground"><SelectValue /></SelectTrigger>
            <SelectContent>
              {WF_STEPS.map(s => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button size="sm" onClick={save} disabled={saving} className="bg-white text-orange-800 hover:bg-orange-50 gap-1.5">
            {saving ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Save
          </Button>
          <Button
            size="sm"
            onClick={() => {
              toast.loading("Running full investigation pipeline...", { id: "ra-pipeline" });
              agentRunMut.mutate({ id: local.id });
            }}
            disabled={agentRunMut.isPending}
            className="bg-amber-600 hover:bg-amber-500 text-foreground gap-1.5 text-xs"
          >
            {agentRunMut.isPending ? <Loader2 size={13} className="animate-spin" /> : <Zap size={13} />}
            {agentRunMut.isPending ? "Running..." : "Run Full Investigation"}
          </Button>
          <Button
            size="sm"
            onClick={() => exportRa.mutate({ id: local.id })}
            disabled={exportRa.isPending}
            className="bg-blue-700 hover:bg-blue-600 text-foreground gap-1.5 text-xs"
          >
            {exportRa.isPending ? "⏳ Generating..." : "📥 Download PDF"}
          </Button>
          <Button
            size="sm"
            onClick={() => {
              toast.loading("Exporting to Google Docs...");
              exportDocsMut.mutate({ id: local.id });
            }}
            disabled={exportDocsMut.isPending}
            className="bg-green-700 hover:bg-green-600 text-foreground gap-1.5 text-xs"
          >
            📄 Export to Docs
          </Button>
        </div>
      </div>

      {/* Workflow bar */}
      <div className="bg-white border-b border-border px-6 py-2 flex items-center gap-2 overflow-x-auto">
        {WF_STEPS.map((s, i) => (
          <div key={s.key} className="flex items-center gap-2">
            {i > 0 && <ChevronRight size={14} className="text-foreground flex-shrink-0" />}
            <button onClick={() => set("workflowStatus", s.key)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${local.workflowStatus === s.key ? "bg-orange-600 text-foreground" : WF_STEPS.indexOf(WF_STEPS.find(x => x.key === local.workflowStatus)!) > i ? "bg-green-100 text-green-700" : "bg-secondary text-muted-foreground"}`}>
              {s.label}
            </button>
          </div>
        ))}
        <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          <span className="font-medium text-orange-600">{pct}% complete</span>
          <div className="w-24 h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <div className="h-full bg-green-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      <div className="flex">
        {/* Left sidebar */}
        <aside className="w-52 bg-white border-r border-border p-4 sticky top-24 h-[calc(100vh-6rem)] overflow-y-auto flex-shrink-0">
          <div className="text-xs font-bold text-orange-600 mb-3 flex items-center gap-1.5 bg-orange-50 px-2 py-1.5 rounded">✓ Compliance Checklist</div>
          <ComplianceItem done={!!local.doneExec} label="Executive Summary" desc="Overall risk summary" />
          <ComplianceItem done={!!local.doneCountry} label="Country Overview" desc="Political, economic context" />
          <ComplianceItem done={!!local.doneSecurity} label="Security Environment" desc="Armed forces, police" />
          <ComplianceItem done={!!local.doneTerrorism} label="Terrorism" desc="Groups, threat level" />
          <ComplianceItem done={!!local.doneCrime} label="Crime" desc="Violent, petty, cyber" />
          <ComplianceItem done={!!local.doneCivilUnrest} label="Civil Unrest" desc="Protests, demonstrations" />
          <ComplianceItem done={!!local.doneHealth} label="Health Risks" desc="Disease, medical access" />
          <ComplianceItem done={!!local.doneNaturalDisaster} label="Natural Disasters" desc="Seismic, weather, flood" />
          <ComplianceItem done={!!local.doneTransport} label="Transport" desc="Road, air, rail safety" />
          <ComplianceItem done={!!local.doneRecommendations} label="Recommendations" desc="Mitigation measures" />
          {!isTRA && (
            <>
              <div className="text-xs font-bold text-purple-600 mt-4 mb-2 flex items-center gap-1.5 bg-purple-50 px-2 py-1.5 rounded">ERA Sections</div>
              <ComplianceItem done={!!local.doneVenueSecurity} label="Venue Security" desc="Access control, CCTV, barriers" />
              <ComplianceItem done={!!local.doneCrowdManagement} label="Crowd Management" desc="Capacity, flow, emergency exits" />
              <ComplianceItem done={!!local.doneReputationalRisk} label="Reputational Risk" desc="Brand, protest, media exposure" />
            </>
          )}
        </aside>

        {/* Main content */}
        <main className="flex-1 p-6 max-w-3xl">
          {/* SOP Recommendations */}
          <div className="mb-4">
            <SopRecommendations
              context={[local.reportType, local.location, local.country, local.eventName, local.venue].filter(Boolean).join(" ")}
              serviceType="RA"
              compact
            />
          </div>
          {/* Subject bar */}
          <div className="bg-white rounded-lg border border-border p-4 mb-5 grid grid-cols-2 gap-4 shadow-sm">
            <div>
              <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Report Type</Label>
              <Select value={local.reportType} onValueChange={v => set("reportType", v)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="TRA">TRA — Travel Risk Assessment</SelectItem>
                  <SelectItem value="ERA">ERA — Event Risk Assessment</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {isTRA ? (
              <>
                <div><Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Location</Label><Input value={local.location ?? ""} onChange={e => set("location", e.target.value)} placeholder="City, Region" className="mt-1" /></div>
                <div><Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Country</Label><Input value={local.country ?? ""} onChange={e => set("country", e.target.value)} placeholder="Country name" className="mt-1" /></div>
              </>
            ) : (
              <>
                <div><Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Event Name</Label><Input value={local.eventName ?? ""} onChange={e => set("eventName", e.target.value)} placeholder="Event title" className="mt-1" /></div>
                <div><Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Venue</Label><Input value={local.venue ?? ""} onChange={e => set("venue", e.target.value)} placeholder="Venue name and address" className="mt-1" /></div>
                <div><Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Event Date</Label><Input type="date" value={local.eventDate ?? ""} onChange={e => set("eventDate", e.target.value)} className="mt-1" /></div>
              </>
            )}
            <div><Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Published Date</Label><Input type="date" value={local.pubDate ?? ""} onChange={e => set("pubDate", e.target.value)} className="mt-1" /></div>
            <div><Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">As-Of Date</Label><Input type="date" value={local.asOfDate ?? ""} onChange={e => set("asOfDate", e.target.value)} className="mt-1" /></div>
          </div>

          {/* Auto-Populate Banner */}
          {(local.country || local.location || local.eventName) && (
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-3 mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-blue-600" />
                <div>
                  <div className="text-sm font-medium text-blue-900">Auto-Populate from Country Risk Register</div>
                  <div className="text-xs text-blue-600">Drafts all 9 sections using country risk data + recent RAZOR intel</div>
                </div>
              </div>
              <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-foreground"
                onClick={async () => {
                  const country = local.country || local.location || local.eventName || "";
                  if (!country) return;
                  try {
                    const result = await autoPopulateMutation.mutateAsync({
                      countryName: country,
                      eventName: local.eventName ?? undefined,
                      eventDate: local.eventDate ?? undefined,
                      reportType: local.reportType as "ERA" | "TRA",
                    });
                    const content = result.content;
                    const extract = (n: number, next: number | null) => {
                      const re = new RegExp(`${n}\\.[^\\n]+\\n([\\s\\S]*?)${next ? `${next}\\.` : '$'}`, 'i');
                      const m = content.match(re);
                      return m ? m[1].trim() : '';
                    };
                    set('execSummary', extract(1, 2));
                    set('countryOverview', extract(2, 3));
                    set('terrorismNotes', extract(3, 4));
                    set('crimeNotes', extract(4, 5));
                    set('civilUnrestNotes', extract(5, 6));
                    set('healthNotes', extract(6, 7));
                    set('naturalDisasterNotes', extract(7, 8));
                    set('transportNotes', extract(8, 9));
                    set('recommendations', extract(9, null));
                    toast.success(`Auto-populated (${result.razorEntriesUsed} RAZOR entries used)`);
                  } catch (e: any) {
                    toast.error('Auto-populate failed: ' + (e?.message ?? 'Unknown error'));
                  }
                }}
                disabled={autoPopulateMutation.isPending}>
                {autoPopulateMutation.isPending ? <Loader2 size={13} className="animate-spin mr-1" /> : <Sparkles size={13} className="mr-1" />}
                {autoPopulateMutation.isPending ? 'Generating...' : 'Auto-Populate All Sections'}
              </Button>
            </div>
          )}
          {/* Executive Summary */}
          <Section id="exec" icon={<FileText size={16} />} title="Executive Summary" done={!!local.doneExec}>
            <SectionEditor label="" value={local.execSummary ?? ""} onChange={(v) => set("execSummary", v)} placeholder="Overall risk rating justification and key findings..." rows={5} context="risk assessment executive summary" archiveConfig={local.id ? { module: "risk_assessment", recordId: local.id, sectionKey: "execSummary" } : undefined} />
            <div className="flex items-center gap-2"><input type="checkbox" id="doneExec" checked={!!local.doneExec} onChange={e => set("doneExec", e.target.checked)} /><label htmlFor="doneExec" className="text-sm text-muted-foreground">Mark as complete</label></div>
          </Section>

          {/* Country Overview */}
          <Section id="country" icon={<Globe size={16} />} title="Country / Location Overview" done={!!local.doneCountry}>
            <div className="flex flex-wrap gap-2 mb-3">
              {[["OSAC","https://www.osac.gov"],["FCO Travel","https://www.gov.uk/foreign-travel-advice"],["US State Dept","https://travel.state.gov/content/travel/en/traveladvisories/traveladvisories.html"]].map(([l,u]) => (
                <button key={l} onClick={() => openUrl(u)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-border rounded-full bg-white hover:bg-orange-50 hover:border-orange-400 hover:text-orange-700 transition-colors"><ExternalLink size={11} /> {l}</button>
              ))}
            </div>
            <SectionEditor label="" value={local.countryOverview ?? ""} onChange={(v) => set("countryOverview", v)} placeholder="Political stability, government type, economic situation, cultural context..." rows={4} context="country overview for risk assessment" archiveConfig={local.id ? { module: "risk_assessment", recordId: local.id, sectionKey: "countryOverview" } : undefined} />
            <div className="flex items-center gap-2"><input type="checkbox" id="doneCountry" checked={!!local.doneCountry} onChange={e => set("doneCountry", e.target.checked)} /><label htmlFor="doneCountry" className="text-sm text-muted-foreground">Mark as complete</label></div>
          </Section>

          {/* Security Environment */}
          <Section id="security" icon={<Shield size={16} />} title="Security Environment" done={!!local.doneSecurity}>
            <SectionEditor label="" value={local.securityEnvironment ?? ""} onChange={(v) => set("securityEnvironment", v)} placeholder="Armed forces capability, police effectiveness, private security, conflict zones..." rows={4} context="security environment assessment" archiveConfig={local.id ? { module: "risk_assessment", recordId: local.id, sectionKey: "securityEnvironment" } : undefined} />
            <div className="flex items-center gap-2"><input type="checkbox" id="doneSecurity" checked={!!local.doneSecurity} onChange={e => set("doneSecurity", e.target.checked)} /><label htmlFor="doneSecurity" className="text-sm text-muted-foreground">Mark as complete</label></div>
          </Section>

          {/* Terrorism */}
          <Section id="terrorism" icon={<Zap size={16} />} title="Terrorism" done={!!local.doneTerrorism}>
            <div className="flex flex-wrap gap-2 mb-3">
              {[["GTD","https://www.start.umd.edu/gtd"],["RAND","https://www.rand.org/nsrd/projects/terrorism-incidents.html"],["ACLED","https://acleddata.com"]].map(([l,u]) => (
                <button key={l} onClick={() => openUrl(u)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-border rounded-full bg-white hover:bg-orange-50 hover:border-orange-400 hover:text-orange-700 transition-colors"><ExternalLink size={11} /> {l}</button>
              ))}
            </div>
            <SectionEditor label="" value={local.terrorismNotes ?? ""} onChange={(v) => set("terrorismNotes", v)} placeholder="Active groups, recent incidents, threat level, target types..." rows={4} context="terrorism threat assessment" archiveConfig={local.id ? { module: "risk_assessment", recordId: local.id, sectionKey: "terrorismNotes" } : undefined} />
            <div className="flex items-center gap-2"><input type="checkbox" id="doneTerrorism" checked={!!local.doneTerrorism} onChange={e => set("doneTerrorism", e.target.checked)} /><label htmlFor="doneTerrorism" className="text-sm text-muted-foreground">Mark as complete</label></div>
          </Section>

          {/* Crime */}
          <Section id="crime" icon={<AlertTriangle size={16} />} title="Crime" done={!!local.doneCrime}>
            <div className="flex flex-wrap gap-2 mb-3">
              {[["Numbeo Crime","https://www.numbeo.com/crime"],["UNODC","https://www.unodc.org"]].map(([l,u]) => (
                <button key={l} onClick={() => openUrl(u)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-border rounded-full bg-white hover:bg-orange-50 hover:border-orange-400 hover:text-orange-700 transition-colors"><ExternalLink size={11} /> {l}</button>
              ))}
            </div>
            <SectionEditor label="" value={local.crimeNotes ?? ""} onChange={(v) => set("crimeNotes", v)} placeholder="Violent crime rates, petty crime, kidnapping, cybercrime, organised crime..." rows={4} context="crime assessment" archiveConfig={local.id ? { module: "risk_assessment", recordId: local.id, sectionKey: "crimeNotes" } : undefined} />
            <div className="flex items-center gap-2"><input type="checkbox" id="doneCrime" checked={!!local.doneCrime} onChange={e => set("doneCrime", e.target.checked)} /><label htmlFor="doneCrime" className="text-sm text-muted-foreground">Mark as complete</label></div>
          </Section>

          {/* Civil Unrest */}
          <Section id="civilUnrest" icon={<Activity size={16} />} title="Civil Unrest" done={!!local.doneCivilUnrest}>
            <SectionEditor label="" value={local.civilUnrestNotes ?? ""} onChange={(v) => set("civilUnrestNotes", v)} placeholder="Protest activity, political demonstrations, labour strikes, riot history..." rows={4} context="civil unrest assessment" archiveConfig={local.id ? { module: "risk_assessment", recordId: local.id, sectionKey: "civilUnrestNotes" } : undefined} />
            <div className="flex items-center gap-2"><input type="checkbox" id="doneCivilUnrest" checked={!!local.doneCivilUnrest} onChange={e => set("doneCivilUnrest", e.target.checked)} /><label htmlFor="doneCivilUnrest" className="text-sm text-muted-foreground">Mark as complete</label></div>
          </Section>

          {/* Health Risks */}
          <Section id="health" icon={<Heart size={16} />} title="Health Risks" done={!!local.doneHealth}>
            <div className="flex flex-wrap gap-2 mb-3">
              {[["WHO Alerts","https://www.who.int/emergencies/disease-outbreak-news"],["CDC Travel","https://wwwnc.cdc.gov/travel"],["ECDC","https://www.ecdc.europa.eu"]].map(([l,u]) => (
                <button key={l} onClick={() => openUrl(u)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-border rounded-full bg-white hover:bg-orange-50 hover:border-orange-400 hover:text-orange-700 transition-colors"><ExternalLink size={11} /> {l}</button>
              ))}
            </div>
            <SectionEditor label="" value={local.healthNotes ?? ""} onChange={(v) => set("healthNotes", v)} placeholder="Disease outbreaks, vaccination requirements, medical facility quality, air quality..." rows={4} context="health risk assessment" archiveConfig={local.id ? { module: "risk_assessment", recordId: local.id, sectionKey: "healthNotes" } : undefined} />
            <div className="flex items-center gap-2"><input type="checkbox" id="doneHealth" checked={!!local.doneHealth} onChange={e => set("doneHealth", e.target.checked)} /><label htmlFor="doneHealth" className="text-sm text-muted-foreground">Mark as complete</label></div>
          </Section>

          {/* Natural Disasters */}
          <Section id="naturalDisaster" icon={<Cloud size={16} />} title="Natural Disasters" done={!!local.doneNaturalDisaster}>
            <div className="flex flex-wrap gap-2 mb-3">
              {[["USGS Earthquakes","https://earthquake.usgs.gov"],["GDACS","https://www.gdacs.org"],["ReliefWeb","https://reliefweb.int"]].map(([l,u]) => (
                <button key={l} onClick={() => openUrl(u)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-border rounded-full bg-white hover:bg-orange-50 hover:border-orange-400 hover:text-orange-700 transition-colors"><ExternalLink size={11} /> {l}</button>
              ))}
            </div>
            <SectionEditor label="" value={local.naturalDisasterNotes ?? ""} onChange={(v) => set("naturalDisasterNotes", v)} placeholder="Earthquake zones, flood risk, hurricane season, wildfire risk, tsunami risk..." rows={4} context="natural disaster risk assessment" archiveConfig={local.id ? { module: "risk_assessment", recordId: local.id, sectionKey: "naturalDisasterNotes" } : undefined} />
            <div className="flex items-center gap-2"><input type="checkbox" id="doneNaturalDisaster" checked={!!local.doneNaturalDisaster} onChange={e => set("doneNaturalDisaster", e.target.checked)} /><label htmlFor="doneNaturalDisaster" className="text-sm text-muted-foreground">Mark as complete</label></div>
          </Section>

          {/* Transport */}
          <Section id="transport" icon={<Truck size={16} />} title="Transport" done={!!local.doneTransport}>
            <SectionEditor label="" value={local.transportNotes ?? ""} onChange={(v) => set("transportNotes", v)} placeholder="Road safety, public transport reliability, airport security, border crossing procedures..." rows={4} context="transport risk assessment" archiveConfig={local.id ? { module: "risk_assessment", recordId: local.id, sectionKey: "transportNotes" } : undefined} />
            <div className="flex items-center gap-2"><input type="checkbox" id="doneTransport" checked={!!local.doneTransport} onChange={e => set("doneTransport", e.target.checked)} /><label htmlFor="doneTransport" className="text-sm text-muted-foreground">Mark as complete</label></div>
          </Section>

          {/* Recommendations */}
          <Section id="recommendations" icon={<MapPin size={16} />} title="Recommendations" done={!!local.doneRecommendations}>
            <SectionEditor label="" value={local.recommendations ?? ""} onChange={(v) => set("recommendations", v)} placeholder="Mitigation measures, pre-travel briefing requirements, emergency contacts, evacuation routes..." rows={6} context="risk assessment recommendations" archiveConfig={local.id ? { module: "risk_assessment", recordId: local.id, sectionKey: "recommendations" } : undefined} />
            <div className="flex items-center gap-2"><input type="checkbox" id="doneRecommendations" checked={!!local.doneRecommendations} onChange={e => set("doneRecommendations", e.target.checked)} /><label htmlFor="doneRecommendations" className="text-sm text-muted-foreground">Mark as complete</label></div>
          </Section>

          {/* ERA-specific sections */}
          {!isTRA && (
            <>
              <div className="flex items-center gap-2 mt-6 mb-4">
                <div className="h-px flex-1 bg-purple-200" />
                <span className="text-xs font-bold text-purple-600 uppercase tracking-wider px-3">ERA-Specific Sections</span>
                <div className="h-px flex-1 bg-purple-200" />
              </div>

              {/* Venue Security */}
              <Section id="venueSecurity" icon={<Shield size={16} />} title="Venue Security" done={!!local.doneVenueSecurity}>
                <SectionEditor label="" value={local.venueSecurityNotes ?? ""} onChange={(v) => set("venueSecurityNotes", v)} placeholder="Access control measures, CCTV coverage, perimeter security, security personnel deployment, screening procedures, VIP protection arrangements, hostile vehicle mitigation..." rows={5} context="event venue security assessment" archiveConfig={local.id ? { module: "risk_assessment", recordId: local.id, sectionKey: "venueSecurityNotes" } : undefined} />
                <div className="flex items-center gap-2"><input type="checkbox" id="doneVenueSecurity" checked={!!local.doneVenueSecurity} onChange={e => set("doneVenueSecurity", e.target.checked)} /><label htmlFor="doneVenueSecurity" className="text-sm text-muted-foreground">Mark as complete</label></div>
              </Section>

              {/* Crowd Management */}
              <Section id="crowdManagement" icon={<Activity size={16} />} title="Crowd Management" done={!!local.doneCrowdManagement}>
                <SectionEditor label="" value={local.crowdManagementNotes ?? ""} onChange={(v) => set("crowdManagementNotes", v)} placeholder="Expected attendance, venue capacity, ingress/egress routes, emergency evacuation plan, crowd density management, medical support, communication systems..." rows={5} context="event crowd management assessment" archiveConfig={local.id ? { module: "risk_assessment", recordId: local.id, sectionKey: "crowdManagementNotes" } : undefined} />
                <div className="flex items-center gap-2"><input type="checkbox" id="doneCrowdManagement" checked={!!local.doneCrowdManagement} onChange={e => set("doneCrowdManagement", e.target.checked)} /><label htmlFor="doneCrowdManagement" className="text-sm text-muted-foreground">Mark as complete</label></div>
              </Section>

              {/* Reputational Risk */}
              <Section id="reputationalRisk" icon={<AlertTriangle size={16} />} title="Reputational Risk" done={!!local.doneReputationalRisk}>
                <SectionEditor label="" value={local.reputationalRiskNotes ?? ""} onChange={(v) => set("reputationalRiskNotes", v)} placeholder="Brand exposure, protest likelihood, media coverage risk, social media sentiment, controversial attendees/speakers, sponsor considerations, counter-event activity..." rows={5} context="event reputational risk assessment" archiveConfig={local.id ? { module: "risk_assessment", recordId: local.id, sectionKey: "reputationalRiskNotes" } : undefined} />
                <div className="flex items-center gap-2"><input type="checkbox" id="doneReputationalRisk" checked={!!local.doneReputationalRisk} onChange={e => set("doneReputationalRisk", e.target.checked)} /><label htmlFor="doneReputationalRisk" className="text-sm text-muted-foreground">Mark as complete</label></div>
              </Section>
            </>
          )}
        </main>

        {/* Right sidebar - sources */}
        <aside className="w-56 bg-white border-l border-border p-4 sticky top-24 h-[calc(100vh-6rem)] overflow-y-auto flex-shrink-0">
          <div className="flex items-center gap-2 font-bold text-sm text-orange-700 mb-3"><Globe size={15} /> Research Sources</div>
          {RA_SOURCES.map(cat => (
            <div key={cat.cat} className="mb-4">
              <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1.5">{cat.cat}</div>
              {cat.items.map(item => (
                <button key={item.label} onClick={() => openUrl(item.url)} className="flex items-center gap-2 w-full text-left px-2 py-1.5 text-xs text-foreground rounded hover:bg-orange-50 hover:text-orange-700 transition-colors">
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

function NewReportDialog({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (r: RaReport) => void }) {
  const [reportType, setReportType] = useState<ReportType>("TRA");
  const [location, setLocation] = useState("");
  const [country, setCountry] = useState("");
  const [eventName, setEventName] = useState("");
  const [venue, setVenue] = useState("");
  const createMut = trpc.ra.create.useMutation({
    onSuccess: (r) => { if (r) onCreate(r as RaReport); onClose(); toast.success("Assessment created"); },
    onError: () => toast.error("Failed to create assessment"),
  });
  const isTRA = reportType === "TRA";
  const canCreate = isTRA ? !!location.trim() || !!country.trim() : !!eventName.trim();
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>New Risk Assessment</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Assessment Type</Label>
            <Select value={reportType} onValueChange={v => setReportType(v as ReportType)}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="TRA">TRA — Travel Risk Assessment</SelectItem>
                <SelectItem value="ERA">ERA — Event Risk Assessment</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {isTRA ? (
            <>
              <div><Label>Location *</Label><Input value={location} onChange={e => setLocation(e.target.value)} placeholder="City or region" className="mt-1" /></div>
              <div><Label>Country</Label><Input value={country} onChange={e => setCountry(e.target.value)} placeholder="Country name" className="mt-1" /></div>
            </>
          ) : (
            <>
              <div><Label>Event Name *</Label><Input value={eventName} onChange={e => setEventName(e.target.value)} placeholder="Event title" className="mt-1" /></div>
              <div><Label>Venue</Label><Input value={venue} onChange={e => setVenue(e.target.value)} placeholder="Venue name and address" className="mt-1" /></div>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() => createMut.mutate({ reportType, location: isTRA ? location : undefined, country: isTRA ? country : undefined, eventName: !isTRA ? eventName : undefined, venue: !isTRA ? venue : undefined })}
            disabled={!canCreate || createMut.isPending}
            className="gap-2"
          >
            {createMut.isPending && <Loader2 size={14} className="animate-spin" />} Create Assessment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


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

export default function RiskAssessment() {
  const [activeReport, setActiveReport] = useState<RaReport | null>(null);
  const [newOpen, setNewOpen] = useState(false);

  if (activeReport) return <ReportEditor report={activeReport} onBack={() => setActiveReport(null)} />;

  return (
    <>
      <ReportDashboard onOpen={setActiveReport} onCreate={() => setNewOpen(true)} />
      <NewReportDialog open={newOpen} onClose={() => setNewOpen(false)} onCreate={r => { setNewOpen(false); setActiveReport(r); }} />
    </>
  );
}
