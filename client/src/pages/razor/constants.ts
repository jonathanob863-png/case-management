// ── RAZOR Shared Types & Constants ──────────────────────────────────────────

export type View = "central" | "monitors" | "search" | "sentinel" | "escalations" | "brief" | "watchlist" | "map" | "feeds" | "monitoring";

export const SEVERITY_COLORS: Record<string, string> = {
  critical: "bg-red-600 text-foreground",
  high: "bg-orange-500 text-foreground",
  medium: "bg-yellow-500 text-black",
  low: "bg-muted text-foreground",
};

export const SEVERITY_DOT: Record<string, string> = {
  critical: "bg-red-500",
  high: "bg-orange-500",
  medium: "bg-yellow-500",
  low: "bg-muted",
};

export const REGION_COLORS: Record<string, string> = {
  GLOBAL: "text-primary",
  APAC: "text-cyan-400",
  EMEA: "text-green-400",
  AMER: "text-purple-400",
};

export const SEVERITY_MARKER_COLORS: Record<string, string> = {
  critical: "#ef4444",
  high: "#f97316",
  medium: "#eab308",
  low: "#6b7280",
};

export function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
