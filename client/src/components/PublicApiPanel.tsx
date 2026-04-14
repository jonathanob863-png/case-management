/**
 * PublicApiPanel — Reusable collapsible panel for displaying public API results
 * across workspace pages. Supports multiple API sources with tabbed navigation.
 */
import { useState, type ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Globe,
  Clock,
  Shield,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ─── Types ─────────────────────────────────────────────────────────────── */

export interface ApiSource {
  id: string;
  label: string;
  icon?: ReactNode;
  tier: 1 | 2 | 3;
  authType: "none" | "apiKey" | "basic";
  isLoading?: boolean;
  error?: string | null;
  data?: any;
  render: (data: any) => ReactNode;
}

interface PublicApiPanelProps {
  title: string;
  description?: string;
  sources: ApiSource[];
  className?: string;
  defaultExpanded?: boolean;
}

/* ─── Tier Badge ────────────────────────────────────────────────────────── */

function TierBadge({ tier }: { tier: 1 | 2 | 3 }) {
  const config = {
    1: { label: "Free", className: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
    2: { label: "API Key", className: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
    3: { label: "Premium", className: "bg-purple-500/10 text-purple-400 border-purple-500/20" },
  };
  const c = config[tier];
  return <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0", c.className)}>{c.label}</Badge>;
}

/* ─── Status Indicator ──────────────────────────────────────────────────── */

function StatusDot({ isLoading, error, hasData }: { isLoading?: boolean; error?: string | null; hasData: boolean }) {
  if (isLoading) return <Loader2 className="h-3 w-3 animate-spin text-blue-400" />;
  if (error) return <AlertCircle className="h-3 w-3 text-red-400" />;
  if (hasData) return <CheckCircle2 className="h-3 w-3 text-emerald-400" />;
  return <Clock className="h-3 w-3 text-zinc-500" />;
}

/* ─── Main Component ────────────────────────────────────────────────────── */

export default function PublicApiPanel({
  title,
  description,
  sources,
  className,
  defaultExpanded = false,
}: PublicApiPanelProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [activeTab, setActiveTab] = useState(sources[0]?.id ?? "");

  const activeSource = sources.find((s) => s.id === activeTab);
  const loadingCount = sources.filter((s) => s.isLoading).length;
  const errorCount = sources.filter((s) => s.error).length;
  const readyCount = sources.filter((s) => s.data && !s.isLoading && !s.error).length;

  return (
    <Card className={cn("border-zinc-800 bg-zinc-900/60 backdrop-blur", className)}>
      <CardHeader
        className="cursor-pointer select-none py-3 px-4"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-blue-400" />
            <CardTitle className="text-sm font-medium text-zinc-200">{title}</CardTitle>
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-blue-500/10 text-blue-400 border-blue-500/20">
              {sources.length} source{sources.length !== 1 ? "s" : ""}
            </Badge>
            {loadingCount > 0 && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-blue-500/10 text-blue-400 border-blue-500/20">
                <Loader2 className="h-2.5 w-2.5 animate-spin mr-1" />
                {loadingCount} loading
              </Badge>
            )}
            {readyCount > 0 && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-emerald-500/10 text-emerald-400 border-emerald-500/20">
                {readyCount} ready
              </Badge>
            )}
            {errorCount > 0 && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-red-500/10 text-red-400 border-red-500/20">
                {errorCount} error{errorCount !== 1 ? "s" : ""}
              </Badge>
            )}
          </div>
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-zinc-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-zinc-500" />
          )}
        </div>
        {description && !expanded && (
          <p className="text-xs text-zinc-500 mt-1">{description}</p>
        )}
      </CardHeader>

      {expanded && (
        <CardContent className="pt-0 px-4 pb-4">
          {/* Tab bar */}
          <div className="flex flex-wrap gap-1 mb-3 border-b border-zinc-800 pb-2">
            {sources.map((src) => (
              <button
                key={src.id}
                onClick={() => setActiveTab(src.id)}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition-colors",
                  activeTab === src.id
                    ? "bg-zinc-800 text-zinc-100"
                    : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/50"
                )}
              >
                <StatusDot
                  isLoading={src.isLoading}
                  error={src.error}
                  hasData={!!src.data}
                />
                {src.icon && <span className="flex-shrink-0">{src.icon}</span>}
                <span>{src.label}</span>
                <TierBadge tier={src.tier} />
              </button>
            ))}
          </div>

          {/* Active tab content */}
          {activeSource && (
            <div className="min-h-[60px]">
              {activeSource.isLoading && (
                <div className="flex items-center justify-center py-8 text-zinc-500">
                  <Loader2 className="h-5 w-5 animate-spin mr-2" />
                  <span className="text-sm">Querying {activeSource.label}...</span>
                </div>
              )}
              {activeSource.error && !activeSource.isLoading && (
                <div className="flex items-center gap-2 py-4 px-3 rounded bg-red-500/5 border border-red-500/10">
                  <AlertCircle className="h-4 w-4 text-red-400 flex-shrink-0" />
                  <div>
                    <p className="text-xs text-red-400 font-medium">{activeSource.label} Error</p>
                    <p className="text-xs text-zinc-500 mt-0.5">{activeSource.error}</p>
                    {activeSource.authType !== "none" && (
                      <p className="text-xs text-zinc-600 mt-1">
                        <Shield className="h-3 w-3 inline mr-1" />
                        This API requires an API key. Configure it in Settings → Secrets.
                      </p>
                    )}
                  </div>
                </div>
              )}
              {activeSource.data && !activeSource.isLoading && (
                activeSource.render(activeSource.data)
              )}
              {!activeSource.data && !activeSource.isLoading && !activeSource.error && (
                <div className="flex items-center justify-center py-8 text-zinc-600">
                  <span className="text-xs">No data yet — run a search to query this source</span>
                </div>
              )}
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}

/* ─── Shared Result Renderers ───────────────────────────────────────────── */

/** Generic key-value table renderer */
export function KvTable({ data, keys }: { data: Record<string, any>; keys?: string[] }) {
  const entries = keys
    ? keys.filter((k) => data[k] !== undefined).map((k) => [k, data[k]])
    : Object.entries(data).filter(([, v]) => v !== null && v !== undefined);
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
      {entries.map(([k, v]) => (
        <div key={String(k)} className="contents">
          <span className="text-zinc-500 capitalize">{String(k).replace(/_/g, " ")}</span>
          <span className="text-zinc-300 truncate">
            {typeof v === "boolean" ? (v ? "Yes" : "No") : String(v)}
          </span>
        </div>
      ))}
    </div>
  );
}

/** List of result cards */
export function ResultCards({
  items,
  renderItem,
  emptyMessage = "No results found",
  maxItems = 10,
}: {
  items: any[];
  renderItem: (item: any, idx: number) => ReactNode;
  emptyMessage?: string;
  maxItems?: number;
}) {
  if (!items || items.length === 0) {
    return <p className="text-xs text-zinc-600 py-4 text-center">{emptyMessage}</p>;
  }
  return (
    <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
      {items.slice(0, maxItems).map((item, idx) => (
        <div key={idx} className="p-2.5 rounded bg-zinc-800/50 border border-zinc-700/50">
          {renderItem(item, idx)}
        </div>
      ))}
      {items.length > maxItems && (
        <p className="text-xs text-zinc-500 text-center py-1">
          Showing {maxItems} of {items.length} results
        </p>
      )}
    </div>
  );
}

/** External link button */
export function ApiLink({ href, label }: { href: string; label?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-[10px] text-blue-400 hover:text-blue-300 transition-colors"
    >
      {label || "View source"} <ExternalLink className="h-2.5 w-2.5" />
    </a>
  );
}
