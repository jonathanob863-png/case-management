import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useLocation } from "wouter";
import {
  Search, Command, ArrowRight, LayoutDashboard, Shield, FileText,
  BarChart2, Users, Calendar, Activity, BookOpen, Cpu, Star, Settings,
  Bell, Lock, AlertTriangle, Zap, TrendingUp, Keyboard, X, ChevronRight,
  Plus, HelpCircle
} from "lucide-react";

// ─── Page Index ──────────────────────────────────────────────────────────────
const PAGES = [
  { id: "hub", title: "Hub", description: "Central workspace hub with all dashboards", path: "/hub", category: "Navigation", icon: "LayoutDashboard", keywords: ["home", "main", "start"] },
  { id: "my-dashboard", title: "My Dashboard", description: "Personalised widget dashboard", path: "/my-dashboard", category: "Navigation", icon: "LayoutDashboard", keywords: ["widgets", "custom", "personal"] },
  { id: "cms-dashboard", title: "Case Dashboard", description: "Kanban board with case status columns", path: "/cms/dashboard", category: "Cases", icon: "LayoutDashboard", keywords: ["kanban", "cases", "tickets"] },
  { id: "cms-analyst", title: "Analyst Portal", description: "Personal KPIs and task tabs", path: "/cms/analyst", category: "Cases", icon: "Users", keywords: ["analyst", "kpi", "tasks"] },
  { id: "cms-team", title: "Team Overview", description: "Workload distribution by region", path: "/cms/team", category: "Cases", icon: "Users", keywords: ["team", "workload", "capacity"] },
  { id: "cms-archive", title: "Archive Analytics", description: "Historical case analytics and charts", path: "/cms/archive", category: "Cases", icon: "BarChart2", keywords: ["archive", "analytics", "history"] },
  { id: "cms-pto", title: "PTO Calendar", description: "Team leave management with holidays", path: "/cms/pto", category: "Cases", icon: "Calendar", keywords: ["pto", "leave", "vacation", "holiday"] },
  { id: "cms-som", title: "SOM Dashboard", description: "Shift operations and passdowns", path: "/cms/som", category: "Cases", icon: "Activity", keywords: ["som", "shift", "operations"] },
  { id: "cms-admin", title: "CMS Admin", description: "Roles, audit logs, product templates", path: "/cms/admin", category: "Cases", icon: "Settings", keywords: ["admin", "roles", "audit"] },
  { id: "schedule", title: "Schedule", description: "Analyst shift grid by month and region", path: "/cms/schedule", category: "Cases", icon: "Calendar", keywords: ["schedule", "shifts", "roster"] },
  { id: "scorecard", title: "Scorecard", description: "Regional KPI cards with trend charts", path: "/scorecard", category: "Cases", icon: "BarChart2", keywords: ["scorecard", "kpi", "metrics"] },
  { id: "razor", title: "RAZOR Intelligence", description: "Central command, OSINT feed, monitors", path: "/razor", category: "RAZOR", icon: "Shield", keywords: ["razor", "osint", "intelligence", "threat"] },
  { id: "reports", title: "Reports", description: "Investigation report builder", path: "/reports", category: "Reports", icon: "FileText", keywords: ["reports", "investigation", "ddrs", "orp"] },
  { id: "exec-summary", title: "Executive Summary", description: "8-KPI command bar with briefing table", path: "/exec-summary", category: "Reports", icon: "TrendingUp", keywords: ["executive", "summary", "briefing"] },
  { id: "intel-report", title: "Intel Report Generator", description: "AI-powered intelligence report builder", path: "/intel-report", category: "Reports", icon: "Zap", keywords: ["intel", "ai", "report"] },
  { id: "sop-bot", title: "SOP Bot", description: "AI assistant for SOPs and working instructions", path: "/sop-bot", category: "Tools", icon: "BookOpen", keywords: ["sop", "bot", "ai", "assistant"] },
  { id: "tag-analytics", title: "Tag Analytics", description: "SOP tag usage statistics, coverage gaps, and documentation health", path: "/sop-tag-analytics", category: "Tools", icon: "BarChart3", keywords: ["tag", "analytics", "sop", "coverage", "gaps"] },
  { id: "td-dashboard", title: "T&D Dashboard", description: "Weekly recap, hours tracking, QC status", path: "/td-dashboard", category: "Tools", icon: "Activity", keywords: ["training", "development", "recap"] },
  { id: "subject-monitoring", title: "Subject Monitoring", description: "Active monitoring profiles and sentiment", path: "/subject-monitoring", category: "Tools", icon: "Cpu", keywords: ["monitoring", "subject", "sentiment"] },
  { id: "iso-audit", title: "ISO Audit Tracker", description: "Audit cycles, findings, corrective actions", path: "/iso-audit", category: "Tools", icon: "Star", keywords: ["iso", "audit", "compliance"] },
  { id: "sla-breach", title: "SLA Breach Dashboard", description: "Real-time SLA breach counts and trends", path: "/sla-breach-dashboard", category: "Compliance", icon: "AlertTriangle", keywords: ["sla", "breach", "deadline"] },
  { id: "evidence-analytics", title: "Evidence Analytics", description: "Chain of custody and integrity verification", path: "/evidence-analytics", category: "Compliance", icon: "Shield", keywords: ["evidence", "integrity", "custody"] },
  { id: "dpia-generator", title: "DPIA Generator", description: "Data Protection Impact Assessment", path: "/dpia-generator", category: "Compliance", icon: "FileText", keywords: ["dpia", "gdpr", "privacy"] },
  { id: "subject-graph", title: "Subject Intelligence", description: "Relationship graph with alert monitoring", path: "/subject-graph", category: "Compliance", icon: "Cpu", keywords: ["subject", "graph", "relationship"] },
  { id: "compliance-audit-log", title: "Compliance Audit Log", description: "Unified compliance event timeline", path: "/compliance-audit-log", category: "Compliance", icon: "Shield", keywords: ["compliance", "audit", "log", "timeline"] },
  { id: "compliance-calendar", title: "Compliance Calendar", description: "Monthly calendar of compliance events", path: "/compliance-calendar", category: "Compliance", icon: "Calendar", keywords: ["calendar", "dpia", "sla", "schedule"] },
  { id: "webhook-dashboard", title: "Webhook Dashboard", description: "Delivery performance and success rates", path: "/webhook-dashboard", category: "Compliance", icon: "Activity", keywords: ["webhook", "delivery", "siem"] },
  { id: "manage-feeds", title: "Manage Feeds", description: "RAZOR monitor tile management", path: "/manage-feeds", category: "Admin", icon: "Settings", keywords: ["feeds", "monitors", "manage"] },
  { id: "notification-rules", title: "Notification Rules", description: "Automated alert rule configuration", path: "/notification-rules", category: "Admin", icon: "Bell", keywords: ["notifications", "alerts", "rules"] },
  { id: "activity-log", title: "Activity Log", description: "Full audit trail of user actions", path: "/activity-log", category: "Admin", icon: "Lock", keywords: ["activity", "audit", "trail"] },
  { id: "videos", title: "Videos", description: "Platform walkthrough videos", path: "/videos", category: "Help", icon: "HelpCircle", keywords: ["videos", "help", "tutorial"] },
];

// ─── Quick Actions ───────────────────────────────────────────────────────────
const ACTIONS = [
  { id: "new-case", title: "New Case", description: "Create a new case in CMS", path: "/cms/dashboard", icon: "Plus", keywords: ["new", "case", "create"], shortcut: "Ctrl+N" },
  { id: "shortcuts", title: "Keyboard Shortcuts", description: "View all keyboard shortcuts", path: "__shortcuts__", icon: "Keyboard", keywords: ["keyboard", "shortcuts", "hotkeys"], shortcut: "Ctrl+/" },
];

const ICON_MAP: Record<string, React.ComponentType<any>> = {
  LayoutDashboard, Shield, FileText, BarChart2, Users, Calendar, Activity,
  BookOpen, Cpu, Star, Settings, Bell, Lock, AlertTriangle, Zap, TrendingUp,
  Keyboard, Plus, HelpCircle,
};

// ─── Shortcuts Reference ─────────────────────────────────────────────────────
const SHORTCUTS = [
  { keys: ["Ctrl", "K"], description: "Open command palette" },
  { keys: ["Ctrl", "N"], description: "Create new case" },
  { keys: ["Ctrl", "/"], description: "Show keyboard shortcuts" },
  { keys: ["Esc"], description: "Close dialog / Go back" },
  { keys: ["↑", "↓"], description: "Navigate results" },
  { keys: ["Enter"], description: "Open selected result" },
];

// ─── Fuzzy Match ─────────────────────────────────────────────────────────────
function fuzzyMatch(query: string, text: string): boolean {
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  if (t.includes(q)) return true;
  let qi = 0;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) qi++;
  }
  return qi === q.length;
}

function fuzzyScore(query: string, text: string): number {
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  if (t.includes(q)) return 60;
  let qi = 0;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) qi++;
  }
  return qi === q.length ? 40 : 0;
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [, navigate] = useLocation();

  // Global keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Ctrl+K or Cmd+K — open command palette
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setShowShortcuts(false);
        setOpen(prev => !prev);
        setQuery("");
        setSelectedIndex(0);
      }
      // Ctrl+N or Cmd+N — new case
      if ((e.ctrlKey || e.metaKey) && e.key === "n") {
        e.preventDefault();
        navigate("/cms/dashboard");
      }
      // Ctrl+/ or Cmd+/ — show shortcuts
      if ((e.ctrlKey || e.metaKey) && e.key === "/") {
        e.preventDefault();
        setOpen(true);
        setShowShortcuts(true);
        setQuery("");
      }
      // Escape — close
      if (e.key === "Escape") {
        if (showShortcuts) {
          setShowShortcuts(false);
        } else if (open) {
          setOpen(false);
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, showShortcuts, navigate]);

  // Focus input when opened
  useEffect(() => {
    if (open && !showShortcuts) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open, showShortcuts]);

  // Filter results
  const results = useMemo(() => {
    if (!query.trim()) {
      return [...ACTIONS, ...PAGES.slice(0, 8)];
    }
    const allItems = [...ACTIONS, ...PAGES];
    return allItems
      .filter(item => {
        const searchText = `${item.title} ${item.description} ${(item as any).keywords?.join(" ") || ""} ${(item as any).category || ""}`;
        return fuzzyMatch(query, searchText);
      })
      .sort((a, b) => {
        const scoreA = Math.max(fuzzyScore(query, a.title), fuzzyScore(query, a.description));
        const scoreB = Math.max(fuzzyScore(query, b.title), fuzzyScore(query, b.description));
        return scoreB - scoreA;
      })
      .slice(0, 12);
  }, [query]);

  // Reset selection when results change
  useEffect(() => { setSelectedIndex(0); }, [results]);

  // Keyboard navigation
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex(prev => Math.min(prev + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex(prev => Math.max(prev - 1, 0));
    } else if (e.key === "Enter" && results[selectedIndex]) {
      e.preventDefault();
      const item = results[selectedIndex];
      if (item.path === "__shortcuts__") {
        setShowShortcuts(true);
      } else {
        navigate(item.path);
        setOpen(false);
      }
    }
  }, [results, selectedIndex, navigate]);

  // Scroll selected into view
  useEffect(() => {
    const el = listRef.current?.children[selectedIndex] as HTMLElement;
    el?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  const handleSelect = useCallback((item: typeof results[0]) => {
    if (item.path === "__shortcuts__") {
      setShowShortcuts(true);
    } else {
      navigate(item.path);
      setOpen(false);
    }
  }, [navigate]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-start justify-center pt-[15vh]" role="button" tabIndex={0} onClick={() => setOpen(false)}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      {/* Palette */}
      <div
        className="relative w-full max-w-[580px] bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {showShortcuts ? (
          /* ─── Shortcuts Reference Panel ─── */
          <div className="p-6">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <Keyboard className="w-5 h-5 text-emerald-400" />
                <h2 className="text-lg font-semibold text-[var(--foreground)]">Keyboard Shortcuts</h2>
              </div>
              <button onClick={() => { setShowShortcuts(false); setOpen(false); }} className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              {SHORTCUTS.map((s, i) => (
                <div key={i} className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-[var(--accent)]/10">
                  <span className="text-sm text-[var(--foreground)]">{s.description}</span>
                  <div className="flex items-center gap-1">
                    {s.keys.map((k, ki) => (
                      <kbd key={ki} className="px-2 py-1 text-xs font-mono bg-[var(--muted)] text-[var(--muted-foreground)] rounded border border-[var(--border)]">
                        {k}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-3 border-t border-[var(--border)]">
              <button
                onClick={() => setShowShortcuts(false)}
                className="text-sm text-emerald-400 hover:text-emerald-300 transition-colors"
              >
                ← Back to search
              </button>
            </div>
          </div>
        ) : (
          /* ─── Search Panel ─── */
          <>
            {/* Search Input */}
            <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border)]">
              <Search className="w-5 h-5 text-[var(--muted-foreground)] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search pages, actions, tools..."
                className="flex-1 bg-transparent text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none text-sm"
              />
              <div className="flex items-center gap-1 shrink-0">
                <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-[var(--muted)] text-[var(--muted-foreground)] rounded border border-[var(--border)]">ESC</kbd>
              </div>
            </div>

            {/* Results */}
            <div ref={listRef} className="max-h-[360px] overflow-y-auto py-2">
              {results.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-[var(--muted-foreground)]">
                  No results found for "{query}"
                </div>
              ) : (
                results.map((item, i) => {
                  const IconComp = ICON_MAP[item.icon] || ArrowRight;
                  const isAction = "shortcut" in item;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelect(item)}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                        i === selectedIndex
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "text-[var(--foreground)] hover:bg-[var(--accent)]/10"
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isAction ? "bg-amber-500/15" : "bg-[var(--muted)]"
                      }`}>
                        <IconComp className={`w-4 h-4 ${isAction ? "text-amber-400" : "text-[var(--muted-foreground)]"}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium truncate">{item.title}</span>
                          {isAction && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 font-medium shrink-0">ACTION</span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--muted-foreground)] truncate">{item.description}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {"shortcut" in item && (item as any).shortcut && (
                          <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-[var(--muted)] text-[var(--muted-foreground)] rounded border border-[var(--border)]">
                            {(item as any).shortcut}
                          </kbd>
                        )}
                        {"category" in item && !isAction && (
                          <span className="text-[10px] text-[var(--muted-foreground)]">{(item as any).category}</span>
                        )}
                        <ChevronRight className="w-3.5 h-3.5 text-[var(--muted-foreground)]" />
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-4 py-2.5 border-t border-[var(--border)] bg-[var(--muted)]/30">
              <div className="flex items-center gap-3 text-[10px] text-[var(--muted-foreground)]">
                <span className="flex items-center gap-1">
                  <kbd className="px-1 py-0.5 font-mono bg-[var(--muted)] rounded border border-[var(--border)]">↑↓</kbd>
                  navigate
                </span>
                <span className="flex items-center gap-1">
                  <kbd className="px-1 py-0.5 font-mono bg-[var(--muted)] rounded border border-[var(--border)]">↵</kbd>
                  open
                </span>
                <span className="flex items-center gap-1">
                  <kbd className="px-1 py-0.5 font-mono bg-[var(--muted)] rounded border border-[var(--border)]">esc</kbd>
                  close
                </span>
              </div>
              <button
                onClick={() => setShowShortcuts(true)}
                className="flex items-center gap-1 text-[10px] text-[var(--muted-foreground)] hover:text-emerald-400 transition-colors"
              >
                <Keyboard className="w-3 h-3" />
                All shortcuts
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
