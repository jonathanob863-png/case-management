import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Search, Database, Plus, Loader2, Copy, ExternalLink,
  Cloud, Mail, Monitor, Fingerprint, Network, Code2,
  Shield, AlertTriangle, Info, ChevronDown, ChevronUp,
  BookOpen, Sparkles, Download
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const DOMAIN_CONFIG: Record<string, { label: string; icon: any; color: string }> = {
  cloud: { label: "Cloud", icon: Cloud, color: "#3b82f6" },
  email: { label: "Email", icon: Mail, color: "#f59e0b" },
  endpoint: { label: "Endpoint", icon: Monitor, color: "#10b981" },
  identity: { label: "Identity", icon: Fingerprint, color: "#8b5cf6" },
  network: { label: "Network", icon: Network, color: "#ef4444" },
  custom: { label: "Custom", icon: Code2, color: "#6b7280" },
};

const SEVERITY_COLORS: Record<string, string> = {
  critical: "bg-red-600 text-white",
  high: "bg-orange-500 text-white",
  medium: "bg-yellow-500 text-black",
  low: "bg-blue-500 text-white",
  info: "bg-gray-500 text-white",
};

export default function KqlQueryLibrary() {
  const [search, setSearch] = useState("");
  const [domain, setDomain] = useState<string>("all");
  const [severity, setSeverity] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newQuery, setNewQuery] = useState({
    title: "", domain: "custom" as any, kqlCode: "", description: "",
    tables: "", keywords: "", mitreIds: "", timeframe: "", severity: "medium" as any, sourceUrl: "",
  });

  const { data, isLoading, refetch } = trpc.securityInvestigator.kqlGetAll.useQuery({
    search: search || undefined,
    domain: domain !== "all" ? domain : undefined,
    severity: severity !== "all" ? severity : undefined,
    limit: 200,
  });
  const { data: stats } = trpc.securityInvestigator.kqlGetStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const seedMut = trpc.securityInvestigator.kqlSeedLibrary.useMutation({
    onSuccess: (d) => { toast.success(`Seeded ${d.seeded} queries from security-investigator repo`); refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const createMut = trpc.securityInvestigator.kqlCreate.useMutation({
    onSuccess: () => { toast.success("Query created"); setShowCreate(false); refetch(); setNewQuery({ title: "", domain: "custom", kqlCode: "", description: "", tables: "", keywords: "", mitreIds: "", timeframe: "", severity: "medium", sourceUrl: "" }); },
    onError: (e) => toast.error(e.message),
  });

  const queries = data?.queries ?? [];

  const domainCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const q of queries) counts[q.domain] = (counts[q.domain] || 0) + 1;
    return counts;
  }, [queries]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Database className="h-6 w-6 text-cyan-500" />
            KQL Query Library
          </h1>
          <p className="text-muted-foreground mt-1">
            Verified Kusto Query Language queries for Microsoft Sentinel, Defender XDR, and Advanced Hunting.
            Sourced from <a href="https://github.com/SCStelz/security-investigator" target="_blank" rel="noopener" className="text-cyan-500 hover:underline">SCStelz/security-investigator</a>.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => seedMut.mutate()} disabled={seedMut.isPending}>
            {seedMut.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Download className="h-4 w-4 mr-1" />}
            Seed Library
          </Button>
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4 mr-1" /> Add Query
          </Button>
        </div>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        <div className="bg-card border rounded-lg p-3 text-center">
          <div className="text-2xl font-bold text-cyan-500">{stats?.total ?? 0}</div>
          <div className="text-xs text-muted-foreground">Total Queries</div>
        </div>
        {Object.entries(DOMAIN_CONFIG).map(([key, cfg]) => {
          const Icon = cfg.icon;
          const count = (stats?.byDomain ?? []).find((d: any) => d.domain === key)?.count ?? 0;
          return (
            <div key={key} className="bg-card border rounded-lg p-3 text-center cursor-pointer hover:border-cyan-500/50 transition-colors"
              onClick={() => setDomain(domain === key ? "all" : key)}>
              <div className="flex items-center justify-center gap-1">
                <Icon className="h-4 w-4" style={{ color: cfg.color }} />
                <span className="text-2xl font-bold">{Number(count)}</span>
              </div>
              <div className="text-xs text-muted-foreground">{cfg.label}</div>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search queries, tables, MITRE IDs, keywords..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={domain} onValueChange={setDomain}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="Domain" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Domains</SelectItem>
            {Object.entries(DOMAIN_CONFIG).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={severity} onValueChange={setSeverity}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="Severity" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Severities</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="low">Low</SelectItem>
            <SelectItem value="info">Info</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Query list */}
      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
      ) : queries.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Database className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p className="text-lg font-medium">No queries found</p>
          <p className="text-sm mt-1">Click "Seed Library" to import queries from the security-investigator repo, or add your own.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {queries.map((q: any) => {
            const cfg = DOMAIN_CONFIG[q.domain] ?? DOMAIN_CONFIG.custom;
            const Icon = cfg.icon;
            const expanded = expandedId === q.id;
            return (
              <div key={q.id} className="bg-card border rounded-lg overflow-hidden hover:border-cyan-500/30 transition-colors">
                <div className="p-4 cursor-pointer flex items-start gap-3" role="button" tabIndex={0} onClick={() => setExpandedId(expanded ? null : q.id)}>
                  <div className="mt-0.5 p-2 rounded-md" style={{ backgroundColor: cfg.color + "20" }}>
                    <Icon className="h-4 w-4" style={{ color: cfg.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold">{q.title}</span>
                      <Badge variant="outline" className="text-xs">{cfg.label}</Badge>
                      <Badge className={`text-xs ${SEVERITY_COLORS[q.severity] ?? ""}`}>{q.severity}</Badge>
                      {q.verified ? <Badge variant="outline" className="text-xs text-green-500 border-green-500/30">Verified</Badge> : null}
                    </div>
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-1">{q.description}</p>
                    {q.mitreIds && (
                      <div className="flex gap-1 mt-1 flex-wrap">
                        {q.mitreIds.split(",").map((m: string) => m.trim()).filter(Boolean).map((m: string) => (
                          <Badge key={m} variant="outline" className="text-xs font-mono">{m}</Badge>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex-shrink-0">
                    {expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                  </div>
                </div>
                {expanded && (
                  <div className="border-t px-4 py-3 space-y-3 bg-muted/30">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                      <div>
                        <span className="text-muted-foreground">Tables:</span>
                        <div className="font-mono text-xs mt-0.5">{q.tables_ || "—"}</div>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Timeframe:</span>
                        <div className="text-xs mt-0.5">{q.timeframe || "—"}</div>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Author:</span>
                        <div className="text-xs mt-0.5">{q.author || "—"}</div>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Keywords:</span>
                        <div className="text-xs mt-0.5">{q.keywords || "—"}</div>
                      </div>
                    </div>
                    <div className="relative">
                      <pre className="bg-background border rounded-md p-3 text-xs font-mono overflow-x-auto max-h-[300px] overflow-y-auto whitespace-pre-wrap">{q.kqlCode}</pre>
                      <Button size="sm" variant="ghost" className="absolute top-2 right-2" onClick={(e) => { e.stopPropagation(); copyToClipboard(q.kqlCode); }}>
                        <Copy className="h-3 w-3" />
                      </Button>
                    </div>
                    {q.sourceUrl && (
                      <a href={q.sourceUrl} target="_blank" rel="noopener" className="text-xs text-cyan-500 hover:underline flex items-center gap-1">
                        <ExternalLink className="h-3 w-3" /> View source on GitHub
                      </a>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Plus className="h-5 w-5" /> Add Custom KQL Query</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Title *</label>
              <Input value={newQuery.title} onChange={e => setNewQuery(p => ({ ...p, title: e.target.value }))} placeholder="e.g., Suspicious PowerShell Execution" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">Domain *</label>
                <Select value={newQuery.domain} onValueChange={v => setNewQuery(p => ({ ...p, domain: v as any }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(DOMAIN_CONFIG).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Severity</label>
                <Select value={newQuery.severity} onValueChange={v => setNewQuery(p => ({ ...p, severity: v as any }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="critical">Critical</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="info">Info</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Description</label>
              <Textarea value={newQuery.description} onChange={e => setNewQuery(p => ({ ...p, description: e.target.value }))} rows={2} placeholder="What does this query detect?" />
            </div>
            <div>
              <label className="text-sm font-medium">KQL Code *</label>
              <Textarea value={newQuery.kqlCode} onChange={e => setNewQuery(p => ({ ...p, kqlCode: e.target.value }))} rows={8} className="font-mono text-sm" placeholder="// Paste your KQL query here" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">Tables</label>
                <Input value={newQuery.tables} onChange={e => setNewQuery(p => ({ ...p, tables: e.target.value }))} placeholder="e.g., DeviceProcessEvents, SigninLogs" />
              </div>
              <div>
                <label className="text-sm font-medium">MITRE IDs</label>
                <Input value={newQuery.mitreIds} onChange={e => setNewQuery(p => ({ ...p, mitreIds: e.target.value }))} placeholder="e.g., T1059, T1218" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">Keywords</label>
                <Input value={newQuery.keywords} onChange={e => setNewQuery(p => ({ ...p, keywords: e.target.value }))} placeholder="e.g., PowerShell, LOLBin" />
              </div>
              <div>
                <label className="text-sm font-medium">Timeframe</label>
                <Input value={newQuery.timeframe} onChange={e => setNewQuery(p => ({ ...p, timeframe: e.target.value }))} placeholder="e.g., Last 7 days" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button onClick={() => createMut.mutate(newQuery)} disabled={!newQuery.title || !newQuery.kqlCode || createMut.isPending}>
              {createMut.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Create Query
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
