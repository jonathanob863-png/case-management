import { useState, useMemo, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { useSSE } from "@/hooks/useSSE";
import {
  Bell, CheckCheck, AlertTriangle, Info, CheckCircle, XCircle,
  ExternalLink, Filter, Inbox, Trash2, Search, ChevronLeft, ChevronRight
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { STALE_STANDARD } from "../lib/queryConfig";

const SEVERITY_STYLES: Record<string, { icon: React.ReactNode; color: string; bg: string; label: string }> = {
  warning: { icon: <AlertTriangle size={14} />, color: "#ffa502", bg: "rgba(255,165,2,0.1)", label: "Warning" },
  error: { icon: <XCircle size={14} />, color: "#ff4757", bg: "rgba(255,71,87,0.1)", label: "Error" },
  success: { icon: <CheckCircle size={14} />, color: "#2ed573", bg: "rgba(46,213,115,0.1)", label: "Success" },
  info: { icon: <Info size={14} />, color: "#1e90ff", bg: "rgba(30,144,255,0.1)", label: "Info" },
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

export default function NotificationCenter() {
  const [typeFilter, setTypeFilter] = useState<string | null>(null);
  const [severityFilter, setSeverityFilter] = useState<string | null>(null);
  const [readFilter, setReadFilter] = useState<"all" | "unread" | "read">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(0);
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const PAGE_SIZE = 30;

  // ─── SSE live updates: auto-refresh when new notifications arrive ───
  const invalidateNotifications = useCallback(() => {
    utils.notifications.list.invalidate();
    utils.notifications.unreadCount.invalidate();
    utils.notificationCenter.getNotifications.invalidate();
    utils.notificationCenter.getUnreadCount.invalidate();
  }, [utils]);
  useSSE("notification:created", invalidateNotifications);

  // Fetch from both sources
  const { data: legacyNotifications = [], isLoading: legacyLoading } = trpc.notifications.list.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: ncData, isLoading: ncLoading } = trpc.notificationCenter.getNotifications.useQuery({
    limit: 100,
    offset: 0,
    unreadOnly: false,
  });

  const isLoading = legacyLoading || ncLoading;

  // Merge and filter
  const allNotifications = useMemo(() => {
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

    let merged = [...legacy, ...nc].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    if (typeFilter) merged = merged.filter(n => n.type === typeFilter);
    if (severityFilter) merged = merged.filter(n => n.severity === severityFilter);
    if (readFilter === "unread") merged = merged.filter(n => !n.isRead);
    if (readFilter === "read") merged = merged.filter(n => n.isRead);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      merged = merged.filter(n =>
        n.title.toLowerCase().includes(q) || (n.message ?? "").toLowerCase().includes(q)
      );
    }

    return merged;
  }, [legacyNotifications, ncData, typeFilter, severityFilter, readFilter, searchQuery]);

  const totalPages = Math.ceil(allNotifications.length / PAGE_SIZE);
  const paged = allNotifications.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const availableTypes = [...new Set(allNotifications.map(n => n.type))];

  // Stats
  const totalCount = allNotifications.length;
  const unreadCount = allNotifications.filter(n => !n.isRead).length;

  // Mutations — with optimistic updates for instant feedback
  const markRead = trpc.notifications.markRead.useMutation({
    onMutate: async ({ id }) => {
      await utils.notifications.list.cancel();
      const prev = utils.notifications.list.getData();
      utils.notifications.list.setData(undefined, (old: any) => Array.isArray(old) ? old.map((n: any) => n.id === id ? { ...n, read: true } : n) : old);
      return { prev };
    },
    onError: (_e, _v, ctx: any) => { if (ctx?.prev) utils.notifications.list.setData(undefined, ctx.prev); },
    onSettled: () => { utils.notifications.unreadCount.invalidate(); utils.notifications.list.invalidate(); },
  });
  const markAllRead = trpc.notifications.markAllRead.useMutation({
    onMutate: async () => {
      await utils.notifications.list.cancel();
      const prev = utils.notifications.list.getData();
      utils.notifications.list.setData(undefined, (old: any) => Array.isArray(old) ? old.map((n: any) => ({ ...n, read: true })) : old);
      return { prev };
    },
    onError: (_e, _v, ctx: any) => { if (ctx?.prev) utils.notifications.list.setData(undefined, ctx.prev); },
    onSettled: () => { utils.notifications.unreadCount.invalidate(); utils.notifications.list.invalidate(); },
  });
  const deleteNotif = trpc.notifications.delete.useMutation({
    onMutate: async ({ id }) => {
      await utils.notifications.list.cancel();
      const prev = utils.notifications.list.getData();
      utils.notifications.list.setData(undefined, (old: any) => Array.isArray(old) ? old.filter((n: any) => n.id !== id) : old);
      return { prev };
    },
    onError: (_e, _v, ctx: any) => { if (ctx?.prev) utils.notifications.list.setData(undefined, ctx.prev); },
    onSettled: () => { utils.notifications.unreadCount.invalidate(); utils.notifications.list.invalidate(); },
  });
  const ncMarkRead = trpc.notificationCenter.markAsRead.useMutation({
    onMutate: async ({ id }) => {
      await utils.notificationCenter.getNotifications.cancel();
      const prev = utils.notificationCenter.getNotifications.getData();
      utils.notificationCenter.getNotifications.setData(undefined, (old: any) => Array.isArray(old) ? old.map((n: any) => n.id === id ? { ...n, isRead: true, readAt: new Date() } : n) : old);
      return { prev };
    },
    onError: (_e, _v, ctx: any) => { if (ctx?.prev) utils.notificationCenter.getNotifications.setData(undefined, ctx.prev); },
    onSettled: () => { utils.notificationCenter.getUnreadCount.invalidate(); utils.notificationCenter.getNotifications.invalidate(); },
  });
  const ncMarkAllRead = trpc.notificationCenter.markAllAsRead.useMutation({
    onMutate: async () => {
      await utils.notificationCenter.getNotifications.cancel();
      const prev = utils.notificationCenter.getNotifications.getData();
      utils.notificationCenter.getNotifications.setData(undefined, (old: any) => Array.isArray(old) ? old.map((n: any) => ({ ...n, isRead: true, readAt: new Date() })) : old);
      return { prev };
    },
    onError: (_e, _v, ctx: any) => { if (ctx?.prev) utils.notificationCenter.getNotifications.setData(undefined, ctx.prev); },
    onSettled: () => { utils.notificationCenter.getUnreadCount.invalidate(); utils.notificationCenter.getNotifications.invalidate(); },
  });
  const ncDelete = trpc.notificationCenter.deleteNotification.useMutation({
    onMutate: async ({ id }) => {
      await utils.notificationCenter.getNotifications.cancel();
      const prev = utils.notificationCenter.getNotifications.getData();
      utils.notificationCenter.getNotifications.setData(undefined, (old: any) => Array.isArray(old) ? old.filter((n: any) => n.id !== id) : old);
      return { prev };
    },
    onError: (_e, _v, ctx: any) => { if (ctx?.prev) utils.notificationCenter.getNotifications.setData(undefined, ctx.prev); },
    onSettled: () => { utils.notificationCenter.getUnreadCount.invalidate(); utils.notificationCenter.getNotifications.invalidate(); },
  });
  const ncClearAll = trpc.notificationCenter.clearAll.useMutation({
    onMutate: async () => {
      await utils.notificationCenter.getNotifications.cancel();
      const prev = utils.notificationCenter.getNotifications.getData();
      utils.notificationCenter.getNotifications.setData(undefined, () => []);
      return { prev };
    },
    onError: (_e, _v, ctx: any) => { if (ctx?.prev) utils.notificationCenter.getNotifications.setData(undefined, ctx.prev); },
    onSettled: () => { utils.notificationCenter.getUnreadCount.invalidate(); utils.notificationCenter.getNotifications.invalidate(); },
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
      if (n.link.startsWith("/")) setLocation(n.link);
      else window.open(n.link, "_blank");
    }
  }

  return (
    <div className="max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(30,144,255,0.1)" }}>
              <Bell size={20} style={{ color: "#1e90ff" }} />
            </div>
            Notification Center
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {totalCount} total &middot; {unreadCount} unread
          </p>
        </div>
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1e90ff]/10 text-[#1e90ff] hover:bg-[#1e90ff]/20 flex items-center gap-1.5 transition-colors"
            >
              <CheckCheck size={14} /> Mark all read
            </button>
          )}
        </div>
      </div>

      {/* Filters bar */}
      <div className="flex flex-wrap items-center gap-3 mb-4 p-3 rounded-xl" style={{ background: "oklch(0.14 0.005 250)" }}>
        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            placeholder="Search notifications..."
            value={searchQuery}
            onChange={e => { setSearchQuery(e.target.value); setPage(0); }}
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg bg-[#0d1117] border border-[#21262d] text-foreground placeholder:text-gray-600 focus:outline-none focus:border-[#1e90ff]/50"
          />
        </div>

        {/* Read filter */}
        <div className="flex items-center gap-1">
          {(["all", "unread", "read"] as const).map(f => (
            <button
              key={f}
              onClick={() => { setReadFilter(f); setPage(0); }}
              className={`text-[11px] px-2.5 py-1 rounded-md font-medium transition-colors capitalize ${
                readFilter === f ? "bg-[#1e90ff] text-white" : "bg-[#21262d] text-muted-foreground hover:text-foreground"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Severity filter */}
        <div className="flex items-center gap-1">
          {Object.entries(SEVERITY_STYLES).map(([key, style]) => (
            <button
              key={key}
              onClick={() => { setSeverityFilter(severityFilter === key ? null : key); setPage(0); }}
              className={`p-1.5 rounded-md transition-colors ${
                severityFilter === key ? "ring-1 ring-offset-1 ring-offset-[#0d1117]" : "opacity-50 hover:opacity-100"
              }`}
              style={{ background: style.bg, color: style.color, ...(severityFilter === key ? { ringColor: style.color } : {}) }}
              title={style.label}
            >
              {style.icon}
            </button>
          ))}
        </div>

        {/* Type filter */}
        {availableTypes.length > 0 && (
          <div className="flex items-center gap-1 flex-wrap">
            <Filter size={12} className="text-gray-500 mr-1" />
            {availableTypes.slice(0, 6).map(t => (
              <button
                key={t}
                onClick={() => { setTypeFilter(typeFilter === t ? null : t); setPage(0); }}
                className={`text-[10px] px-2 py-0.5 rounded-full font-medium transition-colors ${
                  typeFilter === t ? "bg-[#1e90ff] text-white" : "bg-[#21262d] text-muted-foreground hover:text-foreground"
                }`}
              >
                {TYPE_LABELS[t] || t}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Notifications list */}
      <div className="rounded-xl border border-border overflow-hidden" style={{ background: "oklch(0.14 0.005 250)" }}>
        {isLoading && (
          <div className="py-16 text-center text-muted-foreground text-sm">Loading notifications...</div>
        )}
        {!isLoading && paged.length === 0 && (
          <div className="py-16 text-center text-muted-foreground">
            <Inbox size={36} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm font-medium">No notifications found</p>
            <p className="text-xs mt-1">
              {searchQuery || typeFilter || severityFilter || readFilter !== "all"
                ? "Try adjusting your filters"
                : "You're all caught up!"}
            </p>
          </div>
        )}
        {paged.map(n => {
          const style = SEVERITY_STYLES[n.severity] ?? SEVERITY_STYLES.info;
          return (
            <div
              key={n.id}
              className={`px-5 py-4 border-b border-[#21262d] flex gap-4 items-start group transition-colors cursor-pointer ${
                !n.isRead ? "bg-[#0d1117]/60" : "hover:bg-[#0d1117]/30"
              }`}
              onClick={() => handleClickNotification(n)}
            >
              {/* Severity icon */}
              <div
                className="mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ background: style.bg, color: style.color }}
              >
                {style.icon}
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <p className={`text-sm font-semibold ${n.isRead ? "text-muted-foreground" : "text-foreground"}`}>
                      {n.title}
                    </p>
                    {!n.isRead && <span className="w-2 h-2 rounded-full bg-[#1e90ff] flex-shrink-0" />}
                  </div>
                  <span className="text-[10px] text-gray-600 flex-shrink-0">
                    {format(new Date(n.createdAt), "MMM d, HH:mm")}
                  </span>
                </div>
                {n.message && (
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{n.message}</p>
                )}
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#21262d] text-gray-500 font-medium">
                    {TYPE_LABELS[n.type] || n.type}
                  </span>
                  <span className="text-[10px] text-gray-600">
                    {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                  </span>
                  {n.link && (
                    <span className="text-[10px] text-[#1e90ff] flex items-center gap-0.5">
                      <ExternalLink size={9} /> Navigate
                    </span>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                {!n.isRead && (
                  <button
                    onClick={e => { e.stopPropagation(); handleMarkRead(n); }}
                    className="p-1 rounded text-gray-500 hover:text-[#1e90ff]"
                    title="Mark as read"
                  >
                    <CheckCircle size={14} />
                  </button>
                )}
                <button
                  onClick={e => { e.stopPropagation(); handleDelete(n); }}
                  className="p-1 rounded text-gray-500 hover:text-[#ff4757]"
                  title="Delete"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <span className="text-xs text-muted-foreground">
            Page {page + 1} of {totalPages} &middot; {allNotifications.length} results
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={page === 0}
              className="p-1.5 rounded-lg bg-[#21262d] text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="p-1.5 rounded-lg bg-[#21262d] text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
