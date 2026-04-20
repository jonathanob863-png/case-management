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

export default function OsintToolRegistry() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [accessType, setAccessType] = useState<string>("all");
  const [platform, setPlatform] = useState<string>("all");
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [favouritesOnly, setFavouritesOnly] = useState(false);

  const categories = trpc.osintToolRegistry.categories.useQuery();
  const stats = trpc.osintToolRegistry.stats.useQuery();
  const favourites = trpc.osintToolRegistry.myFavourites.useQuery();
  const utils = trpc.useUtils();

  const toggleFav = trpc.osintToolRegistry.toggleFavourite.useMutation({
    onSuccess: (result, variables) => {
      utils.osintToolRegistry.myFavourites.invalidate();
      toast.success(result.favourited ? "Added to favourites" : "Removed from favourites");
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

  const handleLaunch = (url: string, name: string) => {
    window.open(url, "_blank", "noopener,noreferrer");
    toast.success(`Launched ${name}`);
  };

  const isFavourited = (toolId: number) => (favourites.data ?? []).includes(toolId);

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

      {/* ── Stats bar ───────────────────────────────────────────────────────── */}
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

      {/* ── Filters ─────────────────────────────────────────────────────────── */}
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

      {/* ── Results ─────────────────────────────────────────────────────────── */}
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
                      onClick={() => handleLaunch(tool.url, tool.name)}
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
    </div>
  );
}
