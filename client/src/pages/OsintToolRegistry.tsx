import { useState, useMemo } from "react";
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
} from "lucide-react";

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
type TabKey = "all" | "popular" | "recent";

export default function OsintToolRegistry() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [accessType, setAccessType] = useState<string>("all");
  const [platform, setPlatform] = useState<string>("all");
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>("all");

  const categories = trpc.osintToolRegistry.categories.useQuery();
  const stats = trpc.osintToolRegistry.stats.useQuery();
  const favourites = trpc.osintToolRegistry.myFavourites.useQuery();
  const popularTools = trpc.osintToolRegistry.popularTools.useQuery({ days: 30, limit: 10 });
  const recentLaunches = trpc.osintToolRegistry.myRecentLaunches.useQuery({ limit: 15 });
  const analytics = trpc.osintToolRegistry.launchAnalytics.useQuery({ days: 30 });
  const utils = trpc.useUtils();

  const toggleFav = trpc.osintToolRegistry.toggleFavourite.useMutation({
    onSuccess: (result) => {
      utils.osintToolRegistry.myFavourites.invalidate();
      toast.success(result.favourited ? "Added to favourites" : "Removed from favourites");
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
    </div>
  );
}
