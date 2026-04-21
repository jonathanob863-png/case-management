import { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Search,
  ExternalLink,
  Wrench,
  Loader2,
  Star,
  Globe,
  Terminal,
  Monitor,
  Puzzle,
  Server,
  Smartphone,
  Filter,
  BarChart2,
  Users,
  Shield,
  Database,
  Fingerprint,
  Bitcoin,
  MapPin,
  FileSearch,
  Eye,
  Layers,
  X,
  Heart,
  TrendingUp,
  Clock,
  Flame,
  Plus,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Send,
  GitCompare,
  Activity,
  RefreshCw,
  Minus,
  Check,
  BarChart3,
  Settings,
  ChevronDown,
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

/* ── Category → icon mapping ─────────────────────────────────────────────── */
const CATEGORY_ICONS: Record<string, any> = {
  "People Search": Users,
  "Username & Social": Eye,
  "Domain & Infrastructure": Globe,
  "Email & Phone": FileSearch,
  "Threat Intelligence": Shield,
  "Geolocation & Mapping": MapPin,
  "Dark Web & Leak": Fingerprint,
  "Dark Web & Breach": Fingerprint,
  "Crypto & Blockchain": Bitcoin,
  "Data Aggregator": Database,
  "OSINT Framework": Layers,
  "Media & Image": Search,
  "Image & Video": Search,
  "Corporate & Financial": BarChart2,
  "Geolocation & Maps": MapPin,
  "Geolocation & Imagery": MapPin,
  "Evidence Capture": FileSearch,
};

/* ── Platform → icon mapping ─────────────────────────────────────────────── */
const PLATFORM_ICONS: Record<string, any> = {
  web: Globe,
  cli: Terminal,
  desktop: Monitor,
  browser_extension: Puzzle,
  api: Server,
  mobile: Smartphone,
};

/* ── Access type → badge variant ─────────────────────────────────────────── */
const ACCESS_COLORS: Record<string, string> = {
  free: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  freemium: "bg-blue-500/15 text-blue-700 dark:text-blue-400",
  paid: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  open_source: "bg-violet-500/15 text-violet-700 dark:text-violet-400",
  api: "bg-slate-500/15 text-slate-700 dark:text-slate-400",
};

/* ── Tab type ────────────────────────────────────────────────────────────── */
type TabKey = "all" | "popular" | "recent" | "requests" | "compare" | "health" | "discovery";

export default function OsintToolRegistry() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [accessType, setAccessType] = useState<string>("all");
  const [platform, setPlatform] = useState<string>("all");
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>("all");
  const [requestOpen, setRequestOpen] = useState(false);
  const [reqName, setReqName] = useState("");
  const [reqUrl, setReqUrl] = useState("");
  const [reqCategory, setReqCategory] = useState("");
  const [reqDescription, setReqDescription] = useState("");
  const [reqReason, setReqReason] = useState("");
  const [compareMode, setCompareMode] = useState(false);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const { user } = useAuth();

  const toggleCompare = (id: number) => {
    setCompareIds(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id);
      if (prev.length >= 3) { toast.error("Compare up to 3 tools"); return prev; }
      return [...prev, id];
    });
  };

  const compareTools = useMemo(() => {
    if (!tools.data?.tools || compareIds.length === 0) return [];
    return compareIds.map(id => tools.data!.tools.find((t: any) => t.id === id)).filter(Boolean);
  }, [tools.data, compareIds]);

  const categories = trpc.osintToolRegistry.categories.useQuery(undefined, { staleTime: STALE_STANDARD });
  const stats = trpc.osintToolRegistry.stats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const favourites = trpc.osintToolRegistry.myFavourites.useQuery(undefined, { staleTime: STALE_STANDARD });
  const popularTools = trpc.osintToolRegistry.popularTools.useQuery({ days: 30, limit: 10 });
  const recentLaunches = trpc.osintToolRegistry.myRecentLaunches.useQuery({ limit: 15 });
  const analytics = trpc.osintToolRegistry.launchAnalytics.useQuery({ days: 30 });
  const utils = trpc.useUtils();

  const toolRequests = trpc.osintToolRegistry.listRequests.useQuery(
    { status: "all", limit: 50, offset: 0 }, { staleTime: STALE_STANDARD, enabled: activeTab === "requests" });

  const submitRequest = trpc.osintToolRegistry.submitRequest.useMutation({
    onSuccess: () => {
      toast.success("Tool request submitted for review");
      setRequestOpen(false);
      setReqName(""); setReqUrl(""); setReqCategory(""); setReqDescription(""); setReqReason("");
      utils.osintToolRegistry.listRequests.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const reviewRequest = trpc.osintToolRegistry.reviewRequest.useMutation({
    onSuccess: (_, vars) => {
      toast.success(`Request ${vars.status}`);
      utils.osintToolRegistry.listRequests.invalidate();
      utils.osintToolRegistry.list.invalidate();
      utils.osintToolRegistry.stats.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const toggleFav = trpc.osintToolRegistry.toggleFavourite.useMutation({
    onMutate: async ({ toolId }) => {
      await utils.osintToolRegistry.myFavourites.cancel();
      const prev = utils.osintToolRegistry.myFavourites.getData();
      utils.osintToolRegistry.myFavourites.setData(undefined, (old: any) => {
        if (!Array.isArray(old)) return old;
        return old.includes(toolId) ? old.filter((id: number) => id !== toolId) : [...old, toolId];
      });
      return { prev };
    },
    onError: (_e: any, _v: any, ctx: any) => { if (ctx?.prev) utils.osintToolRegistry.myFavourites.setData(undefined, ctx.prev); },
    onSettled: (result) => {
      utils.osintToolRegistry.myFavourites.invalidate();
      if (result) toast.success(result.favourited ? "Added to favourites" : "Removed from favourites");
    },
  });

  const trackLaunch = trpc.osintToolRegistry.trackLaunch.useMutation({
    onSuccess: () => {
      utils.osintToolRegistry.popularTools.invalidate();
      utils.osintToolRegistry.myRecentLaunches.invalidate();
      utils.osintToolRegistry.launchAnalytics.invalidate();
    },
  });

  const tools = trpc.osintToolRegistry.list.useQuery({
    search: search || undefined,
    category: category !== "all" ? category : undefined,
    accessType: accessType !== "all" ? (accessType as any) : undefined,
    platform: platform !== "all" ? (platform as any) : undefined,
    featuredOnly: featuredOnly || undefined,
    limit: 100,
    offset: 0,
  });

  // Filter by favourites client-side
  const displayTools = useMemo(() => {
    if (!tools.data?.tools) return [];
    if (!favouritesOnly) return tools.data.tools;
    const favSet = new Set(favourites.data ?? []);
    return tools.data.tools.filter((t: any) => favSet.has(t.id));
  }, [tools.data, favouritesOnly, favourites.data]);

  const activeFilterCount = useMemo(() => {
    let c = 0;
    if (category !== "all") c++;
    if (accessType !== "all") c++;
    if (platform !== "all") c++;
    if (featuredOnly) c++;
    if (favouritesOnly) c++;
    return c;
  }, [category, accessType, platform, featuredOnly, favouritesOnly]);

  const clearFilters = () => {
    setCategory("all");
    setAccessType("all");
    setPlatform("all");
    setFeaturedOnly(false);
    setFavouritesOnly(false);
    setSearch("");
  };

  const handleLaunch = (tool: any) => {
    window.open(tool.url, "_blank", "noopener,noreferrer");
    trackLaunch.mutate({ toolId: tool.id, toolSlug: tool.slug });
    toast.success(`Launched ${tool.name}`);
  };

  const isFavourited = (toolId: number) => (favourites.data ?? []).includes(toolId);

  const formatTimeAgo = (ts: number) => {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  };

  return (
    <div className="space-y-6">
      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Wrench className="h-6 w-6 text-primary" />
            OSINT Tool Registry
          </h1>
          <p className="text-muted-foreground mt-1">
            {stats.data?.totalTools ?? "—"} curated tools across{" "}
            {stats.data?.byCategory?.length ?? "—"} categories.
            Sourced from Awesome-OSINT, OSINT-Cheat-sheet, People-Search-OSINT &amp; Recordly.
          </p>
        </div>
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          {analytics.data && (
            <div className="flex items-center gap-1" title="Total launches (30d)">
              <TrendingUp className="h-4 w-4 text-emerald-500" />
              <span>{analytics.data.totalLaunches} launches</span>
            </div>
          )}
          <div className="flex items-center gap-1">
            <Heart className="h-4 w-4 text-rose-500" />
            <span>{favourites.data?.length ?? 0} saved</span>
          </div>
          <div className="flex items-center gap-1">
            <Star className="h-4 w-4 text-amber-500" />
            <span>{stats.data?.featuredCount ?? 0} featured</span>
          </div>
        </div>
      </div>

      {/* ── Tab bar ────────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-1 border-b border-border">
        {([
          { key: "all" as TabKey, label: "All Tools", icon: Wrench },
          { key: "popular" as TabKey, label: "Popular", icon: Flame },
          { key: "recent" as TabKey, label: "My Recent", icon: Clock },
          { key: "requests" as TabKey, label: "Requests", icon: Send },
          { key: "compare" as TabKey, label: `Compare${compareIds.length ? ` (${compareIds.length})` : ""}`, icon: GitCompare },
          { key: "health" as TabKey, label: "Health", icon: Activity },
          { key: "discovery" as TabKey, label: "Discovery", icon: Search },
        ]).map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.key
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Popular Tools Tab ──────────────────────────────────────────────── */}
      {activeTab === "popular" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Flame className="h-5 w-5 text-orange-500" />
              Most Launched Tools (Last 30 Days)
            </h2>
            {analytics.data && (
              <span className="text-sm text-muted-foreground">
                {analytics.data.uniqueAnalysts} analyst{analytics.data.uniqueAnalysts !== 1 ? "s" : ""} active
              </span>
            )}
          </div>

          {/* Category breakdown */}
          {analytics.data?.byCategory?.length ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
              {(analytics.data.byCategory as { category: string; cnt: number }[]).slice(0, 6).map((c) => {
                const Icon = CATEGORY_ICONS[c.category] || Wrench;
                return (
                  <div key={c.category} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2">
                    <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{c.category}</div>
                      <div className="text-xs text-muted-foreground">{c.cnt} launches</div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}

          {/* Popular tools list */}
          {popularTools.isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !popularTools.data?.length ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <Flame className="h-10 w-10 mb-3 opacity-40" />
              <p className="font-medium">No launches yet</p>
              <p className="text-sm mt-1">Launch tools from the All Tools tab to start building analytics.</p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(popularTools.data as any[]).map((tool, idx) => {
                const CatIcon = CATEGORY_ICONS[tool.category] || Wrench;
                const fav = isFavourited(tool.id);
                return (
                  <div
                    key={tool.slug}
                    className="group relative rounded-lg border border-border p-4 transition-all hover:shadow-md hover:border-primary/30"
                  >
                    {/* Rank badge */}
                    <div className="absolute top-3 left-3">
                      <div className={`flex items-center justify-center h-6 w-6 rounded-full text-xs font-bold ${
                        idx === 0 ? "bg-amber-500 text-white" :
                        idx === 1 ? "bg-slate-400 text-white" :
                        idx === 2 ? "bg-amber-700 text-white" :
                        "bg-muted text-muted-foreground"
                      }`}>
                        {idx + 1}
                      </div>
                    </div>

                    <div className="absolute top-3 right-3 flex items-center gap-1.5">
                      <button
                        onClick={() => toggleFav.mutate({ toolId: tool.id })}
                        className={`p-0.5 rounded transition-colors ${
                          fav
                            ? "text-rose-500 hover:text-rose-600"
                            : "text-muted-foreground/40 hover:text-rose-400 opacity-0 group-hover:opacity-100"
                        }`}
                      >
                        <Heart className={`h-4 w-4 ${fav ? "fill-current" : ""}`} />
                      </button>
                    </div>

                    <div className="flex items-start gap-3 mb-3 ml-8">
                      <div className="rounded-md bg-muted/60 p-2 shrink-0">
                        <CatIcon className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm leading-tight truncate">{tool.name}</h3>
                        <div className="flex items-center gap-2 mt-0.5">
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0">{tool.category}</Badge>
                          <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                            <TrendingUp className="h-3 w-3" />
                            {tool.launchCount} launches · {tool.uniqueUsers} user{tool.uniqueUsers !== 1 ? "s" : ""}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <Badge className={`text-[10px] px-1.5 py-0 border-0 ${ACCESS_COLORS[tool.accessType] || ""}`}>
                        {tool.accessType === "open_source" ? "OSS" : tool.accessType}
                      </Badge>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 gap-1 text-xs opacity-70 group-hover:opacity-100"
                        onClick={() => handleLaunch(tool)}
                      >
                        <ExternalLink className="h-3 w-3" />
                        Launch
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── My Recent Launches Tab ─────────────────────────────────────────── */}
      {activeTab === "recent" && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Clock className="h-5 w-5 text-blue-500" />
            My Recent Launches
          </h2>

          {recentLaunches.isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !recentLaunches.data?.length ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <Clock className="h-10 w-10 mb-3 opacity-40" />
              <p className="font-medium">No recent launches</p>
              <p className="text-sm mt-1">Tools you launch will appear here for quick access.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {(recentLaunches.data as any[]).map((launch, idx) => {
                const CatIcon = CATEGORY_ICONS[launch.category] || Wrench;
                const PlatIcon = PLATFORM_ICONS[launch.platform] || Globe;
                return (
                  <div
                    key={`${launch.toolSlug}-${idx}`}
                    className="group flex items-center gap-4 rounded-lg border border-border p-3 transition-all hover:shadow-sm hover:border-primary/30"
                  >
                    <div className="rounded-md bg-muted/60 p-2 shrink-0">
                      <CatIcon className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm truncate">{launch.name}</span>
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 shrink-0">{launch.category}</Badge>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[10px] text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {formatTimeAgo(launch.launchedAt)}
                        <span>·</span>
                        <PlatIcon className="h-3 w-3" />
                        {launch.platform}
                        <span>·</span>
                        <Badge className={`text-[10px] px-1 py-0 border-0 ${ACCESS_COLORS[launch.accessType] || ""}`}>
                          {launch.accessType === "open_source" ? "OSS" : launch.accessType}
                        </Badge>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 gap-1 text-xs shrink-0"
                      onClick={() => {
                        window.open(launch.url, "_blank", "noopener,noreferrer");
                        trackLaunch.mutate({ toolId: launch.toolId, toolSlug: launch.toolSlug });
                        toast.success(`Launched ${launch.name}`);
                      }}
                    >
                      <ExternalLink className="h-3 w-3" />
                      Launch
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Requests Tab ─────────────────────────────────────────────────── */}
      {activeTab === "requests" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Send className="h-5 w-5 text-blue-500" />
              Tool Requests
            </h2>
            <Dialog open={requestOpen} onOpenChange={setRequestOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-1">
                  <Plus className="h-4 w-4" />
                  Request New Tool
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[480px]">
                <DialogHeader>
                  <DialogTitle>Request a New OSINT Tool</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="req-name">Tool Name *</Label>
                    <Input id="req-name" value={reqName} onChange={(e) => setReqName(e.target.value)} placeholder="e.g. Maltego" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="req-url">URL</Label>
                    <Input id="req-url" value={reqUrl} onChange={(e) => setReqUrl(e.target.value)} placeholder="https://..." />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="req-cat">Category *</Label>
                    <Select value={reqCategory} onValueChange={setReqCategory}>
                      <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                      <SelectContent>
                        {(categories.data as { category: string; count: number }[] || []).map((c) => (
                          <SelectItem key={c.category} value={c.category}>{c.category}</SelectItem>
                        ))}
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="req-desc">Description</Label>
                    <Textarea id="req-desc" value={reqDescription} onChange={(e) => setReqDescription(e.target.value)} placeholder="What does this tool do?" rows={2} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="req-reason">Why should we add it?</Label>
                    <Textarea id="req-reason" value={reqReason} onChange={(e) => setReqReason(e.target.value)} placeholder="How would this help the team?" rows={2} />
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    onClick={() => submitRequest.mutate({
                      name: reqName,
                      url: reqUrl || undefined,
                      category: reqCategory,
                      description: reqDescription || undefined,
                      reason: reqReason || undefined,
                    })}
                    disabled={!reqName || !reqCategory || submitRequest.isPending}
                  >
                    {submitRequest.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Send className="h-4 w-4 mr-1" />}
                    Submit Request
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          {toolRequests.isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !toolRequests.data?.requests?.length ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <Send className="h-10 w-10 mb-3 opacity-40" />
              <p className="font-medium">No requests yet</p>
              <p className="text-sm mt-1">Submit a tool request and it will appear here for admin review.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {(toolRequests.data.requests as any[]).map((req) => (
                <div key={req.id} className="rounded-lg border border-border p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-sm">{req.name}</h3>
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">{req.category}</Badge>
                        <Badge className={`text-[10px] px-1.5 py-0 border-0 ${
                          req.status === "pending" ? "bg-amber-500/15 text-amber-700 dark:text-amber-400" :
                          req.status === "approved" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" :
                          "bg-red-500/15 text-red-700 dark:text-red-400"
                        }`}>
                          {req.status === "pending" && <AlertCircle className="h-3 w-3 mr-0.5" />}
                          {req.status === "approved" && <CheckCircle2 className="h-3 w-3 mr-0.5" />}
                          {req.status === "rejected" && <XCircle className="h-3 w-3 mr-0.5" />}
                          {req.status}
                        </Badge>
                      </div>
                      {req.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{req.description}</p>}
                      {req.reason && <p className="text-xs text-muted-foreground mt-1 italic">"{req.reason}"</p>}
                      {req.url && <a href={req.url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline mt-1 inline-flex items-center gap-0.5"><ExternalLink className="h-3 w-3" />{req.url}</a>}
                      <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground">
                        <span>By: {req.requestedByName || "Unknown"}</span>
                        <span>{new Date(Number(req.createdAt)).toLocaleDateString()}</span>
                        {req.reviewNotes && <span className="italic">Note: {req.reviewNotes}</span>}
                      </div>
                    </div>
                    {user?.role === "admin" && req.status === "pending" && (
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                          onClick={() => reviewRequest.mutate({ requestId: req.id, status: "approved" })}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 mr-0.5" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs text-red-600 hover:text-red-700 hover:bg-red-50"
                          onClick={() => reviewRequest.mutate({ requestId: req.id, status: "rejected" })}
                        >
                          <XCircle className="h-3.5 w-3.5 mr-0.5" />
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── All Tools Tab ──────────────────────────────────────────────────── */}
      {activeTab === "all" && (
        <>
          {/* Stats bar */}
          {stats.data && (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
              {(stats.data.byCategory as { category: string; cnt: number }[])
                .slice(0, 6)
                .map((c) => {
                  const Icon = CATEGORY_ICONS[c.category] || Wrench;
                  return (
                    <button
                      key={c.category}
                      onClick={() => setCategory(category === c.category ? "all" : c.category)}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left transition-colors hover:bg-accent/50 ${
                        category === c.category ? "border-primary bg-primary/5" : "border-border"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{c.category}</div>
                        <div className="text-xs text-muted-foreground">{c.cnt} tools</div>
                      </div>
                    </button>
                  );
                })}
            </div>
          )}

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search tools by name, description, or tag…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {(categories.data as { category: string; count: number }[] || []).map((c) => (
                  <SelectItem key={c.category} value={c.category}>
                    {c.category} ({c.count})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={accessType} onValueChange={setAccessType}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Access" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Access</SelectItem>
                <SelectItem value="free">Free</SelectItem>
                <SelectItem value="freemium">Freemium</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
                <SelectItem value="open_source">Open Source</SelectItem>
                <SelectItem value="api">API</SelectItem>
              </SelectContent>
            </Select>

            <Select value={platform} onValueChange={setPlatform}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Platform" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Platforms</SelectItem>
                <SelectItem value="web">Web</SelectItem>
                <SelectItem value="cli">CLI</SelectItem>
                <SelectItem value="desktop">Desktop</SelectItem>
                <SelectItem value="browser_extension">Extension</SelectItem>
                <SelectItem value="api">API</SelectItem>
                <SelectItem value="mobile">Mobile</SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant={featuredOnly ? "default" : "outline"}
              size="sm"
              onClick={() => setFeaturedOnly(!featuredOnly)}
              className="gap-1"
            >
              <Star className="h-3.5 w-3.5" />
              Featured
            </Button>

            <Button
              variant={favouritesOnly ? "default" : "outline"}
              size="sm"
              onClick={() => setFavouritesOnly(!favouritesOnly)}
              className="gap-1"
            >
              <Heart className={`h-3.5 w-3.5 ${favouritesOnly ? "fill-current" : ""}`} />
              My Favourites
            </Button>

            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1 text-muted-foreground">
                <X className="h-3.5 w-3.5" />
                Clear ({activeFilterCount})
              </Button>
            )}
            <Button
              variant={compareMode ? "default" : "outline"}
              size="sm"
              className="gap-1.5 ml-auto"
              onClick={() => { setCompareMode(!compareMode); if (compareMode) setCompareIds([]); }}
            >
              <GitCompare className="h-3.5 w-3.5" />
              {compareMode ? "Exit Compare" : "Compare"}
            </Button>
            {compareMode && compareIds.length >= 2 && (
              <Button size="sm" className="gap-1.5" onClick={() => setActiveTab("compare")}>
                View Comparison ({compareIds.length})
              </Button>
            )}
          </div>

          {/* Results */}
          {tools.isLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !displayTools.length ? (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
              <Wrench className="h-10 w-10 mb-3 opacity-40" />
              <p className="font-medium">
                {favouritesOnly ? "No favourites yet" : "No tools match your filters"}
              </p>
              <p className="text-sm mt-1">
                {favouritesOnly
                  ? "Click the heart icon on any tool to add it to your favourites."
                  : "Try broadening your search or clearing filters."}
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>
                  <Filter className="inline h-3.5 w-3.5 mr-1" />
                  {displayTools.length} tool{displayTools.length !== 1 ? "s" : ""} found
                  {favouritesOnly && ` (favourites)`}
                </span>
                <span>
                  <BarChart2 className="inline h-3.5 w-3.5 mr-1" />
                  {stats.data?.byAccessType
                    ?.map((a: any) => `${a.cnt} ${a.accessType}`)
                    .join(" · ")}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {displayTools.map((tool: any) => {
                  const CatIcon = CATEGORY_ICONS[tool.category] || Wrench;
                  const PlatIcon = PLATFORM_ICONS[tool.platform] || Globe;
                  const fav = isFavourited(tool.id);
                  const tags: string[] = (() => {
                    try {
                      return typeof tool.tags === "string" ? JSON.parse(tool.tags) : tool.tags || [];
                    } catch {
                      return [];
                    }
                  })();

                  return (
                    <div
                      key={tool.slug}
                      className={`group relative rounded-lg border p-4 transition-all hover:shadow-md hover:border-primary/30 ${
                        tool.featured ? "border-amber-300/50 bg-amber-50/30 dark:bg-amber-950/10" : "border-border"
                      }`}
                    >
                      {/* Favourite + Featured badges */}
                      <div className="absolute top-3 right-3 flex items-center gap-1.5">
                        <button
                          onClick={() => toggleFav.mutate({ toolId: tool.id })}
                          className={`p-0.5 rounded transition-colors ${
                            fav
                              ? "text-rose-500 hover:text-rose-600"
                              : "text-muted-foreground/40 hover:text-rose-400 opacity-0 group-hover:opacity-100"
                          }`}
                          title={fav ? "Remove from favourites" : "Add to favourites"}
                        >
                          <Heart className={`h-4 w-4 ${fav ? "fill-current" : ""}`} />
                        </button>
                        {compareMode && (
                          <button
                            onClick={() => toggleCompare(tool.id)}
                            className={`p-0.5 rounded transition-colors ${
                              compareIds.includes(tool.id)
                                ? "text-blue-500 bg-blue-500/15"
                                : "text-muted-foreground/40 hover:text-blue-400"
                            }`}
                            title={compareIds.includes(tool.id) ? "Remove from comparison" : "Add to comparison"}
                          >
                            {compareIds.includes(tool.id) ? <Check className="h-4 w-4" /> : <GitCompare className="h-4 w-4" />}
                          </button>
                        )}
                        {tool.featured && (
                          <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                        )}
                      </div>

                      <div className="flex items-start gap-3 mb-3">
                        <div className="rounded-md bg-muted/60 p-2 shrink-0">
                          <CatIcon className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-semibold text-sm leading-tight truncate">{tool.name}</h3>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                              {tool.category}
                            </Badge>
                            {tool.subcategory && (
                              <span className="text-[10px] text-muted-foreground">
                                {tool.subcategory}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-muted-foreground leading-relaxed mb-3 line-clamp-2">
                        {tool.description}
                      </p>

                      <div className="flex flex-wrap gap-1 mb-3">
                        {tags.slice(0, 4).map((tag: string) => (
                          <Badge
                            key={tag}
                            variant="secondary"
                            className="text-[10px] px-1.5 py-0 font-normal"
                          >
                            {tag}
                          </Badge>
                        ))}
                        {tags.length > 4 && (
                          <span className="text-[10px] text-muted-foreground">+{tags.length - 4}</span>
                        )}
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Badge className={`text-[10px] px-1.5 py-0 border-0 ${ACCESS_COLORS[tool.accessType] || ""}`}>
                            {tool.accessType === "open_source" ? "OSS" : tool.accessType}
                          </Badge>
                          <div className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
                            <PlatIcon className="h-3 w-3" />
                            {tool.platform}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 gap-1 text-xs opacity-70 group-hover:opacity-100"
                          onClick={() => handleLaunch(tool)}
                        >
                          <ExternalLink className="h-3 w-3" />
                          Launch
                        </Button>
                      </div>

                      {tool.sourceRepo && (
                        <div className="mt-2 pt-2 border-t border-border/50 text-[10px] text-muted-foreground truncate">
                          Source: {tool.sourceRepo}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}
      {/* ── Compare Tab ──────────────────────────────────────────────────── */}
      {activeTab === "compare" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <GitCompare className="h-5 w-5 text-blue-500" />
              Tool Comparison
            </h2>
            {compareIds.length < 2 && (
              <p className="text-sm text-muted-foreground">
                Select 2-3 tools from the All Tools tab to compare. Use the Compare button to enable selection mode.
              </p>
            )}
            {compareIds.length >= 1 && (
              <Button variant="ghost" size="sm" onClick={() => setCompareIds([])} className="gap-1 text-muted-foreground">
                <X className="h-3.5 w-3.5" /> Clear selection
              </Button>
            )}
          </div>

          {compareTools.length < 2 ? (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
              <GitCompare className="h-10 w-10 mb-3 opacity-40" />
              <p className="font-medium">Select at least 2 tools to compare</p>
              <p className="text-sm mt-1">Go to the All Tools tab, click Compare, then select tools.</p>
              <Button variant="outline" size="sm" className="mt-4 gap-1.5" onClick={() => { setActiveTab("all"); setCompareMode(true); }}>
                <GitCompare className="h-3.5 w-3.5" /> Select Tools
              </Button>
            </div>
          ) : (
            <div className="rounded-lg border border-border overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left p-3 font-medium text-muted-foreground w-40">Property</th>
                    {compareTools.map((tool: any) => (
                      <th key={tool.id} className="text-left p-3 font-semibold">
                        <div className="flex items-center gap-2">
                          {(() => { const I = CATEGORY_ICONS[tool.category] || Wrench; return <I className="h-4 w-4 text-muted-foreground" />; })()}
                          {tool.name}
                          <button onClick={() => toggleCompare(tool.id)} className="ml-auto text-muted-foreground hover:text-destructive">
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    { label: "Category", key: "category" },
                    { label: "Subcategory", key: "subcategory" },
                    { label: "Access Type", key: "accessType" },
                    { label: "Platform", key: "platform" },
                    { label: "Description", key: "description" },
                    { label: "URL", key: "url" },
                    { label: "Featured", key: "featured" },
                    { label: "Source", key: "sourceRepo" },
                    { label: "Tags", key: "tags" },
                  ].map((row) => (
                    <tr key={row.key} className="border-b border-border/50 hover:bg-muted/20">
                      <td className="p-3 font-medium text-muted-foreground">{row.label}</td>
                      {compareTools.map((tool: any) => {
                        let val = tool[row.key];
                        if (row.key === "featured") val = val ? "Yes" : "No";
                        if (row.key === "accessType") val = val === "open_source" ? "Open Source" : val;
                        if (row.key === "tags") {
                          const tags = (() => { try { return typeof val === "string" ? JSON.parse(val) : val || []; } catch { return []; } })();
                          return (
                            <td key={tool.id} className="p-3">
                              <div className="flex flex-wrap gap-1">
                                {tags.slice(0, 6).map((t: string) => (
                                  <Badge key={t} variant="secondary" className="text-[10px] px-1.5 py-0 font-normal">{t}</Badge>
                                ))}
                                {tags.length > 6 && <span className="text-[10px] text-muted-foreground">+{tags.length - 6}</span>}
                              </div>
                            </td>
                          );
                        }
                        if (row.key === "url") {
                          return (
                            <td key={tool.id} className="p-3">
                              <a href={val} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline text-xs truncate block max-w-[200px]">
                                {val}
                              </a>
                            </td>
                          );
                        }
                        return (
                          <td key={tool.id} className="p-3 text-xs">
                            {row.key === "accessType" ? (
                              <Badge className={`text-[10px] px-1.5 py-0 border-0 ${ACCESS_COLORS[tool.accessType] || ""}`}>{val}</Badge>
                            ) : (
                              <span className={val ? "" : "text-muted-foreground/50"}>{val || "—"}</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  {/* Action row */}
                  <tr className="bg-muted/20">
                    <td className="p-3 font-medium text-muted-foreground">Actions</td>
                    {compareTools.map((tool: any) => (
                      <td key={tool.id} className="p-3">
                        <div className="flex items-center gap-2">
                          <Button size="sm" className="gap-1 text-xs" onClick={() => handleLaunch(tool)}>
                            <ExternalLink className="h-3 w-3" /> Launch
                          </Button>
                          <button
                            onClick={() => toggleFav.mutate({ toolId: tool.id })}
                            className={`p-1 rounded ${isFavourited(tool.id) ? "text-rose-500" : "text-muted-foreground hover:text-rose-400"}`}
                          >
                            <Heart className={`h-4 w-4 ${isFavourited(tool.id) ? "fill-current" : ""}`} />
                          </button>
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {/* ── Health Tab ── */}
      {activeTab === "health" && <HealthTab />}
      {/* ── Discovery Tab ── */}
      {activeTab === "discovery" && <DiscoveryTab />}
    </div>
  );
}

function HealthTab() {
  const healthData = trpc.osintToolRegistry.healthStatus.useQuery(undefined, { staleTime: 30_000 });
  const checkTool = trpc.osintToolRegistry.checkToolHealth.useMutation({
    onSuccess: (data) => {
      toast.success(`${data.slug}: ${data.status} (${data.responseMs}ms)`);
      healthData.refetch();
    },
    onError: (err) => toast.error(err.message),
  });
  const STATUS_COLORS: Record<string, string> = {
    healthy: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
    degraded: "bg-amber-500/10 text-amber-500 border-amber-500/20",
    unreachable: "bg-red-500/10 text-red-500 border-red-500/20",
    unknown: "bg-zinc-500/10 text-zinc-500 border-zinc-500/20",
  };
  const STATUS_ICONS: Record<string, any> = {
    healthy: CheckCircle2, degraded: AlertCircle, unreachable: XCircle, unknown: Clock,
  };
  if (healthData.isLoading) return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  const tools = (healthData.data?.tools ?? []) as any[];
  const summary = healthData.data?.summary ?? {} as any;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2"><Activity className="h-5 w-5 text-blue-500" />Tool Health Monitor</h2>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => healthData.refetch()}>
          <RefreshCw className={`h-3.5 w-3.5 ${healthData.isFetching ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>
      <div className="grid grid-cols-4 gap-3">
        {(["healthy","degraded","unreachable","unknown"] as const).map((s) => {
          const I = STATUS_ICONS[s];
          return (<div key={s} className={`rounded-lg border p-3 ${STATUS_COLORS[s]}`}><div className="flex items-center gap-2"><I className="h-4 w-4" /><span className="text-sm font-medium capitalize">{s}</span></div><p className="text-2xl font-bold mt-1">{(summary as any)[s] ?? 0}</p></div>);
        })}
      </div>
      {/* 7-Day Uptime Sparklines */}
      <UptimeSparklines />
      <div className="rounded-lg border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-border bg-muted/30">
            <th className="text-left p-3 font-medium text-muted-foreground">Tool</th>
            <th className="text-left p-3 font-medium text-muted-foreground">Category</th>
            <th className="text-left p-3 font-medium text-muted-foreground">Status</th>
            <th className="text-left p-3 font-medium text-muted-foreground">Response</th>
            <th className="text-left p-3 font-medium text-muted-foreground">Last Checked</th>
            <th className="text-left p-3 font-medium text-muted-foreground">Error</th>
            <th className="text-right p-3 font-medium text-muted-foreground">Action</th>
          </tr></thead>
          <tbody>
            {tools.map((tool: any) => {
              const I = STATUS_ICONS[tool.healthStatus] || Clock;
              return (
                <tr key={tool.id} className="border-b border-border/50 hover:bg-muted/20">
                  <td className="p-3"><div className="font-medium text-xs">{tool.name}</div><div className="text-[10px] text-muted-foreground truncate max-w-[200px]">{tool.url}</div></td>
                  <td className="p-3 text-xs text-muted-foreground">{tool.category}</td>
                  <td className="p-3"><Badge className={`text-[10px] border gap-1 ${STATUS_COLORS[tool.healthStatus] || STATUS_COLORS.unknown}`}><I className="h-3 w-3" />{tool.healthStatus || "unknown"}</Badge></td>
                  <td className="p-3 text-xs font-mono">{tool.healthResponseMs != null ? `${tool.healthResponseMs}ms` : "—"}</td>
                  <td className="p-3 text-xs text-muted-foreground">{tool.lastCheckedAt ? new Date(Number(tool.lastCheckedAt)).toLocaleString() : "Never"}</td>
                  <td className="p-3 text-xs text-muted-foreground truncate max-w-[200px]" title={tool.healthLastError || ""}>{tool.healthLastError || "—"}</td>
                  <td className="p-3 text-right"><Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1" disabled={checkTool.isPending} onClick={() => checkTool.mutate({ toolId: tool.id })}><RefreshCw className={`h-3 w-3 ${checkTool.isPending ? "animate-spin" : ""}`} />Check</Button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── 7-Day Uptime Sparklines ─────────────────────────────────────────────── */
function UptimeSparklines() {
  const { data, isLoading } = trpc.osintToolRegistry.getHealthHistory.useQuery(
    { days: 7 },
    { staleTime: 60_000 }
  );
  if (isLoading) return (
    <div className="rounded-lg border border-border p-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading 7-day uptime history...
      </div>
    </div>
  );
  if (!data || data.length === 0) return (
    <div className="rounded-lg border border-border p-4">
      <div className="text-sm text-muted-foreground">No health check history yet. Sparklines will appear after the first health check cycle completes.</div>
    </div>
  );
  return (
    <div className="rounded-lg border border-border overflow-hidden">
      <div className="p-3 border-b border-border bg-muted/20">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-blue-500" />
          7-Day Uptime History
          <span className="text-xs text-muted-foreground font-normal ml-auto">{data.length} tools tracked</span>
        </h3>
      </div>
      <div className="divide-y divide-border/50 max-h-[400px] overflow-y-auto">
        {data.map((tool: any) => (
          <div key={tool.toolId} className="flex items-center gap-3 px-3 py-2 hover:bg-muted/10">
            <div className="w-[180px] min-w-[180px]">
              <div className="text-xs font-medium truncate">{tool.name}</div>
              <div className="text-[10px] text-muted-foreground">{tool.totalChecks} checks</div>
            </div>
            {/* Sparkline */}
            <div className="flex-1 flex items-center gap-[1px] h-5">
              {tool.checks.slice(-48).map((c: any, i: number) => {
                const color = c.status === "healthy" ? "#2ed573" : c.status === "degraded" ? "#ffa502" : "#ff4757";
                return (
                  <div
                    key={i}
                    className="flex-1 rounded-[1px]"
                    style={{ background: color, height: "100%", minWidth: 2, maxWidth: 6, opacity: 0.85 }}
                    title={`${new Date(c.at).toLocaleString()} — ${c.status}${c.ms != null ? ` (${c.ms}ms)` : ""}`}
                  />
                );
              })}
            </div>
            {/* Uptime % */}
            <div className="w-[70px] text-right">
              <span className={`text-sm font-bold ${
                tool.uptime >= 95 ? "text-emerald-500" :
                tool.uptime >= 80 ? "text-amber-500" : "text-red-500"
              }`}>
                {tool.uptime}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}


function DiscoveryTab() {
  const [statusFilter, setStatusFilter] = useState<string>("pending");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const utils = trpc.useUtils();

  const discoveries = trpc.osintToolRegistry.listDiscoveries.useQuery(
    { status: statusFilter as any, source: sourceFilter as any, limit: 100, offset: 0 },
    { staleTime: 15_000 }
  );
  const discoveryStats = trpc.osintToolRegistry.discoveryStats.useQuery(undefined, { staleTime: 30_000 });

  const [previewResults, setPreviewResults] = useState<Array<{ name: string; slug: string; url: string; stars: number; category: string; language: string; description: string; status?: 'new' | 'duplicate_registry' | 'duplicate_discovery' }>>([]);
  const [previewFilter, setPreviewFilter] = useState<'all' | 'new' | 'duplicate'>('all');
  const [showPreview, setShowPreview] = useState(false);

  const runGithub = trpc.osintToolRegistry.runGithubDiscovery.useMutation({
    onSuccess: (data) => {
      if (data.dryRun && data.preview) {
        setPreviewResults(data.preview);
        setShowPreview(true);
        const newCount = data.preview.filter((p: any) => p.status === 'new').length;
        const dupCount = data.preview.filter((p: any) => p.status !== 'new').length;
        toast.info(`Preview: ${newCount} new tools would be added, ${dupCount} already exist in registry/queue`);
      } else {
        toast.success(`GitHub scan complete: ${data.discovered} new tools found, ${data.duplicates} duplicates skipped`);
        setShowPreview(false);
        setPreviewResults([]);
        utils.osintToolRegistry.listDiscoveries.invalidate();
        utils.osintToolRegistry.discoveryStats.invalidate();
      }
    },
    onError: (err) => toast.error(err.message),
  });

  const approve = trpc.osintToolRegistry.approveDiscovery.useMutation({
    onSuccess: (data) => {
      toast.success(`Approved and added to registry: ${data.slug}`);
      utils.osintToolRegistry.listDiscoveries.invalidate();
      utils.osintToolRegistry.discoveryStats.invalidate();
      utils.osintToolRegistry.list.invalidate();
      utils.osintToolRegistry.stats.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const reject = trpc.osintToolRegistry.rejectDiscovery.useMutation({
    onSuccess: () => {
      toast.success("Discovery rejected");
      utils.osintToolRegistry.listDiscoveries.invalidate();
      utils.osintToolRegistry.discoveryStats.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const statsByStatus = discoveryStats.data?.byStatus ?? {};
  const statsBySource = discoveryStats.data?.bySource ?? {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Search className="h-5 w-5 text-primary" />
            OSINT Tool Auto-Discovery
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Search GitHub for OSINT tools, review and approve them into the registry.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => runGithub.mutate({ dryRun: true })}
            disabled={runGithub.isPending}
            className="gap-2"
          >
            {runGithub.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
            Preview
          </Button>
          <Button
            onClick={() => runGithub.mutate({})}
            disabled={runGithub.isPending}
            className="gap-2"
          >
            {runGithub.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            {runGithub.isPending ? "Scanning..." : "Run Scan"}
          </Button>
        </div>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: "Pending", value: statsByStatus.pending ?? 0, color: "text-amber-500" },
          { label: "Approved", value: statsByStatus.approved ?? 0, color: "text-emerald-500" },
          { label: "Rejected", value: statsByStatus.rejected ?? 0, color: "text-red-500" },
          { label: "From GitHub", value: statsBySource.github ?? 0, color: "text-blue-500" },
          { label: "Last Scan", value: discoveryStats.data?.lastRun ? new Date(discoveryStats.data.lastRun).toLocaleDateString() : "Never", color: "text-muted-foreground" },
        ].map((s) => (
          <div key={s.label} className="rounded-lg border border-border p-3 text-center">
            <div className={`text-xl font-bold ${s.color}`}>{s.value}</div>
            <div className="text-xs text-muted-foreground">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Preview results panel */}
      {showPreview && previewResults.length > 0 && (
        <div className="bg-blue-500/5 border border-blue-500/20 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-blue-400" />
              <span className="text-sm font-medium text-blue-400">Preview Diff</span>
              <Badge variant="outline" className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 text-xs">
                {previewResults.filter(p => p.status === 'new').length} new
              </Badge>
              <Badge variant="outline" className="bg-amber-500/15 text-amber-400 border-amber-500/30 text-xs">
                {previewResults.filter(p => p.status === 'duplicate_registry').length} in registry
              </Badge>
              <Badge variant="outline" className="bg-zinc-500/15 text-zinc-400 border-zinc-500/30 text-xs">
                {previewResults.filter(p => p.status === 'duplicate_discovery').length} in queue
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => { setShowPreview(false); setPreviewResults([]); setPreviewFilter('all'); }}
                className="text-xs h-7"
              >
                <X className="h-3 w-3 mr-1" /> Dismiss
              </Button>
              <Button
                size="sm"
                onClick={() => { runGithub.mutate({}); }}
                disabled={runGithub.isPending || previewResults.filter(p => p.status === 'new').length === 0}
                className="text-xs h-7 bg-emerald-600 hover:bg-emerald-700"
              >
                {runGithub.isPending ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Check className="h-3 w-3 mr-1" />}
                Commit {previewResults.filter(p => p.status === 'new').length} New Tools
              </Button>
            </div>
          </div>
          {/* Filter tabs */}
          <div className="flex items-center gap-1">
            {(['all', 'new', 'duplicate'] as const).map(f => (
              <Button
                key={f}
                size="sm"
                variant="ghost"
                onClick={() => setPreviewFilter(f)}
                className={`text-xs h-6 px-2 ${previewFilter === f ? 'bg-muted text-foreground' : 'text-muted-foreground'}`}
              >
                {f === 'all' ? `All (${previewResults.length})` : f === 'new' ? `New (${previewResults.filter(p => p.status === 'new').length})` : `Duplicates (${previewResults.filter(p => p.status !== 'new').length})`}
              </Button>
            ))}
          </div>
          <div className="max-h-[300px] overflow-y-auto rounded border border-border/50">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-muted/80 backdrop-blur-sm">
                <tr className="text-muted-foreground text-left">
                  <th className="px-3 py-1.5 font-medium w-[60px]">Status</th>
                  <th className="px-3 py-1.5 font-medium">Repository</th>
                  <th className="px-3 py-1.5 font-medium">Stars</th>
                  <th className="px-3 py-1.5 font-medium">Category</th>
                  <th className="px-3 py-1.5 font-medium">Language</th>
                  <th className="px-3 py-1.5 font-medium">Description</th>
                </tr>
              </thead>
              <tbody>
                {previewResults
                  .filter(r => previewFilter === 'all' ? true : previewFilter === 'new' ? r.status === 'new' : r.status !== 'new')
                  .sort((a, b) => {
                    // New first, then by stars descending
                    if (a.status === 'new' && b.status !== 'new') return -1;
                    if (a.status !== 'new' && b.status === 'new') return 1;
                    return b.stars - a.stars;
                  })
                  .map((r) => {
                    const statusConfig = r.status === 'new'
                      ? { label: 'NEW', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' }
                      : r.status === 'duplicate_registry'
                      ? { label: 'REGISTRY', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30' }
                      : { label: 'QUEUED', cls: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30' };
                    return (
                      <tr key={r.slug} className={`border-t border-border/30 hover:bg-muted/20 ${r.status !== 'new' ? 'opacity-60' : ''}`}>
                        <td className="px-3 py-1.5">
                          <Badge variant="outline" className={`${statusConfig.cls} text-[9px] px-1 py-0 border font-mono`}>
                            {statusConfig.label}
                          </Badge>
                        </td>
                        <td className="px-3 py-1.5">
                          <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline flex items-center gap-1">
                            {r.name}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </td>
                        <td className="px-3 py-1.5">
                          <span className="flex items-center gap-1 text-amber-400">
                            <Star className="h-3 w-3" />
                            {r.stars.toLocaleString()}
                          </span>
                        </td>
                        <td className="px-3 py-1.5">
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0">{r.category}</Badge>
                        </td>
                        <td className="px-3 py-1.5 text-muted-foreground">{r.language || '—'}</td>
                        <td className="px-3 py-1.5 text-muted-foreground truncate max-w-[250px]" title={r.description}>{r.description || '—'}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-3">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
            <SelectItem value="duplicate">Duplicate</SelectItem>
            <SelectItem value="all">All</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sourceFilter} onValueChange={setSourceFilter}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            <SelectItem value="github">GitHub</SelectItem>
            <SelectItem value="curated_list">Curated List</SelectItem>
            <SelectItem value="manual">Manual</SelectItem>
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground ml-auto">
          {discoveries.data?.total ?? 0} results
        </span>
      </div>

      {/* Discovery list */}
      {discoveries.isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !discoveries.data?.items?.length ? (
        <div className="text-center py-12 text-muted-foreground">
          <Search className="h-10 w-10 mx-auto mb-3 opacity-40" />
          <p className="font-medium">No discoveries found</p>
          <p className="text-sm mt-1">Run a GitHub scan to discover OSINT tools automatically.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {discoveries.data.items.map((disc: any) => (
            <div
              key={disc.id}
              className="flex items-start gap-4 rounded-lg border border-border p-4 hover:bg-muted/30 transition-colors"
            >
              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <a
                    href={disc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-primary hover:underline truncate"
                  >
                    {disc.name}
                  </a>
                  <Badge variant="outline" className="text-[10px] uppercase">
                    {disc.source}
                  </Badge>
                  {disc.githubStars > 0 && (
                    <span className="flex items-center gap-0.5 text-xs text-amber-500">
                      <Star className="h-3 w-3" /> {disc.githubStars.toLocaleString()}
                    </span>
                  )}
                  {disc.githubLanguage && (
                    <span className="text-xs text-muted-foreground">{disc.githubLanguage}</span>
                  )}
                  <Badge
                    variant="outline"
                    className={`text-[10px] ${
                      disc.status === "pending" ? "border-amber-500/30 text-amber-500" :
                      disc.status === "approved" ? "border-emerald-500/30 text-emerald-500" :
                      disc.status === "rejected" ? "border-red-500/30 text-red-500" :
                      "border-muted text-muted-foreground"
                    }`}
                  >
                    {disc.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{disc.description}</p>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <Badge variant="secondary" className="text-[10px]">{disc.category || "Uncategorised"}</Badge>
                  {(disc.tags ?? []).slice(0, 4).map((tag: string) => (
                    <Badge key={tag} variant="outline" className="text-[10px]">{tag}</Badge>
                  ))}
                </div>
              </div>

              {/* Actions */}
              {disc.status === "pending" && (
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-500/10"
                    onClick={() => approve.mutate({ id: disc.id })}
                    disabled={approve.isPending}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1 text-red-600 hover:text-red-700 hover:bg-red-500/10"
                    onClick={() => reject.mutate({ id: disc.id })}
                    disabled={reject.isPending}
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              )}
              {disc.status === "approved" && (
                <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-1" />
              )}
              {disc.status === "rejected" && (
                <XCircle className="h-5 w-5 text-red-500 shrink-0 mt-1" />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Discovery Scan Config */}
      <div className="border-t border-border pt-4 mt-6">
        <DiscoveryScanConfig />
      </div>
    </div>
  );
}

function DiscoveryScanConfig() {
  const { data: config, isLoading } = trpc.osintToolRegistry.getDiscoveryConfig.useQuery(undefined, { staleTime: STALE_STANDARD });
  const saveMut = trpc.osintToolRegistry.saveDiscoveryConfig.useMutation({
    onSuccess: () => toast.success("Discovery scan config saved"),
    onError: () => toast.error("Failed to save config"),
  });

  const [showConfig, setShowConfig] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [frequency, setFrequency] = useState<string>("weekly");
  const [minStars, setMinStars] = useState(50);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (config && !initialized) {
      setEnabled(config.enabled);
      setFrequency(config.frequency);
      setMinStars(config.minStars ?? 50);
      setInitialized(true);
    }
  }, [config, initialized]);

  if (isLoading) return <div className="text-xs text-muted-foreground py-2">Loading config...</div>;

  const handleSave = () => {
    saveMut.mutate({ enabled, frequency: frequency as any, minStars });
  };

  const FREQ_LABELS: Record<string, string> = {
    off: "Disabled",
    daily: "Every day",
    weekly: "Every 7 days",
    biweekly: "Every 14 days",
    monthly: "Every 30 days",
  };

  return (
    <div>
      <button onClick={() => setShowConfig(v => !v)} className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors">
        <Settings className="h-3.5 w-3.5" />
        <span>Auto-Discovery Scan Settings</span>
        <ChevronDown className={`h-3 w-3 transition-transform ${showConfig ? 'rotate-180' : ''}`} />
      </button>
      {showConfig && (
        <div className="mt-3 rounded-lg border border-border p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-medium">Automated GitHub Scan</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Automatically discover new OSINT tools on a recurring schedule</p>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)}
                className="rounded border-border" />
              <span className="text-xs text-muted-foreground">{enabled ? "Enabled" : "Disabled"}</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Scan Frequency</Label>
              <Select value={frequency} onValueChange={setFrequency}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="off">Off (manual only)</SelectItem>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly (default)</SelectItem>
                  <SelectItem value="biweekly">Biweekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">{FREQ_LABELS[frequency] ?? frequency}</p>
            </div>

            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Minimum GitHub Stars</Label>
              <Input
                type="number"
                min={0}
                max={10000}
                value={minStars}
                onChange={e => setMinStars(Math.max(0, Math.min(10000, parseInt(e.target.value) || 0)))}
                className="w-full"
              />
              <p className="text-xs text-muted-foreground mt-1">Only discover repos with at least this many stars</p>
            </div>
          </div>

          <div className="flex gap-2 pt-2 border-t border-border">
            <Button onClick={handleSave} disabled={saveMut.isPending} size="sm">
              {saveMut.isPending ? "Saving..." : "Save Configuration"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
