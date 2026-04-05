import React, { useState } from "react";
import { useRegions } from "@/hooks/useRegions";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, Globe, TrendingUp, TrendingDown, Minus, RefreshCw, Plus, Search, Shield, Target } from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";

const RISK_COLORS: Record<string, string> = {
  Low: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  Medium: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  High: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  Critical: "bg-red-500/20 text-red-400 border-red-500/30",
};

const TREND_ICON: Record<string, React.ReactElement> = {
  Improving: <TrendingUp size={14} className="text-emerald-400" />,
  Stable: <Minus size={14} className="text-muted-foreground" />,
  Deteriorating: <TrendingDown size={14} className="text-red-400" />,
};

function ScoreBar({ score, label }: { score: number; label: string }) {
  const color = score >= 70 ? "bg-red-500" : score >= 40 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-28 text-muted-foreground shrink-0">{label}</span>
      <div className="flex-1 bg-muted rounded-full h-1.5">
        <div className={`h-1.5 rounded-full ${color}`} style={{ width: `${score}%` }} />
      </div>
      <span className="w-6 text-right text-foreground">{score}</span>
    </div>
  );
}

export default function CountryRiskRegister() {
  const { regions: REGIONS } = useRegions();
  const [, setLocation] = useLocation();
  const [search, setSearch] = useState("");
  const [filterRegion, setFilterRegion] = useState("all");
  const [filterRisk, setFilterRisk] = useState("all");
  const [selectedCountry, setSelectedCountry] = useState<any>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [newCountry, setNewCountry] = useState({ countryName: "", countryCode: "", region: "" as any, riskRating: "Medium" as any });

  const { data: countries = [], isLoading, refetch } = trpc.countryRisk.list.useQuery({
    region: filterRegion !== "all" ? filterRegion : undefined,
    riskRating: filterRisk !== "all" ? filterRisk : undefined,
  });

  const seedMutation = trpc.countryRisk.seed.useMutation({
    onSuccess: (data) => {
      toast.success(`Seeded ${data.seeded} countries: Country risk register populated with default entries.`);
      refetch();
    },
  });

  const createMutation = trpc.countryRisk.create.useMutation({
    onSuccess: () => {
      toast.success("Country added");
      setShowAddDialog(false);
      refetch();
    },
  });

  const filtered = countries.filter((c: any) =>
    !search || c.country_name?.toLowerCase().includes(search.toLowerCase()) || c.country_code?.toLowerCase().includes(search.toLowerCase())
  );

  const riskCounts = { Low: 0, Medium: 0, High: 0, Critical: 0 };
  countries.forEach((c: any) => { if (c.risk_rating in riskCounts) riskCounts[c.risk_rating as keyof typeof riskCounts]++; });

  return (
    <div className="min-h-screen bg-background text-foreground p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-500/20 rounded-lg border border-blue-500/30">
            <Globe size={20} className="text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Country Risk Register</h1>
            <p className="text-sm text-muted-foreground">Global risk ratings feeding ERA/TRA auto-population</p>
          </div>
        </div>
        <div className="flex gap-2">
          {countries.length === 0 && (
            <Button size="sm" variant="outline" className="border-border text-foreground hover:bg-muted"
              onClick={() => seedMutation.mutate()} disabled={seedMutation.isPending}>
              {seedMutation.isPending ? <Loader2 size={14} className="animate-spin mr-1" /> : <RefreshCw size={14} className="mr-1" />}
              Load Defaults
            </Button>
          )}
          <Button size="sm" variant="outline" className="gap-1 text-primary border-blue-700/50 hover:bg-blue-950/30" onClick={() => setLocation("/intel-collection-plan")}>
            <Target size={14} /> Collection Planning
          </Button>
          <Button size="sm" className="bg-blue-600 hover:bg-blue-700" onClick={() => setShowAddDialog(true)}>
            <Plus size={14} className="mr-1" /> Add Country
          </Button>
        </div>
      </div>

      {/* Summary tiles */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {(["Low", "Medium", "High", "Critical"] as const).map(r => (
          <div key={r} className={`rounded-lg border p-3 cursor-pointer ${filterRisk === r ? "ring-1 ring-white/30" : ""} ${RISK_COLORS[r].replace("text-", "border-").replace("/20", "/20").replace("/30", "/30")}`}
            style={{ background: "rgba(255,255,255,0.03)" }}
            onClick={() => setFilterRisk(filterRisk === r ? "all" : r)}>
            <div className="text-2xl font-bold">{riskCounts[r]}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{r} Risk</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <div className="relative flex-1 max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search countries..."
            className="pl-8 bg-card/50 border-border text-foreground placeholder:text-muted-foreground h-8 text-sm" />
        </div>
        <Select value={filterRegion} onValueChange={setFilterRegion}>
          <SelectTrigger className="w-36 h-8 text-sm bg-card/50 border-border text-foreground">
            <SelectValue placeholder="Region" />
          </SelectTrigger>
          <SelectContent className="bg-card border-border">
            <SelectItem value="all">All Regions</SelectItem>
            {REGIONS.map(r => (
              <SelectItem key={r} value={r}>{r}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterRisk} onValueChange={setFilterRisk}>
          <SelectTrigger className="w-36 h-8 text-sm bg-card/50 border-border text-foreground">
            <SelectValue placeholder="Risk Level" />
          </SelectTrigger>
          <SelectContent className="bg-card border-border">
            <SelectItem value="all">All Risk Levels</SelectItem>
            {["Low", "Medium", "High", "Critical"].map(r => (
              <SelectItem key={r} value={r}>{r}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20"><Loader2 className="animate-spin text-primary" /></div>
      ) : (
        <div className="bg-card/30 border border-border/50 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 bg-card/50">
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Country</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Region</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Risk Rating</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Trend</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Top Threat</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Last Reviewed</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-12 text-muted-foreground">
                  {countries.length === 0 ? "No countries in register. Click \"Load Defaults\" to populate." : "No countries match your filters."}
                </td></tr>
              ) : filtered.map((c: any) => {
                const scores = [
                  { label: "Terrorism", score: c.terrorism_score ?? 0 },
                  { label: "Crime", score: c.crime_score ?? 0 },
                  { label: "Civil Unrest", score: c.civil_unrest_score ?? 0 },
                  { label: "Health", score: c.health_score ?? 0 },
                  { label: "Natural Disaster", score: c.natural_disaster_score ?? 0 },
                  { label: "Transport", score: c.transport_score ?? 0 },
                ];
                const topThreat = scores.reduce((a, b) => a.score > b.score ? a : b);
                return (
                  <tr key={c.id} className="border-b border-border/30 hover:bg-muted/20 cursor-pointer transition-colors"
                    onClick={() => setSelectedCountry(c)}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{c.country_name}</div>
                      <div className="text-xs text-muted-foreground">{c.country_code}</div>
                    </td>
                    <td className="px-4 py-3 text-foreground">{c.region}</td>
                    <td className="px-4 py-3">
                      <Badge className={`text-xs border ${RISK_COLORS[c.risk_rating] ?? ""}`}>{c.risk_rating}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {TREND_ICON[c.trend] ?? <Minus size={14} />}
                        <span className="text-xs text-muted-foreground">{c.trend}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-foreground text-xs">{topThreat.label} ({topThreat.score})</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">
                      {c.last_reviewed_at ? new Date(c.last_reviewed_at).toLocaleDateString() : "Not reviewed"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Country Detail Dialog */}
      {selectedCountry && (
        <Dialog open={!!selectedCountry} onOpenChange={() => setSelectedCountry(null)}>
          <DialogContent className="bg-background border-border text-foreground max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Shield size={18} className="text-primary" />
                {selectedCountry.country_name} ({selectedCountry.country_code})
                <Badge className={`ml-2 text-xs border ${RISK_COLORS[selectedCountry.risk_rating] ?? ""}`}>{selectedCountry.risk_rating}</Badge>
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-2">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span>Region: <span className="text-foreground">{selectedCountry.region}</span></span>
                <span className="mx-2">·</span>
                <span>Trend:</span>
                <div className="flex items-center gap-1">{TREND_ICON[selectedCountry.trend]}<span className="text-foreground">{selectedCountry.trend}</span></div>
              </div>
              {selectedCountry.summary && (
                <div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Summary</div>
                  <p className="text-sm text-foreground leading-relaxed">{selectedCountry.summary}</p>
                </div>
              )}
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Threat Scores</div>
                <div className="space-y-2">
                  <ScoreBar score={selectedCountry.terrorism_score ?? 0} label="Terrorism" />
                  <ScoreBar score={selectedCountry.crime_score ?? 0} label="Crime" />
                  <ScoreBar score={selectedCountry.civil_unrest_score ?? 0} label="Civil Unrest" />
                  <ScoreBar score={selectedCountry.health_score ?? 0} label="Health" />
                  <ScoreBar score={selectedCountry.natural_disaster_score ?? 0} label="Natural Disaster" />
                  <ScoreBar score={selectedCountry.transport_score ?? 0} label="Transport" />
                </div>
              </div>
              {selectedCountry.travel_advice && (
                <div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Travel Advice</div>
                  <p className="text-sm text-foreground">{selectedCountry.travel_advice}</p>
                </div>
              )}
              {selectedCountry.key_threats && (
                <div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Key Threats</div>
                  <p className="text-sm text-foreground">{selectedCountry.key_threats}</p>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Add Country Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="bg-background border-border text-foreground">
          <DialogHeader><DialogTitle>Add Country</DialogTitle></DialogHeader>
          <div className="space-y-3 mt-2">
            <Input placeholder="Country Name" value={newCountry.countryName}
              onChange={e => setNewCountry(p => ({ ...p, countryName: e.target.value }))}
              className="bg-card border-border text-foreground" />
            <Input placeholder="Country Code (e.g. GB)" value={newCountry.countryCode}
              onChange={e => setNewCountry(p => ({ ...p, countryCode: e.target.value.toUpperCase() }))}
              className="bg-card border-border text-foreground" />
            <Select value={newCountry.region} onValueChange={v => setNewCountry(p => ({ ...p, region: v as any }))}>
              <SelectTrigger className="bg-card border-border text-foreground"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-card border-border">
                {REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={newCountry.riskRating} onValueChange={v => setNewCountry(p => ({ ...p, riskRating: v as any }))}>
              <SelectTrigger className="bg-card border-border text-foreground"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-card border-border">
                {["Low", "Medium", "High", "Critical"].map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button className="w-full bg-blue-600 hover:bg-blue-700"
              onClick={() => createMutation.mutate(newCountry)}
              disabled={!newCountry.countryName || !newCountry.countryCode || createMutation.isPending}>
              {createMutation.isPending ? <Loader2 size={14} className="animate-spin mr-1" /> : null}
              Add Country
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
