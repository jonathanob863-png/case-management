import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Streamdown } from "streamdown";
import {
  Package, Truck, AlertTriangle, MapPin, DollarSign, Search,
  Plus, FileText, Brain, Shield, ExternalLink, ChevronDown, ChevronUp,
  BarChart3, Globe, Clock, CheckCircle2, XCircle, Scale
} from "lucide-react";
import { useRegions } from "@/hooks/useRegions";
import { STALE_STANDARD } from "../lib/queryConfig";

const INCIDENT_TYPES = [
  "Cargo Theft", "Warehouse Theft", "Freight Fraud",
  "Supply Chain Disruption", "Counterfeit Goods",
  "Diversion / Misrouting", "Internal Theft",
  "Organised Crime", "Hijacking", "Pilferage", "Other"
];

const STATUSES = [
  { value: "reported", label: "Reported", color: "bg-blue-100 text-blue-800" },
  { value: "initial_assessment", label: "Initial Assessment", color: "bg-yellow-100 text-yellow-800" },
  { value: "active_investigation", label: "Active Investigation", color: "bg-orange-100 text-orange-800" },
  { value: "recovery_in_progress", label: "Recovery In Progress", color: "bg-purple-100 text-purple-800" },
  { value: "evidence_review", label: "Evidence Review", color: "bg-indigo-100 text-indigo-800" },
  { value: "closed", label: "Closed", color: "bg-green-100 text-green-800" },
  { value: "referred_to_law_enforcement", label: "Referred to LE", color: "bg-red-100 text-red-800" },
];

const SEVERITIES = ["Low", "Medium", "High", "Critical"];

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

export default function SupplyChainInvestigations() {
  const { user } = useAuth();
  const { regions: REGIONS } = useRegions();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterRegion, setFilterRegion] = useState("");
  const [filterType, setFilterType] = useState("");
  const [showNewCase, setShowNewCase] = useState(false);
  const [selectedCase, setSelectedCase] = useState<any>(null);
  const [expandedSearch, setExpandedSearch] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // ── Queries ──
  const listQuery = trpc.supplyChain.list.useQuery({
    status: filterStatus || undefined,
    region: filterRegion || undefined,
    incidentType: filterType || undefined,
  });
  const statsQuery = trpc.supplyChain.getStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const templatesQuery = trpc.supplyChain.getSearchTemplates.useQuery(undefined, { staleTime: STALE_STANDARD });

  // ── Mutations ──
  const saveMut = trpc.supplyChain.save.useMutation({
    onSuccess: () => { listQuery.refetch(); statsQuery.refetch(); toast.success("Case saved"); setShowNewCase(false); },
    onError: (e) => toast.error(e.message),
  });
  const deleteMut = trpc.supplyChain.delete.useMutation({
    onSuccess: () => { listQuery.refetch(); statsQuery.refetch(); toast.success("Case deleted"); setSelectedCase(null); },
  });
  const generatePlanMut = trpc.supplyChain.generatePlan.useMutation({
    onSuccess: (data) => toast.success("Investigation plan generated"),
    onError: (e) => toast.error(e.message),
  });
  const generateFindingsMut = trpc.supplyChain.generateFindings.useMutation({
    onSuccess: (data) => toast.success("Findings generated"),
    onError: (e) => toast.error(e.message),
  });

  const cases = listQuery.data || [];
  const stats = statsQuery.data;
  const templates = templatesQuery.data || [];

  // ── New Case Form State ──
  const [form, setForm] = useState({
    title: "", incidentType: "Cargo Theft" as any, severity: "Medium" as any,
    region: "" as any, incidentDate: "", incidentLocation: "",
    routeOrigin: "", routeDestination: "", carrierName: "",
    goodsDescription: "", estimatedValue: "", assignedAnalyst: "",
  });

  return (
    <div className="space-y-6 p-1">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Package className="h-6 w-6 text-orange-600" />
            Supply Chain & Cargo Theft Investigations
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage cargo theft, freight fraud, and supply chain security investigations
          </p>
        </div>
        <Button onClick={() => setShowNewCase(true)} className="gap-2">
          <Plus className="h-4 w-4" /> New Investigation
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2 md:grid-cols-4">
          <TabsTrigger value="dashboard" className="gap-1"><BarChart3 className="h-3 w-3" /> Dashboard</TabsTrigger>
          <TabsTrigger value="cases" className="gap-1"><FileText className="h-3 w-3" /> Cases</TabsTrigger>
          <TabsTrigger value="searches" className="gap-1"><Search className="h-3 w-3" /> Search Templates</TabsTrigger>
          <TabsTrigger value="tools" className="gap-1"><Shield className="h-3 w-3" /> Investigation Tools</TabsTrigger>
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
                  <Package className="h-8 w-8 text-orange-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Active</p>
                    <p className="text-3xl font-bold text-orange-600">{stats?.active || 0}</p>
                  </div>
                  <AlertTriangle className="h-8 w-8 text-orange-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Est. Losses</p>
                    <p className="text-3xl font-bold text-red-600">
                      ${Number(stats?.totalEstimatedLoss || 0).toLocaleString()}
                    </p>
                  </div>
                  <DollarSign className="h-8 w-8 text-red-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Recovered</p>
                    <p className="text-3xl font-bold text-green-600">
                      ${Number(stats?.totalRecovered || 0).toLocaleString()}
                    </p>
                  </div>
                  <CheckCircle2 className="h-8 w-8 text-green-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Regional & Type Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader><CardTitle className="text-base">By Region</CardTitle></CardHeader>
              <CardContent>
                {stats?.byRegion?.length ? (
                  <div className="space-y-3">
                    {stats.byRegion.map((r: any) => (
                      <div key={r.region} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Globe className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">{r.region || "Unknown"}</span>
                        </div>
                        <div className="text-right">
                          <span className="font-mono">{r.count} cases</span>
                          <span className="text-xs text-muted-foreground ml-2">
                            (${Number(r.totalLoss || 0).toLocaleString()} loss)
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : <p className="text-sm text-muted-foreground">No data yet</p>}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">By Incident Type</CardTitle></CardHeader>
              <CardContent>
                {stats?.byType?.length ? (
                  <div className="space-y-3">
                    {stats.byType.map((t: any) => (
                      <div key={t.incidentType} className="flex items-center justify-between">
                        <span className="text-sm">{t.incidentType}</span>
                        <Badge variant="outline">{t.count}</Badge>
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
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[180px]"><SelectValue placeholder="All Statuses" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all_statuses">All Statuses</SelectItem>
                {STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterRegion} onValueChange={setFilterRegion}>
              <SelectTrigger className="w-[140px]"><SelectValue placeholder="All Regions" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all_regions">All Regions</SelectItem>
                {REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-[200px]"><SelectValue placeholder="All Types" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all_types">All Types</SelectItem>
                {INCIDENT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Cases Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="p-3 font-medium">Case Ref</th>
                  <th className="p-3 font-medium">Title</th>
                  <th className="p-3 font-medium">Type</th>
                  <th className="p-3 font-medium">Severity</th>
                  <th className="p-3 font-medium">Region</th>
                  <th className="p-3 font-medium">Status</th>
                  <th className="p-3 font-medium">Est. Value</th>
                  <th className="p-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {cases.length === 0 && (
                  <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">
                    No investigations found. Click "New Investigation" to create one.
                  </td></tr>
                )}
                {cases.map((c: any) => (
                  <tr key={c.id} className="border-b hover:bg-muted/50 cursor-pointer" onClick={() => setSelectedCase(c)}>
                    <td className="p-3 font-mono text-xs">{c.caseRef}</td>
                    <td className="p-3 font-medium max-w-[200px] truncate">{c.title}</td>
                    <td className="p-3 text-xs">{c.incidentType}</td>
                    <td className="p-3">{getSeverityBadge(c.severity || "Medium")}</td>
                    <td className="p-3"><Badge variant="outline">{c.region}</Badge></td>
                    <td className="p-3">{getStatusBadge(c.status)}</td>
                    <td className="p-3 font-mono">{c.estimatedValue ? `$${Number(c.estimatedValue).toLocaleString()}` : "—"}</td>
                    <td className="p-3">
                      <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setSelectedCase(c); }}>
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* ── Search Templates Tab ── */}
        <TabsContent value="searches" className="space-y-4">
          <div className="flex items-center gap-3 mb-4">
            <Search className="h-5 w-5 text-muted-foreground" />
            <Input
              placeholder="Enter search term (company name, tracking number, location...)"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="max-w-md"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {templates.map((tpl: any) => (
              <Card key={tpl.id} className="cursor-pointer" onClick={() => setExpandedSearch(expandedSearch === tpl.id ? null : tpl.id)}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{tpl.name}</CardTitle>
                    {expandedSearch === tpl.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </div>
                  <CardDescription>{tpl.description}</CardDescription>
                </CardHeader>
                {expandedSearch === tpl.id && (
                  <CardContent className="pt-0">
                    <div className="space-y-2">
                      {tpl.searches.map((s: any, i: number) => (
                        <Button
                          key={i}
                          variant="outline"
                          size="sm"
                          className="w-full justify-between"
                          onClick={(e) => {
                            e.stopPropagation();
                            const q = searchQuery || "example";
                            window.open(s.url + encodeURIComponent(q), "_blank");
                          }}
                        >
                          <span>{s.label}</span>
                          <ExternalLink className="h-3 w-3" />
                        </Button>
                      ))}
                    </div>
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* ── Investigation Tools Tab ── */}
        <TabsContent value="tools" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Brain className="h-5 w-5 text-purple-600" /> AI Investigation Planner
                </CardTitle>
                <CardDescription>Generate a structured investigation plan using AI</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">
                  Open a case and click "Generate Investigation Plan" to get AI-powered step-by-step guidance
                  covering evidence collection, interviews, OSINT research, and recovery actions.
                </p>
                <Badge variant="outline">Requires active case</Badge>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Scale className="h-5 w-5 text-blue-600" /> Chain of Custody Tracker
                </CardTitle>
                <CardDescription>Document evidence handling and custody transfers</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">
                  Each case includes a chain of custody log for tracking evidence from collection through
                  to court submission. Timestamped entries with handler identification.
                </p>
                <Badge variant="outline">Built into case detail</Badge>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Truck className="h-5 w-5 text-orange-600" /> Route Analysis
                </CardTitle>
                <CardDescription>Map and analyse shipment routes for vulnerability assessment</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">
                  Document origin, destination, and carrier details. Cross-reference with known theft
                  hotspots and high-risk corridors using the search templates.
                </p>
                <Badge variant="outline">Search Templates tab</Badge>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-green-600" /> FMCSA Carrier Verification
                </CardTitle>
                <CardDescription>Verify carrier authority and insurance status</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">
                  Use the Carrier Due Diligence search template to verify MC/DOT numbers,
                  operating authority, and insurance coverage through FMCSA SAFER.
                </p>
                <Badge variant="outline">Search Templates tab</Badge>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-red-600" /> Loss & Recovery Tracking
                </CardTitle>
                <CardDescription>Track estimated losses, actual losses, and recovered values</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">
                  Each case tracks estimated value, actual loss, recovered value, and insurance claims.
                  Dashboard aggregates across all cases by region and type.
                </p>
                <Badge variant="outline">Dashboard tab</Badge>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-5 w-5 text-indigo-600" /> AI Findings Generator
                </CardTitle>
                <CardDescription>Generate professional investigation findings from case data</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">
                  After documenting the 5 W's and evidence, generate executive-ready findings with
                  root cause analysis, loss assessment, and prevention recommendations.
                </p>
                <Badge variant="outline">Requires active case</Badge>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* ── New Case Dialog ── */}
      <Dialog open={showNewCase} onOpenChange={setShowNewCase}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Supply Chain Investigation</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <Label>Title</Label>
              <Input value={form.title} onChange={e => setForm({...form, title: e.target.value})} placeholder="e.g., Cargo theft on I-95 corridor — electronics shipment" />
            </div>
            <div>
              <Label>Incident Type</Label>
              <Select value={form.incidentType} onValueChange={v => setForm({...form, incidentType: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{INCIDENT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Severity</Label>
              <Select value={form.severity} onValueChange={v => setForm({...form, severity: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{SEVERITIES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Region</Label>
              <Select value={form.region} onValueChange={v => setForm({...form, region: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Incident Date</Label>
              <Input type="date" value={form.incidentDate} onChange={e => setForm({...form, incidentDate: e.target.value})} />
            </div>
            <div className="md:col-span-2">
              <Label>Incident Location</Label>
              <Input value={form.incidentLocation} onChange={e => setForm({...form, incidentLocation: e.target.value})} placeholder="Address or GPS coordinates" />
            </div>
            <div>
              <Label>Route Origin</Label>
              <Input value={form.routeOrigin} onChange={e => setForm({...form, routeOrigin: e.target.value})} placeholder="Shipping origin" />
            </div>
            <div>
              <Label>Route Destination</Label>
              <Input value={form.routeDestination} onChange={e => setForm({...form, routeDestination: e.target.value})} placeholder="Shipping destination" />
            </div>
            <div>
              <Label>Carrier Name</Label>
              <Input value={form.carrierName} onChange={e => setForm({...form, carrierName: e.target.value})} placeholder="Carrier / freight broker" />
            </div>
            <div>
              <Label>Estimated Value ($)</Label>
              <Input type="number" value={form.estimatedValue} onChange={e => setForm({...form, estimatedValue: e.target.value})} placeholder="0.00" />
            </div>
            <div className="md:col-span-2">
              <Label>Goods Description</Label>
              <Textarea value={form.goodsDescription} onChange={e => setForm({...form, goodsDescription: e.target.value})} placeholder="Description of goods, quantities, and packaging" rows={3} />
            </div>
            <div>
              <Label>Assigned Analyst</Label>
              <Input value={form.assignedAnalyst} onChange={e => setForm({...form, assignedAnalyst: e.target.value})} placeholder="Analyst name" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewCase(false)}>Cancel</Button>
            <Button
              onClick={() => saveMut.mutate(form)}
              disabled={!form.title || saveMut.isPending}
            >
              {saveMut.isPending ? "Creating..." : "Create Investigation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Case Detail Dialog ── */}
      <Dialog open={!!selectedCase} onOpenChange={(open) => { if (!open) setSelectedCase(null); }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          {selectedCase && <CaseDetail
            caseData={selectedCase}
            onSave={(data: any) => saveMut.mutate({ ...data, id: selectedCase.id })}
            onDelete={() => deleteMut.mutate({ id: selectedCase.id })}
            onGeneratePlan={() => generatePlanMut.mutate({
              title: selectedCase.title,
              incidentType: selectedCase.incidentType,
              goodsDescription: selectedCase.goodsDescription,
              incidentLocation: selectedCase.incidentLocation,
              routeOrigin: selectedCase.routeOrigin,
              routeDestination: selectedCase.routeDestination,
              whatHappened: selectedCase.whatHappened,
            })}
            onGenerateFindings={() => generateFindingsMut.mutate({
              title: selectedCase.title,
              incidentType: selectedCase.incidentType,
              whoInvolved: selectedCase.whoInvolved,
              whatHappened: selectedCase.whatHappened,
              whereOccurred: selectedCase.whereOccurred,
              evidenceLog: selectedCase.evidenceLog,
              interviewNotes: selectedCase.interviewNotes,
            })}
            planResult={generatePlanMut.data?.investigationPlan}
            findingsResult={generateFindingsMut.data?.findings}
            isPlanLoading={generatePlanMut.isPending}
            isFindingsLoading={generateFindingsMut.isPending}
            isSaving={saveMut.isPending}
          />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ── Case Detail Component ── */
function CaseDetail({
  caseData, onSave, onDelete, onGeneratePlan, onGenerateFindings,
  planResult, findingsResult, isPlanLoading, isFindingsLoading, isSaving
}: any) {
  const [tab, setTab] = useState("overview");
  const [editData, setEditData] = useState({ ...caseData });

  const handleFieldChange = (field: string, value: string) => {
    setEditData((prev: any) => ({ ...prev, [field]: value }));
  };

  return (
    <div>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Package className="h-5 w-5 text-orange-600" />
          {caseData.caseRef} — {caseData.title}
        </DialogTitle>
        <div className="flex gap-2 mt-2">
          {getStatusBadge(caseData.status)}
          {getSeverityBadge(caseData.severity || "Medium")}
          <Badge variant="outline">{caseData.region}</Badge>
        </div>
      </DialogHeader>

      <Tabs value={tab} onValueChange={setTab} className="mt-4">
        <TabsList className="grid w-full grid-cols-2 md:grid-cols-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="5ws">5 W's</TabsTrigger>
          <TabsTrigger value="evidence">Evidence</TabsTrigger>
          <TabsTrigger value="findings">Findings</TabsTrigger>
          <TabsTrigger value="ai">AI Tools</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Status</Label>
              <Select value={editData.status} onValueChange={v => handleFieldChange("status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Severity</Label>
              <Select value={editData.severity || "Medium"} onValueChange={v => handleFieldChange("severity", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{SEVERITIES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Incident Date</Label>
              <Input type="date" value={editData.incidentDate || ""} onChange={e => handleFieldChange("incidentDate", e.target.value)} />
            </div>
            <div>
              <Label>Incident Location</Label>
              <Input value={editData.incidentLocation || ""} onChange={e => handleFieldChange("incidentLocation", e.target.value)} />
            </div>
            <div>
              <Label>Route Origin</Label>
              <Input value={editData.routeOrigin || ""} onChange={e => handleFieldChange("routeOrigin", e.target.value)} />
            </div>
            <div>
              <Label>Route Destination</Label>
              <Input value={editData.routeDestination || ""} onChange={e => handleFieldChange("routeDestination", e.target.value)} />
            </div>
            <div>
              <Label>Carrier Name</Label>
              <Input value={editData.carrierName || ""} onChange={e => handleFieldChange("carrierName", e.target.value)} />
            </div>
            <div>
              <Label>Tracking Numbers</Label>
              <Input value={editData.trackingNumbers || ""} onChange={e => handleFieldChange("trackingNumbers", e.target.value)} />
            </div>
            <div>
              <Label>Estimated Value ($)</Label>
              <Input type="number" value={editData.estimatedValue || ""} onChange={e => handleFieldChange("estimatedValue", e.target.value)} />
            </div>
            <div>
              <Label>Actual Loss ($)</Label>
              <Input type="number" value={editData.actualLoss || ""} onChange={e => handleFieldChange("actualLoss", e.target.value)} />
            </div>
            <div>
              <Label>Recovered Value ($)</Label>
              <Input type="number" value={editData.recoveredValue || ""} onChange={e => handleFieldChange("recoveredValue", e.target.value)} />
            </div>
            <div>
              <Label>Insurance Claim ($)</Label>
              <Input type="number" value={editData.insuranceClaim || ""} onChange={e => handleFieldChange("insuranceClaim", e.target.value)} />
            </div>
            <div>
              <Label>Law Enforcement Ref</Label>
              <Input value={editData.lawEnforcementRef || ""} onChange={e => handleFieldChange("lawEnforcementRef", e.target.value)} />
            </div>
            <div>
              <Label>Police Report Number</Label>
              <Input value={editData.policeReportNumber || ""} onChange={e => handleFieldChange("policeReportNumber", e.target.value)} />
            </div>
            <div className="md:col-span-2">
              <Label>Goods Description</Label>
              <Textarea value={editData.goodsDescription || ""} onChange={e => handleFieldChange("goodsDescription", e.target.value)} rows={3} />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="5ws" className="space-y-4 mt-4">
          <div className="space-y-4">
            <div>
              <Label className="text-base font-semibold">Who — Persons Involved</Label>
              <Textarea value={editData.whoInvolved || ""} onChange={e => handleFieldChange("whoInvolved", e.target.value)} rows={4} placeholder="Suspects, witnesses, drivers, warehouse staff, security personnel..." />
            </div>
            <div>
              <Label className="text-base font-semibold">What — What Happened</Label>
              <Textarea value={editData.whatHappened || ""} onChange={e => handleFieldChange("whatHappened", e.target.value)} rows={4} placeholder="Detailed description of the incident, modus operandi, sequence of events..." />
            </div>
            <div>
              <Label className="text-base font-semibold">When — Timeline</Label>
              <Textarea value={editData.whenOccurred || ""} onChange={e => handleFieldChange("whenOccurred", e.target.value)} rows={4} placeholder="Timeline of events: when goods were loaded, last known location, when theft was discovered..." />
            </div>
            <div>
              <Label className="text-base font-semibold">Where — Location Details</Label>
              <Textarea value={editData.whereOccurred || ""} onChange={e => handleFieldChange("whereOccurred", e.target.value)} rows={4} placeholder="Specific locations: loading dock, rest stop, warehouse, route segment..." />
            </div>
            <div>
              <Label className="text-base font-semibold">Why — Motivation / Root Cause</Label>
              <Textarea value={editData.whyMotivation || ""} onChange={e => handleFieldChange("whyMotivation", e.target.value)} rows={4} placeholder="Suspected motivation, security gaps, insider knowledge, opportunity factors..." />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="evidence" className="space-y-4 mt-4">
          <div className="space-y-4">
            <div>
              <Label className="text-base font-semibold">Evidence Log</Label>
              <Textarea value={editData.evidenceLog || ""} onChange={e => handleFieldChange("evidenceLog", e.target.value)} rows={5} placeholder="List all evidence collected: CCTV footage, GPS data, photos, documents, physical evidence..." />
            </div>
            <div>
              <Label className="text-base font-semibold">Chain of Custody</Label>
              <Textarea value={editData.chainOfCustody || ""} onChange={e => handleFieldChange("chainOfCustody", e.target.value)} rows={5} placeholder="Document evidence transfers: who collected, when, where stored, who accessed..." />
            </div>
            <div>
              <Label className="text-base font-semibold">Interview Notes</Label>
              <Textarea value={editData.interviewNotes || ""} onChange={e => handleFieldChange("interviewNotes", e.target.value)} rows={5} placeholder="Notes from witness and suspect interviews..." />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="findings" className="space-y-4 mt-4">
          <div className="space-y-4">
            <div>
              <Label className="text-base font-semibold">Findings</Label>
              <Textarea value={editData.findings || ""} onChange={e => handleFieldChange("findings", e.target.value)} rows={5} placeholder="Key findings from the investigation..." />
            </div>
            <div>
              <Label className="text-base font-semibold">Conclusion</Label>
              <Textarea value={editData.conclusion || ""} onChange={e => handleFieldChange("conclusion", e.target.value)} rows={4} placeholder="Investigation conclusion and determination..." />
            </div>
            <div>
              <Label className="text-base font-semibold">Recommendations</Label>
              <Textarea value={editData.recommendations || ""} onChange={e => handleFieldChange("recommendations", e.target.value)} rows={4} placeholder="Preventive measures, security improvements, policy changes..." />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="ai" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Brain className="h-5 w-5 text-purple-600" /> Generate Investigation Plan
                </CardTitle>
                <CardDescription>AI-powered structured investigation plan based on case details</CardDescription>
              </CardHeader>
              <CardContent>
                <Button onClick={onGeneratePlan} disabled={isPlanLoading} className="w-full">
                  {isPlanLoading ? "Generating..." : "Generate Plan"}
                </Button>
                {planResult && (
                  <div className="mt-4 p-4 bg-muted rounded-lg text-sm max-h-[300px] overflow-y-auto">
                    <Streamdown>{planResult}</Streamdown>
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-5 w-5 text-indigo-600" /> Generate Findings Report
                </CardTitle>
                <CardDescription>AI-generated findings, root cause analysis, and recommendations</CardDescription>
              </CardHeader>
              <CardContent>
                <Button onClick={onGenerateFindings} disabled={isFindingsLoading} className="w-full">
                  {isFindingsLoading ? "Generating..." : "Generate Findings"}
                </Button>
                {findingsResult && (
                  <div className="mt-4 p-4 bg-muted rounded-lg text-sm max-h-[300px] overflow-y-auto">
                    <Streamdown>{findingsResult}</Streamdown>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <div className="flex justify-between mt-6 pt-4 border-t">
        <Button variant="destructive" size="sm" onClick={onDelete}>Delete Case</Button>
        <Button onClick={() => onSave(editData)} disabled={isSaving}>
          {isSaving ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </div>
  );
}
