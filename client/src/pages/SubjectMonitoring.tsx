import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Eye, Plus, Search, TrendingUp, TrendingDown, Minus,
  FileText, Clock, AlertTriangle, Shield, RefreshCw, Trash2
} from "lucide-react";
import { PageLoadingState } from "@/components/PageLoadingState";
import { STALE_STANDARD } from "../lib/queryConfig";

const SENTIMENT_COLORS: Record<string, string> = {
  positive: "bg-green-500/20 text-green-400 border-green-500/30",
  negative: "bg-red-500/20 text-red-400 border-red-500/30",
  neutral: "bg-muted/20 text-muted-foreground border-border/30",
  unknown: "bg-muted/20 text-muted-foreground border-border/30",
};

const SENTIMENT_ICONS: Record<string, React.ReactNode> = {
  positive: <TrendingUp size={14} className="text-green-400" />,
  negative: <TrendingDown size={14} className="text-red-400" />,
  neutral: <Minus size={14} className="text-muted-foreground" />,
  unknown: <Minus size={14} className="text-muted-foreground" />,
};

// ── Create Profile Dialog ─────────────────────────────────────────────────────

function CreateProfileDialog({ onSuccess }: { onSuccess: () => void }) {
  const [open, setOpen] = useState(false);
  const [subjectName, setSubjectName] = useState("");
  const [subjectType, setSubjectType] = useState<"person" | "organisation" | "vessel" | "domain" | "other">("person");
  const [schedule, setSchedule] = useState<"daily" | "weekly" | "fortnightly" | "monthly">("weekly");
  const [sentimentThreshold, setSentimentThreshold] = useState<"all" | "negative_only" | "high_risk_only">("all");
  const [queries, setQueries] = useState([{ query: "", label: "Primary", active: true }]);
  const [notes, setNotes] = useState("");
  const [gdprAcknowledged, setGdprAcknowledged] = useState(false);
  const [gdprRegion, setGdprRegion] = useState("EU/EEA");
  const [gdprLawfulBasis, setGdprLawfulBasis] = useState("");

  const createMutation = trpc.subjectMonitoring.create.useMutation({
    onSuccess: () => {
      toast.success("Monitoring profile created", { description: `${subjectName} is now being monitored` });
      setOpen(false);
      onSuccess();
    },
    onError: (e) => toast.error("Error", { description: e.message }),
  });

  const handleSubmit = () => {
    if (!subjectName.trim()) { toast.error("Subject name required"); return; }
    if (!gdprAcknowledged) { toast.error("GDPR compliance required", { description: "You must confirm a lawful basis before monitoring an individual" }); return; }
    const validQueries = queries.filter(q => q.query.trim());
    if (validQueries.length === 0) { toast.error("At least one search query required"); return; }
    createMutation.mutate({
      subjectName: subjectName.trim(),
      subjectType,
      searchQueries: validQueries,
      schedule,
      sentimentThreshold,
      notes: notes || undefined,
    });
  };

  const addQuery = () => setQueries(q => [...q, { query: "", label: `Query ${q.length + 1}`, active: true }]);
  const updateQuery = (i: number, field: string, val: string | boolean) =>
    setQueries(q => q.map((item, idx) => idx === i ? { ...item, [field]: val } : item));
  const removeQuery = (i: number) => setQueries(q => q.filter((_, idx) => idx !== i));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2"><Plus size={14} /> New Monitoring Profile</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Subject Monitoring Profile</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          {/* GDPR Gate */}
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Shield size={18} className="text-amber-400 mt-0.5 shrink-0" />
              <div className="w-full">
                <p className="text-sm font-medium text-amber-300 mb-1">GDPR / Privacy Compliance Gate</p>
                <p className="text-xs text-muted-foreground mb-3">
                  Monitoring an individual constitutes ongoing processing of personal data. A documented lawful basis is required.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                  <div>
                    <Label className="text-xs">Regional Framework</Label>
                    <Select value={gdprRegion} onValueChange={setGdprRegion}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["EU/EEA", "UK", "US", "China (PIPL)", "South Korea (PIPA)", "Singapore (PDPA)", "Australia (Privacy Act)", "Brazil (LGPD)", "UAE", "South Africa (POPIA)", "Global"].map(r => (
                          <SelectItem key={r} value={r}>{r}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs">Lawful Basis</Label>
                    <Select value={gdprLawfulBasis} onValueChange={setGdprLawfulBasis}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select..." /></SelectTrigger>
                      <SelectContent>
                        {["Legitimate interests", "Legal obligation", "Vital interests", "Public task", "Contract", "Consent"].map(b => (
                          <SelectItem key={b} value={b}>{b}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={gdprAcknowledged} onCheckedChange={setGdprAcknowledged} />
                  <Label className="text-xs">I confirm a documented lawful basis exists and has been recorded in the GDPR Compliance Register</Label>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="col-span-2">
              <Label>Subject Name *</Label>
              <Input placeholder="Full name or entity name" value={subjectName} onChange={e => setSubjectName(e.target.value)} />
            </div>
            <div>
              <Label>Subject Type</Label>
              <Select value={subjectType} onValueChange={v => setSubjectType(v as any)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="person">Person</SelectItem>
                  <SelectItem value="organisation">Organisation</SelectItem>
                  <SelectItem value="vessel">Vessel</SelectItem>
                  <SelectItem value="domain">Domain / Website</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Schedule</Label>
              <Select value={schedule} onValueChange={v => setSchedule(v as any)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="fortnightly">Fortnightly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2">
              <Label>Sentiment Filter</Label>
              <Select value={sentimentThreshold} onValueChange={v => setSentimentThreshold(v as any)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All results</SelectItem>
                  <SelectItem value="negative_only">Negative only</SelectItem>
                  <SelectItem value="high_risk_only">High-risk negative only</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Search Query Builder */}
          <div className="border-t pt-4">
            <div className="flex items-center justify-between mb-3">
              <Label>Search Queries *</Label>
              <Button size="sm" variant="outline" onClick={addQuery} className="h-7 text-xs gap-1"><Plus size={12} /> Add</Button>
            </div>
            <p className="text-xs text-muted-foreground mb-3">Define the search queries that will run on schedule. Use names, aliases, company names, or identifiers.</p>
            <div className="space-y-2">
              {queries.map((q, i) => (
                <div key={i} className="flex gap-2">
                  <Input
                    placeholder={`Label (e.g. "Primary")`}
                    value={q.label}
                    onChange={e => updateQuery(i, "label", e.target.value)}
                    className="w-28 shrink-0"
                  />
                  <Input
                    placeholder={`e.g. "John Smith" CEO fraud`}
                    value={q.query}
                    onChange={e => updateQuery(i, "query", e.target.value)}
                    className="flex-1"
                  />
                  {queries.length > 1 && (
                    <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300 px-2" onClick={() => removeQuery(i)}>
                      <Trash2 size={14} />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <Label>Notes</Label>
            <Textarea placeholder="Why is this subject being monitored? Any context for the analyst..." value={notes} onChange={e => setNotes(e.target.value)} rows={2} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={createMutation.isPending || !gdprAcknowledged}>
              {createMutation.isPending ? "Creating..." : "Create Profile"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Profile Card ──────────────────────────────────────────────────────────────

function ProfileCard({ profile, onRefresh }: { profile: any; onRefresh: () => void }) {
  const [expanded, setExpanded] = useState(false);

  const runMutation = trpc.subjectMonitoring.runNow.useMutation({
    onSuccess: (data) => {
      toast.success("Monitoring cycle complete", { description: `${data.newResults} new results found` });
      onRefresh();
    },
    onError: (e) => toast.error("Error", { description: e.message }),
  });

  const generateReportMutation = trpc.subjectMonitoring.generateReport.useMutation({
    onSuccess: () => {
      toast.success("Report generated", { description: "Monitoring report ready" });
      onRefresh();
    },
    onError: (e) => toast.error("Error", { description: e.message }),
  });

  const deleteMutation = trpc.subjectMonitoring.delete.useMutation({
    onSuccess: () => { toast.success("Profile deleted"); onRefresh(); },
    onError: (e) => toast.error("Error", { description: e.message }),
  });

  const { data: detail } = trpc.subjectMonitoring.get.useQuery(
    { id: profile.id }, { staleTime: STALE_STANDARD, enabled: expanded });

  const pos = detail?.sentimentCounts?.positive ?? 0;
  const neg = detail?.sentimentCounts?.negative ?? 0;
  const neu = (detail?.sentimentCounts?.neutral ?? 0) + (detail?.sentimentCounts?.unknown ?? 0);
  const total = pos + neg + neu;
  const posPercent = total > 0 ? Math.round((pos / total) * 100) : 0;
  const negPercent = total > 0 ? Math.round((neg / total) * 100) : 0;

  const queries: any[] = typeof profile.search_queries === "string"
    ? JSON.parse(profile.search_queries) : (profile.search_queries ?? []);

  return (
    <Card className="hover:bg-accent/20 transition-colors">
      <CardContent className="pt-4 pb-4">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3 flex-1">
            <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center shrink-0">
              <Eye size={18} className="text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-semibold">{profile.subject_name}</p>
                <Badge variant="outline" className="text-xs">{profile.subject_type}</Badge>
                <Badge className={profile.is_active ? "bg-green-500/20 text-green-400 border-green-500/30 text-xs" : "bg-muted/20 text-muted-foreground border-border/30 text-xs"}>
                  {profile.is_active ? "Active" : "Inactive"}
                </Badge>
                <Badge variant="outline" className="text-xs">{profile.schedule}</Badge>
              </div>

              {expanded && total > 0 && (
                <div className="mt-3">
                  <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                    <span>{total} results</span>
                    <div className="flex gap-3">
                      <span className="text-green-400">+{pos}</span>
                      <span className="text-red-400">-{neg}</span>
                      <span className="text-muted-foreground">~{neu}</span>
                    </div>
                  </div>
                  <div className="flex h-2 rounded-full overflow-hidden gap-0.5">
                    {posPercent > 0 && <div className="bg-green-500" style={{ width: `${posPercent}%` }} />}
                    {negPercent > 0 && <div className="bg-red-500" style={{ width: `${negPercent}%` }} />}
                    {(100 - posPercent - negPercent) > 0 && <div className="bg-muted" style={{ width: `${100 - posPercent - negPercent}%` }} />}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><Search size={10} />{queries.length} queries</span>
                {profile.last_run_at && <span className="flex items-center gap-1"><Clock size={10} />Last: {new Date(profile.last_run_at).toLocaleDateString()}</span>}
                {profile.next_run_at && <span>Next: {new Date(profile.next_run_at).toLocaleDateString()}</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 ml-3">
            <Button size="sm" variant="outline" className="h-8 gap-1 text-xs" onClick={() => runMutation.mutate({ id: profile.id })} disabled={runMutation.isPending || !profile.is_active}>
              <RefreshCw size={12} className={runMutation.isPending ? "animate-spin" : ""} />
              Run
            </Button>
            <Button size="sm" variant="outline" className="h-8 gap-1 text-xs" onClick={() => generateReportMutation.mutate({ id: profile.id })} disabled={generateReportMutation.isPending}>
              <FileText size={12} />
              Report
            </Button>
            <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => setExpanded(!expanded)}>
              {expanded ? "Less" : "More"}
            </Button>
          </div>
        </div>

        {/* Expanded View */}
        {expanded && detail && (
          <div className="mt-4 border-t pt-4 space-y-4">
            <Tabs defaultValue="results">
              <TabsList className="h-8">
                <TabsTrigger value="results" className="text-xs h-7">Results ({detail.results?.length ?? 0})</TabsTrigger>
                <TabsTrigger value="queries" className="text-xs h-7">Queries ({queries.length})</TabsTrigger>
              </TabsList>

              <TabsContent value="results" className="mt-3">
                {!detail.results || detail.results.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No results yet — click Run to collect data</p>
                ) : (
                  <div className="space-y-2">
                    {detail.results.slice(0, 20).map((r: any) => (
                      <div key={r.id} className="flex items-start gap-3 p-3 bg-background/50 rounded-lg">
                        <div className="mt-0.5">{SENTIMENT_ICONS[r.sentiment ?? "neutral"]}</div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{r.result_title ?? "Untitled result"}</p>
                          {r.result_snippet && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{r.result_snippet}</p>}
                          <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                            {r.result_url && <a href={r.result_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline truncate max-w-xs">{r.source_domain ?? r.result_url}</a>}
                            <span>{new Date(r.found_at).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <Badge className={`${SENTIMENT_COLORS[r.sentiment ?? "neutral"]} text-xs shrink-0`}>{r.sentiment ?? "neutral"}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="queries" className="mt-3">
                <div className="space-y-1">
                  {queries.map((q: any, i: number) => (
                    <div key={i} className="flex items-center gap-2 p-2 bg-background/50 rounded text-sm">
                      <Search size={12} className="text-muted-foreground shrink-0" />
                      <span className="text-xs text-muted-foreground w-20 shrink-0">{q.label}</span>
                      <code className="text-xs flex-1">{q.query}</code>
                    </div>
                  ))}
                </div>
                <Button size="sm" variant="outline" className="mt-3 text-red-400 hover:text-red-300 w-full" onClick={() => { if (confirm("Delete this profile and all its results?")) deleteMutation.mutate({ id: profile.id }); }}>
                  <Trash2 size={14} className="mr-2" /> Delete Profile
                </Button>
              </TabsContent>
            </Tabs>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function SubjectMonitoring() {
  const profilesQuery = trpc.subjectMonitoring.list.useQuery({ activeOnly: false });
  const dashboardQuery = trpc.subjectMonitoring.getDashboard.useQuery(undefined, { staleTime: STALE_STANDARD });
  const profiles = profilesQuery.data;
  const dashboard = dashboardQuery.data;
  const refetch = profilesQuery.refetch;

  const active = profiles?.filter((p: any) => p.is_active) ?? [];
  const inactive = profiles?.filter((p: any) => !p.is_active) ?? [];

  const totalNeg = dashboard?.reduce((sum: number, p: any) => sum + (p.negative ?? 0), 0) ?? 0;
  const totalResults = dashboard?.reduce((sum: number, p: any) => sum + (p.total ?? 0), 0) ?? 0;

  return (
    <PageLoadingState isLoading={profilesQuery.isLoading} error={profilesQuery.error} onRetry={() => profilesQuery.refetch()} loadingText="Loading subject monitoring...">
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Subject Monitoring</h1>
          <p className="text-muted-foreground text-sm mt-1">Automated sentiment monitoring for individuals and organisations — linked to ORP, Due Diligence, and Case Management</p>
        </div>
        <CreateProfileDialog onSuccess={refetch} />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Active Profiles", value: active.length, icon: Eye, color: "text-primary" },
          { label: "Total Results", value: totalResults, icon: Search, color: "text-purple-400" },
          { label: "Negative Results", value: totalNeg, icon: AlertTriangle, color: totalNeg > 0 ? "text-red-400" : "text-green-400" },
          { label: "Total Profiles", value: (profiles?.length ?? 0), icon: FileText, color: "text-green-400" },
        ].map(s => (
          <Card key={s.label}>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                  <p className="text-2xl font-bold">{s.value}</p>
                </div>
                <s.icon size={24} className={s.color} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Profiles */}
      <Tabs defaultValue="active">
        <TabsList>
          <TabsTrigger value="active">Active ({active.length})</TabsTrigger>
          <TabsTrigger value="inactive">Inactive ({inactive.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="mt-4">
          {active.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Eye size={40} className="mx-auto mb-3 opacity-30" />
              <p className="font-medium">No active monitoring profiles</p>
              <p className="text-sm mt-1">Create a profile to start monitoring a subject's online presence</p>
            </div>
          ) : (
            <div className="space-y-3">
              {active.map((p: any) => <ProfileCard key={p.id} profile={p} onRefresh={refetch} />)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="inactive" className="mt-4">
          {inactive.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p className="text-sm">No inactive profiles</p>
            </div>
          ) : (
            <div className="space-y-3">
              {inactive.map((p: any) => <ProfileCard key={p.id} profile={p} onRefresh={refetch} />)}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
    </PageLoadingState>
  );
}
