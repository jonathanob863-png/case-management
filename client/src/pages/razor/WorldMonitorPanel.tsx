/**
 * WorldMonitorPanel — RAZOR Intelligence
 *
 * Integrated dashboard combining:
 * 1. Multi-source feed with 15-category filtering
 * 2. Country Intelligence Index with 12-signal scoring
 * 3. Cross-stream correlation engine
 */

import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  Globe, Activity, AlertTriangle, TrendingUp, TrendingDown, Minus,
  Search, RefreshCw, Loader2, ChevronRight, Shield, Zap, FileText, DollarSign,
} from "lucide-react";
import { STALE_REALTIME } from "../../lib/queryConfig";

// ── Severity colours ─────────────────────────────────────────────────
const SEV_COLORS: Record<string, string> = {
  critical: "bg-red-900/50 text-red-300 border-red-700",
  high: "bg-orange-900/50 text-orange-300 border-orange-700",
  medium: "bg-yellow-900/50 text-yellow-300 border-yellow-700",
  low: "bg-blue-900/50 text-blue-300 border-blue-700",
};

const RISK_COLORS: Record<string, string> = {
  critical: "text-red-400",
  high: "text-orange-400",
  medium: "text-yellow-400",
  low: "text-green-400",
};

const TREND_ICONS: Record<string, React.ReactNode> = {
  deteriorating: <TrendingUp size={12} className="text-red-400" />,
  stable: <Minus size={12} className="text-yellow-400" />,
  improving: <TrendingDown size={12} className="text-green-400" />,
};

// ── Category colours for the distribution chart ──────────────────────
const CAT_COLORS: Record<string, string> = {
  geopolitics: "#6366f1",
  military: "#ef4444",
  cyber: "#8b5cf6",
  terrorism: "#dc2626",
  civil_unrest: "#f97316",
  climate: "#22c55e",
  health: "#06b6d4",
  infrastructure: "#64748b",
  finance: "#eab308",
  energy: "#f59e0b",
  maritime: "#3b82f6",
  aviation: "#a855f7",
  sanctions: "#e11d48",
  elections: "#14b8a6",
  technology: "#0ea5e9",
};

export default function WorldMonitorPanel() {
  return (
    <div className="space-y-4 p-1">
      <div className="flex items-center gap-3 mb-2">
        <Globe className="text-primary" size={20} />
        <div>
          <h2 className="text-lg font-bold">World Monitor</h2>
          <p className="text-xs text-muted-foreground">Multi-source intelligence feed with cross-stream correlation</p>
        </div>
      </div>

      <Tabs defaultValue="feed" className="w-full">
        <TabsList className="bg-card border border-border">
          <TabsTrigger value="feed" className="text-xs">Normalised Feed</TabsTrigger>
          <TabsTrigger value="country" className="text-xs">Country Index</TabsTrigger>
          <TabsTrigger value="correlation" className="text-xs">Correlations</TabsTrigger>
          <TabsTrigger value="distribution" className="text-xs">Distribution</TabsTrigger>
          <TabsTrigger value="finance" className="text-xs">Finance Signals</TabsTrigger>
        </TabsList>

        <TabsContent value="feed"><NormalisedFeedTab /></TabsContent>
        <TabsContent value="country"><CountryIndexTab /></TabsContent>
        <TabsContent value="correlation"><CorrelationTab /></TabsContent>
        <TabsContent value="distribution"><DistributionTab /></TabsContent>
        <TabsContent value="finance"><FinanceSignalTab /></TabsContent>
      </Tabs>
    </div>
  );
}

// ── Normalised Feed Tab ──────────────────────────────────────────────
function NormalisedFeedTab() {
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [severityFilter, setSeverityFilter] = useState<string[]>([]);
  const [sinceHours, setSinceHours] = useState(24);

  const { data, isLoading, refetch } = trpc.worldMonitor.getNormalisedFeed.useQuery({
    categories: selectedCategories.length ? selectedCategories : undefined,
    severities: severityFilter.length ? severityFilter : undefined,
    sinceHours,
    limit: 100,
  });

  const { data: categories } = trpc.worldMonitor.getFeedCategories.useQuery(undefined, { staleTime: STALE_REALTIME });

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const toggleSeverity = (sev: string) => {
    setSeverityFilter((prev) =>
      prev.includes(sev) ? prev.filter((s) => s !== sev) : [...prev, sev]
    );
  };

  return (
    <div className="space-y-3">
      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-xs text-muted-foreground font-medium">Categories:</span>
        {(categories ?? []).map((cat) => (
          <button
            key={cat}
            onClick={() => toggleCategory(cat)}
            className={`px-2 py-0.5 rounded text-[10px] font-medium border transition-colors ${
              selectedCategories.includes(cat)
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-muted-foreground border-border hover:border-primary/50"
            }`}
          >
            {cat.replace(/_/g, " ")}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-xs text-muted-foreground font-medium">Severity:</span>
        {["critical", "high", "medium", "low"].map((sev) => (
          <button
            key={sev}
            onClick={() => toggleSeverity(sev)}
            className={`px-2 py-0.5 rounded text-[10px] font-medium border transition-colors ${
              severityFilter.includes(sev)
                ? SEV_COLORS[sev]
                : "bg-card text-muted-foreground border-border hover:border-primary/50"
            }`}
          >
            {sev}
          </button>
        ))}
        <span className="text-xs text-muted-foreground ml-2">Window:</span>
        {[6, 12, 24, 48, 72, 168].map((h) => (
          <button
            key={h}
            onClick={() => setSinceHours(h)}
            className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
              sinceHours === h ? "bg-primary text-primary-foreground border-primary" : "bg-card text-muted-foreground border-border"
            }`}
          >
            {h < 24 ? `${h}h` : `${h / 24}d`}
          </button>
        ))}
        <Button size="sm" variant="ghost" onClick={() => refetch()} className="ml-auto h-6 text-xs">
          <RefreshCw size={12} className="mr-1" /> Refresh
        </Button>
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="animate-spin text-muted-foreground" size={24} />
        </div>
      ) : (
        <>
          <div className="text-xs text-muted-foreground">{data?.total ?? 0} events found</div>
          <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
            {(data?.events ?? []).map((evt) => (
              <div key={evt.id} className="bg-card border border-border rounded p-3 hover:border-primary/30 transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge className={`text-[10px] ${SEV_COLORS[evt.severity]}`}>{evt.severity}</Badge>
                      <span
                        className="text-[10px] font-medium px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: `${CAT_COLORS[evt.category] ?? "#6366f1"}20`, color: CAT_COLORS[evt.category] ?? "#6366f1" }}
                      >
                        {evt.category.replace(/_/g, " ")}
                      </span>
                      {evt.escalated && <Badge className="bg-red-900/50 text-red-300 text-[10px]">ESCALATED</Badge>}
                    </div>
                    <h4 className="text-sm font-medium text-foreground leading-tight">{evt.title}</h4>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{evt.summary}</p>
                    <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground">
                      <span>{evt.region}</span>
                      {evt.location && <span>{evt.location}</span>}
                      <span>{evt.source}</span>
                      <span>{new Date(evt.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                  {evt.aiConfidence != null && (
                    <div className="text-right shrink-0">
                      <div className="text-[10px] text-muted-foreground">AI conf.</div>
                      <div className="text-sm font-bold text-primary">{evt.aiConfidence}%</div>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {(data?.events ?? []).length === 0 && (
              <div className="text-center py-8 text-muted-foreground text-sm">No events match the current filters</div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ── Country Intelligence Index Tab ───────────────────────────────────
function CountryIndexTab() {
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  const { data: overview, isLoading } = trpc.worldMonitor.getGlobalRiskOverview.useQuery(undefined, { staleTime: STALE_REALTIME });
  const { data: profile, isLoading: profileLoading } = trpc.worldMonitor.getCountryIndex.useQuery(
    { countryCode: selectedCountry! }, { staleTime: STALE_REALTIME, enabled: !!selectedCountry });

  const briefMutation = trpc.worldMonitor.generateCountryBrief.useMutation({
    onSuccess: (brief) => toast.success("Brief generated", { description: brief.slice(0, 100) + "..." }),
    onError: () => toast.error("Failed to generate brief"),
  });

  const filtered = useMemo(() => {
    if (!overview) return [];
    const term = searchTerm.toLowerCase();
    return overview
      .filter((c) => !term || c.countryName.toLowerCase().includes(term) || c.countryCode.toLowerCase().includes(term))
      .sort((a, b) => b.compositeScore - a.compositeScore);
  }, [overview, searchTerm]);

  if (selectedCountry && profile) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => setSelectedCountry(null)} className="text-xs">
          ← Back to overview
        </Button>

        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold">{profile.countryName} ({profile.countryCode})</h3>
            <div className="flex items-center gap-2 mt-1">
              <span className={`text-2xl font-bold ${RISK_COLORS[profile.riskLevel]}`}>{profile.compositeScore}</span>
              <span className="text-xs text-muted-foreground">/100 composite risk</span>
              <Badge className={`${SEV_COLORS[profile.riskLevel]} text-[10px]`}>{profile.riskLevel.toUpperCase()}</Badge>
            </div>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            <div>{profile.eventCount24h} events (24h)</div>
            <div>{profile.eventCount7d} events (7d)</div>
          </div>
        </div>

        {/* Signal Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
          {profile.signals.map((sig) => (
            <div key={sig.category} className="bg-card border border-border rounded p-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] text-muted-foreground capitalize">{sig.category.replace(/_/g, " ")}</span>
                {TREND_ICONS[sig.trend]}
              </div>
              <div className="flex items-end gap-1">
                <span className={`text-lg font-bold ${sig.score >= 60 ? "text-red-400" : sig.score >= 30 ? "text-yellow-400" : "text-green-400"}`}>
                  {sig.score}
                </span>
                <span className="text-[10px] text-muted-foreground mb-0.5">/100</span>
              </div>
              <div className="w-full bg-muted rounded-full h-1 mt-1">
                <div
                  className={`h-1 rounded-full ${sig.score >= 60 ? "bg-red-500" : sig.score >= 30 ? "bg-yellow-500" : "bg-green-500"}`}
                  style={{ width: `${sig.score}%` }}
                />
              </div>
              <div className="text-[10px] text-muted-foreground mt-1">{sig.eventCount} events</div>
            </div>
          ))}
        </div>

        {/* Top Threats */}
        {profile.topThreats.length > 0 && (
          <div>
            <h4 className="text-sm font-medium mb-2">Top Threats</h4>
            <div className="flex flex-wrap gap-1.5">
              {profile.topThreats.map((t) => (
                <Badge key={t} variant="outline" className="text-[10px] capitalize">{t}</Badge>
              ))}
            </div>
          </div>
        )}

        {/* Generate Brief */}
        <Button
          size="sm"
          onClick={() => briefMutation.mutate({ countryCode: selectedCountry })}
          disabled={briefMutation.isPending}
          className="text-xs"
        >
          {briefMutation.isPending ? <Loader2 size={12} className="animate-spin mr-1" /> : <FileText size={12} className="mr-1" />}
          Generate AI Brief
        </Button>

        {briefMutation.data && (
          <div className="bg-card border border-border rounded p-3 text-sm whitespace-pre-wrap">{briefMutation.data}</div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Search size={14} className="text-muted-foreground" />
        <Input
          placeholder="Search countries..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="h-7 text-xs max-w-xs"
        />
        <span className="text-xs text-muted-foreground ml-auto">{filtered.length} countries</span>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="animate-spin text-muted-foreground" size={24} />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[60vh] overflow-y-auto pr-1">
          {filtered.map((c) => (
            <button
              key={c.countryCode}
              onClick={() => setSelectedCountry(c.countryCode)}
              className="bg-card border border-border rounded p-3 text-left hover:border-primary/40 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">{c.countryName}</span>
                <ChevronRight size={14} className="text-muted-foreground" />
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span className={`text-lg font-bold ${RISK_COLORS[c.riskLevel]}`}>{c.compositeScore}</span>
                <Badge className={`${SEV_COLORS[c.riskLevel]} text-[10px]`}>{c.riskLevel}</Badge>
                {c.eventCount7d > 0 && (
                  <span className="text-[10px] text-muted-foreground ml-auto">{c.eventCount7d} events (7d)</span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Correlation Tab ──────────────────────────────────────────────────
function CorrelationTab() {
  const [hours, setHours] = useState(48);
  const { data: clusters, isLoading, refetch } = trpc.worldMonitor.getCorrelations.useQuery({ hours });
  const { data: summary } = trpc.worldMonitor.getCorrelationSummary.useQuery(undefined, { staleTime: STALE_REALTIME });

  const narrativeMutation = trpc.worldMonitor.generateClusterNarrative.useMutation({
    onError: () => toast.error("Failed to generate narrative"),
  });

  return (
    <div className="space-y-4">
      {/* Summary cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <Card className="bg-card">
            <CardContent className="p-3">
              <div className="text-[10px] text-muted-foreground">Active Clusters</div>
              <div className="text-xl font-bold">{summary.activeClusters}</div>
            </CardContent>
          </Card>
          <Card className="bg-card">
            <CardContent className="p-3">
              <div className="text-[10px] text-muted-foreground">High Risk</div>
              <div className="text-xl font-bold text-red-400">{summary.highRiskClusters}</div>
            </CardContent>
          </Card>
          <Card className="bg-card">
            <CardContent className="p-3">
              <div className="text-[10px] text-muted-foreground">Regions Affected</div>
              <div className="text-xl font-bold">{summary.affectedRegions.length}</div>
            </CardContent>
          </Card>
          <Card className="bg-card">
            <CardContent className="p-3">
              <div className="text-[10px] text-muted-foreground">Top Risk Score</div>
              <div className={`text-xl font-bold ${(summary.topCluster?.riskScore ?? 0) >= 60 ? "text-red-400" : "text-yellow-400"}`}>
                {summary.topCluster?.riskScore ?? 0}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">Window:</span>
        {[12, 24, 48, 72, 168].map((h) => (
          <button
            key={h}
            onClick={() => setHours(h)}
            className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
              hours === h ? "bg-primary text-primary-foreground border-primary" : "bg-card text-muted-foreground border-border"
            }`}
          >
            {h < 24 ? `${h}h` : `${h / 24}d`}
          </button>
        ))}
        <Button size="sm" variant="ghost" onClick={() => refetch()} className="ml-auto h-6 text-xs">
          <RefreshCw size={12} className="mr-1" /> Refresh
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="animate-spin text-muted-foreground" size={24} />
        </div>
      ) : (
        <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
          {(clusters ?? []).map((cluster) => (
            <div key={cluster.id} className="bg-card border border-border rounded p-4">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Shield size={14} className={cluster.riskScore >= 60 ? "text-red-400" : "text-yellow-400"} />
                    <h4 className="text-sm font-bold">{cluster.region}</h4>
                    <span className={`text-lg font-bold ${cluster.riskScore >= 60 ? "text-red-400" : cluster.riskScore >= 40 ? "text-yellow-400" : "text-green-400"}`}>
                      {cluster.riskScore}
                    </span>
                  </div>
                  {cluster.location && <p className="text-[10px] text-muted-foreground">{cluster.location}</p>}
                </div>
                <div className="text-right text-[10px] text-muted-foreground">
                  <div>{cluster.eventCount} events</div>
                  <div>{cluster.criticalCount} critical / {cluster.highCount} high</div>
                </div>
              </div>

              {/* Converging streams */}
              <div className="flex flex-wrap gap-1.5 mb-3">
                {cluster.streams.map((s) => (
                  <Badge key={s} variant="outline" className="text-[10px] capitalize">
                    <Zap size={10} className="mr-0.5" />
                    {s.replace(/_/g, " ")}
                  </Badge>
                ))}
              </div>

              {/* Top events */}
              <div className="space-y-1 mb-3">
                {cluster.topEvents.slice(0, 5).map((evt) => (
                  <div key={evt.id} className="flex items-center gap-2 text-xs">
                    <Badge className={`${SEV_COLORS[evt.severity]} text-[9px] px-1`}>{evt.severity}</Badge>
                    <span className="text-muted-foreground capitalize text-[10px]">[{evt.stream}]</span>
                    <span className="truncate">{evt.title}</span>
                  </div>
                ))}
              </div>

              {/* Generate narrative */}
              <Button
                size="sm"
                variant="outline"
                onClick={() => narrativeMutation.mutate({
                  region: cluster.region,
                  streams: cluster.streams,
                  eventCount: cluster.eventCount,
                  riskScore: cluster.riskScore,
                  criticalCount: cluster.criticalCount,
                  highCount: cluster.highCount,
                  topEvents: cluster.topEvents,
                })}
                disabled={narrativeMutation.isPending}
                className="text-xs h-7"
              >
                {narrativeMutation.isPending ? <Loader2 size={12} className="animate-spin mr-1" /> : <Activity size={12} className="mr-1" />}
                Analyse Correlation
              </Button>

              {narrativeMutation.data && narrativeMutation.variables?.region === cluster.region && (
                <div className="bg-muted/30 border border-border rounded p-3 mt-2 text-xs whitespace-pre-wrap">
                  {narrativeMutation.data}
                </div>
              )}
            </div>
          ))}
          {(clusters ?? []).length === 0 && (
            <div className="text-center py-8 text-muted-foreground text-sm">
              No cross-stream correlations detected in the selected window
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Distribution Tab ─────────────────────────────────────────────────
function DistributionTab() {
  const [sinceHours, setSinceHours] = useState(24);
  const { data: dist, isLoading } = trpc.worldMonitor.getCategoryDistribution.useQuery({ sinceHours });
  const { data: dupes, isLoading: dupesLoading } = trpc.worldMonitor.detectDuplicates.useQuery({ hours: sinceHours });

  const sortedCategories = useMemo(() => {
    if (!dist) return [];
    return Object.entries(dist)
      .sort(([, a], [, b]) => (b as number) - (a as number))
      .map(([cat, count]) => ({ cat, count: count as number }));
  }, [dist]);

  const maxCount = sortedCategories[0]?.count ?? 1;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">Window:</span>
        {[6, 12, 24, 48, 72, 168].map((h) => (
          <button
            key={h}
            onClick={() => setSinceHours(h)}
            className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
              sinceHours === h ? "bg-primary text-primary-foreground border-primary" : "bg-card text-muted-foreground border-border"
            }`}
          >
            {h < 24 ? `${h}h` : `${h / 24}d`}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="animate-spin text-muted-foreground" size={24} />
        </div>
      ) : (
        <>
          <Card className="bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Category Distribution</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {sortedCategories.map(({ cat, count }) => (
                <div key={cat} className="flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground w-24 capitalize truncate">{cat.replace(/_/g, " ")}</span>
                  <div className="flex-1 bg-muted rounded-full h-3">
                    <div
                      className="h-3 rounded-full transition-all"
                      style={{
                        width: `${maxCount > 0 ? (count / maxCount) * 100 : 0}%`,
                        backgroundColor: CAT_COLORS[cat] ?? "#6366f1",
                      }}
                    />
                  </div>
                  <span className="text-xs font-medium w-8 text-right">{count}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Duplicates */}
          <Card className="bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                Duplicate Detection
                {dupesLoading && <Loader2 size={12} className="animate-spin" />}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {(dupes ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground">No duplicates detected in the selected window</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {(dupes ?? []).slice(0, 20).map((d, i) => (
                    <div key={i} className="bg-muted/30 border border-border rounded p-2 text-xs">
                      <div className="flex items-center justify-between mb-1">
                        <Badge variant="outline" className="text-[10px]">{d.similarity}% match</Badge>
                        <span className="text-[10px] text-muted-foreground">#{d.id1} ↔ #{d.id2}</span>
                      </div>
                      <p className="text-muted-foreground truncate">{d.title1}</p>
                      <p className="text-muted-foreground truncate">{d.title2}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}


// ── Finance Signal Tab ──────────────────────────────────────────────
const STRESS_COLORS: Record<string, string> = {
  critical: "bg-red-900/50 text-red-300 border-red-700",
  severe: "bg-orange-900/50 text-orange-300 border-orange-700",
  elevated: "bg-yellow-900/50 text-yellow-300 border-yellow-700",
  moderate: "bg-blue-900/50 text-blue-300 border-blue-700",
  low: "bg-green-900/50 text-green-300 border-green-700",
};

const SIGNAL_LABELS: Record<string, string> = {
  equity_volatility: "Equity Volatility",
  commodity_shock: "Commodity Shock",
  crypto_sentiment: "Crypto Sentiment",
  sanctions_pressure: "Sanctions Pressure",
  currency_instability: "Currency Instability",
  sovereign_debt: "Sovereign Debt",
  trade_disruption: "Trade Disruption",
  capital_flight: "Capital Flight",
};

function FinanceSignalTab() {
  const [selectedCountry, setSelectedCountry] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const { data: overview, isLoading: overviewLoading } =
    trpc.worldMonitor.getGlobalFinanceOverview.useQuery(undefined, { staleTime: STALE_REALTIME });

  const { data: composite, isLoading: compositeLoading } =
    trpc.worldMonitor.getMarketComposite.useQuery(
      { countryCode: selectedCountry }, { staleTime: STALE_REALTIME, enabled: !!selectedCountry });

  const filteredOverview = useMemo(() => {
    if (!overview) return [];
    const q = searchQuery.toLowerCase();
    return overview
      .filter((c: any) => !q || c.countryName.toLowerCase().includes(q) || c.countryCode.toLowerCase().includes(q))
      .sort((a: any, b: any) => b.compositeScore - a.compositeScore);
  }, [overview, searchQuery]);

  return (
    <div className="space-y-4">
      {/* Global Finance Stress Overview */}
      <Card className="bg-card/50 border-border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <DollarSign size={14} className="text-emerald-400" />
            Global Finance Stress Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          {overviewLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="animate-spin text-muted-foreground" size={20} />
            </div>
          ) : (
            <>
              {/* Summary counters */}
              <div className="grid grid-cols-5 gap-2 mb-4">
                {(["critical", "severe", "elevated", "moderate", "low"] as const).map((level) => {
                  const count = (overview ?? []).filter((c: any) => c.stressLevel === level).length;
                  return (
                    <div key={level} className={`rounded border px-2 py-1 text-center text-xs ${STRESS_COLORS[level]}`}>
                      <div className="text-lg font-bold">{count}</div>
                      <div className="capitalize">{level}</div>
                    </div>
                  );
                })}
              </div>

              {/* Search */}
              <div className="relative mb-3">
                <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search country..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-7 h-7 text-xs bg-muted/30"
                />
              </div>

              {/* Country list */}
              <div className="space-y-1 max-h-64 overflow-y-auto">
                {filteredOverview.slice(0, 30).map((c: any) => (
                  <button
                    key={c.countryCode}
                    onClick={() => setSelectedCountry(c.countryCode)}
                    className={`w-full flex items-center justify-between p-2 rounded text-xs hover:bg-muted/30 transition-colors ${
                      selectedCountry === c.countryCode ? "bg-muted/50 border border-border" : ""
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-muted-foreground">{c.countryCode}</span>
                      <span>{c.countryName}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={`text-[10px] ${STRESS_COLORS[c.stressLevel] ?? ""}`}>
                        {c.stressLevel}
                      </Badge>
                      <span className="font-mono w-8 text-right">{c.compositeScore}</span>
                      <span className="text-muted-foreground">{c.eventCount7d} events</span>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Country Market Composite Detail */}
      {selectedCountry && (
        <Card className="bg-card/50 border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Activity size={14} className="text-emerald-400" />
              Market Composite — {composite?.countryName ?? selectedCountry}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {compositeLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="animate-spin text-muted-foreground" size={20} />
              </div>
            ) : composite ? (
              <>
                {/* Headline */}
                <div className="flex items-center gap-4 mb-4">
                  <div className="text-3xl font-bold">{composite.compositeScore}</div>
                  <Badge className={`${STRESS_COLORS[composite.stressLevel]} text-xs`}>
                    {composite.stressLevel.toUpperCase()}
                  </Badge>
                  <div className="text-xs text-muted-foreground ml-auto">
                    24h: {composite.eventCount24h} events · 7d: {composite.eventCount7d} events
                  </div>
                </div>

                {/* Signal breakdown */}
                <div className="grid grid-cols-2 gap-2">
                  {composite.signals.map((sig: any) => (
                    <div key={sig.type} className="bg-muted/20 border border-border rounded p-2">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium">{SIGNAL_LABELS[sig.type] ?? sig.type}</span>
                        <div className="flex items-center gap-1">
                          {TREND_ICONS[sig.trend]}
                          <span className="text-xs font-mono">{sig.score}</span>
                        </div>
                      </div>
                      {/* Score bar */}
                      <div className="w-full bg-muted/30 rounded-full h-1.5 mb-1">
                        <div
                          className={`h-1.5 rounded-full ${
                            sig.score >= 60 ? "bg-red-500" :
                            sig.score >= 30 ? "bg-yellow-500" : "bg-green-500"
                          }`}
                          style={{ width: `${sig.score}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {sig.eventCount} events · {sig.trend}
                      </div>
                      {/* Top events */}
                      {sig.topEvents.length > 0 && (
                        <div className="mt-1 space-y-0.5">
                          {sig.topEvents.slice(0, 2).map((evt: any, i: number) => (
                            <div key={i} className="text-[10px] text-muted-foreground truncate flex items-center gap-1">
                              <span className={`w-1.5 h-1.5 rounded-full inline-block ${
                                evt.severity === "critical" ? "bg-red-500" :
                                evt.severity === "high" ? "bg-orange-500" : "bg-yellow-500"
                              }`} />
                              {evt.title}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-xs text-muted-foreground text-center py-4">
                No finance data available for this country.
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
