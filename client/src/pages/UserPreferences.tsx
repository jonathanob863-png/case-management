import { useState, useEffect, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import {
  Settings, Bell, Globe, Palette, Star, RotateCcw, Save, Loader2,
  Clock, Sun, Moon, Monitor, BellOff, BellRing, Command, Check, X, Download
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useTheme as useThemeContext } from "@/contexts/ThemeContext";
import { STALE_STABLE } from "../lib/queryConfig";

const NOTIFICATION_TYPES = [
  { key: "sla_breach", label: "SLA Breach Alerts", desc: "When a case breaches its SLA deadline" },
  { key: "webhook_failure", label: "Webhook Failures", desc: "When an integration webhook fails" },
  { key: "dpia_deadline", label: "DPIA Deadlines", desc: "Upcoming data protection impact assessment deadlines" },
  { key: "case_assignment", label: "Case Assignments", desc: "When a case is assigned to you" },
  { key: "system", label: "System Notifications", desc: "Platform updates and maintenance alerts" },
  { key: "case_update", label: "Case Updates", desc: "Status changes on cases you're involved in" },
  { key: "compliance", label: "Compliance Alerts", desc: "Regulatory and compliance notifications" },
  { key: "security", label: "Security Alerts", desc: "Security-related notifications" },
  { key: "weekly_recap", label: "Weekly Recap", desc: "Weekly summary of activity" },
  { key: "export", label: "Export Complete", desc: "When a data export finishes" },
];

const COMMAND_PALETTE_PAGES = [
  { path: "/cms", label: "Case Management" },
  { path: "/razor", label: "RAZOR Intelligence" },
  { path: "/hub", label: "Operations Hub" },
  { path: "/compliance", label: "Compliance Dashboard" },
  { path: "/exec-protection", label: "Executive Protection" },
  { path: "/automated-reports", label: "Automated Reports" },
  { path: "/entity-graph", label: "Entity Graph" },
  { path: "/risk-assessment", label: "Risk Assessment" },
  { path: "/knowledge-base", label: "Knowledge Base" },
  { path: "/notification-center", label: "Notification Center" },
];

type TabId = "notifications" | "display" | "shortcuts" | "general";

export default function UserPreferences() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const [activeTab, setActiveTab] = useState<TabId>("notifications");
  const [dirty, setDirty] = useState(false);

  // Fetch preferences
  const { data: prefs, isLoading } = trpc.userPreferences.getAll.useQuery(undefined, { staleTime: STALE_STABLE });
  const { data: tzData } = trpc.userPreferences.getTimezones.useQuery(undefined, { staleTime: STALE_STABLE });

  // Local state mirrors
  const [emailNotifs, setEmailNotifs] = useState(true);
  const [inAppNotifs, setInAppNotifs] = useState(true);
  const [quietStart, setQuietStart] = useState<string>("");
  const [quietEnd, setQuietEnd] = useState<string>("");
  const [enabledTypes, setEnabledTypes] = useState<string[]>(NOTIFICATION_TYPES.map(t => t.key));
  const [timezone, setTimezone] = useState("auto");
  const { setTheme: applyTheme } = useThemeContext();
  const [theme, setTheme] = useState("dark");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recentLimit, setRecentLimit] = useState(5);

  // Sync from server
  useEffect(() => {
    if (!prefs) return;
    setEmailNotifs(prefs["notifications.email"] ?? true);
    setInAppNotifs(prefs["notifications.inApp"] ?? true);
    setQuietStart(prefs["notifications.quietHoursStart"] ?? "");
    setQuietEnd(prefs["notifications.quietHoursEnd"] ?? "");
    setEnabledTypes(prefs["notifications.types"] ?? NOTIFICATION_TYPES.map(t => t.key));
    setTimezone(prefs["timezone"] ?? "auto");
    setTheme(prefs["theme"] ?? "dark");
    setFavorites(prefs["commandPalette.favorites"] ?? []);
    setRecentLimit(prefs["commandPalette.recentLimit"] ?? 5);
  }, [prefs]);

  const updateBatch = trpc.userPreferences.updateBatch.useMutation({
    onSuccess: () => {
      toast.success("Preferences saved");
      setDirty(false);
      utils.userPreferences.getAll.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const resetAll = trpc.userPreferences.resetAll.useMutation({
    onSuccess: () => {
      toast.success("Preferences reset to defaults");
      setDirty(false);
      utils.userPreferences.getAll.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  function handleSave() {
    // Apply theme immediately to the UI
    applyTheme(theme as "light" | "dark" | "system");
    updateBatch.mutate({
      preferences: {
        "notifications.email": emailNotifs,
        "notifications.inApp": inAppNotifs,
        "notifications.quietHoursStart": quietStart || null,
        "notifications.quietHoursEnd": quietEnd || null,
        "notifications.types": enabledTypes,
        "timezone": timezone,
        "theme": theme,
        "commandPalette.favorites": favorites,
        "commandPalette.recentLimit": recentLimit,
      },
    });
  }

  function markDirty() { setDirty(true); }

  function toggleNotifType(key: string) {
    setEnabledTypes(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
    markDirty();
  }

  function toggleFavorite(path: string) {
    setFavorites(prev =>
      prev.includes(path) ? prev.filter(p => p !== path) : [...prev, path]
    );
    markDirty();
  }

  const TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: "notifications", label: "Notifications", icon: <Bell size={15} /> },
    { id: "display", label: "Display", icon: <Palette size={15} /> },
    { id: "shortcuts", label: "Shortcuts", icon: <Command size={15} /> },
    { id: "general", label: "General", icon: <Globe size={15} /> },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 size={24} className="animate-spin mr-2" /> Loading preferences...
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(156,95,255,0.1)" }}>
              <Settings size={20} style={{ color: "#9c5fff" }} />
            </div>
            User Preferences
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Signed in as <span className="font-medium text-foreground">{user?.name ?? user?.email}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (confirm("Reset all preferences to defaults?")) resetAll.mutate();
            }}
            disabled={resetAll.isPending}
          >
            <RotateCcw size={13} className="mr-1.5" /> Reset
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={!dirty || updateBatch.isPending}
          >
            {updateBatch.isPending ? <Loader2 size={13} className="mr-1.5 animate-spin" /> : <Save size={13} className="mr-1.5" />}
            Save Changes
          </Button>
        </div>
      </div>

      {/* Tab navigation + content */}
      <div className="flex gap-6">
        {/* Sidebar tabs */}
        <div className="w-48 flex-shrink-0">
          <nav className="space-y-1">
            {TABS.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent"
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* ─── Notifications Tab ──────────────────────────────────────── */}
          {activeTab === "notifications" && (
            <div className="space-y-6">
              <div className="rounded-xl p-5" style={{ background: "oklch(0.14 0.005 250)", border: "1px solid var(--border)" }}>
                <h2 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
                  <BellRing size={15} /> Notification Channels
                </h2>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Email Notifications</Label>
                      <p className="text-xs text-muted-foreground mt-0.5">Receive notifications via email</p>
                    </div>
                    <Switch checked={emailNotifs} onCheckedChange={v => { setEmailNotifs(v); markDirty(); }} />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">In-App Notifications</Label>
                      <p className="text-xs text-muted-foreground mt-0.5">Show notifications in the bell icon</p>
                    </div>
                    <Switch checked={inAppNotifs} onCheckedChange={v => { setInAppNotifs(v); markDirty(); }} />
                  </div>
                </div>
              </div>

              <div className="rounded-xl p-5" style={{ background: "oklch(0.14 0.005 250)", border: "1px solid var(--border)" }}>
                <h2 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
                  <BellOff size={15} /> Quiet Hours
                </h2>
                <p className="text-xs text-muted-foreground mb-3">Suppress non-critical notifications during these hours</p>
                <div className="flex items-center gap-3">
                  <div>
                    <Label className="text-xs text-muted-foreground">Start</Label>
                    <input
                      type="time"
                      value={quietStart}
                      onChange={e => { setQuietStart(e.target.value); markDirty(); }}
                      className="mt-1 block w-32 px-2 py-1.5 text-xs rounded-lg bg-background border border-border text-foreground"
                    />
                  </div>
                  <span className="text-muted-foreground mt-5">to</span>
                  <div>
                    <Label className="text-xs text-muted-foreground">End</Label>
                    <input
                      type="time"
                      value={quietEnd}
                      onChange={e => { setQuietEnd(e.target.value); markDirty(); }}
                      className="mt-1 block w-32 px-2 py-1.5 text-xs rounded-lg bg-background border border-border text-foreground"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl p-5" style={{ background: "oklch(0.14 0.005 250)", border: "1px solid var(--border)" }}>
                <h2 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
                  <Bell size={15} /> Notification Types
                </h2>
                <p className="text-xs text-muted-foreground mb-3">Choose which notification types you want to receive</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {NOTIFICATION_TYPES.map(nt => (
                    <button
                      key={nt.key}
                      onClick={() => toggleNotifType(nt.key)}
                      className={`flex items-start gap-3 p-3 rounded-lg text-left transition-colors ${
                        enabledTypes.includes(nt.key)
                          ? "bg-primary/5 border border-primary/20"
                          : "bg-background border border-border opacity-60 hover:opacity-80"
                      }`}
                    >
                      <div className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center flex-shrink-0 ${
                        enabledTypes.includes(nt.key) ? "bg-primary text-white" : "bg-muted"
                      }`}>
                        {enabledTypes.includes(nt.key) && <Check size={10} />}
                      </div>
                      <div>
                        <p className="text-xs font-medium">{nt.label}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{nt.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ─── Display Tab ────────────────────────────────────────────── */}
          {activeTab === "display" && (
            <div className="space-y-6">
              <div className="rounded-xl p-5" style={{ background: "oklch(0.14 0.005 250)", border: "1px solid var(--border)" }}>
                <h2 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
                  <Palette size={15} /> Theme
                </h2>
                <div className="flex gap-3">
                  {[
                    { value: "dark", label: "Dark", icon: <Moon size={16} /> },
                    { value: "light", label: "Light", icon: <Sun size={16} /> },
                    { value: "system", label: "System", icon: <Monitor size={16} /> },
                  ].map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => { setTheme(opt.value); markDirty(); }}
                      className={`flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                        theme === opt.value
                          ? "bg-primary/10 text-primary border border-primary/30"
                          : "bg-background border border-border text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {opt.icon} {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl p-5" style={{ background: "oklch(0.14 0.005 250)", border: "1px solid var(--border)" }}>
                <h2 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
                  <Clock size={15} /> Timezone
                </h2>
                <Select value={timezone} onValueChange={v => { setTimezone(v); markDirty(); }}>
                  <SelectTrigger className="w-72 bg-background">
                    <SelectValue placeholder="Select timezone" />
                  </SelectTrigger>
                  <SelectContent>
                    {(tzData?.timezones ?? []).map(tz => (
                      <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* ─── Shortcuts Tab ──────────────────────────────────────────── */}
          {activeTab === "shortcuts" && (
            <div className="space-y-6">
              <div className="rounded-xl p-5" style={{ background: "oklch(0.14 0.005 250)", border: "1px solid var(--border)" }}>
                <h2 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
                  <Star size={15} /> Command Palette Favorites
                </h2>
                <p className="text-xs text-muted-foreground mb-3">
                  Pin your most-used pages to the top of the command palette (<kbd className="px-1 py-0.5 bg-background rounded text-[10px] border border-border">Ctrl+K</kbd>)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {COMMAND_PALETTE_PAGES.map(page => (
                    <button
                      key={page.path}
                      onClick={() => toggleFavorite(page.path)}
                      className={`flex items-center gap-3 p-3 rounded-lg text-left transition-colors ${
                        favorites.includes(page.path)
                          ? "bg-amber-500/10 border border-amber-500/20"
                          : "bg-background border border-border hover:border-border/80"
                      }`}
                    >
                      <Star
                        size={14}
                        className={favorites.includes(page.path) ? "text-amber-400 fill-amber-400" : "text-muted-foreground"}
                      />
                      <div>
                        <p className="text-xs font-medium">{page.label}</p>
                        <p className="text-[10px] text-muted-foreground font-mono">{page.path}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl p-5" style={{ background: "oklch(0.14 0.005 250)", border: "1px solid var(--border)" }}>
                <h2 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
                  <Command size={15} /> Recent Items Limit
                </h2>
                <p className="text-xs text-muted-foreground mb-3">
                  How many recent pages to show in the command palette
                </p>
                <Select value={String(recentLimit)} onValueChange={v => { setRecentLimit(Number(v)); markDirty(); }}>
                  <SelectTrigger className="w-32 bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[3, 5, 8, 10, 15].map(n => (
                      <SelectItem key={n} value={String(n)}>{n} items</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="rounded-xl p-5" style={{ background: "oklch(0.14 0.005 250)", border: "1px solid var(--border)" }}>
                <h2 className="text-sm font-semibold text-foreground mb-4">Keyboard Shortcuts</h2>
                <div className="space-y-2">
                  {[
                    { keys: "Ctrl + K", desc: "Open command palette" },
                    { keys: "Ctrl + N", desc: "Create new case" },
                    { keys: "Ctrl + /", desc: "Toggle keyboard shortcuts" },
                    { keys: "Esc", desc: "Close dialogs / deselect" },
                  ].map(s => (
                    <div key={s.keys} className="flex items-center justify-between py-1.5">
                      <span className="text-xs text-muted-foreground">{s.desc}</span>
                      <kbd className="px-2 py-0.5 bg-background rounded text-[10px] border border-border font-mono">{s.keys}</kbd>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ─── General Tab ────────────────────────────────────────────── */}
          {activeTab === "general" && (
            <div className="space-y-6">
              <div className="rounded-xl p-5" style={{ background: "oklch(0.14 0.005 250)", border: "1px solid var(--border)" }}>
                <h2 className="text-sm font-semibold text-foreground mb-4">Account Information</h2>
                <div className="space-y-3">
                  <div className="flex items-center justify-between py-1">
                    <span className="text-xs text-muted-foreground">Name</span>
                    <span className="text-sm font-medium">{user?.name ?? "—"}</span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-xs text-muted-foreground">Email</span>
                    <span className="text-sm font-medium">{user?.email ?? "—"}</span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-xs text-muted-foreground">Role</span>
                    <span className="text-sm font-medium capitalize">{(user as any)?.role ?? "user"}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl p-5" style={{ background: "oklch(0.14 0.005 250)", border: "1px solid var(--border)" }}>
                <h2 className="text-sm font-semibold text-foreground mb-4">Data & Privacy</h2>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium">Export My Data</p>
                      <p className="text-[10px] text-muted-foreground">Download all your preferences and activity data</p>
                    </div>
                    <Button variant="outline" size="sm" onClick={async () => {
                      toast.info("Preparing your data export...");
                      try {
                        const data = await utils.userPreferences.exportMyData.fetch();
                        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `triveracore-my-data-${new Date().toISOString().slice(0, 10)}.json`;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        URL.revokeObjectURL(url);
                        toast.success("Data exported successfully", { description: `Includes profile, preferences, ${data.cases?.length ?? 0} cases, ${data.auditLog?.length ?? 0} audit entries, ${data.caseNotes?.length ?? 0} notes.` });
                      } catch (e: any) {
                        toast.error("Export failed", { description: e.message });
                      }
                    }}>
                      <Download className="w-3 h-3 mr-1" /> Export
                    </Button>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium">Clear Activity History</p>
                      <p className="text-[10px] text-muted-foreground">Remove your recent activity and search history</p>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => toast.info("Activity history clearing is being configured", { description: "This feature will be available once your admin enables it." })}>
                      Clear
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Sticky save bar when dirty */}
      {dirty && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-5 py-3 rounded-xl shadow-2xl" style={{ background: "oklch(0.18 0.020 250)", border: "1px solid oklch(0.300 0.060 250)" }}>
          <span className="text-xs text-muted-foreground">You have unsaved changes</span>
          <Button size="sm" variant="outline" onClick={() => utils.userPreferences.getAll.invalidate().then(() => setDirty(false))}>
            Discard
          </Button>
          <Button size="sm" onClick={handleSave} disabled={updateBatch.isPending}>
            {updateBatch.isPending ? <Loader2 size={13} className="mr-1.5 animate-spin" /> : <Save size={13} className="mr-1.5" />}
            Save
          </Button>
        </div>
      )}
    </div>
  );
}
