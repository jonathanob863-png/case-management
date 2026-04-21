import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  Loader2, Plus, RefreshCw, Trash2, Rss, Globe, AlertTriangle,
  CheckCircle2, XCircle, Database, Clock, Zap
} from "lucide-react";
import { STALE_REALTIME } from "../lib/queryConfig";

const FEED_TYPE_LABELS: Record<string, { label: string; color: string }> = {
  taxii2: { label: "TAXII 2.x", color: "bg-blue-500/10 text-blue-400 border-blue-500/30" },
  stix_bundle: { label: "STIX Bundle", color: "bg-purple-500/10 text-purple-400 border-purple-500/30" },
  misp_json: { label: "MISP JSON", color: "bg-amber-500/10 text-amber-400 border-amber-500/30" },
  csv_ioc: { label: "CSV IoC List", color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" },
};

export default function StixFeedManager() {
  const [showAdd, setShowAdd] = useState(false);
  const [newFeed, setNewFeed] = useState({
    name: "", feedUrl: "", feedType: "stix_bundle" as any,
    collectionId: "", apiKey: "", pollIntervalMinutes: 60, autoImport: true,
  });

  const { data: feeds, isLoading, refetch } = trpc.securityInvestigator.stixFeedList.useQuery(undefined, { staleTime: STALE_REALTIME });
  const addMut = trpc.securityInvestigator.stixFeedAdd.useMutation({
    onSuccess: () => { toast.success("Feed added"); setShowAdd(false); setNewFeed({ name: "", feedUrl: "", feedType: "stix_bundle", collectionId: "", apiKey: "", pollIntervalMinutes: 60, autoImport: true }); refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const deleteMut = trpc.securityInvestigator.stixFeedDelete.useMutation({
    onSuccess: () => { toast.success("Feed removed"); refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const toggleMut = trpc.securityInvestigator.stixFeedToggle.useMutation({
    onSuccess: () => refetch(),
    onError: (e) => toast.error(e.message),
  });
  const pollMut = trpc.securityInvestigator.stixFeedPollNow.useMutation({
    onSuccess: (d) => { toast.success(`Polled ${d.feedName}: ${d.imported} IoCs imported (${d.totalParsed} parsed)`); refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const items = feeds ?? [];
  const totalIngested = items.reduce((s, f: any) => s + Number(f.totalIngested ?? 0), 0);
  const activeFeeds = items.filter((f: any) => f.enabled).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">STIX/TAXII Feed Manager</h1>
          <p className="text-muted-foreground mt-1">Ingest threat intelligence from STIX bundles, TAXII servers, MISP, and CSV IoC lists</p>
        </div>
        <Button onClick={() => setShowAdd(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Add Feed
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4 pb-3 px-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-500/10"><Rss className="h-5 w-5 text-blue-400" /></div>
            <div><div className="text-2xl font-bold">{items.length}</div><div className="text-xs text-muted-foreground">Total Feeds</div></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/10"><CheckCircle2 className="h-5 w-5 text-emerald-400" /></div>
            <div><div className="text-2xl font-bold">{activeFeeds}</div><div className="text-xs text-muted-foreground">Active</div></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-purple-500/10"><Database className="h-5 w-5 text-purple-400" /></div>
            <div><div className="text-2xl font-bold">{totalIngested.toLocaleString()}</div><div className="text-xs text-muted-foreground">Total IoCs Ingested</div></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/10"><Zap className="h-5 w-5 text-amber-400" /></div>
            <div><div className="text-2xl font-bold">{items.filter((f: any) => f.lastError).length}</div><div className="text-xs text-muted-foreground">Errors</div></div>
          </CardContent>
        </Card>
      </div>

      {/* Feed List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Globe className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
            <h3 className="text-lg font-medium mb-1">No threat feeds configured</h3>
            <p className="text-sm text-muted-foreground mb-4">Add a STIX/TAXII feed, MISP server, or CSV IoC list to start ingesting threat intelligence</p>
            <Button onClick={() => setShowAdd(true)} variant="outline" className="gap-2"><Plus className="h-4 w-4" /> Add Your First Feed</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((feed: any) => {
            const typeConfig = FEED_TYPE_LABELS[feed.feedType] ?? { label: feed.feedType, color: "bg-muted text-muted-foreground" };
            return (
              <Card key={feed.id} className={`transition-all ${!feed.enabled ? "opacity-50" : ""}`}>
                <CardContent className="py-4 px-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1">
                        <h3 className="font-semibold truncate">{feed.name}</h3>
                        <Badge variant="outline" className={`text-[10px] ${typeConfig.color}`}>{typeConfig.label}</Badge>
                        {feed.lastError && (
                          <Badge variant="destructive" className="text-[10px] gap-1">
                            <AlertTriangle className="h-3 w-3" /> Error
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground truncate mb-2">{feed.feedUrl}</p>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><Database className="h-3 w-3" /> {Number(feed.totalIngested).toLocaleString()} IoCs</span>
                        <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> Every {feed.pollIntervalMinutes}m</span>
                        {feed.lastPolledAt && (
                          <span>Last poll: {new Date(Number(feed.lastPolledAt)).toLocaleString()}</span>
                        )}
                        {feed.lastIocCount > 0 && <span>Last batch: {feed.lastIocCount}</span>}
                      </div>
                      {feed.lastError && (
                        <p className="text-xs text-red-400 mt-1 truncate">Error: {feed.lastError}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Switch
                        checked={feed.enabled}
                        onCheckedChange={(v) => toggleMut.mutate({ id: feed.id, enabled: v })}
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => pollMut.mutate({ id: feed.id })}
                        disabled={pollMut.isPending}
                        className="gap-1"
                      >
                        {pollMut.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                        Poll Now
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => { if (confirm("Delete this feed?")) deleteMut.mutate({ id: feed.id }); }}
                        className="text-red-400 hover:text-red-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add Feed Dialog */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Threat Intelligence Feed</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Feed Name</label>
              <Input value={newFeed.name} onChange={e => setNewFeed(f => ({ ...f, name: e.target.value }))} placeholder="e.g., AlienVault OTX STIX Feed" />
            </div>
            <div>
              <label className="text-sm font-medium">Feed URL</label>
              <Input value={newFeed.feedUrl} onChange={e => setNewFeed(f => ({ ...f, feedUrl: e.target.value }))} placeholder="https://example.com/taxii2/collections/abc/objects" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">Feed Type</label>
                <Select value={newFeed.feedType} onValueChange={v => setNewFeed(f => ({ ...f, feedType: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="taxii2">TAXII 2.x</SelectItem>
                    <SelectItem value="stix_bundle">STIX Bundle</SelectItem>
                    <SelectItem value="misp_json">MISP JSON</SelectItem>
                    <SelectItem value="csv_ioc">CSV IoC List</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Poll Interval (min)</label>
                <Input type="number" value={newFeed.pollIntervalMinutes} onChange={e => setNewFeed(f => ({ ...f, pollIntervalMinutes: parseInt(e.target.value) || 60 }))} min={5} max={1440} />
              </div>
            </div>
            {newFeed.feedType === "taxii2" && (
              <div>
                <label className="text-sm font-medium">Collection ID</label>
                <Input value={newFeed.collectionId} onChange={e => setNewFeed(f => ({ ...f, collectionId: e.target.value }))} placeholder="Optional TAXII collection ID" />
              </div>
            )}
            <div>
              <label className="text-sm font-medium">API Key (optional)</label>
              <Input type="password" value={newFeed.apiKey} onChange={e => setNewFeed(f => ({ ...f, apiKey: e.target.value }))} placeholder="Bearer token or API key" />
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={newFeed.autoImport} onCheckedChange={v => setNewFeed(f => ({ ...f, autoImport: v }))} />
              <label className="text-sm">Auto-import IoCs to lookup database</label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button onClick={() => addMut.mutate(newFeed)} disabled={!newFeed.name || !newFeed.feedUrl || addMut.isPending}>
              {addMut.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Add Feed
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
