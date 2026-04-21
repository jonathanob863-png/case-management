import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { MessageSquare, Zap, Plus, Trash2, TestTube, CheckCircle, XCircle, Clock, Settings, AlertTriangle, Send } from "lucide-react";
import { PageLoadingState } from "@/components/PageLoadingState";
import { STALE_STABLE } from "../lib/queryConfig";

const PLATFORM_CONFIG: Record<string, { label: string; color: string; icon: string; webhookHelp: string }> = {
  slack: { label: "Slack", color: "text-[#4A154B]", icon: "💬", webhookHelp: "Create an Incoming Webhook in your Slack app settings at api.slack.com/apps" },
  teams: { label: "Microsoft Teams", color: "text-blue-500", icon: "🟦", webhookHelp: "Add an Incoming Webhook connector to your Teams channel" },
  google_chat: { label: "Google Chat", color: "text-green-500", icon: "💚", webhookHelp: "Create a webhook in Google Chat space settings → Apps & integrations → Webhooks" },
  email: { label: "Email", color: "text-orange-400", icon: "📧", webhookHelp: "Email notifications are sent via the platform notification system" },
};

const TEST_STATUS_ICONS: Record<string, any> = {
  untested: <Clock className="h-4 w-4 text-muted-foreground" />,
  ok: <CheckCircle className="h-4 w-4 text-green-400" />,
  failed: <XCircle className="h-4 w-4 text-red-400" />,
};

export default function WorkspaceIntegrations() {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editIntegration, setEditIntegration] = useState<any>(null);
  const [viewLogs, setViewLogs] = useState<any>(null);

  const [createForm, setCreateForm] = useState({
    name: "", platform: "slack" as "slack" | "teams" | "google_chat" | "email", webhookUrl: "", channelName: "", triggerEvents: [] as string[],
  });

  const { data: integrations = [], refetch, isLoading: integrationsLoading, error: integrationsError } = trpc.workspaceIntegrations.list.useQuery(undefined, { staleTime: STALE_STABLE });
  const { data: eventTypes = [] } = trpc.workspaceIntegrations.getEventTypes.useQuery(undefined, { staleTime: STALE_STABLE });
  const { data: eventLogs = [] } = trpc.workspaceIntegrations.getEventLog.useQuery(
    { integrationId: viewLogs?.id, limit: 20 }, { staleTime: STALE_STABLE, enabled: !!viewLogs?.id });

  const createMutation = trpc.workspaceIntegrations.create.useMutation({
    onSuccess: () => { toast.success("Integration created"); setShowCreateDialog(false); refetch(); resetForm(); },
    onError: (e: any) => toast.error("Error", { description: e.message }),
  });

  const updateMutation = trpc.workspaceIntegrations.update.useMutation({
    onSuccess: () => { toast.success("Integration updated"); setEditIntegration(null); refetch(); },
    onError: (e: any) => toast.error("Error", { description: e.message }),
  });

  const deleteMutation = trpc.workspaceIntegrations.delete.useMutation({
    onSuccess: () => { toast.success("Integration deleted"); refetch(); },
    onError: (e: any) => toast.error("Error", { description: e.message }),
  });

  const testMutation = trpc.workspaceIntegrations.test.useMutation({
    onSuccess: (d: any) => {
      if (d.success) toast.success("Test successful! Webhook is working.");
      else toast.error("Test failed", { description: d.errorMessage });
      refetch();
    },
    onError: (e: any) => toast.error("Test failed", { description: e.message }),
  });

  const sendMutation = trpc.workspaceIntegrations.sendNotification.useMutation({
    onSuccess: (d: any) => toast.success(`Sent to ${d.sent} integration(s)`),
    onError: (e: any) => toast.error("Send failed", { description: e.message }),
  });

  const resetForm = () => setCreateForm({ name: "", platform: "slack", webhookUrl: "", channelName: "", triggerEvents: [] });

  const toggleEvent = (event: string, form: any, setForm: any) => {
    const events = form.triggerEvents || [];
    setForm((f: any) => ({
      ...f,
      triggerEvents: events.includes(event) ? events.filter((e: string) => e !== event) : [...events, event],
    }));
  };

  const _pageLoading = integrationsLoading;
  const _pageError = integrationsError;


  return (

    <PageLoadingState isLoading={_pageLoading} error={_pageError}>

      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Workspace Integrations</h1>
            <p className="text-muted-foreground text-sm mt-1">Connect Slack, Teams, Google Chat, and Email for automated notifications</p>
          </div>
          <Button onClick={() => setShowCreateDialog(true)}>
            <Plus className="h-4 w-4 mr-2" />Add Integration
          </Button>
        </div>

        {/* Platform Overview */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Object.entries(PLATFORM_CONFIG).map(([key, cfg]) => {
            const count = integrations.filter((i: any) => i.platform === key).length;
            const active = integrations.filter((i: any) => i.platform === key && i.isActive).length;
            return (
              <Card key={key} className="bg-card border-border">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-2xl">{cfg.icon}</span>
                    <p className="text-foreground font-medium text-sm">{cfg.label}</p>
                  </div>
                  <p className="text-muted-foreground text-xs">{count} configured · {active} active</p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Integrations List */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-foreground text-base">Configured Integrations</CardTitle>
          </CardHeader>
          <CardContent>
            {integrations.length === 0 ? (
              <div className="text-center py-12">
                <MessageSquare className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground">No integrations configured yet.</p>
                <p className="text-muted-foreground text-sm">Add a Slack, Teams, or Google Chat webhook to receive automated alerts.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {integrations.map((integration: any) => {
                  const cfg = PLATFORM_CONFIG[integration.platform];
                  return (
                    <div key={integration.id} className="flex items-center gap-4 p-4 rounded-lg bg-muted/50 border border-border/50">
                      <span className="text-2xl">{cfg?.icon || "🔗"}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-foreground font-medium">{integration.name}</p>
                          <Badge variant="outline" className="text-xs">{cfg?.label || integration.platform}</Badge>
                          {integration.channelName && <span className="text-muted-foreground text-xs">#{integration.channelName}</span>}
                        </div>
                        <div className="flex items-center gap-3 mt-1">
                          <div className="flex items-center gap-1">
                            {TEST_STATUS_ICONS[integration.testStatus]}
                            <span className="text-xs text-muted-foreground">
                              {integration.testStatus === "ok" ? "Connected" : integration.testStatus === "failed" ? "Failed" : "Untested"}
                            </span>
                          </div>
                          <span className="text-muted-foreground text-xs">{integration.messagesSent || 0} messages sent</span>
                          {integration.triggerEvents?.length > 0 && (
                            <span className="text-muted-foreground text-xs">{integration.triggerEvents.length} event triggers</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={integration.isActive}
                          onCheckedChange={v => updateMutation.mutate({ id: integration.id, isActive: v })}
                        />
                        <Button variant="ghost" size="sm" onClick={() => testMutation.mutate({ id: integration.id })}>
                          <TestTube className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setViewLogs(integration)}>
                          <Clock className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setEditIntegration(integration)}>
                          <Settings className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm" className="text-red-400 hover:text-red-300" onClick={() => deleteMutation.mutate({ id: integration.id })}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Test Notification Panel */}
        {integrations.length > 0 && (
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-foreground text-base flex items-center gap-2">
                <Send className="h-4 w-4" />Send Test Notification
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-3">
                <Button variant="outline" size="sm" onClick={() => sendMutation.mutate({ eventType: "new_case", title: "New Case Assigned", message: "A new case has been assigned to the team.", severity: "info" })}>
                  New Case Alert
                </Button>
                <Button variant="outline" size="sm" onClick={() => sendMutation.mutate({ eventType: "razor_critical", title: "RAZOR Critical Alert", message: "A critical intelligence alert requires immediate attention.", severity: "critical" })}>
                  RAZOR Critical
                </Button>
                <Button variant="outline" size="sm" onClick={() => sendMutation.mutate({ eventType: "gdpr_breach", title: "GDPR Breach Detected", message: "A potential GDPR breach has been logged. 72-hour notification window started.", severity: "warning" })}>
                  GDPR Breach
                </Button>
                <Button variant="outline" size="sm" onClick={() => sendMutation.mutate({ eventType: "daily_brief_ready", title: "Daily Brief Ready", message: "Today's operations brief has been generated and is ready for review.", severity: "info" })}>
                  Daily Brief Ready
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Create Dialog */}
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogContent className="bg-card border-border max-w-lg">
            <DialogHeader><DialogTitle className="text-foreground">Add Integration</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-foreground">Name *</Label>
                  <Input value={createForm.name} onChange={e => setCreateForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Ops Team Slack" className="bg-muted border-border text-foreground" />
                </div>
                <div>
                  <Label className="text-foreground">Platform</Label>
                  <Select value={createForm.platform} onValueChange={v => setCreateForm(f => ({ ...f, platform: v as any }))}>
                    <SelectTrigger className="bg-muted border-border text-foreground"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      {Object.entries(PLATFORM_CONFIG).map(([key, cfg]) => (
                        <SelectItem key={key} value={key}>{cfg.icon} {cfg.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {createForm.platform !== "email" && (
                <div>
                  <Label className="text-foreground">Webhook URL *</Label>
                  <Input value={createForm.webhookUrl} onChange={e => setCreateForm(f => ({ ...f, webhookUrl: e.target.value }))} placeholder="https://hooks.slack.com/services/..." className="bg-muted border-border text-foreground" />
                  <p className="text-muted-foreground text-xs mt-1">{PLATFORM_CONFIG[createForm.platform]?.webhookHelp}</p>
                </div>
              )}

              <div>
                <Label className="text-foreground">Channel Name (optional)</Label>
                <Input value={createForm.channelName} onChange={e => setCreateForm(f => ({ ...f, channelName: e.target.value }))} placeholder="e.g. ops-alerts" className="bg-muted border-border text-foreground" />
              </div>

              <div>
                <Label className="text-foreground mb-2 block">Trigger Events (leave empty for all events)</Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                  {eventTypes.map((et: any) => (
                    <div key={et.value} className="flex items-center gap-2">
                      <Checkbox
                        id={et.value}
                        checked={createForm.triggerEvents.includes(et.value)}
                        onCheckedChange={() => toggleEvent(et.value, createForm, setCreateForm)}
                      />
                      <label htmlFor={et.value} className="text-foreground text-xs cursor-pointer">{et.label}</label>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => { setShowCreateDialog(false); resetForm(); }}>Cancel</Button>
                <Button onClick={() => createMutation.mutate(createForm)} disabled={!createForm.name}>Create</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Event Log Dialog */}
        <Dialog open={!!viewLogs} onOpenChange={() => setViewLogs(null)}>
          <DialogContent className="bg-card border-border max-w-2xl">
            <DialogHeader><DialogTitle className="text-foreground">Event Log — {viewLogs?.name}</DialogTitle></DialogHeader>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {eventLogs.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No events logged yet.</p>
              ) : (
                eventLogs.map((log: any) => (
                  <div key={log.id} className="flex items-start gap-3 p-3 rounded bg-muted/50">
                    {log.status === "sent" ? <CheckCircle className="h-4 w-4 text-green-400 mt-0.5 shrink-0" /> : <XCircle className="h-4 w-4 text-red-400 mt-0.5 shrink-0" />}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-foreground text-sm font-medium">{log.eventType}</span>
                        <Badge variant="outline" className={`text-xs ${log.status === "sent" ? "text-green-400" : "text-red-400"}`}>{log.status}</Badge>
                      </div>
                      {log.errorMessage && <p className="text-red-400 text-xs mt-1">{log.errorMessage}</p>}
                      <p className="text-muted-foreground text-xs">{new Date(log.createdAt).toLocaleString()}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>

    </PageLoadingState>

  );
}
