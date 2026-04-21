import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  BarChart3, Activity, Clock, AlertTriangle, Database, Zap,
  TrendingUp, RefreshCw, ArrowUpRight, ArrowDownRight, Minus,
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const TIME_RANGES = [
  { label: "Last 1h", hours: 1 },
  { label: "Last 6h", hours: 6 },
  { label: "Last 24h", hours: 24 },
  { label: "Last 7d", hours: 168 },
  { label: "Last 30d", hours: 720 },
];

export default function ApiUsageAnalytics() {
  const [hours, setHours] = useState(24);

  const { data: analytics, isLoading, refetch } = trpc.publicApis.getUsageAnalytics.useQuery(
    { hours }, { staleTime: STALE_STANDARD, refetchInterval: 30_000 });
  const { data: cacheStats } = trpc.publicApis.getCacheStats.useQuery(undefined, { staleTime: STALE_STANDARD, refetchInterval: 30_000 });
  const { data: l2Size } = trpc.publicApis.getL2CacheSize.useQuery(undefined, { staleTime: STALE_STANDARD, refetchInterval: 60_000 });

  const cacheHitRate = useMemo(() => {
    if (!cacheStats) return 0;
    const total = cacheStats.hits + cacheStats.misses;
    return total > 0 ? Math.round((cacheStats.hits / total) * 100) : 0;
  }, [cacheStats]);

  const maxCalls = useMemo(() => {
    if (!analytics?.topApis?.length) return 1;
    return Math.max(...analytics.topApis.map(a => a.callCount), 1);
  }, [analytics]);

  const maxHourlyCalls = useMemo(() => {
    if (!analytics?.hourlyBreakdown?.length) return 1;
    return Math.max(...analytics.hourlyBreakdown.map(h => h.calls), 1);
  }, [analytics]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">API Usage Analytics</h1>
          <p className="text-muted-foreground mt-1">
            Monitor API call volume, response times, cache performance, and error rates across all 35 integrated public APIs.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={String(hours)} onValueChange={v => setHours(Number(v))}>
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TIME_RANGES.map(r => (
                <SelectItem key={r.hours} value={String(r.hours)}>{r.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-1" /> Refresh
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard
          title="Total Calls"
          value={analytics?.totalCalls ?? 0}
          icon={<BarChart3 className="h-4 w-4" />}
          color="text-blue-500"
        />
        <StatCard
          title="Cache Hit Rate"
          value={`${cacheHitRate}%`}
          icon={<Zap className="h-4 w-4" />}
          color="text-emerald-500"
          subtitle={`${cacheStats?.hits ?? 0} hits / ${cacheStats?.misses ?? 0} misses`}
        />
        <StatCard
          title="Avg Response"
          value={`${analytics?.avgResponseTimeMs ?? 0}ms`}
          icon={<Clock className="h-4 w-4" />}
          color="text-amber-500"
        />
        <StatCard
          title="Errors"
          value={analytics?.errorCount ?? 0}
          icon={<AlertTriangle className="h-4 w-4" />}
          color="text-red-500"
        />
        <StatCard
          title="Rate Limited"
          value={analytics?.rateLimitedCalls ?? 0}
          icon={<Activity className="h-4 w-4" />}
          color="text-orange-500"
          subtitle={`${cacheStats?.rateLimitBlocks ?? 0} blocks (session)`}
        />
        <StatCard
          title="Cache Entries"
          value={`${cacheStats?.entries ?? 0} L1 / ${l2Size?.count ?? 0} L2`}
          icon={<Database className="h-4 w-4" />}
          color="text-purple-500"
          subtitle={`${cacheStats?.evictions ?? 0} evictions`}
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top APIs by Call Volume */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-blue-500" />
              Top APIs by Call Volume
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-8 bg-muted animate-pulse rounded" />
                ))}
              </div>
            ) : !analytics?.topApis?.length ? (
              <p className="text-muted-foreground text-sm py-8 text-center">No API calls recorded in this time range.</p>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-12 text-xs text-muted-foreground font-medium pb-1 border-b">
                  <div className="col-span-4">API</div>
                  <div className="col-span-4">Volume</div>
                  <div className="col-span-2 text-right">Avg ms</div>
                  <div className="col-span-2 text-right">Errors</div>
                </div>
                {analytics.topApis.map(api => (
                  <div key={api.apiName} className="grid grid-cols-12 items-center text-sm py-1.5">
                    <div className="col-span-4 font-medium truncate">{api.apiName}</div>
                    <div className="col-span-4 flex items-center gap-2">
                      <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-500 rounded-full transition-all"
                          style={{ width: `${(api.callCount / maxCalls) * 100}%` }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground w-10 text-right">{api.callCount}</span>
                    </div>
                    <div className="col-span-2 text-right">
                      <Badge variant={api.avgMs < 500 ? "secondary" : api.avgMs < 2000 ? "outline" : "destructive"} className="text-xs">
                        {api.avgMs}ms
                      </Badge>
                    </div>
                    <div className="col-span-2 text-right">
                      {api.errorRate > 0 ? (
                        <span className="text-red-500 text-xs font-medium">{api.errorRate}%</span>
                      ) : (
                        <span className="text-emerald-500 text-xs">0%</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Hourly Breakdown */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-500" />
              Hourly Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-2">
                {[...Array(8)].map((_, i) => (
                  <div key={i} className="h-6 bg-muted animate-pulse rounded" />
                ))}
              </div>
            ) : !analytics?.hourlyBreakdown?.length ? (
              <p className="text-muted-foreground text-sm py-8 text-center">No data yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-[400px] overflow-y-auto">
                {analytics.hourlyBreakdown.slice(-24).map(h => (
                  <div key={h.hour} className="flex items-center gap-2 text-xs">
                    <span className="w-14 text-muted-foreground shrink-0">
                      {h.hour.split(" ")[1] || h.hour}
                    </span>
                    <div className="flex-1 flex items-center gap-1">
                      <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden flex">
                        <div
                          className="h-full bg-blue-500"
                          style={{ width: `${((h.calls - h.cached) / maxHourlyCalls) * 100}%` }}
                          title={`${h.calls - h.cached} live calls`}
                        />
                        <div
                          className="h-full bg-emerald-500"
                          style={{ width: `${(h.cached / maxHourlyCalls) * 100}%` }}
                          title={`${h.cached} cached`}
                        />
                        {h.errors > 0 && (
                          <div
                            className="h-full bg-red-500"
                            style={{ width: `${(h.errors / maxHourlyCalls) * 100}%` }}
                            title={`${h.errors} errors`}
                          />
                        )}
                      </div>
                      <span className="w-8 text-right text-muted-foreground">{h.calls}</span>
                    </div>
                  </div>
                ))}
                <div className="flex gap-4 pt-2 text-xs text-muted-foreground border-t mt-2">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 bg-blue-500 rounded-full" /> Live</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 bg-emerald-500 rounded-full" /> Cached</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 bg-red-500 rounded-full" /> Errors</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Errors */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-red-500" />
            Recent Errors
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-8 bg-muted animate-pulse rounded" />
              ))}
            </div>
          ) : !analytics?.recentErrors?.length ? (
            <p className="text-muted-foreground text-sm py-4 text-center">No errors in this time range.</p>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {analytics.recentErrors.map((err, i) => (
                <div key={i} className="flex items-start gap-3 p-2 rounded bg-red-500/5 border border-red-500/10">
                  <Badge variant="destructive" className="text-xs shrink-0 mt-0.5">{err.apiName}</Badge>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground truncate">{err.errorMessage}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(err.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ── Stat Card ───────────────────────────────────────────────────────────────
function StatCard({ title, value, icon, color, subtitle }: {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  color: string;
  subtitle?: string;
}) {
  return (
    <Card>
      <CardContent className="pt-4 pb-3 px-4">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-muted-foreground">{title}</span>
          <span className={color}>{icon}</span>
        </div>
        <div className="text-xl font-bold text-foreground">{value}</div>
        {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
      </CardContent>
    </Card>
  );
}
