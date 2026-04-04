import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Bell, X, CheckCheck, AlertTriangle, Info, CheckCircle, XCircle, ExternalLink } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const SEVERITY_STYLES: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
  warning: { icon: <AlertTriangle size={13} />, color: "#ffa502", bg: "rgba(255,165,2,0.1)" },
  error: { icon: <XCircle size={13} />, color: "#ff4757", bg: "rgba(255,71,87,0.1)" },
  success: { icon: <CheckCircle size={13} />, color: "#2ed573", bg: "rgba(46,213,115,0.1)" },
  info: { icon: <Info size={13} />, color: "#1e90ff", bg: "rgba(30,144,255,0.1)" },
};

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const utils = trpc.useUtils();

  const { data: countData } = trpc.notifications.unreadCount.useQuery(undefined, {
    refetchInterval: 30_000, // poll every 30s
  });
  const { data: notifications = [] } = trpc.notifications.list.useQuery(undefined, {
    enabled: open,
  });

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

  const unread = countData?.count ?? 0;

  return (
    <div className="relative">
      {/* Bell button */}
      <button
        onClick={() => setOpen(o => !o)}
        className="relative p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-[#21262d] transition-colors"
        aria-label="Notifications"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 bg-[#ff4757] text-foreground text-[10px] font-bold rounded-full flex items-center justify-center px-0.5">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {open && (
        <>
          {/* Backdrop */}
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />

          <div className="absolute right-0 top-9 w-80 bg-card border border-border rounded-xl shadow-2xl z-50 overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <span className="text-sm font-semibold text-foreground">Notifications</span>
              <div className="flex items-center gap-2">
                {unread > 0 && (
                  <button
                    onClick={() => markAllRead.mutate()}
                    className="text-xs text-[#1e90ff] hover:text-blue-300 flex items-center gap-1"
                  >
                    <CheckCheck size={12} /> Mark all read
                  </button>
                )}
                <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground">
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* List */}
            <div className="max-h-96 overflow-y-auto">
              {notifications.length === 0 && (
                <div className="py-10 text-center text-muted-foreground text-sm">
                  <Bell size={24} className="mx-auto mb-2 opacity-30" />
                  No notifications yet
                </div>
              )}
              {notifications.map(n => {
                const style = SEVERITY_STYLES[n.severity ?? "info"] ?? SEVERITY_STYLES.info;
                return (
                  <div
                    key={n.id}
                    className={`px-4 py-3 border-b border-[#21262d] flex gap-3 items-start group transition-colors ${!n.read ? "bg-background" : "hover:bg-background"}`}
                    onClick={() => !n.read && markRead.mutate({ id: n.id })}
                  >
                    {/* Severity icon */}
                    <div className="mt-0.5 flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center" style={{ background: style.bg, color: style.color }}>
                      {style.icon}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-1">
                        <p className={`text-xs font-semibold leading-tight ${n.read ? "text-muted-foreground" : "text-foreground"}`}>{n.title}</p>
                        {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-[#1e90ff] flex-shrink-0 mt-1" />}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 leading-snug line-clamp-2">{n.message}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] text-gray-600">
                          {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                        </span>
                        {n.link && (
                          <a href={n.link} target="_blank" rel="noopener noreferrer" className="text-[10px] text-[#1e90ff] hover:underline flex items-center gap-0.5" onClick={e => e.stopPropagation()}>
                            View <ExternalLink size={9} />
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Delete */}
                    <button
                      onClick={e => { e.stopPropagation(); deleteNotif.mutate({ id: n.id }); }}
                      className="opacity-0 group-hover:opacity-100 text-gray-600 hover:text-foreground flex-shrink-0 mt-0.5"
                    >
                      <X size={12} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
