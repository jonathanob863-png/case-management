import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Loader2, Bell, BellOff, Settings, History, Play, CheckCircle2,
  AlertTriangle, XCircle, Clock, Shield, TrendingDown, RefreshCw
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const ALERT_TYPE_CONFIG: Record<string, { icon: React.ReactNode; label: string; color: string }> = {
  stale: { icon: <Clock className="h-4 w-4" />, label: "Stale Feed", color: "bg-amber-500/10 text-amber-400 border-amber-500/30" },
  error: { icon: <XCircle className="h-4 w-4" />, label: "Feed Error", color: "bg-red-500/10 text-red-400 border-red-500/30" },
  quality_drop: { icon: <TrendingDown className="h-4 w-4" />, label: "Quality Drop", color: "bg-orange-500/10 text-orange-400 border-orange-500/30" },
};

const SEVERITY_COLORS: Record<string, string> = {
  critical: "bg-red-500/10 text-red-400 border-red-500/30",
  warning: "bg-amber-500/10 text-amber-400 border-amber-500/30",
  info: "bg-blue-500/10 text-blue-400 border-blue-500/30",
};

export default function FeedAlertSettings() {
  const [tab, setTab] = useState("config");

  const { data: config, isLoading: loadingConfig, refetch: refetchConfig } = trpc.rssFeeds.alertConfigGet.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: history, isLoading: loadingHistory, refetch: refetchHistory } = trpc.rssFeeds.alertHistoryGet.useQuery(undefined, { staleTime: STALE_STANDARD });

  const updateMut = trpc.rssFeeds.alertConfigUpdate.useMutation({
    onSuccess: () => { toast.success("Alert configuration saved"); refetchConfig(); },
    onError: (e) => toast.error(e.message),
  });
  const scanMut = trpc.rssFeeds.alertRunScan.useMutation({
    onSuccess: (d) => {
      toast.success(`Scan complete: ${d.scanned} feeds checked, ${d.alerts} alerts generated`);
      refetchHistory();
    },
    onError: (e) => toast.error(e.message),
  });
  const ackMut = trpc.rssFeeds.alertAcknowledge.useMutation({
    onSuccess: () => { toast.success("Alert acknowledged"); refetchHistory(); },
    onError: (e) => toast.error(e.message),
  });

  const alerts = history ?? [];
  const unacknowledged = alerts.filter(a => !a.acknowledged).length;

  // Local state for config form
  const [formState, setFormState] = useState<null | {
    enabled: boolean;
    staleThresholdHours: number;
    errorThreshold: number;
    qualityScoreThreshold: number;
    notifyOnStale: boolean;
    notifyOnError: boolean;
    notifyOnQualityDrop: boolean;
    digestMode: "immediate" | "daily" | "weekly";
  }>(null);

  const cfg = formState ?? config ?? {
    enabled: false, staleThresholdHours: 24, errorThreshold: 3,
    qualityScoreThreshold: 40, notifyOnStale: true, notifyOnError: true,
    notifyOnQualityDrop: true, digestMode: "immediate" as const,
  };

  const updateField = <K extends keyof typeof cfg>(key: K, value: typeof cfg[K]) => {
    setFormState(prev => ({ ...(prev ?? cfg), [key]: value }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Feed Health Alerts</h1>
          <p className="text-muted-foreground mt-1">Configure automated alerts for stale feeds, errors, and quality drops</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => scanMut.mutate()} disabled={scanMut.isPending} className="gap-2">
            {scanMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            Run Scan Now
          </Button>
          {unacknowledged > 0 && (
            <Badge variant="destructive" className="self-center">{unacknowledged} unread</Badge>
          )}
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="config" className="gap-2"><Settings className="h-4 w-4" /> Configuration</TabsTrigger>
          <TabsTrigger value="history" className="gap-2">
            <History className="h-4 w-4" /> Alert History
            {unacknowledged > 0 && <Badge variant="destructive" className="ml-1 text-[10px] h-5 px-1.5">{unacknowledged}</Badge>}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="config" className="space-y-6 mt-4">
          {loadingConfig ? (
            <div className="flex items-center justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
          ) : (
            <>
              {/* Master toggle */}
              <Card>
                <CardContent className="py-5 px-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {cfg.enabled ? <Bell className="h-5 w-5 text-emerald-400" /> : <BellOff className="h-5 w-5 text-muted-foreground" />}
                      <div>
                        <h3 className="font-semibold">Feed Health Alerting</h3>
                        <p className="text-sm text-muted-foreground">Automatically scan feeds and send notifications when issues are detected</p>
                      </div>
                    </div>
                    <Switch checked={cfg.enabled} onCheckedChange={v => updateField("enabled", v)} />
                  </div>
                </CardContent>
              </Card>

              {/* Alert Types */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className={!cfg.enabled ? "opacity-50 pointer-events-none" : ""}>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Clock className="h-4 w-4 text-amber-400" /> Stale Feed Detection
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-sm">Enabled</label>
                      <Switch checked={cfg.notifyOnStale} onCheckedChange={v => updateField("notifyOnStale", v)} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground">Stale threshold (hours)</label>
                      <Input type="number" value={cfg.staleThresholdHours} onChange={e => updateField("staleThresholdHours", parseInt(e.target.value) || 24)} min={1} max={168} />
                    </div>
                  </CardContent>
                </Card>

                <Card className={!cfg.enabled ? "opacity-50 pointer-events-none" : ""}>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <XCircle className="h-4 w-4 text-red-400" /> Error Threshold
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-sm">Enabled</label>
                      <Switch checked={cfg.notifyOnError} onCheckedChange={v => updateField("notifyOnError", v)} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground">Consecutive errors before alert</label>
                      <Input type="number" value={cfg.errorThreshold} onChange={e => updateField("errorThreshold", parseInt(e.target.value) || 3)} min={1} max={50} />
                    </div>
                  </CardContent>
                </Card>

                <Card className={!cfg.enabled ? "opacity-50 pointer-events-none" : ""}>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <TrendingDown className="h-4 w-4 text-orange-400" /> Quality Score Drop
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-sm">Enabled</label>
                      <Switch checked={cfg.notifyOnQualityDrop} onCheckedChange={v => updateField("notifyOnQualityDrop", v)} />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground">Minimum quality score (0-100)</label>
                      <Input type="number" value={cfg.qualityScoreThreshold} onChange={e => updateField("qualityScoreThreshold", parseInt(e.target.value) || 40)} min={0} max={100} />
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Digest Mode */}
              <Card className={!cfg.enabled ? "opacity-50 pointer-events-none" : ""}>
                <CardContent className="py-5 px-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-medium text-sm">Notification Digest Mode</h3>
                      <p className="text-xs text-muted-foreground mt-1">Choose how frequently alert notifications are sent</p>
                    </div>
                    <Select value={cfg.digestMode} onValueChange={v => updateField("digestMode", v as any)}>
                      <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="immediate">Immediate</SelectItem>
                        <SelectItem value="daily">Daily Digest</SelectItem>
                        <SelectItem value="weekly">Weekly Digest</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>

              {/* Save */}
              <div className="flex justify-end">
                <Button
                  onClick={() => updateMut.mutate(cfg)}
                  disabled={updateMut.isPending}
                  className="gap-2"
                >
                  {updateMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shield className="h-4 w-4" />}
                  Save Configuration
                </Button>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-4 mt-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">{alerts.length} alerts total, {unacknowledged} unacknowledged</p>
            <Button variant="outline" size="sm" onClick={() => refetchHistory()} className="gap-1">
              <RefreshCw className="h-3 w-3" /> Refresh
            </Button>
          </div>

          {loadingHistory ? (
            <div className="flex items-center justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
          ) : alerts.length === 0 ? (
            <Card>
              <CardContent className="py-16 text-center">
                <CheckCircle2 className="h-12 w-12 mx-auto text-emerald-400/30 mb-4" />
                <h3 className="text-lg font-medium mb-1">No alerts</h3>
                <p className="text-sm text-muted-foreground">All feeds are healthy. Run a scan to check for issues.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {alerts.map((alert) => {
                const typeConfig = ALERT_TYPE_CONFIG[alert.alertType] ?? { icon: <AlertTriangle className="h-4 w-4" />, label: alert.alertType, color: "bg-muted" };
                const sevColor = SEVERITY_COLORS[alert.severity] ?? SEVERITY_COLORS.info;
                return (
                  <Card key={alert.id} className={`transition-all ${alert.acknowledged ? "opacity-50" : ""}`}>
                    <CardContent className="py-3 px-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <div className={`p-1.5 rounded-md mt-0.5 ${sevColor}`}>{typeConfig.icon}</div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-0.5">
                              <span className="font-medium text-sm">{alert.feedName}</span>
                              <Badge variant="outline" className={`text-[10px] ${typeConfig.color}`}>{typeConfig.label}</Badge>
                              <Badge variant="outline" className={`text-[10px] ${sevColor}`}>{alert.severity}</Badge>
                              {alert.acknowledged && <Badge variant="outline" className="text-[10px] text-muted-foreground">Acknowledged</Badge>}
                            </div>
                            <p className="text-xs text-muted-foreground">{alert.message}</p>
                            <p className="text-[10px] text-muted-foreground/50 mt-1">{new Date(alert.createdAt).toLocaleString()}</p>
                          </div>
                        </div>
                        {!alert.acknowledged && (
                          <Button variant="ghost" size="sm" onClick={() => ackMut.mutate({ id: alert.id })} className="text-xs shrink-0">
                            <CheckCircle2 className="h-3 w-3 mr-1" /> Ack
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
