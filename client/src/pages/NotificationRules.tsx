import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, Bell, Plus, Trash2, Activity, CheckCircle, Download } from "lucide-react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { STALE_STANDARD } from "../lib/queryConfig";

const TRIGGER_VALUE_HINTS: Record<string, string> = {
  razor_severity: "Severity threshold (e.g. HIGH)",
  razor_keyword: "Keyword to match (e.g. London)",
  razor_country: "Country name (e.g. France)",
  case_status_change: "Status to watch (e.g. escalated)",
  country_risk_change: "Country name (blank = all)",
  iso_overdue_action: "",
  case_sla_breach: "",
  new_case_high_priority: "",
};

const TRIGGER_NEEDS_VALUE = new Set(["razor_severity", "razor_keyword", "razor_country", "case_status_change", "country_risk_change"]);

export default function NotificationRules() {
  
  const [showDialog, setShowDialog] = useState(false);
  const [activeTab, setActiveTab] = useState<"rules" | "log">("rules");
  const [form, setForm] = useState({
    name: "", triggerType: "razor_severity", triggerValue: "HIGH",
    notifyViaInApp: true, notifyViaOwner: false, isGlobal: false,
  });

  const { data: rules = [], isLoading, refetch } = trpc.notificationRules.list.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: logs = [], isLoading: logsLoading } = trpc.notificationRules.recentLogs.useQuery({ limit: 20 });
  const { data: triggerTypes = [] } = trpc.notificationRules.getTriggerTypes.useQuery(undefined, { staleTime: STALE_STANDARD });

  const createMutation = trpc.notificationRules.create.useMutation({
    onSuccess: () => { toast.success("Rule created"); setShowDialog(false); refetch(); },
    onError: (e) => toast.error(`Failed: ${e.message}`),
  });

  const toggleMutation = trpc.notificationRules.toggle.useMutation({
    onSuccess: () => refetch(),
  });

  const deleteMutation = trpc.notificationRules.delete.useMutation({
    onSuccess: () => { toast.success("Rule deleted"); refetch(); },
  });

  const selectedTrigger = (triggerTypes as any[]).find((t: any) => t.key === form.triggerType);

  return (
    <div className="min-h-screen bg-background text-foreground p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-orange-500/20 rounded-lg border border-orange-500/30">
            <Bell size={20} className="text-orange-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Notification Rules</h1>
            <p className="text-sm text-muted-foreground">Configure automated alerts for intelligence events, case changes, and compliance triggers</p>
          </div>
        </div>
        <Button size="sm" className="bg-orange-600 hover:bg-orange-700" onClick={() => setShowDialog(true)}>
          <Plus size={14} className="mr-1" /> New Rule
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-4 bg-card/30 rounded-lg p-1 w-fit">
        {[["rules", "Rules"], ["log", "Activity Log"]].map(([tab, label]) => (
          <button key={tab} onClick={() => setActiveTab(tab as any)}
            className={`px-4 py-1.5 rounded text-sm font-medium transition-colors ${activeTab === tab ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
            {label}
          </button>
        ))}
      </div>

      {activeTab === "rules" && (
        <>
          {isLoading ? (
            <div className="flex items-center justify-center py-20"><Loader2 className="animate-spin text-orange-400" /></div>
          ) : (
            <div className="space-y-2">
              {(rules as any[]).length === 0 ? (
                <div className="text-center py-16 text-muted-foreground">
                  <Bell size={40} className="mx-auto mb-3 opacity-30" />
                  <p>No notification rules yet. Create one to start receiving automated alerts.</p>
                </div>
              ) : (rules as any[]).map((rule: any) => {
                const trigger = (triggerTypes as any[]).find((t: any) => t.key === rule.trigger_type);
                return (
                  <div key={rule.id} className="bg-card/30 border border-border/50 rounded-lg p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Switch checked={!!rule.is_active}
                        onCheckedChange={v => toggleMutation.mutate({ id: rule.id, isActive: v })} />
                      <div>
                        <div className="font-medium text-foreground">{rule.name}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {trigger?.label ?? rule.trigger_type}
                          {rule.trigger_value && <span className="text-orange-400 ml-1">→ {rule.trigger_value}</span>}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          {rule.notify_via_in_app && <Badge className="text-xs bg-blue-500/20 text-primary border-blue-500/30">In-App</Badge>}
                          {rule.notify_via_owner && <Badge className="text-xs bg-purple-500/20 text-purple-400 border-purple-500/30">Owner Alert</Badge>}
                          {rule.is_global && <Badge className="text-xs bg-muted/20 text-muted-foreground border-border/30">Global</Badge>}
                        </div>
                      </div>
                    </div>
                    <Button size="sm" variant="outline" className="border-red-500/30 text-red-400 hover:bg-red-500/10 h-7"
                      onClick={() => { if (confirm("Delete this rule?")) deleteMutation.mutate({ id: rule.id }); }}>
                      <Trash2 size={12} />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {activeTab === "log" && (
        <>
          {/* CSV export */}
          {(logs as any[]).length > 0 && (
            <div className="flex justify-end mb-3">
              <Button
                size="sm"
                variant="outline"
                className="border-border text-foreground hover:bg-muted gap-1.5"
                onClick={() => {
                  const rows = (logs as any[]).map((l: any) => [
                    l.id, l.rule_name ?? '', l.event_type ?? '', new Date(l.fired_at).toISOString()
                  ]);
                  const csv = ['ID,Rule Name,Event Type,Fired At', ...rows.map(r => r.map(String).join(','))].join('\n');
                  const blob = new Blob([csv], { type: 'text/csv' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url; a.download = `notification-log-${new Date().toISOString().slice(0,10)}.csv`;
                  a.click(); URL.revokeObjectURL(url);
                }}
              >
                <Download size={13} /> Export CSV
              </Button>
            </div>
          )}
          {logsLoading ? (
            <div className="flex items-center justify-center py-20"><Loader2 className="animate-spin text-orange-400" /></div>
          ) : (
            <div className="space-y-2">
              {(logs as any[]).length === 0 ? (
                <div className="text-center py-16 text-muted-foreground">
                  <Activity size={40} className="mx-auto mb-3 opacity-30" />
                  <p>No rule firings yet. Rules will appear here when triggered.</p>
                </div>
              ) : (logs as any[]).map((log: any) => (
                <div key={log.id} className="bg-card/30 border border-border/50 rounded-lg p-3 flex items-center gap-3">
                  <CheckCircle size={14} className="text-emerald-400 flex-shrink-0" />
                  <div className="flex-1">
                    <div className="text-sm font-medium text-foreground">{log.rule_name ?? "Unknown Rule"}</div>
                    <div className="text-xs text-muted-foreground">{log.event_type} · {new Date(log.fired_at).toLocaleString()}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Create Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="bg-background border-border text-foreground max-w-md">
          <DialogHeader><DialogTitle>New Notification Rule</DialogTitle></DialogHeader>
          <div className="space-y-3 mt-2">
            <Input placeholder="Rule Name *" value={form.name}
              onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
              className="bg-card border-border text-foreground" />

            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Trigger</Label>
              <Select value={form.triggerType} onValueChange={v => setForm(p => ({ ...p, triggerType: v, triggerValue: "" }))}>
                <SelectTrigger className="bg-card border-border text-foreground"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {(triggerTypes as any[]).map((t: any) => (
                    <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedTrigger && <p className="text-xs text-muted-foreground mt-1">{selectedTrigger.description}</p>}
            </div>

            {TRIGGER_NEEDS_VALUE.has(form.triggerType) && (
              <Input placeholder={TRIGGER_VALUE_HINTS[form.triggerType] ?? "Value"} value={form.triggerValue}
                onChange={e => setForm(p => ({ ...p, triggerValue: e.target.value }))}
                className="bg-card border-border text-foreground" />
            )}

            <div className="border border-border rounded-lg p-3 space-y-2">
              <div className="text-xs text-muted-foreground uppercase tracking-wider">Notification Channels</div>
              <div className="flex items-center justify-between">
                <Label className="text-sm text-foreground">In-App Notification</Label>
                <Switch checked={form.notifyViaInApp} onCheckedChange={v => setForm(p => ({ ...p, notifyViaInApp: v }))} />
              </div>
              <div className="flex items-center justify-between">
                <Label className="text-sm text-foreground">Owner Alert (email)</Label>
                <Switch checked={form.notifyViaOwner} onCheckedChange={v => setForm(p => ({ ...p, notifyViaOwner: v }))} />
              </div>
            </div>

            <Button className="w-full bg-orange-600 hover:bg-orange-700"
              onClick={() => createMutation.mutate(form)}
              disabled={!form.name || createMutation.isPending}>
              {createMutation.isPending ? <Loader2 size={14} className="animate-spin mr-1" /> : null}
              Create Rule
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
