import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Search, Plus, ExternalLink, Trash2, Loader2, Globe } from "lucide-react";

const PLATFORMS = [
  { name: "Google", url: (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}`, color: "#4285f4" },
  { name: "Twitter/X", url: (q: string) => `https://twitter.com/search?q=${encodeURIComponent(q)}`, color: "#1da1f2" },
  { name: "Facebook", url: (q: string) => `https://www.facebook.com/search/top?q=${encodeURIComponent(q)}`, color: "#1877f2" },
  { name: "Instagram", url: (q: string) => `https://www.instagram.com/explore/tags/${encodeURIComponent(q.replace(/\s+/g, ""))}`, color: "#e1306c" },
  { name: "LinkedIn", url: (q: string) => `https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(q)}`, color: "#0a66c2" },
  { name: "YouTube", url: (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`, color: "#ff0000" },
  { name: "Reddit", url: (q: string) => `https://www.reddit.com/search/?q=${encodeURIComponent(q)}`, color: "#ff4500" },
  { name: "TikTok", url: (q: string) => `https://www.tiktok.com/search?q=${encodeURIComponent(q)}`, color: "#010101" },
  { name: "Telegram", url: (q: string) => `https://t.me/s/${encodeURIComponent(q)}`, color: "#2ca5e0" },
  { name: "Google News", url: (q: string) => `https://news.google.com/search?q=${encodeURIComponent(q)}`, color: "#4285f4" },
];

const CATEGORIES = ["Threat Actor", "Keyword", "Hashtag", "Account", "Location", "Incident", "General"];

export default function MonitoringSearches() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ name: "", query: "", category: "", description: "" });

  const { data: searches, refetch } = trpc.monitoringSearch.list.useQuery({ category: category === "all" ? undefined : category });
  const createMut = trpc.monitoringSearch.create.useMutation({
    onSuccess: () => { refetch(); setAddOpen(false); setForm({ name: "", query: "", category: "", description: "" }); toast.success("Search saved"); }
  });
  const deleteMut = trpc.monitoringSearch.delete.useMutation({ onSuccess: () => { refetch(); toast.success("Search removed"); } });

  const launchAll = (q: string) => {
    if (!q.trim()) return;
    PLATFORMS.forEach(p => window.open(p.url(q), "_blank"));
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(46,213,115,0.15)", border: "1px solid rgba(46,213,115,0.3)" }}>
            <Search className="w-5 h-5" style={{ color: "#2ed573" }} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Monitoring Searches</h1>
            <p className="text-xs text-muted-foreground">Launch multi-platform open source searches</p>
          </div>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button size="sm" style={{ background: "linear-gradient(135deg,#2ed573,#1e90ff)", border: "none" }}>
              <Plus className="w-4 h-4 mr-1" /> Save Search
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Save Search</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Name *" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              <Input placeholder="Search query *" value={form.query} onChange={e => setForm(f => ({ ...f, query: e.target.value }))} />
              <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
                <SelectTrigger><SelectValue placeholder="Category" /></SelectTrigger>
                <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
              <Input placeholder="Description" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              <Button className="w-full" disabled={!form.name || !form.query || createMut.isPending} onClick={() => createMut.mutate(form)}>
                {createMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Quick launcher */}
      <div className="rounded-xl p-5 space-y-4" style={{ background: "rgba(46,213,115,0.06)", border: "1px solid rgba(46,213,115,0.2)" }}>
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4" style={{ color: "#2ed573" }} />
          <span className="text-sm font-semibold" style={{ color: "#2ed573" }}>Quick Multi-Platform Launch</span>
        </div>
        <div className="flex gap-2">
          <Input
            placeholder="Enter search query and press Enter or click Launch All..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === "Enter" && launchAll(query)}
            className="flex-1"
          />
          <Button onClick={() => launchAll(query)} disabled={!query.trim()} style={{ background: "rgba(46,213,115,0.2)", border: "1px solid rgba(46,213,115,0.3)", color: "#2ed573" }}>
            Launch All
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {PLATFORMS.map(p => (
            <button
              key={p.name}
              onClick={() => query.trim() && window.open(p.url(query), "_blank")}
              disabled={!query.trim()}
              className="text-xs px-3 py-1.5 rounded-lg font-medium disabled:opacity-40 cursor-pointer"
              style={{ background: `${p.color}22`, border: `1px solid ${p.color}44`, color: p.color }}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Filter */}
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted-foreground">Saved searches:</span>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-48"><SelectValue placeholder="All categories" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Saved searches list */}
      {!searches ? (
        <div className="flex items-center justify-center h-32"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
      ) : searches.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Search className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No saved searches yet. Save a search to reuse it quickly.</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {searches.map(s => (
            <div key={s.id} className="rounded-xl p-4 flex items-center justify-between gap-4" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="font-semibold text-sm text-foreground">{s.name}</span>
                  {s.category && <Badge variant="outline" className="text-xs">{s.category}</Badge>}
                </div>
                <code className="text-xs text-muted-foreground">{s.query}</code>
                {s.description && <p className="text-xs text-muted-foreground mt-1">{s.description}</p>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button size="sm" variant="outline" onClick={() => launchAll(s.query)} className="text-xs">
                  <ExternalLink className="w-3 h-3 mr-1" /> Launch All
                </Button>
                <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => deleteMut.mutate({ id: s.id })}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
