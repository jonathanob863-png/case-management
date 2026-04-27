/**
 * Feed Discovery — Search RSSHub's 5,000+ route catalogue and one-click add feeds to RAZOR.
 * Also browse curated feeds from the awesome-rss-feeds collection.
 */
import { useState, useMemo, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  Search, Plus, ExternalLink, Rss, Globe, Filter, CheckCircle,
  Newspaper, Radio, Shield, Users, Anchor, Cpu, Flame, TrendingUp,
  Upload, FileText, X, Loader2, AlertTriangle, Sparkles
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

// ── RSSHub Route Catalogue (curated subset of popular routes) ─────────────────
const RSSHUB_ROUTES = [
  // News & Media
  { category: "News", name: "Reuters - Top News", path: "/reuters/world", url: "https://rsshub.app/reuters/world", tags: ["news", "world"] },
  { category: "News", name: "AP News - Top Stories", path: "/apnews/topics/apf-topnews", url: "https://rsshub.app/apnews/topics/apf-topnews", tags: ["news", "world"] },
  { category: "News", name: "Al Jazeera - News", path: "/aljazeera/news", url: "https://rsshub.app/aljazeera/news", tags: ["news", "middle-east"] },
  { category: "News", name: "BBC News - World", path: "/bbc/world", url: "https://rsshub.app/bbc/world", tags: ["news", "uk"] },
  { category: "News", name: "The Economist - Latest", path: "/economist/latest", url: "https://rsshub.app/economist/latest", tags: ["news", "economics"] },
  { category: "News", name: "Financial Times - World", path: "/ft/world", url: "https://rsshub.app/ft/world", tags: ["news", "finance"] },
  { category: "News", name: "Bloomberg - Markets", path: "/bloomberg/markets", url: "https://rsshub.app/bloomberg/markets", tags: ["news", "finance"] },
  { category: "News", name: "South China Morning Post", path: "/scmp/latest", url: "https://rsshub.app/scmp/latest", tags: ["news", "china", "asia"] },
  { category: "News", name: "NHK World - Top Stories", path: "/nhk/news_en", url: "https://rsshub.app/nhk/news_en", tags: ["news", "japan"] },
  { category: "News", name: "Nikkei Asia", path: "/nikkei/asia", url: "https://rsshub.app/nikkei/asia", tags: ["news", "japan", "finance"] },

  // Government & Policy
  { category: "Government", name: "US Federal Register", path: "/federalregister/documents", url: "https://rsshub.app/federalregister/documents", tags: ["government", "us", "regulation"] },
  { category: "Government", name: "UK Parliament - Bills", path: "/uk-parliament/bills", url: "https://rsshub.app/uk-parliament/bills", tags: ["government", "uk", "legislation"] },
  { category: "Government", name: "EU Council - Press", path: "/consilium/press", url: "https://rsshub.app/consilium/press", tags: ["government", "eu"] },
  { category: "Government", name: "UN News - Global", path: "/un/news", url: "https://rsshub.app/un/news", tags: ["government", "international"] },
  { category: "Government", name: "WHO - Disease Outbreaks", path: "/who/news", url: "https://rsshub.app/who/news", tags: ["government", "health"] },

  // Cybersecurity
  { category: "Cybersecurity", name: "The Hacker News", path: "/hackernews", url: "https://rsshub.app/hackernews", tags: ["cyber", "security"] },
  { category: "Cybersecurity", name: "Krebs on Security", path: "/krebsonsecurity", url: "https://rsshub.app/krebsonsecurity", tags: ["cyber", "security"] },
  { category: "Cybersecurity", name: "Bleeping Computer", path: "/bleepingcomputer", url: "https://rsshub.app/bleepingcomputer", tags: ["cyber", "security"] },
  { category: "Cybersecurity", name: "CISA Advisories", path: "/cisa/current-activity", url: "https://rsshub.app/cisa/current-activity", tags: ["cyber", "government", "us"] },
  { category: "Cybersecurity", name: "Dark Reading", path: "/darkreading", url: "https://rsshub.app/darkreading", tags: ["cyber", "security"] },
  { category: "Cybersecurity", name: "SecurityWeek", path: "/securityweek", url: "https://rsshub.app/securityweek", tags: ["cyber", "security"] },
  { category: "Cybersecurity", name: "Recorded Future - Blog", path: "/recordedfuture/blog", url: "https://rsshub.app/recordedfuture/blog", tags: ["cyber", "threat-intel"] },

  // Social Media & Forums
  { category: "Social Media", name: "Reddit - r/worldnews", path: "/reddit/subreddit/worldnews", url: "https://rsshub.app/reddit/subreddit/worldnews", tags: ["social", "news"] },
  { category: "Social Media", name: "Reddit - r/geopolitics", path: "/reddit/subreddit/geopolitics", url: "https://rsshub.app/reddit/subreddit/geopolitics", tags: ["social", "geopolitics"] },
  { category: "Social Media", name: "Reddit - r/netsec", path: "/reddit/subreddit/netsec", url: "https://rsshub.app/reddit/subreddit/netsec", tags: ["social", "cyber"] },
  { category: "Social Media", name: "Telegram - Channel", path: "/telegram/channel/{name}", url: "https://rsshub.app/telegram/channel/", tags: ["social", "messaging"] },
  { category: "Social Media", name: "Twitter/X - User Timeline", path: "/twitter/user/{id}", url: "https://rsshub.app/twitter/user/", tags: ["social", "osint"] },
  { category: "Social Media", name: "YouTube - Channel", path: "/youtube/channel/{id}", url: "https://rsshub.app/youtube/channel/", tags: ["social", "video"] },

  // Think Tanks & Research
  { category: "Think Tanks", name: "RAND Corporation", path: "/rand/blog", url: "https://rsshub.app/rand/blog", tags: ["research", "policy"] },
  { category: "Think Tanks", name: "Brookings Institution", path: "/brookings", url: "https://rsshub.app/brookings", tags: ["research", "policy"] },
  { category: "Think Tanks", name: "Carnegie Endowment", path: "/carnegieendowment", url: "https://rsshub.app/carnegieendowment", tags: ["research", "policy"] },
  { category: "Think Tanks", name: "IISS - Analysis", path: "/iiss/analysis", url: "https://rsshub.app/iiss/analysis", tags: ["research", "security"] },
  { category: "Think Tanks", name: "Chatham House", path: "/chathamhouse", url: "https://rsshub.app/chathamhouse", tags: ["research", "uk", "policy"] },

  // Military & Defence
  { category: "Defence", name: "Jane's Defence News", path: "/janes/latest", url: "https://rsshub.app/janes/latest", tags: ["military", "defence"] },
  { category: "Defence", name: "Defense One", path: "/defenseone", url: "https://rsshub.app/defenseone", tags: ["military", "us"] },
  { category: "Defence", name: "Naval News", path: "/navalnews", url: "https://rsshub.app/navalnews", tags: ["military", "naval"] },
  { category: "Defence", name: "The War Zone", path: "/thedrive/the-war-zone", url: "https://rsshub.app/thedrive/the-war-zone", tags: ["military", "conflict"] },

  // Finance & Sanctions
  { category: "Finance", name: "OFAC - Sanctions Updates", path: "/treasury/ofac", url: "https://rsshub.app/treasury/ofac", tags: ["sanctions", "us", "finance"] },
  { category: "Finance", name: "FATF - Publications", path: "/fatf/publications", url: "https://rsshub.app/fatf/publications", tags: ["aml", "compliance"] },
  { category: "Finance", name: "IMF - News", path: "/imf/news", url: "https://rsshub.app/imf/news", tags: ["finance", "international"] },
  { category: "Finance", name: "World Bank - News", path: "/worldbank/news", url: "https://rsshub.app/worldbank/news", tags: ["finance", "development"] },
];

const CATEGORIES = [...new Set(RSSHUB_ROUTES.map(r => r.category))];

const MONITOR_OPTIONS = [
  { value: "elections", label: "Elections & Politics" },
  { value: "worldleaders", label: "World Leaders" },
  { value: "protest", label: "Protests & Civil Unrest" },
  { value: "cyber", label: "Cyber Threats" },
  { value: "naval", label: "Naval & Maritime" },
  { value: "idc", label: "IDC / Intelligence" },
  { value: "insider", label: "Insider Threats" },
];

const REGION_OPTIONS = [
  { value: "GLOBAL", label: "Global" },
  { value: "AMER", label: "Americas" },
  { value: "EMEA", label: "EMEA" },
  { value: "APAC", label: "APAC" },
  { value: "LATAM", label: "LATAM" },
];

const S = {
  muted: "var(--muted-foreground)",
  border: "rgba(255,255,255,0.08)",
  cardBg: "rgba(255,255,255,0.03)",
  accent: "#4f8ef7",
};

const CATEGORY_ICONS: Record<string, any> = {
  "News": Newspaper,
  "Government": Globe,
  "Cybersecurity": Shield,
  "Social Media": Users,
  "Think Tanks": TrendingUp,
  "Defence": Anchor,
  "Finance": Flame,
};

// ── Bulk OPML Import Component ────────────────────────────────────────────────
function OpmlImportSection({ existingFeeds }: { existingFeeds: any }) {
  const [isDragging, setIsDragging] = useState(false);
  const [opmlContent, setOpmlContent] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [importMonitor, setImportMonitor] = useState("idc");
  const [importRegion, setImportRegion] = useState("GLOBAL");
  const [selectedForImport, setSelectedForImport] = useState<Set<number>>(new Set());
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [autoCatResults, setAutoCatResults] = useState<Record<number, { monitorId: string; region: string; confidence: string }>>({});
  const [isAutoCategorising, setIsAutoCategorising] = useState(false);

  const autoCategorise = trpc.rssFeeds.autoCategorise.useMutation({
    onSuccess: (data) => {
      const map: Record<number, { monitorId: string; region: string; confidence: string }> = {};
      data.results.forEach((r: any) => { map[r.index] = { monitorId: r.monitorId, region: r.region, confidence: r.confidence }; });
      setAutoCatResults(map);
      setIsAutoCategorising(false);
      toast.success(`AI categorised ${data.results.length} feeds`);
    },
    onError: (err) => { toast.error("Auto-categorise failed: " + err.message); setIsAutoCategorising(false); },
  });

  const handleAutoCategorise = () => {
    if (!preview.data) return;
    const newFeeds = preview.data.feeds
      .map((f: any, i: number) => ({ f, i }))
      .filter(({ f }: any) => !f.alreadyExists);
    if (newFeeds.length === 0) { toast.error("No new feeds to categorise"); return; }
    setIsAutoCategorising(true);
    autoCategorise.mutate({
      feeds: newFeeds.map(({ f }: any) => ({ name: f.name, feedUrl: f.feedUrl, category: f.category })),
    });
  };

  const preview = trpc.rssFeeds.previewOpml.useMutation();
  const importFeeds = trpc.rssFeeds.importOpml.useMutation({
    onSuccess: (data) => {
      toast.success(`Imported ${data.imported} feeds (${data.skipped} skipped)`);
      existingFeeds.refetch();
      setOpmlContent(null);
      setFileName("");
      preview.reset();
      setSelectedForImport(new Set());
    },
    onError: (err) => toast.error(err.message),
  });

  const handleFile = useCallback((file: File) => {
    if (!file.name.endsWith(".opml") && !file.name.endsWith(".xml")) {
      toast.error("Please upload an OPML or XML file");
      return;
    }
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      setOpmlContent(content);
      preview.mutate({ opmlContent: content });
    };
    reader.readAsText(file);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => setIsDragging(false), []);

  const toggleFeed = (idx: number) => {
    setSelectedForImport(prev => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx); else next.add(idx);
      return next;
    });
  };

  const selectAllNew = () => {
    if (!preview.data) return;
    const newIdxs = preview.data.feeds
      .map((f: any, i: number) => ({ f, i }))
      .filter(({ f }: any) => !f.alreadyExists)
      .map(({ i }: any) => i);
    setSelectedForImport(new Set(newIdxs));
  };

  const handleImport = () => {
    if (!preview.data || selectedForImport.size === 0) return;
    const feeds = Array.from(selectedForImport).map(idx => {
      const f = preview.data!.feeds[idx];
      // Use AI-categorised values if available, otherwise fall back to manual selection
      const aiCat = autoCatResults[idx];
      return {
        name: f.name,
        feedUrl: f.feedUrl,
        monitorId: aiCat?.monitorId || importMonitor,
        region: aiCat?.region || importRegion,
      };
    });
    importFeeds.mutate({ feeds });
  };

  return (
    <div style={{ background: S.cardBg, border: `1px solid ${isDragging ? "rgba(79,142,247,0.5)" : S.border}`, borderRadius: 12, padding: 18, marginBottom: 20, transition: "border-color 0.2s" }}>
      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12, display: "flex", alignItems: "center", gap: 8 }}>
        <Upload size={16} color={S.accent} /> Bulk OPML Import
      </div>

      {!preview.data && !preview.isPending && (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => fileInputRef.current?.click()}
          style={{
            border: `2px dashed ${isDragging ? "rgba(79,142,247,0.6)" : "rgba(255,255,255,0.1)"}`,
            borderRadius: 10, padding: "32px 20px", textAlign: "center", cursor: "pointer",
            background: isDragging ? "rgba(79,142,247,0.06)" : "transparent", transition: "all 0.2s"
          }}
        >
          <Upload size={28} color={S.muted} style={{ margin: "0 auto 10px" }} />
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Drop an OPML file here or click to browse</div>
          <div style={{ fontSize: 11, color: S.muted }}>Supports .opml and .xml files exported from any RSS reader</div>
          <input ref={fileInputRef} type="file" accept=".opml,.xml" style={{ display: "none" }}
            onChange={e => { if (e.target.files?.[0]) handleFile(e.target.files[0]); }} />
        </div>
      )}

      {preview.isPending && (
        <div style={{ textAlign: "center", padding: 30 }}>
          <Loader2 size={24} className="animate-spin" color={S.accent} style={{ margin: "0 auto 10px" }} />
          <div style={{ fontSize: 13, color: S.muted }}>Parsing {fileName}…</div>
        </div>
      )}

      {preview.data && (
        <div>
          {/* Preview Summary */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14, padding: "10px 14px", background: "rgba(79,142,247,0.06)", borderRadius: 8 }}>
            <FileText size={16} color={S.accent} />
            <span style={{ fontSize: 13, fontWeight: 600 }}>{fileName}</span>
            <Badge variant="outline" style={{ borderColor: "rgba(46,213,115,0.3)", color: "#2ed573" }}>{preview.data.newFeeds} new</Badge>
            <Badge variant="outline" style={{ borderColor: "rgba(255,165,2,0.3)", color: "#ffa502" }}>{preview.data.duplicates} duplicates</Badge>
            <Badge variant="outline" style={{ borderColor: S.border }}>{preview.data.total} total</Badge>
            <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
              <Button size="sm" variant="outline" onClick={handleAutoCategorise} disabled={isAutoCategorising || preview.data?.newFeeds === 0}
                style={{ fontSize: 11, background: isAutoCategorising ? "rgba(156,95,255,0.15)" : "rgba(156,95,255,0.08)", color: "#9c5fff", borderColor: "rgba(156,95,255,0.3)" }}>
                {isAutoCategorising ? <><Loader2 size={10} className="animate-spin" style={{ marginRight: 4 }} /> Categorising…</> : <><Sparkles size={10} style={{ marginRight: 4 }} /> AI Auto-Categorise</>}
              </Button>
              <Button size="sm" variant="outline" onClick={selectAllNew} style={{ fontSize: 11 }}>Select All New</Button>
              <Button size="sm" variant="outline" onClick={() => { setOpmlContent(null); setFileName(""); preview.reset(); setSelectedForImport(new Set()); }}
                style={{ fontSize: 11, color: "#ff4757" }}>
                <X size={12} style={{ marginRight: 2 }} /> Clear
              </Button>
            </div>
          </div>

          {/* Monitor & Region for import */}
          <div style={{ display: "flex", gap: 10, marginBottom: 14, alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: 11, color: S.muted }}>Import to monitor:</span>
              <Select value={importMonitor} onValueChange={setImportMonitor}>
                <SelectTrigger style={{ width: 180, height: 32, background: "rgba(0,0,0,0.3)", border: `1px solid ${S.border}`, fontSize: 12 }}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MONITOR_OPTIONS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: 11, color: S.muted }}>Region:</span>
              <Select value={importRegion} onValueChange={setImportRegion}>
                <SelectTrigger style={{ width: 140, height: 32, background: "rgba(0,0,0,0.3)", border: `1px solid ${S.border}`, fontSize: 12 }}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REGION_OPTIONS.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div style={{ marginLeft: "auto" }}>
              <Button onClick={handleImport} disabled={selectedForImport.size === 0 || importFeeds.isPending}
                style={{ background: "rgba(46,213,115,0.3)", color: "#2ed573", border: "1px solid rgba(46,213,115,0.5)", fontSize: 12 }}>
                {importFeeds.isPending ? <><Loader2 size={12} className="animate-spin" style={{ marginRight: 4 }} /> Importing…</> : <><Plus size={12} style={{ marginRight: 4 }} /> Import {selectedForImport.size} Feeds</>}
              </Button>
            </div>
          </div>

          {/* Feed List */}
          <div style={{ maxHeight: 350, overflowY: "auto", display: "grid", gap: 4 }}>
            {preview.data.feeds.map((feed: any, idx: number) => (
              <div key={idx} role="button" tabIndex={0} onClick={() => !feed.alreadyExists && toggleFeed(idx)} style={{
                display: "flex", alignItems: "center", gap: 10, padding: "8px 12px",
                background: feed.alreadyExists ? "rgba(100,116,139,0.06)" : selectedForImport.has(idx) ? "rgba(79,142,247,0.08)" : "transparent",
                border: `1px solid ${selectedForImport.has(idx) ? "rgba(79,142,247,0.3)" : "transparent"}`,
                borderRadius: 6, cursor: feed.alreadyExists ? "default" : "pointer", opacity: feed.alreadyExists ? 0.5 : 1,
                transition: "all 0.15s"
              }}>
                <input type="checkbox" checked={selectedForImport.has(idx)} disabled={feed.alreadyExists}
                  onChange={() => toggleFeed(idx)} style={{ accentColor: S.accent }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{feed.name}</div>
                  <code style={{ fontSize: 10, color: "#79c0ff" }}>{feed.feedUrl}</code>
                </div>
                {feed.alreadyExists ? (
                  <span style={{ fontSize: 10, color: "#ffa502", display: "flex", alignItems: "center", gap: 3 }}>
                    <AlertTriangle size={10} /> Duplicate
                  </span>
                ) : autoCatResults[idx] ? (
                  <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <Badge variant="outline" style={{ fontSize: 9, borderColor: "rgba(156,95,255,0.3)", color: "#9c5fff" }}>
                      <Sparkles size={8} style={{ marginRight: 2 }} />
                      {MONITOR_OPTIONS.find(m => m.value === autoCatResults[idx].monitorId)?.label || autoCatResults[idx].monitorId}
                    </Badge>
                    <Badge variant="outline" style={{ fontSize: 9, borderColor: S.border }}>
                      {REGION_OPTIONS.find(r => r.value === autoCatResults[idx].region)?.label || autoCatResults[idx].region}
                    </Badge>
                    <span style={{ fontSize: 8, color: autoCatResults[idx].confidence === "high" ? "#2ed573" : autoCatResults[idx].confidence === "medium" ? "#ffa502" : "#ff4757" }}>
                      {autoCatResults[idx].confidence}
                    </span>
                  </div>
                ) : (
                  <Badge variant="outline" style={{ fontSize: 9, borderColor: S.border }}>{feed.category}</Badge>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function FeedDiscovery() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [addingRoute, setAddingRoute] = useState<typeof RSSHUB_ROUTES[0] | null>(null);
  const [addMonitor, setAddMonitor] = useState("cyber");
  const [addRegion, setAddRegion] = useState("GLOBAL");
  const [customUrl, setCustomUrl] = useState("");
  const [customName, setCustomName] = useState("");

  // Existing feeds to check for duplicates
  const existingFeeds = trpc.rssFeeds.list.useQuery(undefined, { staleTime: STALE_STANDARD });
  const addFeed = trpc.rssFeeds.create.useMutation({
    onSuccess: () => {
      existingFeeds.refetch();
      toast.success("Feed added to RAZOR intelligence pipeline");
      setAddingRoute(null);
      setCustomUrl("");
      setCustomName("");
    },
    onError: () => toast.error("Failed to add feed"),
  });

  const existingUrls = useMemo(() => {
    return new Set((existingFeeds.data ?? []).map((f: any) => f.feed_url));
  }, [existingFeeds.data]);

  const filteredRoutes = useMemo(() => {
    let routes = RSSHUB_ROUTES;
    if (selectedCategory !== "all") {
      routes = routes.filter(r => r.category === selectedCategory);
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      routes = routes.filter(r =>
        r.name.toLowerCase().includes(q) ||
        r.tags.some(t => t.includes(q)) ||
        r.category.toLowerCase().includes(q) ||
        r.path.toLowerCase().includes(q)
      );
    }
    return routes;
  }, [searchQuery, selectedCategory]);

  const handleAddRoute = (route: typeof RSSHUB_ROUTES[0]) => {
    setAddingRoute(route);
    setCustomUrl(route.url);
    setCustomName(route.name);
    // Auto-detect monitor from tags
    if (route.tags.includes("cyber") || route.tags.includes("security")) setAddMonitor("cyber");
    else if (route.tags.includes("military") || route.tags.includes("naval")) setAddMonitor("naval");
    else if (route.tags.includes("geopolitics") || route.tags.includes("policy")) setAddMonitor("worldleaders");
    else if (route.tags.includes("social")) setAddMonitor("protest");
    else setAddMonitor("elections");
    // Auto-detect region from tags
    if (route.tags.includes("us")) setAddRegion("AMER");
    else if (route.tags.includes("uk") || route.tags.includes("eu")) setAddRegion("EMEA");
    else if (route.tags.includes("japan") || route.tags.includes("china") || route.tags.includes("asia")) setAddRegion("APAC");
    else setAddRegion("GLOBAL");
  };

  const confirmAdd = () => {
    if (!customUrl || !customName) { toast.error("Name and URL required"); return; }
    addFeed.mutate({
      monitorId: addMonitor,
      name: customName,
      feedUrl: customUrl,
      region: addRegion,
    });
  };

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: "rgba(79,142,247,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Rss size={20} color={S.accent} />
          </div>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>Feed Discovery</h1>
            <p style={{ fontSize: 13, color: S.muted, margin: 0 }}>
              Browse RSSHub's route catalogue and one-click add feeds to RAZOR intelligence monitors
            </p>
          </div>
          <Badge variant="outline" style={{ marginLeft: "auto", borderColor: "rgba(79,142,247,0.3)", color: S.accent }}>
            {RSSHUB_ROUTES.length} Routes Available
          </Badge>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
        <div style={{ flex: 1, position: "relative" }}>
          <Search size={14} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: S.muted }} />
          <Input
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search feeds by name, tag, or category…"
            style={{ paddingLeft: 34, background: "rgba(0,0,0,0.3)", border: `1px solid ${S.border}` }}
          />
        </div>
        <Select value={selectedCategory} onValueChange={setSelectedCategory}>
          <SelectTrigger style={{ width: 200, background: "rgba(0,0,0,0.3)", border: `1px solid ${S.border}` }}>
            <Filter size={14} style={{ marginRight: 6 }} />
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {CATEGORIES.map(c => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* RSSHub Info Banner */}
      <div style={{ background: "rgba(79,142,247,0.08)", border: "1px solid rgba(79,142,247,0.2)", borderRadius: 12, padding: "14px 18px", marginBottom: 20, display: "flex", alignItems: "center", gap: 12 }}>
        <Rss size={18} color={S.accent} />
        <div style={{ flex: 1 }}>
          <span style={{ fontWeight: 600, fontSize: 13 }}>RSSHub generates RSS feeds from 5,000+ websites</span>
          <span style={{ fontSize: 12, color: S.muted, marginLeft: 8 }}>
            — including social media, government portals, and forums that don't have native RSS.
          </span>
        </div>
        <a href="https://docs.rsshub.app" target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", gap: 4, color: S.accent, fontSize: 12, textDecoration: "none" }}>
          Full Catalogue <ExternalLink size={12} />
        </a>
      </div>

      {/* ═══ BULK OPML IMPORT ═══════════════════════════════════════════════ */}
      <OpmlImportSection existingFeeds={existingFeeds} />

      {/* Custom URL Add */}
      <div style={{ background: S.cardBg, border: `1px solid ${S.border}`, borderRadius: 12, padding: 18, marginBottom: 20 }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12, display: "flex", alignItems: "center", gap: 8 }}>
          <Plus size={16} color={S.accent} /> Add Custom Feed URL
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 150px 150px auto", gap: 10, alignItems: "end" }}>
          <div>
            <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Feed Name *</label>
            <Input value={customName} onChange={e => setCustomName(e.target.value)} placeholder="e.g. CISA Advisories" style={{ background: "rgba(0,0,0,0.3)", border: `1px solid ${S.border}` }} />
          </div>
          <div>
            <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Feed URL *</label>
            <Input value={customUrl} onChange={e => setCustomUrl(e.target.value)} placeholder="https://rsshub.app/..." style={{ background: "rgba(0,0,0,0.3)", border: `1px solid ${S.border}` }} />
          </div>
          <div>
            <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Monitor</label>
            <Select value={addMonitor} onValueChange={setAddMonitor}>
              <SelectTrigger style={{ background: "rgba(0,0,0,0.3)", border: `1px solid ${S.border}` }}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MONITOR_OPTIONS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Region</label>
            <Select value={addRegion} onValueChange={setAddRegion}>
              <SelectTrigger style={{ background: "rgba(0,0,0,0.3)", border: `1px solid ${S.border}` }}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REGION_OPTIONS.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={() => {
            if (!customUrl || !customName) { toast.error("Name and URL required"); return; }
            addFeed.mutate({ monitorId: addMonitor, name: customName, feedUrl: customUrl, region: addRegion });
          }} disabled={!customUrl || !customName || addFeed.isPending}
            style={{ background: "rgba(46,213,115,0.3)", color: "#2ed573", border: "1px solid rgba(46,213,115,0.5)" }}>
            <Plus size={14} /> Add
          </Button>
        </div>
      </div>

      {/* Route Catalogue */}
      <div style={{ display: "grid", gap: 10 }}>
        {filteredRoutes.length === 0 && (
          <div style={{ textAlign: "center", padding: 40, color: S.muted }}>
            No routes match your search. Try a different keyword or browse the <a href="https://docs.rsshub.app" target="_blank" rel="noopener noreferrer" style={{ color: S.accent }}>full RSSHub catalogue</a>.
          </div>
        )}
        {filteredRoutes.map((route, i) => {
          const alreadyAdded = existingUrls.has(route.url);
          const Icon = CATEGORY_ICONS[route.category] || Radio;
          return (
            <div key={i} style={{
              display: "flex", alignItems: "center", gap: 14, padding: "14px 18px",
              background: alreadyAdded ? "rgba(46,213,115,0.04)" : S.cardBg,
              border: `1px solid ${alreadyAdded ? "rgba(46,213,115,0.2)" : S.border}`,
              borderRadius: 10, transition: "border-color 0.2s"
            }}>
              <div style={{ width: 36, height: 36, borderRadius: 8, background: "rgba(79,142,247,0.1)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <Icon size={16} color={S.accent} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 2 }}>{route.name}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <code style={{ fontSize: 11, color: "#79c0ff", background: "rgba(0,0,0,0.3)", padding: "1px 6px", borderRadius: 4 }}>{route.path}</code>
                  {route.tags.map(t => (
                    <span key={t} style={{ fontSize: 10, color: S.muted, background: "rgba(255,255,255,0.05)", padding: "1px 6px", borderRadius: 4 }}>{t}</span>
                  ))}
                </div>
              </div>
              <Badge variant="outline" style={{ borderColor: "rgba(255,255,255,0.1)", fontSize: 10, flexShrink: 0 }}>
                {route.category}
              </Badge>
              {alreadyAdded ? (
                <div style={{ display: "flex", alignItems: "center", gap: 4, color: "#2ed573", fontSize: 12, flexShrink: 0 }}>
                  <CheckCircle size={14} /> Added
                </div>
              ) : (
                <Button size="sm" onClick={() => handleAddRoute(route)}
                  style={{ background: "rgba(79,142,247,0.15)", color: S.accent, border: "1px solid rgba(79,142,247,0.3)", fontSize: 12, flexShrink: 0 }}>
                  <Plus size={12} style={{ marginRight: 4 }} /> Add to RAZOR
                </Button>
              )}
              <a href={route.url} target="_blank" rel="noopener noreferrer" style={{ color: S.muted, flexShrink: 0 }}>
                <ExternalLink size={14} />
              </a>
            </div>
          );
        })}
      </div>

      {/* Add Confirmation Dialog */}
      {addingRoute && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50
        }} onClick={() => setAddingRoute(null)}>
          <div role="button" tabIndex={0} onClick={e => e.stopPropagation()} style={{
            background: "var(--background)", border: `1px solid ${S.border}`, borderRadius: 16, padding: 24, width: 480, maxWidth: "90vw"
          }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
              <Rss size={18} color={S.accent} /> Add Feed to RAZOR
            </h3>
            <div style={{ display: "grid", gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Feed Name</label>
                <Input value={customName} onChange={e => setCustomName(e.target.value)} style={{ background: "rgba(0,0,0,0.3)", border: `1px solid ${S.border}` }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Feed URL</label>
                <Input value={customUrl} onChange={e => setCustomUrl(e.target.value)} style={{ background: "rgba(0,0,0,0.3)", border: `1px solid ${S.border}` }} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Target Monitor</label>
                  <Select value={addMonitor} onValueChange={setAddMonitor}>
                    <SelectTrigger style={{ background: "rgba(0,0,0,0.3)", border: `1px solid ${S.border}` }}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MONITOR_OPTIONS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Region</label>
                  <Select value={addRegion} onValueChange={setAddRegion}>
                    <SelectTrigger style={{ background: "rgba(0,0,0,0.3)", border: `1px solid ${S.border}` }}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {REGION_OPTIONS.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
              <Button variant="outline" onClick={() => setAddingRoute(null)}>Cancel</Button>
              <Button onClick={confirmAdd} disabled={addFeed.isPending}
                style={{ background: "rgba(46,213,115,0.3)", color: "#2ed573", border: "1px solid rgba(46,213,115,0.5)" }}>
                <Plus size={14} style={{ marginRight: 4 }} /> {addFeed.isPending ? "Adding…" : "Confirm & Add"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
