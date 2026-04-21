import { useState, useRef, useEffect, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import {
  Bell, X, CheckCheck, AlertTriangle, Info, CheckCircle, XCircle,
  ExternalLink, Filter, Inbox, Trash2, Settings
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useSSE } from "@/hooks/useSSE";

const SEVERITY_STYLES: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
  warning: { icon: <AlertTriangle size={13} />, color: "#ffa502", bg: "rgba(255,165,2,0.1)" },
  error: { icon: <XCircle size={13} />, color: "#ff4757", bg: "rgba(255,71,87,0.1)" },
  success: { icon: <CheckCircle size={13} />, color: "#2ed573", bg: "rgba(46,213,115,0.1)" },
  info: { icon: <Info size={13} />, color: "#1e90ff", bg: "rgba(30,144,255,0.1)" },
};

const TYPE_LABELS: Record<string, string> = {
  sla_breach: "SLA Breach",
  webhook_failure: "Webhook Failure",
  dpia_deadline: "DPIA Deadline",
  case_assignment: "Case Assignment",
  system: "System",
  case_update: "Case Update",
  compliance: "Compliance",
  security: "Security",
  smart_assign: "Smart Assign",
  export: "Export",
  weekly_recap: "Weekly Recap",
  sla_alert: "SLA Alert",
};

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [, setLocation] = useLocation();
  const panelRef = useRef<HTMLDivElement>(null);
  const utils = trpc.useUtils();

  const [prevUnread, setPrevUnread] = useState<number | null>(null);

  // ─── SSE live badge: instant refresh when new notifications arrive ───
  const invalidateAll = useCallback(() => {
    utils.notifications.unreadCount.invalidate();
    utils.notifications.list.invalidate();
    utils.notificationCenter.getUnreadCount.invalidate();
    utils.notificationCenter.getNotifications.invalidate();
  }, [utils]);
  useSSE("notification:created", invalidateAll);
  useSSE("case:created", invalidateAll);
  useSSE("razor:escalation", invalidateAll);

  // Use both notification systems for backward compatibility — poll every 10s as fallback
  const { data: legacyCount } = trpc.notifications.unreadCount.useQuery(undefined, {
    refetchInterval: 10_000,
  });
  const { data: ncCount } = trpc.notificationCenter.getUnreadCount.useQuery(undefined, {
    refetchInterval: 10_000,
  });

  const { data: legacyNotifications = [] } = trpc.notifications.list.useQuery(undefined, {
    enabled: open,
  });
  const { data: ncData } = trpc.notificationCenter.getNotifications.useQuery(
    { limit: 50, offset: 0, unreadOnly: false },
    { enabled: open }
  );

  // Merge both notification sources
  const allNotifications = (() => {
    const legacy = (legacyNotifications as any[]).map(n => ({
      id: `legacy-${n.id}`,
      rawId: n.id,
      source: "legacy" as const,
      type: n.type || "info",
      title: n.title,
      message: n.message,
      severity: n.severity || "info",
      isRead: n.read ?? false,
      link: n.link,
      createdAt: n.createdAt,
    }));
    const nc = ((ncData?.notifications ?? []) as any[]).map(n => ({
      id: `nc-${n.id}`,
      rawId: n.id,
      source: "nc" as const,
      type: n.type || "info",
      title: n.title,
      message: n.message,
      severity: n.type === "sla_breach" || n.type === "webhook_failure" ? "error"
        : n.type === "dpia_deadline" ? "warning"
        : n.type === "case_assignment" ? "info"
        : "info",
      isRead: n.isRead ?? false,
      link: n.link,
      createdAt: n.createdAt,
    }));
    const merged = [...legacy, ...nc].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    if (typeFilter) return merged.filter(n => n.type === typeFilter);
    return merged;
  })();

  const totalUnread = (legacyCount?.count ?? 0) + (ncCount?.count ?? 0);

  // Toast on new notifications
  useEffect(() => {
    if (prevUnread !== null && totalUnread > prevUnread) {
      const newCount = totalUnread - prevUnread;
      // Dynamic import to avoid circular deps
      import("sonner").then(({ toast }) => {
        toast.info(`${newCount} new notification${newCount > 1 ? "s" : ""}`, {
          description: "Click the bell to view",
          duration: 4000,
        });
      });
    }
    setPrevUnread(totalUnread);
  }, [totalUnread]);

  // Unique types for filter
  const availableTypes = [...new Set(allNotifications.map(n => n.type))];

  const markRead = trpc.notifications.markRead.useMutation({
    onSuccess: () => {
      utils.notifications.unreadCount.invalidate();
      utils.notifications.list.invalidate();
    },
  });
  const markAllRead = trpc.notifications.markAllRead.useMutation({
    onSuccess: () => {
      utils.notifications.unreadCount.invalidate();
      utils.notifications.list.invalidate();
    },
  });
  const deleteNotif = trpc.notifications.delete.useMutation({
    onSuccess: () => {
      utils.notifications.unreadCount.invalidate();
      utils.notifications.list.invalidate();
    },
  });
  const ncMarkRead = trpc.notificationCenter.markAsRead.useMutation({
    onSuccess: () => {
      utils.notificationCenter.getUnreadCount.invalidate();
      utils.notificationCenter.getNotifications.invalidate();
    },
  });
  const ncMarkAllRead = trpc.notificationCenter.markAllAsRead.useMutation({
    onSuccess: () => {
      utils.notificationCenter.getUnreadCount.invalidate();
      utils.notificationCenter.getNotifications.invalidate();
    },
  });
  const ncDelete = trpc.notificationCenter.deleteNotification.useMutation({
    onSuccess: () => {
      utils.notificationCenter.getUnreadCount.invalidate();
      utils.notificationCenter.getNotifications.invalidate();
    },
  });

  function handleMarkRead(n: (typeof allNotifications)[0]) {
    if (n.source === "legacy") markRead.mutate({ id: n.rawId });
    else ncMarkRead.mutate({ id: n.rawId });
  }

  function handleMarkAllRead() {
    markAllRead.mutate();
    ncMarkAllRead.mutate();
  }

  function handleDelete(n: (typeof allNotifications)[0]) {
    if (n.source === "legacy") deleteNotif.mutate({ id: n.rawId });
    else ncDelete.mutate({ id: n.rawId });
  }

  function handleClickNotification(n: (typeof allNotifications)[0]) {
    if (!n.isRead) handleMarkRead(n);
    if (n.link) {
      if (n.link.startsWith("/")) {
        setLocation(n.link);
        setOpen(false);
      } else {
        window.open(n.link, "_blank");
      }
    }
  }

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  return (
    <div className="relative" ref={panelRef}>
      {/* Bell button */}
      <button
        onClick={() => setOpen(o => !o)}
        className="relative p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-[#21262d] transition-colors"
        aria-label="Notifications"
      >
        <Bell size={18} />
        {totalUnread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 bg-[#ff4757] text-foreground text-[10px] font-bold rounded-full flex items-center justify-center px-0.5">
            {totalUnread > 99 ? "99+" : totalUnread}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {open && (
        <div className="absolute right-0 top-9 w-96 bg-card border border-border rounded-xl shadow-2xl z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-foreground">Notifications</span>
              {totalUnread > 0 && (
                <span className="text-[10px] bg-[#ff4757] text-white px-1.5 py-0.5 rounded-full font-bold">
                  {totalUnread}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setShowFilters(f => !f)}
                className={`p-1 rounded text-xs transition-colors ${showFilters ? "text-[#1e90ff] bg-[#1e90ff]/10" : "text-muted-foreground hover:text-foreground"}`}
                title="Filter by type"
              >
                <Filter size={13} />
              </button>
              {totalUnread > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="text-xs text-[#1e90ff] hover:text-blue-300 flex items-center gap-1 px-1"
                >
                  <CheckCheck size={12} /> All read
                </button>
              )}
              <button
                onClick={() => { setOpen(false); setLocation("/user-preferences"); }}
                className="p-1 rounded text-muted-foreground hover:text-foreground"
                title="Notification preferences"
              >
                <Settings size={13} />
              </button>
              <button onClick={() => setOpen(false)} className="p-1 text-muted-foreground hover:text-foreground">
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Type filters */}
          {showFilters && availableTypes.length > 0 && (
            <div className="px-3 py-2 border-b border-border flex flex-wrap gap-1.5">
              <button
                onClick={() => setTypeFilter(null)}
                className={`text-[10px] px-2 py-0.5 rounded-full font-medium transition-colors ${
                  !typeFilter ? "bg-[#1e90ff] text-white" : "bg-[#21262d] text-muted-foreground hover:text-foreground"
                }`}
              >
                All
              </button>
              {availableTypes.map(t => (
                <button
                  key={t}
                  onClick={() => setTypeFilter(typeFilter === t ? null : t)}
                  className={`text-[10px] px-2 py-0.5 rounded-full font-medium transition-colors ${
                    typeFilter === t ? "bg-[#1e90ff] text-white" : "bg-[#21262d] text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {TYPE_LABELS[t] || t}
                </button>
              ))}
            </div>
          )}

          {/* List */}
          <div className="max-h-[420px] overflow-y-auto">
            {allNotifications.length === 0 && (
              <div className="py-12 text-center text-muted-foreground text-sm">
                <Inbox size={28} className="mx-auto mb-2 opacity-30" />
                {typeFilter ? "No notifications of this type" : "No notifications yet"}
              </div>
            )}
            {allNotifications.map(n => {
              const style = SEVERITY_STYLES[n.severity] ?? SEVERITY_STYLES.info;
              return (
                <div
                  key={n.id}
                  className={`px-4 py-3 border-b border-[#21262d] flex gap-3 items-start group transition-colors cursor-pointer ${
                    !n.isRead ? "bg-[#0d1117]" : "hover:bg-[#0d1117]"
                  }`}
                  onClick={() => handleClickNotification(n)}
                >
                  {/* Severity icon */}
                  <div
                    className="mt-0.5 flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center"
                    style={{ background: style.bg, color: style.color }}
                  >
                    {style.icon}
                  </div>
                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-1">
                      <p className={`text-xs font-semibold leading-tight ${n.isRead ? "text-muted-foreground" : "text-foreground"}`}>
                        {n.title}
                      </p>
                      {!n.isRead && <span className="w-1.5 h-1.5 rounded-full bg-[#1e90ff] flex-shrink-0 mt-1" />}
                    </div>
                    {n.message && (
                      <p className="text-xs text-muted-foreground mt-0.5 leading-snug line-clamp-2">{n.message}</p>
                    )}
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[10px] text-gray-600">
                        {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                      </span>
                      <span className="text-[9px] px-1.5 py-0 rounded bg-[#21262d] text-gray-500 font-medium">
                        {TYPE_LABELS[n.type] || n.type}
                      </span>
                      {n.link && (
                        <span className="text-[10px] text-[#1e90ff] flex items-center gap-0.5">
                          <ExternalLink size={8} />
                        </span>
                      )}
                    </div>
                  </div>
                  {/* Delete */}
                  <button
                    onClick={e => { e.stopPropagation(); handleDelete(n); }}
                    className="opacity-0 group-hover:opacity-100 text-gray-600 hover:text-[#ff4757] flex-shrink-0 mt-0.5 p-0.5"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 border-t border-border flex items-center justify-between">
            <button
              onClick={() => { setOpen(false); setLocation("/notification-center"); }}
              className="text-xs text-[#1e90ff] hover:text-blue-300 font-medium"
            >
              View all notifications
            </button>
            <span className="text-[10px] text-gray-600">
              {allNotifications.length} shown
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
