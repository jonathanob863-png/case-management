/**
 * Auto-Escalation Rules — RAZOR Workspace View
 * 
 * Manage escalation rules that auto-promote high-severity OSINT items.
 * Includes rule CRUD, stats dashboard, and recent escalation event log.
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { GuardrailConfirmDialog } from "@/components/GuardrailConfirmDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  AlertTriangle, Plus, Trash2, Edit, Zap, Shield, Clock,
  Activity, ChevronDown, ChevronUp, Settings2,
} from "lucide-react";
import { STALE_STABLE } from "../../lib/queryConfig";

const SEV_COLORS: Record<string, string> = {
  low: "bg-blue-900/60 text-blue-300",
  medium: "bg-yellow-900/60 text-yellow-300",
  high: "bg-orange-900/60 text-orange-300",
  critical: "bg-red-900/60 text-red-300",
};

const WORKSPACE_OPTIONS = [
  "cyber_security", "financial_crime", "geopolitical", "physical_security",
  "insider_threat", "reputational", "compliance", "supply_chain",
  "executive_protection", "general",
];

const CATEGORY_OPTIONS = [
  "cyber_security", "financial_crime", "geopolitical", "physical_security",
  "insider_threat", "reputational", "compliance", "supply_chain", "terrorism",
  "sanctions", "fraud", "data_breach", "espionage",
];

export default function EscalationRulesView() {
  const [showCreate, setShowCreate] = useState(false);
  const [editingRule, setEditingRule] = useState<any | null>(null);
  const [expandedRule, setExpandedRule] = useState<number | null>(null);

  const utils = trpc.useUtils();
  const { data: rules = [], isLoading } = trpc.escalationRules.listRules.useQuery(undefined, { staleTime: STALE_STABLE });
  const { data: stats } = trpc.escalationRules.getStats.useQuery(undefined, { staleTime: STALE_STABLE });
  const { data: recentEvents = [] } = trpc.escalationRules.recentEvents.useQuery({ limit: 10 });

  const createMut = trpc.escalationRules.createRule.useMutation({
    onSuccess: () => { utils.escalationRules.listRules.invalidate(); utils.escalationRules.getStats.invalidate(); toast.success("Rule created"); setShowCreate(false); },
    onError: (e) => toast.error(e.message),
  });
  const updateMut = trpc.escalationRules.updateRule.useMutation({
    onSuccess: () => { utils.escalationRules.listRules.invalidate(); toast.success("Rule updated"); setEditingRule(null); },
    onError: (e) => toast.error(e.message),
  });
  const deleteMut = trpc.escalationRules.deleteRule.useMutation({
    onSuccess: () => { utils.escalationRules.listRules.invalidate(); utils.escalationRules.getStats.invalidate(); toast.success("Rule deleted"); },
    onError: (e) => toast.error(e.message),
  });
  const toggleMut = trpc.escalationRules.toggleRule.useMutation({
    onSuccess: () => { utils.escalationRules.listRules.invalidate(); utils.escalationRules.getStats.invalidate(); },
    onError: (e) => toast.error(e.message),
  });
  const seedMut = trpc.escalationRules.seedDefaults.useMutation({
    onSuccess: () => { utils.escalationRules.listRules.invalidate(); utils.escalationRules.getStats.invalidate(); toast.success("Default rules seeded"); },
  });

  return (
    <div className="space-y-6">
      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <StatCard label="Total Rules" value={stats?.totalRules ?? 0} icon={<Settings2 size={14} />} />
        <StatCard label="Active Rules" value={stats?.activeRules ?? 0} icon={<Zap size={14} className="text-green-400" />} />
        <StatCard label="Total Escalations" value={stats?.totalEscalations ?? 0} icon={<AlertTriangle size={14} className="text-red-400" />} />
        <StatCard label="Last 24h" value={stats?.recentEscalations24h ?? 0} icon={<Activity size={14} className="text-yellow-400" />} />
        <StatCard
          label="Last Triggered"
          value={stats?.lastTriggeredAt ? new Date(stats.lastTriggeredAt).toLocaleDateString() : "Never"}
          icon={<Clock size={14} className="text-muted-foreground" />}
          isText
        />
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Shield size={16} className="text-primary" /> Escalation Rules
        </h2>
        <div className="flex gap-2">
          {rules.length === 0 && (
            <Button size="sm" variant="outline" onClick={() => seedMut.mutate()} disabled={seedMut.isPending} className="text-xs">
              Seed Defaults
            </Button>
          )}
          <Button size="sm" onClick={() => setShowCreate(true)} className="text-xs bg-primary hover:bg-primary/90">
            <Plus size={12} className="mr-1" /> New Rule
          </Button>
        </div>
      </div>

      {/* Rules List */}
      {isLoading ? (
        <div className="text-center py-8 text-muted-foreground text-sm">Loading rules...</div>
      ) : rules.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Shield size={32} className="mx-auto mb-3 opacity-40" />
          <p className="text-sm">No escalation rules configured</p>
          <p className="text-xs mt-1">Create rules to auto-escalate high-severity OSINT items</p>
        </div>
      ) : (
        <div className="space-y-2">
          {rules.map((rule: any) => (
            <div key={rule.id} className="bg-card border border-border rounded-lg overflow-hidden">
              <div
                className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-muted/30"
                onClick={() => setExpandedRule(expandedRule === rule.id ? null : rule.id)}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Switch
                    checked={rule.enabled}
                    onCheckedChange={(checked) => {
                      toggleMut.mutate({ id: rule.id, enabled: checked });
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-foreground truncate">{rule.name}</span>
                      <Badge className={`text-[10px] ${SEV_COLORS[rule.severityThreshold] ?? "bg-muted text-foreground"}`}>
                        {rule.severityThreshold}+
                      </Badge>
                      <Badge className="bg-muted text-foreground text-[10px]">
                        {(rule.confidenceMin * 100).toFixed(0)}%+ conf
                      </Badge>
                    </div>
                    {rule.description && (
                      <p className="text-xs text-muted-foreground mt-0.5 truncate max-w-lg">{rule.description}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right hidden sm:block">
                    <div className="text-xs text-muted-foreground">{rule.escalationCount} escalations</div>
                    {rule.lastTriggeredAt && (
                      <div className="text-[10px] text-muted-foreground">
                        Last: {new Date(rule.lastTriggeredAt).toLocaleDateString()}
                      </div>
                    )}
                  </div>
                  {expandedRule === rule.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </div>
              </div>

              {expandedRule === rule.id && (
                <div className="border-t border-border px-4 py-3 bg-muted/10">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-muted-foreground">Categories:</span>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {rule.categoryFilter?.length ? rule.categoryFilter.map((c: string) => (
                          <Badge key={c} className="bg-muted text-foreground text-[10px]">{c}</Badge>
                        )) : <span className="text-muted-foreground italic">All</span>}
                      </div>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Workspaces:</span>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {rule.workspaceFilter?.length ? rule.workspaceFilter.map((w: string) => (
                          <Badge key={w} className="bg-muted text-foreground text-[10px]">{w}</Badge>
                        )) : <span className="text-muted-foreground italic">All</span>}
                      </div>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Regions:</span>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {rule.regionFilter?.length ? rule.regionFilter.map((r: string) => (
                          <Badge key={r} className="bg-muted text-foreground text-[10px]">{r}</Badge>
                        )) : <span className="text-muted-foreground italic">All</span>}
                      </div>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Keywords:</span>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {rule.keywordFilter?.length ? rule.keywordFilter.map((k: string) => (
                          <Badge key={k} className="bg-primary/20 text-primary text-[10px]">{k}</Badge>
                        )) : <span className="text-muted-foreground italic">All</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 mt-3 text-xs">
                    <span className="text-muted-foreground">Auto-escalate: {rule.autoEscalate ? "Yes" : "No"}</span>
                    <span className="text-muted-foreground">Notify owner: {rule.notifyOwner ? "Yes" : "No"}</span>
                  </div>
                  <div className="flex gap-2 mt-3">
                    <Button size="sm" variant="outline" className="text-xs" onClick={() => setEditingRule(rule)}>
                      <Edit size={12} className="mr-1" /> Edit
                    </Button>
                    <GuardrailConfirmDialog
                      actionLabel="Delete escalation rule"
                      actionDescription="delete escalation rule"
                      onConfirm={() => deleteMut.mutate({ id: rule.id })}
                    >
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs text-red-400 hover:text-red-300 hover:bg-red-900/20"
                      >
                        <Trash2 size={12} className="mr-1" /> Delete
                      </Button>
                    </GuardrailConfirmDialog>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Recent Auto-Escalation Events */}
      {recentEvents.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
            <Activity size={14} className="text-red-400" /> Recent Auto-Escalations
          </h3>
          <div className="space-y-1">
            {recentEvents.map((ev: any) => (
              <div key={ev.id} className="flex items-center justify-between bg-card border border-border rounded px-3 py-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge className={`text-[10px] ${SEV_COLORS[ev.severity] ?? "bg-muted text-foreground"}`}>{ev.severity}</Badge>
                    <span className="text-xs text-foreground truncate">{ev.subject}</span>
                  </div>
                  {ev.notes && <p className="text-[10px] text-muted-foreground mt-0.5 truncate max-w-lg">{ev.notes}</p>}
                </div>
                <div className="text-[10px] text-muted-foreground shrink-0 ml-3">
                  {ev.createdAt ? new Date(ev.createdAt).toLocaleString() : ""}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create / Edit Dialog */}
      <RuleFormDialog
        open={showCreate || editingRule !== null}
        onClose={() => { setShowCreate(false); setEditingRule(null); }}
        rule={editingRule}
        onSubmit={(data) => {
          if (editingRule) {
            updateMut.mutate({ id: editingRule.id, ...data });
          } else {
            createMut.mutate(data);
          }
        }}
        isPending={createMut.isPending || updateMut.isPending}
      />
    </div>
  );
}

// ── Stat Card ─────────────────────────────────────────────────────────────

function StatCard({ label, value, icon, isText }: { label: string; value: number | string; icon: React.ReactNode; isText?: boolean }) {
  return (
    <div className="bg-card border border-border rounded-lg px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-muted-foreground text-[10px] mb-1">
        {icon} {label}
      </div>
      <div className={`font-bold ${isText ? "text-xs" : "text-lg"} text-foreground`}>{value}</div>
    </div>
  );
}

// ── Rule Form Dialog ──────────────────────────────────────────────────────

function RuleFormDialog({
  open, onClose, rule, onSubmit, isPending,
}: {
  open: boolean;
  onClose: () => void;
  rule: any | null;
  onSubmit: (data: any) => void;
  isPending: boolean;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [severityThreshold, setSeverityThreshold] = useState<string>("high");
  const [confidenceMin, setConfidenceMin] = useState(0.8);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [workspaceFilter, setWorkspaceFilter] = useState("");
  const [regionFilter, setRegionFilter] = useState("");
  const [keywordFilter, setKeywordFilter] = useState("");
  const [autoEscalate, setAutoEscalate] = useState(true);
  const [notifyOwner, setNotifyOwner] = useState(true);

  // Reset form when dialog opens
  useMemo(() => {
    if (open) {
      if (rule) {
        setName(rule.name ?? "");
        setDescription(rule.description ?? "");
        setSeverityThreshold(rule.severityThreshold ?? "high");
        setConfidenceMin(rule.confidenceMin ?? 0.8);
        setCategoryFilter(rule.categoryFilter?.join(", ") ?? "");
        setWorkspaceFilter(rule.workspaceFilter?.join(", ") ?? "");
        setRegionFilter(rule.regionFilter?.join(", ") ?? "");
        setKeywordFilter(rule.keywordFilter?.join(", ") ?? "");
        setAutoEscalate(rule.autoEscalate ?? true);
        setNotifyOwner(rule.notifyOwner ?? true);
      } else {
        setName(""); setDescription(""); setSeverityThreshold("high");
        setConfidenceMin(0.8); setCategoryFilter(""); setWorkspaceFilter("");
        setRegionFilter(""); setKeywordFilter(""); setAutoEscalate(true); setNotifyOwner(true);
      }
    }
  }, [open, rule]);

  const parseList = (s: string) => {
    const items = s.split(",").map(x => x.trim()).filter(Boolean);
    return items.length > 0 ? items : undefined;
  };

  const handleSubmit = () => {
    if (!name.trim()) { toast.error("Name is required"); return; }
    onSubmit({
      name: name.trim(),
      description: description.trim() || undefined,
      severityThreshold,
      confidenceMin,
      categoryFilter: parseList(categoryFilter),
      workspaceFilter: parseList(workspaceFilter),
      regionFilter: parseList(regionFilter),
      keywordFilter: parseList(keywordFilter),
      autoEscalate,
      notifyOwner,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="bg-background border-border text-foreground max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground flex items-center gap-2">
            <Zap size={16} className="text-primary" />
            {rule ? "Edit Escalation Rule" : "New Escalation Rule"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div>
            <Label className="text-xs text-muted-foreground">Rule Name *</Label>
            <Input value={name} onChange={e => setName(e.target.value)} className="bg-card border-border text-foreground text-sm mt-1" placeholder="e.g. Critical Cyber Threats" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Description</Label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} className="bg-card border-border text-foreground text-xs mt-1" rows={2} placeholder="What does this rule do?" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs text-muted-foreground">Severity Threshold</Label>
              <select
                value={severityThreshold}
                onChange={e => setSeverityThreshold(e.target.value)}
                className="w-full bg-card border border-border text-foreground text-sm rounded px-2 py-1.5 mt-1"
              >
                <option value="low">Low+</option>
                <option value="medium">Medium+</option>
                <option value="high">High+</option>
                <option value="critical">Critical only</option>
              </select>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Min Confidence (%)</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={Math.round(confidenceMin * 100)}
                onChange={e => setConfidenceMin(Number(e.target.value) / 100)}
                className="bg-card border-border text-foreground text-sm mt-1"
              />
            </div>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Category Filter (comma-separated, empty = all)</Label>
            <Input value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="bg-card border-border text-foreground text-xs mt-1" placeholder="cyber_security, financial_crime" />
            <div className="flex flex-wrap gap-1 mt-1">
              {CATEGORY_OPTIONS.slice(0, 6).map(c => (
                <button key={c} className="text-[10px] text-primary hover:underline" onClick={() => setCategoryFilter(prev => prev ? `${prev}, ${c}` : c)}>+{c}</button>
              ))}
            </div>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Workspace Filter (comma-separated, empty = all)</Label>
            <Input value={workspaceFilter} onChange={e => setWorkspaceFilter(e.target.value)} className="bg-card border-border text-foreground text-xs mt-1" placeholder="executive_protection, compliance" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Region Filter (comma-separated, empty = all)</Label>
            <Input value={regionFilter} onChange={e => setRegionFilter(e.target.value)} className="bg-card border-border text-foreground text-xs mt-1" placeholder="EMEA, APAC, US" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Keyword Filter (comma-separated, empty = all)</Label>
            <Input value={keywordFilter} onChange={e => setKeywordFilter(e.target.value)} className="bg-card border-border text-foreground text-xs mt-1" placeholder="ransomware, zero-day, breach" />
          </div>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <Switch checked={autoEscalate} onCheckedChange={setAutoEscalate} />
              <Label className="text-xs text-foreground">Auto-escalate entries</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={notifyOwner} onCheckedChange={setNotifyOwner} />
              <Label className="text-xs text-foreground">Notify owner</Label>
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <Button size="sm" variant="ghost" onClick={onClose} className="flex-1 text-muted-foreground">Cancel</Button>
            <Button size="sm" onClick={handleSubmit} disabled={isPending} className="flex-1 bg-primary hover:bg-primary/90">
              {isPending ? "Saving..." : rule ? "Update Rule" : "Create Rule"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
