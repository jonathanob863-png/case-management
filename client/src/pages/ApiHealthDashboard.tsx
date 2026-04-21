/**
 * API Health Dashboard — Real-time status of all 35 integrated public APIs
 * Shows configuration status, live health checks, response times, and usage tiers.
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Activity, CheckCircle2, XCircle, AlertTriangle, Clock,
  Globe, Shield, Search, RefreshCw, Loader2, ExternalLink,
  Zap, Lock, Unlock, Filter, BarChart2, Server,
} from "lucide-react";
import { toast } from "sonner";
import { STALE_STANDARD } from "../lib/queryConfig";

/* ─── Types ─────────────────────────────────────────────────────────────── */

interface ApiEntry {
  id: string;
  name: string;
  category: string;
  baseUrl: string;
  authType: "none" | "apiKey" | "basic";
  tier: number;
  envVar: string | null;
}

interface HealthResult {
  id: string;
  status: "ok" | "error" | "unconfigured" | "pending";
  latencyMs?: number;
  error?: string;
}

/* ─── Constants ─────────────────────────────────────────────────────────── */

const TIER_CONFIG = {
  1: { label: "Free", color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20", icon: Unlock },
  2: { label: "API Key", color: "bg-amber-500/10 text-amber-400 border-amber-500/20", icon: Lock },
  3: { label: "Premium", color: "bg-purple-500/10 text-purple-400 border-purple-500/20", icon: Shield },
};

const STATUS_CONFIG = {
  ok: { label: "Healthy", color: "text-emerald-400", bg: "bg-emerald-500/10", icon: CheckCircle2 },
  error: { label: "Error", color: "text-red-400", bg: "bg-red-500/10", icon: XCircle },
  unconfigured: { label: "Not Configured", color: "text-zinc-500", bg: "bg-zinc-500/10", icon: AlertTriangle },
  pending: { label: "Checking...", color: "text-blue-400", bg: "bg-blue-500/10", icon: Loader2 },
};

const CATEGORIES = [
  "All",
  "Sanctions & Law Enforcement",
  "Threat Intelligence",
  "Corporate & Financial",
  "Financial Crime",
  "Geolocation & Risk",
  "News & Media",
  "Validation",
  "Utility",
];

/* ─── Component ─────────────────────────────────────────────────────────── */

export default function ApiHealthDashboard() {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [tierFilter, setTierFilter] = useState<number | null>(null);
  const [healthResults, setHealthResults] = useState<Record<string, HealthResult>>({});
  const [isChecking, setIsChecking] = useState(false);

  // Fetch registry from server
  const registryQuery = trpc.publicApis.getRegistry.useQuery(undefined, { staleTime: STALE_STANDARD });
  const healthCheckMut = trpc.publicApis.healthCheck.useMutation();
  const cacheStatsQ = trpc.publicApis.getCacheStats.useQuery(undefined, { staleTime: STALE_STANDARD, refetchInterval: 15_000 });
  const invalidateCacheMut = trpc.publicApis.invalidateCache.useMutation({
    onSuccess: (r) => { toast.success(`Cleared ${r.cleared} cache entries`); cacheStatsQ.refetch(); },
  });

  const registry: ApiEntry[] = registryQuery.data ?? [];

  // Filtered list
  const filtered = useMemo(() => {
    return registry.filter((api) => {
      const matchSearch = !search || api.name.toLowerCase().includes(search.toLowerCase()) || api.id.toLowerCase().includes(search.toLowerCase());
      const matchCategory = categoryFilter === "All" || api.category === categoryFilter;
      const matchTier = tierFilter === null || api.tier === tierFilter;
      return matchSearch && matchCategory && matchTier;
    });
  }, [registry, search, categoryFilter, tierFilter]);

  // Stats
  const stats = useMemo(() => {
    const total = registry.length;
    const free = registry.filter((a) => a.tier === 1).length;
    const apiKey = registry.filter((a) => a.tier === 2).length;
    const premium = registry.filter((a) => a.tier === 3).length;
    const healthy = Object.values(healthResults).filter((h) => h.status === "ok").length;
    const errors = Object.values(healthResults).filter((h) => h.status === "error").length;
    const unconfigured = Object.values(healthResults).filter((h) => h.status === "unconfigured").length;
    return { total, free, apiKey, premium, healthy, errors, unconfigured };
  }, [registry, healthResults]);

  // Run health checks
  const runHealthChecks = async () => {
    setIsChecking(true);
    toast.info("Running health checks on all APIs...");

    // Set all to pending
    const pending: Record<string, HealthResult> = {};
    registry.forEach((api) => {
      pending[api.id] = { id: api.id, status: "pending" };
    });
    setHealthResults(pending);

    // Check each API sequentially (to avoid rate limits)
    for (const api of registry) {
      try {
        const start = Date.now();
        const result = await healthCheckMut.mutateAsync({ apiId: api.id });
        const latencyMs = Date.now() - start;
        setHealthResults((prev) => ({
          ...prev,
          [api.id]: {
            id: api.id,
            status: result.ok ? "ok" : result.unconfigured ? "unconfigured" : "error",
            latencyMs,
            error: result.error,
          },
        }));
      } catch (err: any) {
        setHealthResults((prev) => ({
          ...prev,
          [api.id]: {
            id: api.id,
            status: "error",
            error: err.message,
          },
        }));
      }
    }

    setIsChecking(false);
    toast.success("Health check complete");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Activity className="h-7 w-7 text-blue-400" />
            API Health Dashboard
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Monitor the status and configuration of all {registry.length} integrated public APIs
          </p>
        </div>
        <Button
          onClick={runHealthChecks}
          disabled={isChecking || registry.length === 0}
          className="gap-2"
        >
          {isChecking ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          {isChecking ? "Checking..." : "Run Health Check"}
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        <StatCard label="Total APIs" value={stats.total} icon={Globe} color="text-blue-400" />
        <StatCard label="Free (Tier 1)" value={stats.free} icon={Unlock} color="text-emerald-400" />
        <StatCard label="API Key (Tier 2)" value={stats.apiKey} icon={Lock} color="text-amber-400" />
        <StatCard label="Premium (Tier 3)" value={stats.premium} icon={Shield} color="text-purple-400" />
        <StatCard label="Healthy" value={stats.healthy} icon={CheckCircle2} color="text-emerald-400" />
        <StatCard label="Errors" value={stats.errors} icon={XCircle} color="text-red-400" />
        <StatCard label="Unconfigured" value={stats.unconfigured} icon={AlertTriangle} color="text-zinc-500" />
      </div>

      {/* Cache & Rate Limit Stats */}
      {cacheStatsQ.data && (
        <div className="bg-card/50 border border-border rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Server className="h-4 w-4 text-cyan-400" /> Cache & Rate Limiting
            </h3>
            <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => invalidateCacheMut.mutate({})}>
              <RefreshCw className="h-3 w-3" /> Clear Cache
            </Button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-background/50 rounded-md p-2.5 text-center">
              <div className="text-lg font-bold text-emerald-400">{cacheStatsQ.data.hits}</div>
              <div className="text-[10px] text-muted-foreground">Cache Hits</div>
            </div>
            <div className="bg-background/50 rounded-md p-2.5 text-center">
              <div className="text-lg font-bold text-amber-400">{cacheStatsQ.data.misses}</div>
              <div className="text-[10px] text-muted-foreground">Cache Misses</div>
            </div>
            <div className="bg-background/50 rounded-md p-2.5 text-center">
              <div className="text-lg font-bold text-blue-400">{cacheStatsQ.data.cacheSize}</div>
              <div className="text-[10px] text-muted-foreground">Cached Entries</div>
            </div>
            <div className="bg-background/50 rounded-md p-2.5 text-center">
              <div className="text-lg font-bold text-zinc-400">{cacheStatsQ.data.evictions}</div>
              <div className="text-[10px] text-muted-foreground">Evictions</div>
            </div>
            <div className="bg-background/50 rounded-md p-2.5 text-center">
              <div className="text-lg font-bold text-red-400">{cacheStatsQ.data.rateLimitBlocks}</div>
              <div className="text-[10px] text-muted-foreground">Rate Limit Blocks</div>
            </div>
          </div>
          {cacheStatsQ.data.hits + cacheStatsQ.data.misses > 0 && (
            <div className="mt-2 text-[10px] text-muted-foreground text-center">
              Hit rate: {((cacheStatsQ.data.hits / (cacheStatsQ.data.hits + cacheStatsQ.data.misses)) * 100).toFixed(1)}%
            </div>
          )}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search APIs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-2.5 py-1 rounded text-xs transition-colors ${
                categoryFilter === cat
                  ? "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                  : "bg-muted/30 text-muted-foreground hover:text-foreground border border-transparent"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          {[null, 1, 2, 3].map((t) => (
            <button
              key={String(t)}
              onClick={() => setTierFilter(t)}
              className={`px-2.5 py-1 rounded text-xs transition-colors ${
                tierFilter === t
                  ? "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                  : "bg-muted/30 text-muted-foreground hover:text-foreground border border-transparent"
              }`}
            >
              {t === null ? "All Tiers" : `Tier ${t}`}
            </button>
          ))}
        </div>
      </div>

      {/* API Table */}
      {registryQuery.isLoading ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          Loading API registry...
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/30 border-b border-border">
                <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">API</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Category</th>
                <th className="text-center px-4 py-3 text-xs font-medium text-muted-foreground">Tier</th>
                <th className="text-center px-4 py-3 text-xs font-medium text-muted-foreground">Auth</th>
                <th className="text-center px-4 py-3 text-xs font-medium text-muted-foreground">Status</th>
                <th className="text-right px-4 py-3 text-xs font-medium text-muted-foreground">Latency</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Env Variable</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((api) => {
                const health = healthResults[api.id];
                const tierCfg = TIER_CONFIG[api.tier as 1 | 2 | 3] || TIER_CONFIG[1];
                const TierIcon = tierCfg.icon;
                const statusCfg = health ? STATUS_CONFIG[health.status] : null;
                const StatusIcon = statusCfg?.icon;

                return (
                  <tr key={api.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Server className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                        <div>
                          <div className="font-medium text-foreground text-xs">{api.name}</div>
                          <a
                            href={api.baseUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] text-muted-foreground hover:text-blue-400 flex items-center gap-0.5"
                          >
                            {api.baseUrl} <ExternalLink className="h-2 w-2" />
                          </a>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-muted-foreground">{api.category}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${tierCfg.color}`}>
                        <TierIcon className="h-2.5 w-2.5 mr-0.5" />
                        {tierCfg.label}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-xs text-muted-foreground capitalize">{api.authType}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {statusCfg && StatusIcon ? (
                        <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${statusCfg.bg} ${statusCfg.color}`}>
                          <StatusIcon className={`h-3 w-3 ${health?.status === "pending" ? "animate-spin" : ""}`} />
                          {statusCfg.label}
                        </div>
                      ) : (
                        <span className="text-[10px] text-zinc-600">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {health?.latencyMs !== undefined ? (
                        <span className={`text-xs font-mono ${
                          health.latencyMs < 500 ? "text-emerald-400" :
                          health.latencyMs < 2000 ? "text-amber-400" : "text-red-400"
                        }`}>
                          {health.latencyMs}ms
                        </span>
                      ) : (
                        <span className="text-[10px] text-zinc-600">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {api.envVar ? (
                        <code className="text-[10px] font-mono bg-muted/50 px-1.5 py-0.5 rounded text-muted-foreground">
                          {api.envVar}
                        </code>
                      ) : (
                        <span className="text-[10px] text-emerald-400">No key needed</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Search className="h-5 w-5 mr-2" />
              No APIs match your filters
            </div>
          )}
        </div>
      )}

      {/* API Key Configuration Guide */}
      <div className="border border-border rounded-lg p-5 bg-muted/10">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-3">
          <Lock className="h-4 w-4 text-amber-400" />
          API Key Configuration Guide
        </h3>
        <p className="text-xs text-muted-foreground mb-4">
          Tier 1 APIs work immediately with no configuration. Tier 2 and 3 APIs require API keys to be configured in Settings &rarr; Secrets.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {registry
            .filter((a) => a.envVar)
            .map((api) => (
              <div key={api.id} className="flex items-start gap-2 p-2.5 rounded bg-muted/20 border border-border/50">
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium text-foreground">{api.name}</div>
                  <code className="text-[10px] font-mono text-muted-foreground">{api.envVar}</code>
                  <div className="mt-1">
                    <a
                      href={getSignupUrl(api.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] text-blue-400 hover:text-blue-300 flex items-center gap-0.5"
                    >
                      Get API key <ExternalLink className="h-2 w-2" />
                    </a>
                  </div>
                </div>
                <Badge variant="outline" className={`text-[10px] px-1.5 py-0 flex-shrink-0 ${TIER_CONFIG[api.tier as 1 | 2 | 3]?.color}`}>
                  Tier {api.tier}
                </Badge>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}

/* ─── Sub-Components ────────────────────────────────────────────────────── */

function StatCard({ label, value, icon: Icon, color }: { label: string; value: number; icon: any; color: string }) {
  return (
    <div className="bg-card/50 border border-border/50 rounded-lg p-3 text-center">
      <Icon className={`h-4 w-4 mx-auto mb-1 ${color}`} />
      <div className="text-xl font-bold text-foreground">{value}</div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}

/* ─── Helpers ───────────────────────────────────────────────────────────── */

function getSignupUrl(apiId: string): string {
  const urls: Record<string, string> = {
    opencorporates: "https://api.opencorporates.com/documentation/API-Reference",
    etherscan: "https://etherscan.io/apis",
    hibp: "https://haveibeenpwned.com/API/Key",
    securitytrails: "https://securitytrails.com/corp/api",
    pulsedive: "https://pulsedive.com/api/",
    intelligencex: "https://intelx.io/signup",
    censys: "https://search.censys.io/register",
    ip2proxy: "https://www.ip2location.com/web-service/ip2proxy",
    gnews: "https://gnews.io/register",
    newsdata: "https://newsdata.io/register",
    guardian: "https://open-platform.theguardian.com/access/",
    openweathermap: "https://openweathermap.org/api",
    iqair: "https://www.iqair.com/air-pollution-data-api",
    veriphone: "https://veriphone.io/",
    numverify: "https://numverify.com/product",
    calendarific: "https://calendarific.com/signup",
    linkpreview: "https://www.linkpreview.net/",
  };
  return urls[apiId] || "#";
}
