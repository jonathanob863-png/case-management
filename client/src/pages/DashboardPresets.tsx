/**
 * Dashboard Presets — Admin page for managing role-based dashboard layouts.
 * Admins can view/edit the default widget layout for each role and push it to all users.
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  LayoutDashboard, Save, RotateCcw, Send, Eye, EyeOff,
  Shield, Users, UserCheck, User, ChevronDown, ChevronUp,
  RefreshCw, CheckCircle2, AlertTriangle
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const ROLE_META: Record<string, { label: string; icon: React.ReactNode; color: string; description: string }> = {
  admin: { label: "Admin", icon: <Shield className="w-4 h-4" />, color: "#ef4444", description: "Full platform access — all modules, settings, and user management" },
  manager: { label: "Manager", icon: <Users className="w-4 h-4" />, color: "#3b82f6", description: "Team oversight — scorecards, executive summaries, team views, PTO, reports" },
  analyst: { label: "Analyst", icon: <UserCheck className="w-4 h-4" />, color: "#10b981", description: "Investigation focus — case dashboard, monitoring, RAZOR, SOP bot, reports" },
  user: { label: "User", icon: <User className="w-4 h-4" />, color: "#8b5cf6", description: "Standard access — same as analyst by default, customisable per organisation" },
};

// All available widgets (must match MyDashboard catalogue)
const ALL_WIDGET_IDS = [
  "globe-intel", "razor", "geo-intel-map", "monitoring-searches", "country-risk", "watchlist",
  "cms", "cms-analyst", "cms-team", "cms-pto", "cms-schedule",
  "reports", "scorecard", "exec-summary", "intel-report",
  "sop-bot", "td-dashboard", "subject-monitoring", "iso-audit",
  "system-health", "compliance-vault", "entity-graph", "detection-engine",
  "ai-governance", "domain-management", "custom-dashboard",
];

const WIDGET_LABELS: Record<string, string> = {
  "globe-intel": "MonitorCore Globe", "razor": "RAZOR Intelligence", "geo-intel-map": "Geo Intel Map",
  "monitoring-searches": "Monitoring Searches", "country-risk": "Country Risk Register", "watchlist": "Watchlist",
  "cms": "Case Dashboard", "cms-analyst": "Analyst Portal", "cms-team": "Team Overview",
  "cms-pto": "PTO Calendar", "cms-schedule": "Schedule",
  "reports": "Reports", "scorecard": "Scorecard", "exec-summary": "Executive Summary", "intel-report": "Intel Report Generator",
  "sop-bot": "SOP Bot", "td-dashboard": "T&D Dashboard", "subject-monitoring": "Subject Monitoring", "iso-audit": "ISO Audit Tracker",
  "system-health": "System Health", "compliance-vault": "Compliance Vault", "entity-graph": "Entity Graph",
  "detection-engine": "Detection Engine", "ai-governance": "AI Governance", "domain-management": "Domain Management",
  "custom-dashboard": "Custom Dashboard",
};

export default function DashboardPresets() {
  const utils = trpc.useUtils();
  const { data: presets, isLoading } = trpc.dashboardPresets.listPresets.useQuery(undefined, { staleTime: STALE_STANDARD });
  const saveMut = trpc.dashboardPresets.savePreset.useMutation({
    onSuccess: () => { toast.success("Preset saved"); utils.dashboardPresets.listPresets.invalidate(); },
    onError: (e) => toast.error(e.message),
  });
  const pushMut = trpc.dashboardPresets.pushToRole.useMutation({
    onSuccess: (data) => { toast.success(`Pushed to ${data.usersUpdated} users`); },
    onError: (e) => toast.error(e.message),
  });
  const resetMut = trpc.dashboardPresets.resetPreset.useMutation({
    onSuccess: () => { toast.success("Reset to built-in default"); utils.dashboardPresets.listPresets.invalidate(); },
    onError: (e) => toast.error(e.message),
  });

  const [expandedRole, setExpandedRole] = useState<string | null>(null);
  const [editedLayouts, setEditedLayouts] = useState<Record<string, any[]>>({});

  const toggleWidget = (role: string, widgetId: string) => {
    const currentLayout = editedLayouts[role] ?? presets?.[role]?.layout ?? [];
    const idx = currentLayout.findIndex((l: any) => l.id === widgetId);
    let updated: any[];
    if (idx >= 0) {
      updated = [...currentLayout];
      updated[idx] = { ...updated[idx], enabled: !updated[idx].enabled };
    } else {
      updated = [...currentLayout, { id: widgetId, enabled: true, order: currentLayout.length, size: "md" }];
    }
    setEditedLayouts(prev => ({ ...prev, [role]: updated }));
  };

  const getWidgetEnabled = (role: string, widgetId: string): boolean => {
    const layout = editedLayouts[role] ?? presets?.[role]?.layout ?? [];
    const item = layout.find((l: any) => l.id === widgetId);
    return item?.enabled ?? false;
  };

  const handleSave = (role: string) => {
    const layout = editedLayouts[role];
    if (!layout) return;
    saveMut.mutate({ role: role as any, layout });
  };

  const handlePush = (role: string) => {
    if (!confirm(`This will overwrite the personal dashboard layout for ALL ${role} users. Continue?`)) return;
    pushMut.mutate({ role: role as any });
  };

  const handleReset = (role: string) => {
    if (!confirm(`Reset ${role} preset to the built-in default?`)) return;
    resetMut.mutate({ role: role as any });
    setEditedLayouts(prev => {
      const next = { ...prev };
      delete next[role];
      return next;
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background text-foreground p-6 flex items-center justify-center">
        <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground p-4 sm:p-6" style={{ fontFamily: "'Inter', sans-serif" }}>
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-1">
            <LayoutDashboard className="w-5 h-5 text-primary" />
            <h1 className="text-xl font-bold text-foreground tracking-tight">Dashboard Presets</h1>
            <Badge className="bg-red-900/40 text-red-300 border-red-800 text-xs font-mono ml-1">ADMIN</Badge>
          </div>
          <p className="text-muted-foreground text-sm">
            Configure default dashboard layouts per role. Users without a personal layout inherit their role's preset.
            Push a preset to overwrite all users' layouts for that role.
          </p>
        </div>

        {/* Role Cards */}
        <div className="space-y-3">
          {["admin", "manager", "analyst", "user"].map(role => {
            const meta = ROLE_META[role];
            const preset = presets?.[role];
            const isExpanded = expandedRole === role;
            const hasEdits = !!editedLayouts[role];
            const enabledCount = (editedLayouts[role] ?? preset?.layout ?? []).filter((l: any) => l.enabled).length;

            return (
              <div key={role} className="border border-border rounded-lg overflow-hidden">
                {/* Role Header */}
                <button
                  className="w-full flex items-center justify-between px-4 py-3 hover:bg-muted/20 transition-colors"
                  onClick={() => setExpandedRole(isExpanded ? null : role)}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded flex items-center justify-center" style={{ background: meta.color + "22", color: meta.color }}>
                      {meta.icon}
                    </div>
                    <div className="text-left">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">{meta.label}</span>
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                          {enabledCount} widgets
                        </Badge>
                        {preset?.isDefault && (
                          <Badge className="text-[10px] px-1.5 py-0 bg-muted text-muted-foreground border-none">
                            Built-in default
                          </Badge>
                        )}
                        {hasEdits && (
                          <Badge className="text-[10px] px-1.5 py-0 bg-amber-900/40 text-amber-300 border-amber-800 animate-pulse">
                            Unsaved
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">{meta.description}</p>
                    </div>
                  </div>
                  {isExpanded ? <ChevronUp size={16} className="text-muted-foreground" /> : <ChevronDown size={16} className="text-muted-foreground" />}
                </button>

                {/* Expanded Widget Toggle Grid */}
                {isExpanded && (
                  <div className="border-t border-border px-4 py-3">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4">
                      {ALL_WIDGET_IDS.map(wid => {
                        const enabled = getWidgetEnabled(role, wid);
                        return (
                          <button
                            key={wid}
                            onClick={() => toggleWidget(role, wid)}
                            className={`flex items-center gap-2 px-3 py-2 rounded-md border text-xs transition-colors ${
                              enabled
                                ? "border-primary/30 bg-primary/5 text-foreground"
                                : "border-border/50 bg-background/30 text-muted-foreground opacity-60"
                            }`}
                          >
                            {enabled ? <Eye size={12} className="text-green-400 shrink-0" /> : <EyeOff size={12} className="shrink-0" />}
                            <span className="truncate">{WIDGET_LABELS[wid] ?? wid}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 pt-3 border-t border-border/50">
                      <Button
                        size="sm"
                        className="bg-blue-600 hover:bg-blue-500 text-white text-xs"
                        disabled={!hasEdits || saveMut.isPending}
                        onClick={() => handleSave(role)}
                      >
                        {saveMut.isPending ? <RefreshCw size={12} className="animate-spin mr-1" /> : <Save size={12} className="mr-1" />}
                        Save Preset
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs border-amber-500/30 text-amber-400 hover:bg-amber-900/20 bg-transparent"
                        disabled={pushMut.isPending}
                        onClick={() => handlePush(role)}
                      >
                        {pushMut.isPending ? <RefreshCw size={12} className="animate-spin mr-1" /> : <Send size={12} className="mr-1" />}
                        Push to All {meta.label}s
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-xs text-muted-foreground"
                        onClick={() => handleReset(role)}
                      >
                        <RotateCcw size={12} className="mr-1" /> Reset to Default
                      </Button>
                      {preset && !preset.isDefault && preset.updatedBy && (
                        <span className="text-[10px] text-muted-foreground ml-auto">
                          Last updated by {preset.updatedBy} · {preset.updatedAt ? new Date(preset.updatedAt).toLocaleDateString() : ""}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Info Note */}
        <div className="mt-6 flex items-start gap-2 text-xs text-muted-foreground bg-muted/20 rounded-lg p-3 border border-border/50">
          <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
          <div>
            <strong className="text-foreground">How presets work:</strong> When a user has no personal layout saved, they automatically
            inherit their role's preset. If no role preset exists, the built-in default is used. Users can always override
            by saving their own layout in "My Dashboard". The "Push to All" action overwrites all personal layouts for that role.
          </div>
        </div>
      </div>
    </div>
  );
}
