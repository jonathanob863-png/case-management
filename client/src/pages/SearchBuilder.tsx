import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Search, ExternalLink, CheckCircle2, Circle, Globe, Shield,
  Database, Users, FileText, Loader2, Play, RotateCcw,
  ChevronDown, ChevronUp, Filter, BarChart2, Eye, Clock
} from "lucide-react";

const CATEGORY_ICONS: Record<string, any> = {
  "Google": Globe, "Bing": Globe, "Google News": Globe, "Bing News": Globe,
  "LinkedIn": Users, "Twitter/X": Users, "Facebook": Users, "Instagram": Users,
  "Reddit": Users, "YouTube": Users, "TikTok": Users, "Telegram": Users,
  "Discord": Users, "Signal": Users,
  "Companies House": Database, "OpenCorporates": Database, "Court Records": Database,
  "WorldCheck": Shield, "Dow Jones": Shield, "LexisNexis": Shield,
  "Sanctions": Shield, "PEP": Shield, "Adverse Media": Shield,
  "OFAC": Shield, "OFSI": Shield,
};

export default function SearchBuilder() {
  const [tab, setTab] = useState("active");
  const [selectedConfig, setSelectedConfig] = useState<any>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(["all"]));

  const configs = trpc.caseWorkflow.searchBuilder.list.useQuery(
    tab === "completed" ? { status: "completed" } : tab === "archived" ? { status: "archived" } : { status: undefined }
  );
  const utils = trpc.useUtils();

  const updateSearch = trpc.caseWorkflow.searchBuilder.updateSearch.useMutation({
    onSuccess: () => {
      utils.caseWorkflow.searchBuilder.list.invalidate();
      if (selectedConfig) {
        // Refresh selected config
        const updated = (configs.data as any[] || []).find((c: any) => c.id === selectedConfig.id);
        if (updated) setSelectedConfig(updated);
      }
    },
  });

  const activeConfigs = useMemo(() => {
    return ((configs.data || []) as any[]).filter((c: any) => {
      if (tab === "active") return c.status === "pending" || c.status === "in_progress";
      if (tab === "completed") return c.status === "completed";
      if (tab === "archived") return c.status === "archived";
      return true;
    });
  }, [configs.data, tab]);

  const handleLaunchSearch = (url: string) => {
    if (url.startsWith("#")) {
      toast.info(`${url.split(":")[0].replace("#", "")} — manual search required`);
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleLaunchAll = (config: any) => {
    const sets = typeof config.searchSets === "string" ? JSON.parse(config.searchSets) : (config.searchSets || []);
    const launchable = sets.filter((s: any) => !s.completed && !s.url.startsWith("#"));
    if (launchable.length === 0) {
      toast.info("No remaining searches to launch");
      return;
    }
    if (launchable.length > 10) {
      toast.info(`Launching first 10 of ${launchable.length} searches...`);
    }
    launchable.slice(0, 10).forEach((s: any, idx: number) => {
      setTimeout(() => window.open(s.url, "_blank", "noopener,noreferrer"), idx * 500);
    });
  };

  const handleMarkComplete = (configId: number, searchId: number, result: string) => {
    updateSearch.mutate({ configId, searchId, completed: true, result });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Search className="h-6 w-6 text-cyan-400" />
            Search Builder
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Auto-generated search requirements from case templates — launch searches in separate browser tabs</p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="completed">Completed</TabsTrigger>
          <TabsTrigger value="archived">Archived</TabsTrigger>
        </TabsList>

        <TabsContent value={tab} className="mt-4">
          {configs.isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : activeConfigs.length === 0 ? (
            <Card className="bg-card/50">
              <CardContent className="py-12 text-center">
                <Search className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
                <p className="text-muted-foreground">No search configurations found</p>
                <p className="text-xs text-muted-foreground mt-1">Search builders are auto-created when you launch a template from the Analyst Queue</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {activeConfigs.map((config: any) => {
                const sets = typeof config.searchSets === "string" ? JSON.parse(config.searchSets) : (config.searchSets || []);
                const completed = sets.filter((s: any) => s.completed).length;
                const total = sets.length;
                const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

                return (
                  <Card key={config.id} className="bg-card/50 border-border/50 hover:border-border transition-colors cursor-pointer" onClick={() => setSelectedConfig(config)}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-mono text-xs text-muted-foreground">{config.caseRef}</span>
                            <Badge variant="outline" className={config.status === "completed" ? "bg-emerald-500/20 text-emerald-400" : "bg-cyan-500/20 text-cyan-400"}>
                              {config.status}
                            </Badge>
                          </div>
                          <h3 className="font-medium truncate">{config.subjectName}</h3>
                          <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                            <span>{config.productName}</span>
                            <span>{completed}/{total} searches</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <div className="text-lg font-bold">{progress}%</div>
                            <div className="w-20 h-1.5 bg-muted rounded-full">
                              <div className="h-full bg-cyan-500 rounded-full transition-all" style={{ width: `${progress}%` }} />
                            </div>
                          </div>
                          <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); handleLaunchAll(config); }} className="gap-1">
                            <Play className="h-3.5 w-3.5" />
                            Launch All
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Search Config Detail Dialog */}
      {selectedConfig && (
        <SearchConfigDetail
          config={selectedConfig}
          onClose={() => setSelectedConfig(null)}
          onLaunchSearch={handleLaunchSearch}
          onMarkComplete={handleMarkComplete}
          onLaunchAll={() => handleLaunchAll(selectedConfig)}
        />
      )}
    </div>
  );
}

// ─── Search Config Detail ───────────────────────────────────────────────────────
function SearchConfigDetail({ config, onClose, onLaunchSearch, onMarkComplete, onLaunchAll }: {
  config: any;
  onClose: () => void;
  onLaunchSearch: (url: string) => void;
  onMarkComplete: (configId: number, searchId: number, result: string) => void;
  onLaunchAll: () => void;
}) {
  const [noteInputs, setNoteInputs] = useState<Record<number, string>>({});

  const sets = typeof config.searchSets === "string" ? JSON.parse(config.searchSets) : (config.searchSets || []);
  const completed = sets.filter((s: any) => s.completed).length;
  const total = sets.length;
  const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

  // Group searches by category
  const grouped = useMemo(() => {
    const groups: Record<string, any[]> = {
      "Web Search": [],
      "Social Media": [],
      "Database & Screening": [],
      "Sanctions & PEP": [],
      "Specialist": [],
      "Manual / Internal": [],
    };
    sets.forEach((s: any) => {
      const name = s.name || "";
      if (["Google", "Bing", "Google News", "Bing News", "Google Alerts", "Wayback Machine", "Cached Pages", "Pastebin", "Forums", "Domain WHOIS", "IP Lookup", "Reverse Image"].includes(name)) {
        groups["Web Search"].push(s);
      } else if (["LinkedIn", "Twitter/X", "Facebook", "Instagram", "Reddit", "YouTube", "TikTok", "Telegram", "Discord", "Signal", "Social Media", "Social Media (All)", "Social Media Monitoring"].includes(name)) {
        groups["Social Media"].push(s);
      } else if (["Companies House", "OpenCorporates", "Court Records", "LexisNexis", "Property Records", "Vehicle Records", "Land Registry", "Legal Databases", "Patent Databases", "HRSA Database", "Offshore Leaks", "ICIJ"].includes(name)) {
        groups["Database & Screening"].push(s);
      } else if (["WorldCheck", "Dow Jones", "Sanctions", "PEP", "Adverse Media", "Adverse Media Alerts", "Sanctions Updates", "SEC/FCA", "SEC/FCA Filings"].includes(name)) {
        groups["Sanctions & PEP"].push(s);
      } else if (s.url.startsWith("#")) {
        groups["Manual / Internal"].push(s);
      } else {
        groups["Specialist"].push(s);
      }
    });
    return Object.entries(groups).filter(([_, items]) => items.length > 0);
  }, [sets]);

  return (
    <Dialog open={true} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Search className="h-5 w-5 text-cyan-400" />
            Search Builder — {config.subjectName}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Summary */}
          <div className="bg-muted/50 rounded-lg p-4 flex items-center justify-between">
            <div className="space-y-1">
              <div className="text-sm"><span className="text-muted-foreground">Case:</span> <span className="font-mono">{config.caseRef}</span></div>
              <div className="text-sm"><span className="text-muted-foreground">Product:</span> {config.productName}</div>
              <div className="text-sm"><span className="text-muted-foreground">Subject:</span> {config.subjectName}</div>
            </div>
            <div className="text-right flex items-center gap-4">
              <div>
                <div className="text-2xl font-bold">{progress}%</div>
                <div className="text-xs text-muted-foreground">{completed}/{total} complete</div>
                <div className="w-32 h-2 bg-muted rounded-full mt-1">
                  <div className="h-full bg-cyan-500 rounded-full transition-all" style={{ width: `${progress}%` }} />
                </div>
              </div>
              <Button onClick={onLaunchAll} className="gap-1">
                <Play className="h-4 w-4" />
                Launch All Remaining
              </Button>
            </div>
          </div>

          {/* Search Groups */}
          {grouped.map(([category, items]) => (
            <div key={category}>
              <h3 className="text-sm font-semibold text-muted-foreground mb-2 flex items-center gap-2">
                {category}
                <Badge variant="outline" className="text-xs">
                  {items.filter((s: any) => s.completed).length}/{items.length}
                </Badge>
              </h3>
              <div className="space-y-1.5">
                {items.map((s: any) => {
                  const IconComp = CATEGORY_ICONS[s.name] || Globe;
                  const isManual = s.url.startsWith("#");
                  return (
                    <div key={s.id} className={`flex items-center gap-3 p-2.5 rounded-lg border transition-colors ${
                      s.completed ? "bg-emerald-500/5 border-emerald-500/20" : "bg-card/50 border-border/50 hover:border-border"
                    }`}>
                      <button
                        onClick={() => {
                          if (!s.completed) {
                            onMarkComplete(config.id, s.id, noteInputs[s.id] || "Checked");
                          }
                        }}
                        className="shrink-0"
                      >
                        {s.completed ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                        ) : (
                          <Circle className="h-5 w-5 text-muted-foreground hover:text-cyan-400 transition-colors" />
                        )}
                      </button>

                      <IconComp className="h-4 w-4 text-muted-foreground shrink-0" />

                      <div className="flex-1 min-w-0">
                        <span className={`text-sm ${s.completed ? "line-through text-muted-foreground" : ""}`}>{s.name}</span>
                        {s.result && <span className="text-xs text-muted-foreground ml-2">— {s.result}</span>}
                      </div>

                      {!s.completed && (
                        <Input
                          placeholder="Notes..."
                          value={noteInputs[s.id] || ""}
                          onChange={(e) => setNoteInputs({ ...noteInputs, [s.id]: e.target.value })}
                          className="w-40 h-7 text-xs"
                          onClick={(e) => e.stopPropagation()}
                        />
                      )}

                      {!isManual && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onLaunchSearch(s.url)}
                          className="gap-1 h-7 text-xs shrink-0"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Open
                        </Button>
                      )}

                      {isManual && (
                        <Badge variant="outline" className="text-xs bg-amber-500/10 text-amber-400 border-amber-500/20">Manual</Badge>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
