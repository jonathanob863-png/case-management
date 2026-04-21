import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { GuardrailConfirmDialog } from "@/components/GuardrailConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, RefreshCw, Rss, Trash2, ToggleRight, ToggleLeft } from "lucide-react";
import { toast } from "sonner";
import { useRegions } from "@/hooks/useRegions";
import { REGION_COLORS } from "./constants";
import { STALE_STANDARD } from "../../lib/queryConfig";

// ── Add Entry Dialog ─────────────────────────────────────────────────────────
export function AddEntryDialog({ monitorId, configs, onSuccess }: { monitorId?: string; configs: any[]; onSuccess: () => void }) {
  const { regions: REGIONS } = useRegions();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    monitorId: monitorId ?? "",
    title: "", summary: "", source: "", sourceUrl: "",
    region: "GLOBAL", severity: "low" as any,
    category: "", location: "", escalated: false,
  });
  const createEntry = trpc.razor.createOsintEntry.useMutation();

  const handleSubmit = async () => {
    if (!form.title.trim() || !form.monitorId) return;
    try {
      await createEntry.mutateAsync(form);
      setOpen(false);
      onSuccess();
      toast.success(form.escalated ? "Entry added — escalation notification sent." : "Entry added");
    } catch {
      toast.error("Failed to add entry.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-foreground">
          <Plus size={14} className="mr-1" /> Add Entry
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-background border-border text-foreground max-w-lg">
        <DialogHeader>
          <DialogTitle>New OSINT Entry</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <Select value={form.monitorId} onValueChange={v => setForm(f => ({ ...f, monitorId: v }))}>
            <SelectTrigger className="bg-card border-border text-foreground"><SelectValue placeholder="Select monitor *" /></SelectTrigger>
            <SelectContent className="bg-card border-border">
              {configs.map((c: any) => (
                <SelectItem key={c.id} value={c.id} className="text-foreground">{c.icon} {c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input placeholder="Title *" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} className="bg-card border-border text-foreground" />
          <Textarea placeholder="Summary" value={form.summary} onChange={e => setForm(f => ({ ...f, summary: e.target.value }))} className="bg-card border-border text-foreground text-sm" rows={3} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Input placeholder="Source" value={form.source} onChange={e => setForm(f => ({ ...f, source: e.target.value }))} className="bg-card border-border text-foreground text-sm" />
            <Select value={form.region} onValueChange={v => setForm(f => ({ ...f, region: v }))}>
              <SelectTrigger className="bg-card border-border text-foreground text-sm"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-card border-border">
                {REGIONS.map(r => <SelectItem key={r} value={r} className="text-foreground">{r}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={form.severity} onValueChange={v => setForm(f => ({ ...f, severity: v }))}>
              <SelectTrigger className="bg-card border-border text-foreground text-sm"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-card border-border">
                {["low", "medium", "high", "critical"].map(s => <SelectItem key={s} value={s} className="text-foreground capitalize">{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input placeholder="Location" value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} className="bg-card border-border text-foreground text-sm" />
          </div>
          <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
            <input type="checkbox" checked={form.escalated} onChange={e => setForm(f => ({ ...f, escalated: e.target.checked }))} className="rounded" />
            Escalate immediately (sends notification)
          </label>
          <Button onClick={handleSubmit} className="w-full bg-blue-600 hover:bg-blue-700 text-foreground">Add Entry</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Feed Sources View ────────────────────────────────────────────────────────
export function FeedSourcesView() {
  const { regions: FEED_REGIONS } = useRegions();
  const utils = trpc.useUtils();
  const { data: feeds = [], isLoading, refetch } = trpc.rssFeeds.list.useQuery(undefined, { staleTime: STALE_STANDARD });
  const [newFeed, setNewFeed] = useState({ monitorId: "", name: "", feedUrl: "", region: "GLOBAL" });
  const [showAdd, setShowAdd] = useState(false);

  const toggleMut = trpc.rssFeeds.toggle.useMutation({
    onSuccess: () => { utils.rssFeeds.list.invalidate(); },
  });
  const deleteMut = trpc.rssFeeds.delete.useMutation({
    onSuccess: () => { utils.rssFeeds.list.invalidate(); toast.success("Feed removed"); },
  });
  const createMut = trpc.rssFeeds.create.useMutation({
    onSuccess: () => { utils.rssFeeds.list.invalidate(); setShowAdd(false); setNewFeed({ monitorId: "", name: "", feedUrl: "", region: "GLOBAL" }); toast.success("Feed source added"); },
    onError: (e) => toast.error(e.message),
  });
  const pollMut = trpc.rssFeeds.pollNow.useMutation({
    onSuccess: (r) => { utils.rssFeeds.list.invalidate(); toast.success(`Poll complete — ${r.created} new entries`); },
    onError: (e) => toast.error(e.message),
  });

  const MONITOR_IDS = ["cyber", "protest", "worldleaders", "elections", "naval", "idc", "insider", "custom"];
  const REGIONS = FEED_REGIONS;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">RSS Feed Sources</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Manage intelligence feed sources — toggle, add, or remove feeds</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="h-8 text-xs bg-transparent border-border text-foreground" onClick={() => refetch()} disabled={isLoading}>
            <RefreshCw size={12} className={`mr-1 ${isLoading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
          <Button size="sm" variant="outline" className="h-8 text-xs bg-transparent border-blue-700/50 text-primary" onClick={() => pollMut.mutate()} disabled={pollMut.isPending}>
            {pollMut.isPending ? <RefreshCw size={12} className="animate-spin mr-1" /> : <Rss size={12} className="mr-1" />}
            Poll All Now
          </Button>
          <Button size="sm" className="h-8 text-xs bg-blue-600 hover:bg-blue-700" onClick={() => setShowAdd(v => !v)}>
            <Plus size={12} className="mr-1" /> Add Feed
          </Button>
        </div>
      </div>

      {showAdd && (
        <div className="bg-background border border-border rounded-lg p-4 space-y-3">
          <h3 className="text-sm font-semibold text-foreground">New Feed Source</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Feed Name</label>
              <Input value={newFeed.name} onChange={e => setNewFeed(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Krebs on Security" className="h-8 text-xs bg-card border-border" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Feed URL</label>
              <Input value={newFeed.feedUrl} onChange={e => setNewFeed(p => ({ ...p, feedUrl: e.target.value }))} placeholder="https://example.com/feed/" className="h-8 text-xs bg-card border-border" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Monitor Category</label>
              <Select value={newFeed.monitorId} onValueChange={v => setNewFeed(p => ({ ...p, monitorId: v }))}>
                <SelectTrigger className="h-8 text-xs bg-card border-border"><SelectValue placeholder="Select monitor" /></SelectTrigger>
                <SelectContent>{MONITOR_IDS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Region</label>
              <Select value={newFeed.region} onValueChange={v => setNewFeed(p => ({ ...p, region: v }))}>
                <SelectTrigger className="h-8 text-xs bg-card border-border"><SelectValue /></SelectTrigger>
                <SelectContent>{REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button size="sm" className="h-8 text-xs bg-blue-600 hover:bg-blue-700" disabled={createMut.isPending || !newFeed.name || !newFeed.feedUrl || !newFeed.monitorId} onClick={() => createMut.mutate(newFeed)}>
              {createMut.isPending ? <RefreshCw size={11} className="animate-spin mr-1" /> : null} Add Feed
            </Button>
          </div>
        </div>
      )}

      <div className="bg-background border border-border rounded-lg overflow-hidden">
        {isLoading ? (
          <div className="py-10 text-center text-muted-foreground">Loading feed sources...</div>
        ) : feeds.length === 0 ? (
          <div className="py-10 text-center text-muted-foreground"><Rss size={28} className="mx-auto mb-2 opacity-30" /><div>No feed sources configured</div></div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                {["Status", "Name", "Monitor", "Region", "Last Polled", "Entries", "Errors", "Actions"].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {feeds.map((feed: any) => (
                <tr key={feed.id} className={`hover:bg-card/40 ${!feed.is_active ? 'opacity-50' : ''}`}>
                  <td className="px-4 py-2.5">
                    <button onClick={() => toggleMut.mutate({ id: feed.id, isActive: !feed.is_active })} className="text-muted-foreground hover:text-foreground">
                      {feed.is_active ? <ToggleRight size={18} className="text-green-400" /> : <ToggleLeft size={18} />}
                    </button>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="text-xs font-medium text-foreground">{feed.name}</div>
                    <div className="text-[10px] text-muted-foreground truncate max-w-[200px]">{feed.feed_url}</div>
                  </td>
                  <td className="px-4 py-2.5"><span className="text-[10px] bg-card text-foreground px-2 py-0.5 rounded">{feed.monitor_id}</span></td>
                  <td className="px-4 py-2.5"><span className={`text-[10px] font-medium ${REGION_COLORS[feed.region] ?? 'text-muted-foreground'}`}>{feed.region}</span></td>
                  <td className="px-4 py-2.5 text-[11px] text-muted-foreground">{feed.last_polled_at ? new Date(feed.last_polled_at).toLocaleString() : 'Never'}</td>
                  <td className="px-4 py-2.5 text-[11px] text-foreground">{feed.total_entries_created ?? 0}</td>
                  <td className="px-4 py-2.5">
                    {feed.error_count > 0 ? (
                      <div>
                        <span className="text-[10px] text-red-400 font-semibold">{feed.error_count} errors</span>
                        {feed.last_error && <div className="text-[9px] text-red-500 truncate max-w-[150px]" title={feed.last_error}>{feed.last_error}</div>}
                      </div>
                    ) : <span className="text-[10px] text-green-400">OK</span>}
                  </td>
                  <td className="px-4 py-2.5">
                    <GuardrailConfirmDialog
                      actionLabel={`Remove feed "${feed.name}"`}
                      actionDescription={`disable feed ${feed.name}`}
                      onConfirm={() => deleteMut.mutate({ id: feed.id })}
                    >
                      <button className="text-muted-foreground hover:text-red-400">
                        <Trash2 size={13} />
                      </button>
                    </GuardrailConfirmDialog>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ── Feed Coverage Heatmap Widget ─────────────────────────────────────────────
const HEATMAP_MONITOR_LABELS: Record<string, string> = {
  cyber: "Cyber", financial: "Financial", geopolitical: "Geopolitical",
  physical: "Physical", insider: "Insider", reputational: "Reputational",
  sanctions: "Sanctions", supply_chain: "Supply Chain", darkweb: "Dark Web",
  elections: "Elections", worldleaders: "World Leaders", protest: "Protests",
  naval: "Naval", idc: "IDC",
};

export function FeedCoverageHeatmapWidget() {
  const { data, isLoading } = trpc.rssFeeds.coverageHeatmap.useQuery(undefined, { staleTime: STALE_STANDARD });

  if (isLoading || !data) {
    return (
      <div className="bg-background border border-border rounded-lg p-4">
        <div className="flex items-center gap-2 mb-3">
          <Rss size={14} className="text-primary" />
          <span className="text-sm font-semibold text-foreground">Feed Coverage Heatmap</span>
        </div>
        <div className="flex items-center justify-center h-32">
          <RefreshCw size={16} className="animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  const { monitors, regions, cells, maxArticles, totalArticles24h, regionTotals, monitorTotals } = data;

  const activeMonitors = monitors.filter(m =>
    cells.some(c => c.monitorId === m && (c.articles24h > 0 || c.feedCount > 0))
  );

  const getCell = (monitorId: string, region: string) =>
    cells.find(c => c.monitorId === monitorId && c.region === region);

  const getHeatColor = (count: number) => {
    if (count === 0) return "rgba(255,255,255,0.02)";
    const intensity = Math.min(count / Math.max(maxArticles, 1), 1);
    if (intensity > 0.7) return "rgba(46,213,115,0.5)";
    if (intensity > 0.4) return "rgba(30,144,255,0.4)";
    if (intensity > 0.15) return "rgba(156,95,255,0.3)";
    return "rgba(255,165,2,0.2)";
  };

  return (
    <div className="bg-background border border-border rounded-lg overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border">
        <div className="flex items-center gap-2">
          <Rss size={14} className="text-primary" />
          <span className="text-sm font-semibold text-foreground">Feed Coverage Heatmap</span>
          <span className="text-[10px] text-muted-foreground">Last 24h</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">{totalArticles24h} articles</span>
        </div>
      </div>
      <div className="p-3 overflow-x-auto">
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
          <thead>
            <tr>
              <th style={{ padding: "6px 8px", textAlign: "left", fontSize: 10, color: "#888", fontWeight: 600 }}>Monitor</th>
              {regions.map(r => (
                <th key={r} style={{ padding: "6px 8px", textAlign: "center", fontSize: 10, color: "#888", fontWeight: 600, minWidth: 60 }}>
                  {r}
                </th>
              ))}
              <th style={{ padding: "6px 8px", textAlign: "center", fontSize: 10, color: "#888", fontWeight: 600 }}>Total</th>
            </tr>
          </thead>
          <tbody>
            {activeMonitors.map(monitorId => (
              <tr key={monitorId}>
                <td style={{ padding: "5px 8px", fontSize: 11, fontWeight: 500, whiteSpace: "nowrap" }}>
                  {HEATMAP_MONITOR_LABELS[monitorId] || monitorId}
                </td>
                {regions.map(region => {
                  const cell = getCell(monitorId, region);
                  const articles = cell?.articles24h ?? 0;
                  const feeds = cell?.feedCount ?? 0;
                  return (
                    <td key={region} style={{
                      padding: "4px 6px", textAlign: "center",
                      background: getHeatColor(articles),
                      borderRadius: 4, position: "relative",
                    }}>
                      <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.2 }}>
                        {articles}
                      </div>
                      <div style={{ fontSize: 9, color: "#888" }}>
                        {feeds}f
                      </div>
                    </td>
                  );
                })}
                <td style={{ padding: "5px 8px", textAlign: "center", fontWeight: 700, fontSize: 12 }}>
                  {monitorTotals[monitorId] ?? 0}
                </td>
              </tr>
            ))}
            <tr style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}>
              <td style={{ padding: "5px 8px", fontSize: 10, fontWeight: 700, color: "#888" }}>Total</td>
              {regions.map(r => (
                <td key={r} style={{ padding: "5px 8px", textAlign: "center", fontWeight: 700, fontSize: 12 }}>
                  {regionTotals[r] ?? 0}
                </td>
              ))}
              <td style={{ padding: "5px 8px", textAlign: "center", fontWeight: 800, fontSize: 13, color: "#1e90ff" }}>
                {totalArticles24h}
              </td>
            </tr>
          </tbody>
        </table>
        <div className="flex items-center gap-4 mt-3 pt-2 border-t border-border">
          <span style={{ fontSize: 10, color: "#888" }}>Intensity:</span>
          {[
            { label: "None", bg: "rgba(255,255,255,0.02)" },
            { label: "Low", bg: "rgba(255,165,2,0.2)" },
            { label: "Medium", bg: "rgba(156,95,255,0.3)" },
            { label: "High", bg: "rgba(30,144,255,0.4)" },
            { label: "Very High", bg: "rgba(46,213,115,0.5)" },
          ].map(l => (
            <div key={l.label} className="flex items-center gap-1">
              <div style={{ width: 12, height: 12, borderRadius: 2, background: l.bg, border: "1px solid rgba(255,255,255,0.06)" }} />
              <span style={{ fontSize: 9, color: "#888" }}>{l.label}</span>
            </div>
          ))}
          <span style={{ fontSize: 9, color: "#666", marginLeft: 8 }}>Cell: articles (top) / feeds (bottom)</span>
        </div>
      </div>
    </div>
  );
}
