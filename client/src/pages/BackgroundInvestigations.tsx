import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { GuardrailConfirmDialog } from "@/components/GuardrailConfirmDialog";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Streamdown } from "streamdown";
import {
  Briefcase, Search, Plus, FileText, Brain, Shield, ExternalLink,
  ChevronDown, ChevronUp, BarChart3, Clock, CheckCircle2, XCircle,
  DollarSign, User, Building2, Scale, Eye, MapPin, Fingerprint,
  AlertTriangle, Trash2
} from "lucide-react";
import { PageLoadingState } from "@/components/PageLoadingState";
import { STALE_STANDARD } from "../lib/queryConfig";

const CASE_TYPES = [
  "Court Investigation", "Insurance Fraud", "Employment Background",
  "Asset Trace", "Missing Person", "Witness Location",
  "Surveillance", "Skip Trace", "Tenant Screening", "Other"
];
const STATUSES = [
  { value: "intake", label: "Intake", color: "bg-blue-100 text-blue-800" },
  { value: "research", label: "Research", color: "bg-cyan-100 text-cyan-800" },
  { value: "field_work", label: "Field Work", color: "bg-yellow-100 text-yellow-800" },
  { value: "analysis", label: "Analysis", color: "bg-orange-100 text-orange-800" },
  { value: "report_drafting", label: "Report Drafting", color: "bg-purple-100 text-purple-800" },
  { value: "review", label: "Review", color: "bg-indigo-100 text-indigo-800" },
  { value: "delivered", label: "Delivered", color: "bg-green-100 text-green-800" },
  { value: "closed", label: "Closed", color: "bg-gray-100 text-gray-800" },
];
const PRIORITIES = ["Routine", "Urgent", "Rush"];
const SEVERITIES = ["Low", "Medium", "High", "Critical"];
const CLIENT_TYPES = [
  "Law Firm", "Insurance Company", "Corporation",
  "Private Individual", "Government Agency", "Other"
];

function getStatusBadge(status: string) {
  const s = STATUSES.find(st => st.value === status);
  return <Badge className={s?.color || "bg-secondary text-foreground"}>{s?.label || status}</Badge>;
}
function getSeverityBadge(severity: string) {
  const colors: Record<string, string> = {
    Low: "bg-green-100 text-green-800",
    Medium: "bg-yellow-100 text-yellow-800",
    High: "bg-orange-100 text-orange-800",
    Critical: "bg-red-100 text-red-800",
  };
  return <Badge className={colors[severity] || "bg-secondary"}>{severity}</Badge>;
}
function getPriorityBadge(priority: string) {
  const colors: Record<string, string> = {
    Routine: "bg-slate-100 text-slate-700",
    Urgent: "bg-amber-100 text-amber-800",
    Rush: "bg-red-100 text-red-800",
  };
  return <Badge className={colors[priority] || "bg-secondary"}>{priority}</Badge>;
}

export default function BackgroundInvestigations() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterType, setFilterType] = useState("");
  const [filterPriority, setFilterPriority] = useState("");
  const [showNewCase, setShowNewCase] = useState(false);
  const [selectedCase, setSelectedCase] = useState<any>(null);
  const [expandedSearch, setExpandedSearch] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // ── Queries ──
  const listQuery = trpc.backgroundInvestigations.list.useQuery({
    status: filterStatus && filterStatus !== "all" ? filterStatus : undefined,
    caseType: filterType && filterType !== "all" ? filterType : undefined,
    priority: filterPriority && filterPriority !== "all" ? filterPriority : undefined,
    search: searchQuery || undefined,
  });
  const statsQuery = trpc.backgroundInvestigations.getStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const templatesQuery = trpc.backgroundInvestigations.getSearchTemplates.useQuery(undefined, { staleTime: STALE_STANDARD });

  // ── Mutations ──
  const saveMut = trpc.backgroundInvestigations.save.useMutation({
    onSuccess: () => { listQuery.refetch(); statsQuery.refetch(); toast.success("Case saved"); setShowNewCase(false); },
    onError: (e: any) => toast.error(e.message),
  });
  const deleteMut = trpc.backgroundInvestigations.delete.useMutation({
    onSuccess: () => { listQuery.refetch(); statsQuery.refetch(); toast.success("Case deleted"); setSelectedCase(null); },
  });
  const generatePlanMut = trpc.backgroundInvestigations.generatePlan.useMutation({
    onSuccess: () => toast.success("Investigation plan generated"),
    onError: (e: any) => toast.error(e.message),
  });
  const generateFindingsMut = trpc.backgroundInvestigations.generateFindings.useMutation({
    onSuccess: () => toast.success("Findings generated"),
    onError: (e: any) => toast.error(e.message),
  });

  const cases = listQuery.data || [];
  const stats = statsQuery.data;
  const templates = templatesQuery.data || [];

  // ── New Case Form State ──
  const [form, setForm] = useState({
    title: "", caseType: "Court Investigation" as any, severity: "Medium" as any,
    priority: "Routine" as any, clientName: "", clientType: "" as any,
    clientRef: "", clientEmail: "", subjectName: "", subjectDob: "",
    subjectAddress: "", subjectEmployer: "", caseDescription: "",
    courtName: "", courtCaseNumber: "", insurancePolicyNumber: "",
    claimAmount: "", jurisdiction: "", assignedInvestigator: "",
    dueDate: "", gdprApplicable: false,
  });

  // ── Case Detail State ──
  const [editFields, setEditFields] = useState<Record<string, any>>({});
  const caseDetailQuery = trpc.backgroundInvestigations.get.useQuery(
    { id: selectedCase?.id }, { staleTime: STALE_STANDARD, enabled: !!selectedCase?.id });
  const detail = caseDetailQuery.data;

  return (
    <PageLoadingState isLoading={listQuery.isLoading && statsQuery.isLoading} error={listQuery.error} onRetry={() => listQuery.refetch()} loadingText="Loading investigations...">
    <div className="space-y-6 p-1">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Fingerprint className="h-6 w-6 text-indigo-600" />
            Background Investigations
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Court investigations, insurance fraud, employment screening, asset tracing, and skip tracing
          </p>
        </div>
        <Button onClick={() => setShowNewCase(true)} className="gap-2">
          <Plus className="h-4 w-4" /> New Investigation
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2 md:grid-cols-5">
          <TabsTrigger value="dashboard" className="gap-1"><BarChart3 className="h-3 w-3" /> Dashboard</TabsTrigger>
          <TabsTrigger value="cases" className="gap-1"><FileText className="h-3 w-3" /> Cases</TabsTrigger>
          <TabsTrigger value="searches" className="gap-1"><Search className="h-3 w-3" /> Search Templates</TabsTrigger>
          <TabsTrigger value="tools" className="gap-1"><Shield className="h-3 w-3" /> Investigation Tools</TabsTrigger>
          <TabsTrigger value="billing" className="gap-1"><DollarSign className="h-3 w-3" /> Billing</TabsTrigger>
        </TabsList>

        {/* ── Dashboard Tab ── */}
        <TabsContent value="dashboard" className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Cases</p>
                    <p className="text-3xl font-bold">{stats?.total || 0}</p>
                  </div>
                  <Briefcase className="h-8 w-8 text-indigo-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Active</p>
                    <p className="text-3xl font-bold text-indigo-600">{stats?.active || 0}</p>
                  </div>
                  <Clock className="h-8 w-8 text-indigo-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Delivered</p>
                    <p className="text-3xl font-bold text-green-600">{stats?.delivered || 0}</p>
                  </div>
                  <CheckCircle2 className="h-8 w-8 text-green-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Hours</p>
                    <p className="text-3xl font-bold text-blue-600">{Number(stats?.totalHours || 0).toFixed(1)}</p>
                  </div>
                  <DollarSign className="h-8 w-8 text-blue-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* By Type & By Client */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader><CardTitle className="text-sm">Cases by Type</CardTitle></CardHeader>
              <CardContent>
                {(stats?.byType as any[])?.length ? (
                  <div className="space-y-2">
                    {(stats?.byType as any[]).map((t: any) => (
                      <div key={t.caseType} className="flex items-center justify-between">
                        <span className="text-sm">{t.caseType}</span>
                        <Badge variant="outline">{t.count}</Badge>
                      </div>
                    ))}
                  </div>
                ) : <p className="text-sm text-muted-foreground">No data yet</p>}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm">Cases by Client Type</CardTitle></CardHeader>
              <CardContent>
                {(stats?.byClient as any[])?.length ? (
                  <div className="space-y-2">
                    {(stats?.byClient as any[]).map((c: any) => (
                      <div key={c.clientType} className="flex items-center justify-between">
                        <span className="text-sm">{c.clientType}</span>
                        <Badge variant="outline">{c.count}</Badge>
                      </div>
                    ))}
                  </div>
                ) : <p className="text-sm text-muted-foreground">No data yet</p>}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── Cases Tab ── */}
        <TabsContent value="cases" className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap gap-3">
            <Input placeholder="Search cases..." className="w-64" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-40"><SelectValue placeholder="All Statuses" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-48"><SelectValue placeholder="All Types" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {CASE_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterPriority} onValueChange={setFilterPriority}>
              <SelectTrigger className="w-36"><SelectValue placeholder="All Priorities" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priorities</SelectItem>
                {PRIORITIES.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Case List */}
          {cases.length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center">
                <Fingerprint className="h-12 w-12 mx-auto text-muted-foreground opacity-30 mb-3" />
                <p className="text-muted-foreground">No investigations found. Create your first case.</p>
                <Button className="mt-4" onClick={() => setShowNewCase(true)}><Plus className="h-4 w-4 mr-2" /> New Investigation</Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {cases.map((c: any) => (
                <Card key={c.id} className="cursor-pointer hover:border-indigo-300 transition-colors" onClick={() => setSelectedCase(c)}>
                  <CardContent className="pt-4 pb-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs text-muted-foreground">{c.caseRef}</span>
                            {getStatusBadge(c.status)}
                            {c.priority && getPriorityBadge(c.priority)}
                          </div>
                          <p className="font-semibold mt-1">{c.title}</p>
                          <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1"><Scale className="h-3 w-3" /> {c.caseType}</span>
                            {c.clientName && <span className="flex items-center gap-1"><Building2 className="h-3 w-3" /> {c.clientName}</span>}
                            {c.subjectName && <span className="flex items-center gap-1"><User className="h-3 w-3" /> {c.subjectName}</span>}
                            {c.assignedInvestigator && <span className="flex items-center gap-1"><Eye className="h-3 w-3" /> {c.assignedInvestigator}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="text-right text-xs text-muted-foreground">
                        {c.severity && getSeverityBadge(c.severity)}
                        {c.dueDate && <p className="mt-1">Due: {c.dueDate}</p>}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ── Search Templates Tab ── */}
        <TabsContent value="searches" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Pre-built search templates for background investigations. Click a category to expand, then launch searches with subject details.
          </p>
          {templates.map((tmpl: any) => (
            <Card key={tmpl.id}>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between cursor-pointer" role="button" tabIndex={0} onClick={() => setExpandedSearch(expandedSearch === tmpl.id ? null : tmpl.id)}>
                  <div>
                    <p className="font-semibold text-sm">{tmpl.name}</p>
                    <p className="text-xs text-muted-foreground">{tmpl.description}</p>
                  </div>
                  {expandedSearch === tmpl.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </div>
                {expandedSearch === tmpl.id && (
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {tmpl.searches.map((s: any) => (
                      <a
                        key={s.label}
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 p-2 rounded-lg border hover:bg-accent transition-colors text-sm"
                      >
                        <ExternalLink className="h-3 w-3 text-indigo-500" />
                        {s.label}
                      </a>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        {/* ── Investigation Tools Tab ── */}
        <TabsContent value="tools" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2"><Brain className="h-4 w-4 text-purple-500" /> AI Investigation Planner</CardTitle>
                <CardDescription>Generate a structured investigation plan using AI</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label className="text-xs">Case Title</Label>
                  <Input id="plan-title" placeholder="e.g. Smith v. Jones — Asset Trace" />
                </div>
                <div>
                  <Label className="text-xs">Case Type</Label>
                  <Select>
                    <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                    <SelectContent>
                      {CASE_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Subject Name</Label>
                  <Input id="plan-subject" placeholder="Subject's full name" />
                </div>
                <div>
                  <Label className="text-xs">Jurisdiction</Label>
                  <Input id="plan-jurisdiction" placeholder="e.g. England & Wales, California" />
                </div>
                <div>
                  <Label className="text-xs">Case Description</Label>
                  <Textarea id="plan-desc" placeholder="Brief description of what needs investigating..." rows={3} />
                </div>
                <Button
                  className="w-full gap-2"
                  disabled={generatePlanMut.isPending}
                  onClick={() => {
                    const title = (document.getElementById("plan-title") as HTMLInputElement)?.value;
                    const subject = (document.getElementById("plan-subject") as HTMLInputElement)?.value;
                    const jurisdiction = (document.getElementById("plan-jurisdiction") as HTMLInputElement)?.value;
                    const desc = (document.getElementById("plan-desc") as HTMLTextAreaElement)?.value;
                    if (!title) { toast.error("Enter a case title"); return; }
                    generatePlanMut.mutate({ title, caseType: "Court Investigation", subjectName: subject, jurisdiction, caseDescription: desc });
                  }}
                >
                  <Brain className="h-4 w-4" /> {generatePlanMut.isPending ? "Generating..." : "Generate Investigation Plan"}
                </Button>
                {generatePlanMut.data?.investigationPlan && (
                  <div className="mt-3 p-3 rounded-lg bg-muted text-sm max-h-96 overflow-y-auto">
                    <Streamdown>{String(generatePlanMut.data.investigationPlan)}</Streamdown>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2"><FileText className="h-4 w-4 text-blue-500" /> AI Findings Generator</CardTitle>
                <CardDescription>Generate professional findings from investigation data</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label className="text-xs">Case Title</Label>
                  <Input id="findings-title" placeholder="Case title" />
                </div>
                <div>
                  <Label className="text-xs">Who is Involved</Label>
                  <Textarea id="findings-who" placeholder="Subject, witnesses, parties..." rows={2} />
                </div>
                <div>
                  <Label className="text-xs">What Happened</Label>
                  <Textarea id="findings-what" placeholder="Summary of events..." rows={2} />
                </div>
                <div>
                  <Label className="text-xs">Evidence Collected</Label>
                  <Textarea id="findings-evidence" placeholder="List evidence items..." rows={2} />
                </div>
                <Button
                  className="w-full gap-2"
                  disabled={generateFindingsMut.isPending}
                  onClick={() => {
                    const title = (document.getElementById("findings-title") as HTMLInputElement)?.value;
                    const who = (document.getElementById("findings-who") as HTMLTextAreaElement)?.value;
                    const what = (document.getElementById("findings-what") as HTMLTextAreaElement)?.value;
                    const evidence = (document.getElementById("findings-evidence") as HTMLTextAreaElement)?.value;
                    if (!title) { toast.error("Enter a case title"); return; }
                    generateFindingsMut.mutate({ title, caseType: "Court Investigation", whoInvolved: who, whatHappened: what, evidenceLog: evidence });
                  }}
                >
                  <FileText className="h-4 w-4" /> {generateFindingsMut.isPending ? "Generating..." : "Generate Findings Report"}
                </Button>
                {generateFindingsMut.data?.findings && (
                  <div className="mt-3 p-3 rounded-lg bg-muted text-sm max-h-96 overflow-y-auto">
                    <Streamdown>{String(generateFindingsMut.data.findings)}</Streamdown>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── Billing Tab ── */}
        <TabsContent value="billing" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">Total Billed</p>
                <p className="text-2xl font-bold text-green-600">${Number(stats?.totalBilled || 0).toLocaleString()}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">Total Hours</p>
                <p className="text-2xl font-bold">{Number(stats?.totalHours || 0).toFixed(1)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">Total Expenses</p>
                <p className="text-2xl font-bold text-orange-600">${Number(stats?.totalExpenses || 0).toLocaleString()}</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle className="text-sm">Unbilled Cases</CardTitle></CardHeader>
            <CardContent>
              {cases.filter((c: any) => c.billingStatus === "unbilled" && c.status === "delivered").length === 0 ? (
                <p className="text-sm text-muted-foreground">No unbilled delivered cases</p>
              ) : (
                <div className="space-y-2">
                  {cases.filter((c: any) => c.billingStatus === "unbilled" && c.status === "delivered").map((c: any) => (
                    <div key={c.id} className="flex items-center justify-between p-2 rounded border">
                      <div>
                        <p className="text-sm font-medium">{c.title}</p>
                        <p className="text-xs text-muted-foreground">{c.caseRef} · {c.clientName}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold">{c.hoursWorked}h × ${c.hourlyRate}</p>
                        <Button size="sm" variant="outline" className="mt-1" onClick={() => {
                          saveMut.mutate({ id: c.id, title: c.title, caseType: c.caseType, billingStatus: "invoiced", totalBilled: (c.hoursWorked || 0) * (c.hourlyRate || 0) + (c.expenses || 0) });
                        }}>Mark Invoiced</Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ── New Case Dialog ── */}
      <Dialog open={showNewCase} onOpenChange={setShowNewCase}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Fingerprint className="h-5 w-5" /> New Background Investigation</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <Label>Case Title *</Label>
              <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Smith — Insurance Fraud Investigation" />
            </div>
            <div>
              <Label>Case Type *</Label>
              <Select value={form.caseType} onValueChange={v => setForm(f => ({ ...f, caseType: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CASE_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Priority</Label>
              <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PRIORITIES.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Severity</Label>
              <Select value={form.severity} onValueChange={v => setForm(f => ({ ...f, severity: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{SEVERITIES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Client Name</Label>
              <Input value={form.clientName} onChange={e => setForm(f => ({ ...f, clientName: e.target.value }))} placeholder="Law firm or company name" />
            </div>
            <div>
              <Label>Client Type</Label>
              <Select value={form.clientType} onValueChange={v => setForm(f => ({ ...f, clientType: v }))}>
                <SelectTrigger><SelectValue placeholder="Select client type" /></SelectTrigger>
                <SelectContent>{CLIENT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Client Reference</Label>
              <Input value={form.clientRef} onChange={e => setForm(f => ({ ...f, clientRef: e.target.value }))} placeholder="Client's internal ref" />
            </div>
            <div>
              <Label>Client Email</Label>
              <Input value={form.clientEmail} onChange={e => setForm(f => ({ ...f, clientEmail: e.target.value }))} placeholder="client@lawfirm.com" />
            </div>
            <div className="md:col-span-2 border-t pt-3 mt-1">
              <p className="text-xs font-semibold text-muted-foreground mb-2">SUBJECT DETAILS</p>
            </div>
            <div>
              <Label>Subject Name</Label>
              <Input value={form.subjectName} onChange={e => setForm(f => ({ ...f, subjectName: e.target.value }))} placeholder="Full name" />
            </div>
            <div>
              <Label>Date of Birth</Label>
              <Input type="date" value={form.subjectDob} onChange={e => setForm(f => ({ ...f, subjectDob: e.target.value }))} />
            </div>
            <div className="md:col-span-2">
              <Label>Subject Address</Label>
              <Input value={form.subjectAddress} onChange={e => setForm(f => ({ ...f, subjectAddress: e.target.value }))} placeholder="Last known address" />
            </div>
            <div>
              <Label>Subject Employer</Label>
              <Input value={form.subjectEmployer} onChange={e => setForm(f => ({ ...f, subjectEmployer: e.target.value }))} placeholder="Current or last employer" />
            </div>
            <div>
              <Label>Jurisdiction</Label>
              <Input value={form.jurisdiction} onChange={e => setForm(f => ({ ...f, jurisdiction: e.target.value }))} placeholder="e.g. England & Wales" />
            </div>
            <div className="md:col-span-2 border-t pt-3 mt-1">
              <p className="text-xs font-semibold text-muted-foreground mb-2">CASE DETAILS</p>
            </div>
            <div>
              <Label>Court Name</Label>
              <Input value={form.courtName} onChange={e => setForm(f => ({ ...f, courtName: e.target.value }))} placeholder="If court case" />
            </div>
            <div>
              <Label>Court Case Number</Label>
              <Input value={form.courtCaseNumber} onChange={e => setForm(f => ({ ...f, courtCaseNumber: e.target.value }))} placeholder="Case number" />
            </div>
            <div>
              <Label>Insurance Policy #</Label>
              <Input value={form.insurancePolicyNumber} onChange={e => setForm(f => ({ ...f, insurancePolicyNumber: e.target.value }))} placeholder="If insurance case" />
            </div>
            <div>
              <Label>Claim Amount</Label>
              <Input value={form.claimAmount} onChange={e => setForm(f => ({ ...f, claimAmount: e.target.value }))} placeholder="e.g. £50,000" />
            </div>
            <div className="md:col-span-2">
              <Label>Case Description</Label>
              <Textarea value={form.caseDescription} onChange={e => setForm(f => ({ ...f, caseDescription: e.target.value }))} placeholder="Describe what needs investigating..." rows={3} />
            </div>
            <div>
              <Label>Assigned Investigator</Label>
              <Input value={form.assignedInvestigator} onChange={e => setForm(f => ({ ...f, assignedInvestigator: e.target.value }))} placeholder="PI name" />
            </div>
            <div>
              <Label>Due Date</Label>
              <Input type="date" value={form.dueDate} onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))} />
            </div>
            <div className="flex items-center gap-2 md:col-span-2">
              <input type="checkbox" id="gdpr" checked={form.gdprApplicable} onChange={e => setForm(f => ({ ...f, gdprApplicable: e.target.checked }))} />
              <Label htmlFor="gdpr" className="text-sm">GDPR applicable — subject data requires retention flagging</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewCase(false)}>Cancel</Button>
            <Button disabled={saveMut.isPending || !form.title} onClick={() => saveMut.mutate(form)}>
              {saveMut.isPending ? "Creating..." : "Create Investigation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Case Detail Dialog ── */}
      <Dialog open={!!selectedCase} onOpenChange={open => { if (!open) setSelectedCase(null); }}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          {detail ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Fingerprint className="h-5 w-5" />
                  {detail.caseRef} — {detail.title}
                </DialogTitle>
              </DialogHeader>
              <div className="flex flex-wrap gap-2 mb-4">
                {getStatusBadge(detail.status)}
                {detail.severity && getSeverityBadge(detail.severity)}
                {detail.priority && getPriorityBadge(detail.priority)}
                <Badge variant="outline">{detail.caseType}</Badge>
              </div>

              <Tabs defaultValue="overview">
                <TabsList className="grid w-full grid-cols-5">
                  <TabsTrigger value="overview">Overview</TabsTrigger>
                  <TabsTrigger value="subject">Subject</TabsTrigger>
                  <TabsTrigger value="investigation">5 W's</TabsTrigger>
                  <TabsTrigger value="evidence">Evidence</TabsTrigger>
                  <TabsTrigger value="billing">Billing</TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="space-y-4 mt-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div><span className="text-muted-foreground">Client:</span> <strong>{detail.clientName || "—"}</strong></div>
                    <div><span className="text-muted-foreground">Client Type:</span> <strong>{detail.clientType || "—"}</strong></div>
                    <div><span className="text-muted-foreground">Client Ref:</span> <strong>{detail.clientRef || "—"}</strong></div>
                    <div><span className="text-muted-foreground">Jurisdiction:</span> <strong>{detail.jurisdiction || "—"}</strong></div>
                    <div><span className="text-muted-foreground">Court:</span> <strong>{detail.courtName || "—"}</strong></div>
                    <div><span className="text-muted-foreground">Court Case #:</span> <strong>{detail.courtCaseNumber || "—"}</strong></div>
                    <div><span className="text-muted-foreground">Insurance Policy:</span> <strong>{detail.insurancePolicyNumber || "—"}</strong></div>
                    <div><span className="text-muted-foreground">Claim Amount:</span> <strong>{detail.claimAmount || "—"}</strong></div>
                    <div><span className="text-muted-foreground">Assigned:</span> <strong>{detail.assignedInvestigator || "—"}</strong></div>
                    <div><span className="text-muted-foreground">Due:</span> <strong>{detail.dueDate || "—"}</strong></div>
                    <div><span className="text-muted-foreground">GDPR:</span> <strong>{detail.gdprApplicable ? "Yes" : "No"}</strong></div>
                  </div>
                  {detail.caseDescription && (
                    <div>
                      <Label className="text-xs text-muted-foreground">Case Description</Label>
                      <p className="text-sm mt-1 whitespace-pre-wrap">{detail.caseDescription}</p>
                    </div>
                  )}
                  <div className="flex gap-2 pt-2">
                    <Select value={detail.status} onValueChange={v => saveMut.mutate({ id: detail.id, title: detail.title, caseType: detail.caseType, status: v as any })}>
                      <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                      <SelectContent>{STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
                    </Select>
                    <GuardrailConfirmDialog
                      actionLabel="Delete background investigation"
                      actionDescription="delete case investigation"
                      onConfirm={() => deleteMut.mutate({ id: detail.id })}
                    >
                      <Button variant="destructive" size="sm">
                        <Trash2 className="h-4 w-4 mr-1" /> Delete
                      </Button>
                    </GuardrailConfirmDialog>
                  </div>
                </TabsContent>

                <TabsContent value="subject" className="space-y-3 mt-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div><span className="text-muted-foreground">Name:</span> <strong>{detail.subjectName || "—"}</strong></div>
                    <div><span className="text-muted-foreground">DOB:</span> <strong>{detail.subjectDob || "—"}</strong></div>
                    <div className="col-span-2"><span className="text-muted-foreground">Address:</span> <strong>{detail.subjectAddress || "—"}</strong></div>
                    <div><span className="text-muted-foreground">Phone:</span> <strong>{detail.subjectPhone || "—"}</strong></div>
                    <div><span className="text-muted-foreground">Employer:</span> <strong>{detail.subjectEmployer || "—"}</strong></div>
                  </div>
                  {detail.subjectNotes && (
                    <div>
                      <Label className="text-xs text-muted-foreground">Subject Notes</Label>
                      <p className="text-sm mt-1 whitespace-pre-wrap">{detail.subjectNotes}</p>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="investigation" className="space-y-3 mt-4">
                  {["whoInvolved", "whatHappened", "whenOccurred", "whereOccurred", "whyMotivation"].map(field => (
                    <div key={field}>
                      <Label className="text-xs text-muted-foreground capitalize">{field.replace(/([A-Z])/g, " $1")}</Label>
                      <Textarea
                        className="mt-1"
                        rows={2}
                        defaultValue={(detail as any)[field] || ""}
                        onBlur={e => {
                          if (e.target.value !== ((detail as any)[field] || "")) {
                            saveMut.mutate({ id: detail.id, title: detail.title, caseType: detail.caseType, [field]: e.target.value });
                          }
                        }}
                      />
                    </div>
                  ))}
                </TabsContent>

                <TabsContent value="evidence" className="space-y-3 mt-4">
                  {["searchesCompleted", "evidenceLog", "interviewNotes", "surveillanceLog", "findings", "conclusion", "recommendations"].map(field => (
                    <div key={field}>
                      <Label className="text-xs text-muted-foreground capitalize">{field.replace(/([A-Z])/g, " $1")}</Label>
                      <Textarea
                        className="mt-1"
                        rows={3}
                        defaultValue={(detail as any)[field] || ""}
                        onBlur={e => {
                          if (e.target.value !== ((detail as any)[field] || "")) {
                            saveMut.mutate({ id: detail.id, title: detail.title, caseType: detail.caseType, [field]: e.target.value });
                          }
                        }}
                      />
                    </div>
                  ))}
                  <div className="flex gap-2 pt-2">
                    <Button variant="outline" className="gap-1" disabled={generatePlanMut.isPending}
                      onClick={() => generatePlanMut.mutate({ title: detail.title, caseType: detail.caseType, subjectName: detail.subjectName, jurisdiction: detail.jurisdiction, caseDescription: detail.caseDescription })}>
                      <Brain className="h-4 w-4" /> AI Plan
                    </Button>
                    <Button variant="outline" className="gap-1" disabled={generateFindingsMut.isPending}
                      onClick={() => generateFindingsMut.mutate({ title: detail.title, caseType: detail.caseType, whoInvolved: detail.whoInvolved, whatHappened: detail.whatHappened, whereOccurred: detail.whereOccurred, evidenceLog: detail.evidenceLog, interviewNotes: detail.interviewNotes, searchesCompleted: detail.searchesCompleted, surveillanceLog: detail.surveillanceLog })}>
                      <FileText className="h-4 w-4" /> AI Findings
                    </Button>
                  </div>
                  {generatePlanMut.data?.investigationPlan && (
                    <div className="p-3 rounded-lg bg-muted text-sm max-h-64 overflow-y-auto">
                      <p className="text-xs font-semibold mb-2 text-purple-600">AI Investigation Plan</p>
                      <Streamdown>{String(generatePlanMut.data.investigationPlan)}</Streamdown>
                    </div>
                  )}
                  {generateFindingsMut.data?.findings && (
                    <div className="p-3 rounded-lg bg-muted text-sm max-h-64 overflow-y-auto">
                      <p className="text-xs font-semibold mb-2 text-blue-600">AI Findings Report</p>
                      <Streamdown>{String(generateFindingsMut.data.findings)}</Streamdown>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="billing" className="space-y-3 mt-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-xs">Hours Worked</Label>
                      <Input type="number" step="0.5" defaultValue={detail.hoursWorked || 0}
                        onBlur={e => saveMut.mutate({ id: detail.id, title: detail.title, caseType: detail.caseType, hoursWorked: parseFloat(e.target.value) || 0 })} />
                    </div>
                    <div>
                      <Label className="text-xs">Hourly Rate ($)</Label>
                      <Input type="number" step="5" defaultValue={detail.hourlyRate || 0}
                        onBlur={e => saveMut.mutate({ id: detail.id, title: detail.title, caseType: detail.caseType, hourlyRate: parseFloat(e.target.value) || 0 })} />
                    </div>
                    <div>
                      <Label className="text-xs">Expenses ($)</Label>
                      <Input type="number" step="1" defaultValue={detail.expenses || 0}
                        onBlur={e => saveMut.mutate({ id: detail.id, title: detail.title, caseType: detail.caseType, expenses: parseFloat(e.target.value) || 0 })} />
                    </div>
                    <div>
                      <Label className="text-xs">Total Billed ($)</Label>
                      <p className="text-lg font-bold mt-1">${((detail.hoursWorked || 0) * (detail.hourlyRate || 0) + (detail.expenses || 0)).toFixed(2)}</p>
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs">Billing Status</Label>
                    <Select value={detail.billingStatus || "unbilled"} onValueChange={v => saveMut.mutate({ id: detail.id, title: detail.title, caseType: detail.caseType, billingStatus: v as any, totalBilled: (detail.hoursWorked || 0) * (detail.hourlyRate || 0) + (detail.expenses || 0) })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unbilled">Unbilled</SelectItem>
                        <SelectItem value="invoiced">Invoiced</SelectItem>
                        <SelectItem value="paid">Paid</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </TabsContent>
              </Tabs>
            </>
          ) : (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
    </PageLoadingState>
  );
}
