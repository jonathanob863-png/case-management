/**
 * CustomDashboard.tsx — Build Your Own Investigation Dashboard
 *
 * Analysts can create named dashboards by picking widgets from a catalogue,
 * arranging them in a grid, and saving the layout. Dashboards can be shared
 * org-wide or kept private.
 *
 * Widget rendering is live — each tile fetches its own data.
 */
import { useState, useCallback, useRef, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import { useLocation } from "wouter";
import {
  Plus, Trash2, Edit2, Share2, Lock, Save, LayoutGrid, X,
  ChevronLeft, Settings, Loader2, Rss, Globe, MapPin, Eye,
  AlertTriangle, Briefcase, Activity, CheckSquare, Inbox,
  BarChart2, FileText, TrendingUp, ShieldCheck, AlertOctagon,
  Scale, HeartPulse, BookOpen, Users, StickyNote, Link,
  Globe2, Star, Copy, Check, GripVertical, Maximize2, Minimize2,
  RefreshCw
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import { STALE_STANDARD } from "../lib/queryConfig";

// ── Colour theme ──────────────────────────────────────────────────────────────
const S = {
  bg: "#0a0e14", surface: "#0d1117", card: "rgba(22,27,34,0.95)",
  border: "rgba(48,54,61,0.8)", text: "#e6edf3", muted: "#8b949e",
  accent: "#06b6d4", success: "#2ed573", warning: "#ffa502",
  danger: "#ff4757", purple: "#9c5fff",
};

// ── Icon map ──────────────────────────────────────────────────────────────────
const ICON_MAP: Record<string, React.ReactNode> = {
  Rss: <Rss className="w-4 h-4" />, Globe: <Globe className="w-4 h-4" />,
  MapPin: <MapPin className="w-4 h-4" />, Eye: <Eye className="w-4 h-4" />,
  AlertTriangle: <AlertTriangle className="w-4 h-4" />, Globe2: <Globe2 className="w-4 h-4" />,
  Briefcase: <Briefcase className="w-4 h-4" />, Activity: <Activity className="w-4 h-4" />,
  CheckSquare: <CheckSquare className="w-4 h-4" />, Inbox: <Inbox className="w-4 h-4" />,
  BarChart2: <BarChart2 className="w-4 h-4" />, FileText: <FileText className="w-4 h-4" />,
  TrendingUp: <TrendingUp className="w-4 h-4" />, ShieldCheck: <ShieldCheck className="w-4 h-4" />,
  AlertOctagon: <AlertOctagon className="w-4 h-4" />, Scale: <Scale className="w-4 h-4" />,
  HeartPulse: <HeartPulse className="w-4 h-4" />, BookOpen: <BookOpen className="w-4 h-4" />,
  Users: <Users className="w-4 h-4" />, StickyNote: <StickyNote className="w-4 h-4" />,
  Link: <Link className="w-4 h-4" />,
};

const CATEGORY_COLORS: Record<string, string> = {
  Intelligence: S.accent, Cases: "#9c5fff", Analytics: S.success,
  Compliance: S.warning, Platform: "#ff6b9d", Custom: S.muted,
};

// ── Widget live content ───────────────────────────────────────────────────────
function WidgetContent({ type, config }: { type: string; config?: string }) {
  const cfg = config ? (() => { try { return JSON.parse(config); } catch { return {}; } })() : {};

  // RSS Feed widget — uses RAZOR osint feed
  const rssQuery = trpc.razor.getOsintFeed.useQuery(
    { limit: 5, region: "GLOBAL" } as any,
    { enabled: type === "rss_feed", staleTime: 5 * 60 * 1000 }
  ) as any;

  // Case counter (unused directly — sub-queries below handle it)
  const _caseQueryPlaceholder = null;

  // My tasks — from CMS cases assigned to current user
  const taskQuery = trpc.cms.cases.list.useQuery(
    {},
    { enabled: type === "my_tasks", staleTime: 60 * 1000 }
  );

  // Scorecard KPIs
  const scorecardQuery = trpc.scorecard.list.useQuery(
    {},
    { enabled: type === "scorecard", staleTime: 5 * 60 * 1000 }
  );

  // Compliance status
  const complianceQuery = trpc.complianceWorkspace.getAllProgress.useQuery(
    undefined,
    { enabled: type === "compliance_status", staleTime: 5 * 60 * 1000 }
  );

  // Service requests
  const srQuery = trpc.serviceRequests.list.useQuery(
    { limit: 5, status: "open" },
    { enabled: type === "service_requests", staleTime: 60 * 1000 }
  ) as any;

  // SOP expiry
  const sopQuery = trpc.sop.getExpiring.useQuery(
    { days: 30 },
    { enabled: type === "sop_expiry", staleTime: 5 * 60 * 1000 }
  );

  switch (type) {
    case "rss_feed":
      if (rssQuery.isLoading) return <LoadingTile />;
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {((rssQuery.data?.items ?? (Array.isArray(rssQuery.data) ? rssQuery.data : rssQuery.data?.entries ?? []))).slice(0, 5).map((e: any) => (
            <a key={e.id} href={e.url} target="_blank" rel="noreferrer"
              style={{ display: "block", padding: "6px 0", borderBottom: `1px solid ${S.border}`, textDecoration: "none" }}>
              <div style={{ fontSize: 12, color: S.text, lineHeight: 1.4, marginBottom: 2 }}>{e.title}</div>
              <div style={{ fontSize: 10, color: S.muted }}>{e.source} · {new Date(Number(e.publishedAt)).toLocaleDateString()}</div>
            </a>
          ))}
          {!(rssQuery.data?.items?.length ?? (Array.isArray(rssQuery.data) ? rssQuery.data.length : rssQuery.data?.entries?.length)) && <EmptyTile msg="No feed entries" />}
        </div>
      );

    case "case_counter":
      return <CaseCounterWidget />;

    case "my_tasks":
      if (taskQuery.isLoading) return <LoadingTile />;
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          {(taskQuery.data?.items ?? []).slice(0, 6).map((t: any) => (
            <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0", borderBottom: `1px solid ${S.border}` }}>
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: t.priority === "high" ? S.danger : t.priority === "medium" ? S.warning : S.muted, flexShrink: 0 }} />
              <span style={{ fontSize: 12, color: S.text, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.title}</span>
              <span style={{ fontSize: 10, color: S.muted, flexShrink: 0 }}>{t.status}</span>
            </div>
          ))}
          {!(taskQuery.data?.items?.length) && <EmptyTile msg="No open tasks" />}
        </div>
      );

    case "compliance_status":
      if (complianceQuery.isLoading) return <LoadingTile />;
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {(complianceQuery.data ?? []).map((p: any) => {
            const pct = Math.round((Number(p.completed) / Math.max(Number(p.total), 1)) * 100);
            return (
              <div key={p.framework} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 11, color: S.muted, width: 64, flexShrink: 0 }}>{p.framework.toUpperCase()}</span>
                <div style={{ flex: 1, height: 6, background: "rgba(255,255,255,0.08)", borderRadius: 3, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${pct}%`, background: pct === 100 ? S.success : S.accent, borderRadius: 3 }} />
                </div>
                <span style={{ fontSize: 11, color: pct === 100 ? S.success : S.text, width: 32, textAlign: "right" }}>{pct}%</span>
              </div>
            );
          })}
          {!complianceQuery.data?.length && <EmptyTile msg="No compliance data" />}
        </div>
      );

    case "sop_expiry":
      if (sopQuery.isLoading) return <LoadingTile />;
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          {(sopQuery.data ?? []).slice(0, 5).map((s: any) => (
            <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0", borderBottom: `1px solid ${S.border}` }}>
              <span style={{ fontSize: 12, color: S.text, flex: 1 }}>{s.title}</span>
              <span style={{ fontSize: 10, color: S.warning }}>{new Date(Number(s.expiresAt)).toLocaleDateString()}</span>
            </div>
          ))}
          {!sopQuery.data?.length && <EmptyTile msg="No expiring SOPs" />}
        </div>
      );

    case "service_requests":
      if (srQuery.isLoading) return <LoadingTile />;
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          {(srQuery.data?.requests ?? []).slice(0, 5).map((r: any) => (
            <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0", borderBottom: `1px solid ${S.border}` }}>
              <span style={{ fontSize: 12, color: S.text, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.title}</span>
              <span style={{ fontSize: 10, color: S.muted }}>{r.status}</span>
            </div>
          ))}
          {!srQuery.data?.requests?.length && <EmptyTile msg="No open requests" />}
        </div>
      );

    case "notes":
      return (
        <div style={{ color: S.muted, fontSize: 12, lineHeight: 1.6 }}>
          {cfg.text || "Double-click to edit notes for this investigation..."}
        </div>
      );

    case "link_list":
      const links: Array<{ label: string; url: string }> = cfg.links ?? [];
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {links.map((l, i) => (
            <a key={i} href={l.url} target="_blank" rel="noreferrer"
              style={{ fontSize: 12, color: S.accent, textDecoration: "none", display: "flex", alignItems: "center", gap: 6 }}>
              <Link className="w-3 h-3" /> {l.label}
            </a>
          ))}
          {!links.length && <EmptyTile msg="No links added yet" />}
        </div>
      );

    default:
      return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", color: S.muted, gap: 8 }}>
          <span style={{ fontSize: 28 }}>📊</span>
          <span style={{ fontSize: 12 }}>Widget data not available for this type</span>
        </div>
      );
  }
}

function LoadingTile() {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 60 }}>
      <Loader2 className="w-5 h-5 animate-spin" style={{ color: S.muted }} />
    </div>
  );
}

function EmptyTile({ msg }: { msg: string }) {
  return <div style={{ fontSize: 12, color: S.muted, textAlign: "center", padding: "12px 0" }}>{msg}</div>;
}

// CaseCounterWidget — uses individual queries to avoid hook-in-loop rule
function CaseCounterWidget() {
  const openQ = trpc.cms.cases.list.useQuery({ status: "new" }, { staleTime: 60000 });
  const inProgQ = trpc.cms.cases.list.useQuery({ status: "in_progress" }, { staleTime: 60000 });
  const doneQ = trpc.cms.cases.list.useQuery({ status: "completed" }, { staleTime: 60000 });
  const highQ = trpc.cms.cases.list.useQuery({ priority: "high" }, { staleTime: 60000 });
  const stats = [
    { label: "New", color: S.warning, count: (openQ.data as any)?.total ?? 0, loading: openQ.isLoading },
    { label: "In Progress", color: S.accent, count: (inProgQ.data as any)?.total ?? 0, loading: inProgQ.isLoading },
    { label: "Completed", color: S.success, count: (doneQ.data as any)?.total ?? 0, loading: doneQ.isLoading },
    { label: "High Priority", color: S.danger, count: (highQ.data as any)?.total ?? 0, loading: highQ.isLoading },
  ];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
      {stats.map(({ label, color, count, loading }) => (
        <div key={label} style={{ background: `${color}18`, border: `1px solid ${color}44`, borderRadius: 6, padding: "8px 10px", textAlign: "center" }}>
          <div style={{ fontSize: 22, fontWeight: 700, color }}>{loading ? "…" : count}</div>
          <div style={{ fontSize: 10, color: S.muted }}>{label}</div>
        </div>
      ))}
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────────
export default function CustomDashboard() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [activeDashId, setActiveDashId] = useState<string | null>(null);
  const [showCatalogue, setShowCatalogue] = useState(false);
  const [showCreateDash, setShowCreateDash] = useState(false);
  const [showEditDash, setShowEditDash] = useState(false);
  const [catFilter, setCatFilter] = useState<string>("All");
  const [createForm, setCreateForm] = useState({ name: "", description: "", isShared: false });
  const [editingWidget, setEditingWidget] = useState<any | null>(null);

  // ── Queries ────────────────────────────────────────────────────────────────
  const { data: dashboards = [], refetch: refetchDashboards } = trpc.customDashboard.listDashboards.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: catalogue = [] } = trpc.customDashboard.getCatalogue.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: activeDash, refetch: refetchDash } = trpc.customDashboard.getDashboard.useQuery(
    { id: activeDashId! }, { staleTime: STALE_STANDARD, enabled: !!activeDashId });

  // Auto-select first dashboard
  useEffect(() => {
    if (!activeDashId && dashboards.length > 0) {
      setActiveDashId(dashboards[0].id);
    }
  }, [dashboards, activeDashId]);

  // ── Mutations ──────────────────────────────────────────────────────────────
  const createDash = trpc.customDashboard.createDashboard.useMutation({
    onSuccess: (d) => { refetchDashboards(); setActiveDashId(d.id); setShowCreateDash(false); setCreateForm({ name: "", description: "", isShared: false }); toast.success("Dashboard created"); },
    onError: (e) => toast.error(e.message),
  });
  const deleteDash = trpc.customDashboard.deleteDashboard.useMutation({
    onSuccess: () => { setActiveDashId(null); refetchDashboards(); toast.success("Dashboard deleted"); },
    onError: (e) => toast.error(e.message),
  });
  const addWidget = trpc.customDashboard.addWidget.useMutation({
    onSuccess: () => { refetchDash(); setShowCatalogue(false); toast.success("Widget added"); },
    onError: (e) => toast.error(e.message),
  });
  const removeWidget = trpc.customDashboard.removeWidget.useMutation({
    onSuccess: () => { refetchDash(); toast.success("Widget removed"); },
    onError: (e) => toast.error(e.message),
  });
  const updateDash = trpc.customDashboard.updateDashboard.useMutation({
    onSuccess: () => { refetchDashboards(); refetchDash(); setShowEditDash(false); toast.success("Dashboard updated"); },
    onError: (e) => toast.error(e.message),
  });

  const categories = ["All", ...Array.from(new Set(catalogue.map((w: any) => w.category)))];
  const filteredCatalogue = catFilter === "All" ? catalogue : catalogue.filter((w: any) => w.category === catFilter);

  const widgets: any[] = activeDash?.widgets ?? [];

  return (
    <div style={{ background: S.bg, minHeight: "100vh", color: S.text, fontFamily: "Inter, sans-serif", display: "flex", flexDirection: "column" }}>
      {/* Header */}
      <div style={{ background: S.surface, borderBottom: `1px solid ${S.border}`, padding: "14px 24px", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <LayoutGrid className="w-5 h-5" style={{ color: S.accent }} />
        <h1 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Custom Dashboards</h1>
        <span style={{ color: S.muted, fontSize: 13 }}>Build your own investigation workspace</span>
        <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
          <button onClick={() => setShowCreateDash(true)}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 14px", background: `${S.accent}22`,
              border: `1px solid ${S.accent}`, borderRadius: 6, color: S.accent, cursor: "pointer", fontSize: 13, fontWeight: 500 }}>
            <Plus className="w-4 h-4" /> New Dashboard
          </button>
          {activeDashId && (
            <button onClick={() => setShowCatalogue(true)}
              style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 14px", background: `${S.purple}22`,
                border: `1px solid ${S.purple}`, borderRadius: 6, color: S.purple, cursor: "pointer", fontSize: 13, fontWeight: 500 }}>
              <Plus className="w-4 h-4" /> Add Widget
            </button>
          )}
        </div>
      </div>

      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
        {/* Sidebar — dashboard list */}
        <div style={{ width: 220, background: S.surface, borderRight: `1px solid ${S.border}`, overflowY: "auto", flexShrink: 0 }}>
          <p style={{ color: S.muted, fontSize: 11, fontWeight: 600, letterSpacing: "0.08em", padding: "12px 16px 6px", textTransform: "uppercase" }}>
            My Dashboards
          </p>
          {dashboards.map((d: any) => {
            const isActive = activeDashId === d.id;
            const isOwner = d.userId === user?.openId;
            return (
              <div key={d.id} role="button" tabIndex={0} onClick={() => setActiveDashId(d.id)}
                style={{ padding: "10px 16px", cursor: "pointer", background: isActive ? `${S.accent}18` : "transparent",
                  borderLeft: `3px solid ${isActive ? S.accent : "transparent"}` }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontSize: 13, fontWeight: isActive ? 600 : 400, color: isActive ? S.text : S.muted }}>{d.name}</span>
                  {d.isShared ? <Share2 className="w-3 h-3" style={{ color: S.muted }} /> : <Lock className="w-3 h-3" style={{ color: S.muted }} />}
                </div>
                {!isOwner && <span style={{ fontSize: 10, color: S.muted }}>Shared</span>}
              </div>
            );
          })}
          {dashboards.length === 0 && (
            <div style={{ padding: "20px 16px", color: S.muted, fontSize: 12, textAlign: "center" }}>
              No dashboards yet.<br />Click "New Dashboard" to start.
            </div>
          )}
        </div>

        {/* Main canvas */}
        <div style={{ flex: 1, overflowY: "auto", padding: 24 }}>
          {!activeDashId ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 400, color: S.muted, gap: 16 }}>
              <LayoutGrid className="w-12 h-12" style={{ opacity: 0.3 }} />
              <p style={{ fontSize: 16, fontWeight: 600 }}>No dashboard selected</p>
              <p style={{ fontSize: 13 }}>Create a new dashboard or select one from the sidebar</p>
              <button onClick={() => setShowCreateDash(true)}
                style={{ padding: "8px 20px", background: `${S.accent}22`, border: `1px solid ${S.accent}`, borderRadius: 6, color: S.accent, cursor: "pointer" }}>
                Create Dashboard
              </button>
            </div>
          ) : (
            <>
              {/* Dashboard header */}
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
                <div>
                  <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>{activeDash?.name ?? "Loading…"}</h2>
                  {activeDash?.description && <p style={{ color: S.muted, fontSize: 12, margin: "2px 0 0" }}>{activeDash.description}</p>}
                </div>
                <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
                  {activeDash?.userId === user?.openId && (
                    <>
                      <button onClick={() => setShowEditDash(true)}
                        style={{ padding: "5px 10px", background: "transparent", border: `1px solid ${S.border}`, borderRadius: 5, color: S.muted, cursor: "pointer", fontSize: 12, display: "flex", alignItems: "center", gap: 4 }}>
                        <Settings className="w-3.5 h-3.5" /> Settings
                      </button>
                      <button onClick={() => { if (confirm("Delete this dashboard?")) deleteDash.mutate({ id: activeDashId! }); }}
                        style={{ padding: "5px 10px", background: "transparent", border: `1px solid ${S.danger}44`, borderRadius: 5, color: S.danger, cursor: "pointer", fontSize: 12, display: "flex", alignItems: "center", gap: 4 }}>
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Widget grid */}
              {widgets.length === 0 ? (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 300, color: S.muted, gap: 12,
                  border: `2px dashed ${S.border}`, borderRadius: 12 }}>
                  <Plus className="w-10 h-10" style={{ opacity: 0.3 }} />
                  <p style={{ fontSize: 14 }}>No widgets yet — click "Add Widget" to build your dashboard</p>
                </div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 12, alignItems: "start" }}>
                  {widgets.map((w: any) => {
                    const catItem = catalogue.find((c: any) => c.type === w.widgetType);
                    const catColor = CATEGORY_COLORS[catItem?.category ?? "Custom"] ?? S.muted;
                    return (
                      <div key={w.id}
                        style={{ gridColumn: `span ${Math.min(w.width, 12)}`, background: S.card,
                          border: `1px solid ${S.border}`, borderRadius: 10, overflow: "hidden",
                          minHeight: w.height * 80 }}>
                        {/* Widget header */}
                        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 14px",
                          borderBottom: `1px solid ${S.border}`, background: `${catColor}10` }}>
                          <span style={{ color: catColor }}>{ICON_MAP[catItem?.icon ?? "BarChart2"]}</span>
                          <span style={{ fontSize: 13, fontWeight: 600, flex: 1, color: S.text }}>
                            {w.title || catItem?.title || w.widgetType}
                          </span>
                          <button onClick={() => removeWidget.mutate({ id: w.id })}
                            style={{ background: "transparent", border: "none", color: S.muted, cursor: "pointer", padding: "2px 4px", borderRadius: 3 }}>
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {/* Widget content */}
                        <div style={{ padding: "12px 14px", minHeight: w.height * 60 }}>
                          <WidgetContent type={w.widgetType} config={w.config} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ── Create dashboard dialog ──────────────────────────────────────────── */}
      <Dialog open={showCreateDash} onOpenChange={setShowCreateDash}>
        <DialogContent style={{ background: S.surface, border: `1px solid ${S.border}`, color: S.text, maxWidth: 440 }}>
          <DialogHeader>
            <DialogTitle style={{ color: S.text }}>New Dashboard</DialogTitle>
          </DialogHeader>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Name *</label>
              <Input value={createForm.name} onChange={e => setCreateForm(f => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Financial Crime Intel" style={{ background: S.card, border: `1px solid ${S.border}`, color: S.text }} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Description</label>
              <Textarea value={createForm.description} onChange={e => setCreateForm(f => ({ ...f, description: e.target.value }))}
                rows={2} style={{ background: S.card, border: `1px solid ${S.border}`, color: S.text }} />
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
              <input type="checkbox" checked={createForm.isShared} onChange={e => setCreateForm(f => ({ ...f, isShared: e.target.checked }))} />
              <span style={{ fontSize: 13, color: S.text }}>Share with team</span>
              <Share2 className="w-3.5 h-3.5" style={{ color: S.muted }} />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDash(false)}>Cancel</Button>
            <Button onClick={() => createDash.mutate(createForm)} style={{ background: S.accent, color: "#000" }}
              disabled={createDash.isPending || !createForm.name}>
              {createDash.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Edit dashboard dialog ────────────────────────────────────────────── */}
      <Dialog open={showEditDash} onOpenChange={setShowEditDash}>
        <DialogContent style={{ background: S.surface, border: `1px solid ${S.border}`, color: S.text, maxWidth: 440 }}>
          <DialogHeader>
            <DialogTitle style={{ color: S.text }}>Dashboard Settings</DialogTitle>
          </DialogHeader>
          {activeDash && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Name</label>
                <Input defaultValue={activeDash.name} id="edit-name"
                  style={{ background: S.card, border: `1px solid ${S.border}`, color: S.text }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Description</label>
                <Textarea defaultValue={activeDash.description ?? ""} id="edit-desc" rows={2}
                  style={{ background: S.card, border: `1px solid ${S.border}`, color: S.text }} />
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                <input type="checkbox" id="edit-shared" defaultChecked={!!activeDash.isShared} />
                <span style={{ fontSize: 13, color: S.text }}>Share with team</span>
              </label>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDash(false)}>Cancel</Button>
            <Button onClick={() => {
              const name = (document.getElementById("edit-name") as HTMLInputElement)?.value;
              const description = (document.getElementById("edit-desc") as HTMLTextAreaElement)?.value;
              const isShared = (document.getElementById("edit-shared") as HTMLInputElement)?.checked;
              updateDash.mutate({ id: activeDashId!, name, description, isShared });
            }} style={{ background: S.accent, color: "#000" }} disabled={updateDash.isPending}>
              {updateDash.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Widget catalogue dialog ──────────────────────────────────────────── */}
      <Dialog open={showCatalogue} onOpenChange={setShowCatalogue}>
        <DialogContent style={{ background: S.surface, border: `1px solid ${S.border}`, color: S.text, maxWidth: 680 }}>
          <DialogHeader>
            <DialogTitle style={{ color: S.text }}>Widget Library</DialogTitle>
          </DialogHeader>
          {/* Category filter */}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
            {categories.map(cat => (
              <button key={cat} onClick={() => setCatFilter(cat)}
                style={{ padding: "4px 12px", borderRadius: 20, fontSize: 12, cursor: "pointer",
                  background: catFilter === cat ? `${S.accent}22` : "transparent",
                  border: `1px solid ${catFilter === cat ? S.accent : S.border}`,
                  color: catFilter === cat ? S.accent : S.muted }}>
                {cat}
              </button>
            ))}
          </div>
          {/* Widget grid */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, maxHeight: 400, overflowY: "auto" }}>
            {filteredCatalogue.map((w: any) => {
              const catColor = CATEGORY_COLORS[w.category] ?? S.muted;
              return (
                <button key={w.type} onClick={() => addWidget.mutate({
                  dashboardId: activeDashId!, widgetType: w.type, title: w.title,
                  posX: 0, posY: 0, width: w.size.w, height: w.size.h
                })}
                  style={{ textAlign: "left", padding: "12px 14px", background: S.card,
                    border: `1px solid ${S.border}`, borderRadius: 8, cursor: "pointer" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                    <span style={{ color: catColor }}>{ICON_MAP[w.icon]}</span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: S.text }}>{w.title}</span>
                    <span style={{ marginLeft: "auto", fontSize: 10, color: catColor, background: `${catColor}22`,
                      padding: "1px 6px", borderRadius: 4 }}>{w.category}</span>
                  </div>
                  <p style={{ fontSize: 11, color: S.muted, margin: 0, lineHeight: 1.4 }}>{w.desc}</p>
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
