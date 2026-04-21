import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, Users, Plus, Search, Sparkles, Link2, FileText, Shield, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { STALE_STANDARD } from "../lib/queryConfig";

const RISK_COLORS: Record<string, string> = {
  UNASSESSED: "bg-muted/20 text-muted-foreground border-border/30",
  LOW: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  MEDIUM: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  HIGH: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  CRITICAL: "bg-red-500/20 text-red-400 border-red-500/30",
};

const TYPE_ICONS: Record<string, string> = {
  Person: "👤", Organisation: "🏢", Vessel: "⚓", Vehicle: "🚗", Location: "📍", Other: "🔷",
};

export default function EntityRegister() {
  
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterRisk, setFilterRisk] = useState("all");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [newEntity, setNewEntity] = useState({
    entityType: "Person" as any, name: "", aliases: "", nationality: "",
    employer: "", jobTitle: "", riskRating: "UNASSESSED" as any,
    summary: "", analyst: "",
  });

  const { data: entities = [], isLoading, refetch } = trpc.entityRegister.list.useQuery({
    search: search || undefined,
    entityType: filterType !== "all" ? filterType : undefined,
    riskRating: filterRisk !== "all" ? filterRisk : undefined,
  });

  const { data: selectedEntity, isLoading: loadingDetail } = trpc.entityRegister.get.useQuery(
    { id: selectedId! }, { staleTime: STALE_STANDARD, enabled: !!selectedId });

  const createMutation = trpc.entityRegister.create.useMutation({
    onSuccess: (data) => {
      toast.success(`Entity created: ${data.entityRef}`);
      setShowAddDialog(false);
      refetch();
    },
  });

  const aiSynthesisMutation = trpc.entityRegister.aiProfileSynthesis.useMutation({
    onSuccess: () => {
      toast.success("AI profile synthesised and saved");
      refetch();
    },
    onError: (e) => toast.error(`AI synthesis failed: ${e.message}`),
  });

  const { data: stats = [] } = trpc.entityRegister.stats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const totalByRisk = { UNASSESSED: 0, LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
  (stats as any[]).forEach((s: any) => {
    if (s.risk_rating in totalByRisk) totalByRisk[s.risk_rating as keyof typeof totalByRisk] += Number(s.cnt);
  });

  return (
    <div className="min-h-screen bg-background text-foreground p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-500/20 rounded-lg border border-purple-500/30">
            <Users size={20} className="text-purple-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Entity / Subject Register</h1>
            <p className="text-sm text-muted-foreground">Central register linking subjects across Cases, ORP, Due Diligence, Watchlist, RAZOR</p>
          </div>
        </div>
        <Button size="sm" className="bg-purple-600 hover:bg-purple-700" onClick={() => setShowAddDialog(true)}>
          <Plus size={14} className="mr-1" /> Add Entity
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 mb-6">
        {(["CRITICAL", "HIGH", "MEDIUM", "LOW", "UNASSESSED"] as const).map(r => (
          <div key={r} className={`rounded-lg border p-3 cursor-pointer ${filterRisk === r ? "ring-1 ring-white/30" : ""}`}
            style={{ background: "rgba(255,255,255,0.03)", borderColor: "rgba(255,255,255,0.08)" }}
            onClick={() => setFilterRisk(filterRisk === r ? "all" : r)}>
            <div className="text-2xl font-bold">{totalByRisk[r]}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{r}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <div className="relative flex-1 max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search entities..."
            className="pl-8 bg-card/50 border-border text-foreground placeholder:text-muted-foreground h-8 text-sm" />
        </div>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-40 h-8 text-sm bg-card/50 border-border text-foreground">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent className="bg-card border-border">
            <SelectItem value="all">All Types</SelectItem>
            {["Person", "Organisation", "Vessel", "Vehicle", "Location", "Other"].map(t => (
              <SelectItem key={t} value={t}>{TYPE_ICONS[t]} {t}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterRisk} onValueChange={setFilterRisk}>
          <SelectTrigger className="w-40 h-8 text-sm bg-card/50 border-border text-foreground">
            <SelectValue placeholder="Risk" />
          </SelectTrigger>
          <SelectContent className="bg-card border-border">
            <SelectItem value="all">All Risk Levels</SelectItem>
            {["CRITICAL", "HIGH", "MEDIUM", "LOW", "UNASSESSED"].map(r => (
              <SelectItem key={r} value={r}>{r}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20"><Loader2 className="animate-spin text-purple-400" /></div>
      ) : (
        <div className="bg-card/30 border border-border/50 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 bg-card/50">
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Entity</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Type</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Risk</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Linked Records</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Analyst</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Updated</th>
              </tr>
            </thead>
            <tbody>
              {entities.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-12 text-muted-foreground">
                  No entities in register. Add the first entity to get started.
                </td></tr>
              ) : (entities as any[]).map((e: any) => {
                const cases = e.linked_case_refs ? JSON.parse(e.linked_case_refs).length : 0;
                const orps = e.linked_orp_ids ? JSON.parse(e.linked_orp_ids).length : 0;
                const razor = e.linked_razor_entry_ids ? JSON.parse(e.linked_razor_entry_ids).length : 0;
                return (
                  <tr key={e.id} className="border-b border-border/30 hover:bg-muted/20 cursor-pointer transition-colors"
                    onClick={() => setSelectedId(e.id)}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{e.name}</div>
                      <div className="text-xs text-muted-foreground font-mono">{e.entity_ref}</div>
                      {e.aliases && <div className="text-xs text-muted-foreground italic">aka {e.aliases.slice(0, 40)}</div>}
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      <span className="mr-1">{TYPE_ICONS[e.entity_type] ?? "🔷"}</span>{e.entity_type}
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={`text-xs border ${RISK_COLORS[e.risk_rating] ?? ""}`}>{e.risk_rating}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        {cases > 0 && <span className="flex items-center gap-1"><FileText size={11} />{cases} cases</span>}
                        {orps > 0 && <span className="flex items-center gap-1"><Shield size={11} />{orps} ORPs</span>}
                        {razor > 0 && <span className="flex items-center gap-1"><AlertTriangle size={11} />{razor} RAZOR</span>}
                        {cases === 0 && orps === 0 && razor === 0 && <span className="text-muted-foreground">No links</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{e.analyst ?? "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">
                      {e.updated_at ? new Date(e.updated_at).toLocaleDateString() : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Entity Detail Dialog */}
      <Dialog open={!!selectedId} onOpenChange={() => setSelectedId(null)}>
        <DialogContent className="bg-background border-border text-foreground max-w-2xl max-h-[85vh] overflow-y-auto">
          {loadingDetail ? (
            <div className="flex items-center justify-center py-10"><Loader2 className="animate-spin text-purple-400" /></div>
          ) : selectedEntity ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <span>{TYPE_ICONS[(selectedEntity as any).entity_type] ?? "🔷"}</span>
                  {(selectedEntity as any).name}
                  <Badge className={`ml-1 text-xs border ${RISK_COLORS[(selectedEntity as any).risk_rating] ?? ""}`}>
                    {(selectedEntity as any).risk_rating}
                  </Badge>
                  <span className="text-xs text-muted-foreground font-mono ml-1">{(selectedEntity as any).entity_ref}</span>
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-2">
                {/* Basic info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  {(selectedEntity as any).nationality && <div><span className="text-muted-foreground">Nationality: </span><span>{(selectedEntity as any).nationality}</span></div>}
                  {(selectedEntity as any).date_of_birth && <div><span className="text-muted-foreground">DOB: </span><span>{(selectedEntity as any).date_of_birth}</span></div>}
                  {(selectedEntity as any).employer && <div><span className="text-muted-foreground">Employer: </span><span>{(selectedEntity as any).employer}</span></div>}
                  {(selectedEntity as any).job_title && <div><span className="text-muted-foreground">Title: </span><span>{(selectedEntity as any).job_title}</span></div>}
                  {(selectedEntity as any).aliases && <div className="col-span-2"><span className="text-muted-foreground">Aliases: </span><span className="italic">{(selectedEntity as any).aliases}</span></div>}
                </div>

                {/* Summary */}
                {(selectedEntity as any).summary && (
                  <div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Intelligence Summary</div>
                    <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{(selectedEntity as any).summary}</p>
                  </div>
                )}

                {/* Linked records */}
                <div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Linked Records</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="bg-card/50 rounded p-2 text-center">
                      <div className="text-lg font-bold text-primary">{(selectedEntity as any).cases?.length ?? 0}</div>
                      <div className="text-xs text-muted-foreground">Cases</div>
                    </div>
                    <div className="bg-card/50 rounded p-2 text-center">
                      <div className="text-lg font-bold text-purple-400">{(selectedEntity as any).orps?.length ?? 0}</div>
                      <div className="text-xs text-muted-foreground">ORP Profiles</div>
                    </div>
                    <div className="bg-card/50 rounded p-2 text-center">
                      <div className="text-lg font-bold text-amber-400">{(selectedEntity as any).razorEntries?.length ?? 0}</div>
                      <div className="text-xs text-muted-foreground">RAZOR Entries</div>
                    </div>
                  </div>
                </div>

                {/* Cases */}
                {(selectedEntity as any).cases?.length > 0 && (
                  <div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Linked Cases</div>
                    {(selectedEntity as any).cases.map((c: any) => (
                      <div key={c.id} className="flex items-center justify-between py-1.5 border-b border-border/30 text-sm">
                        <span className="font-mono text-primary text-xs">{c.case_ref}</span>
                        <span className="text-foreground flex-1 mx-3 truncate">{c.title}</span>
                        <Badge className="text-xs">{c.status}</Badge>
                      </div>
                    ))}
                  </div>
                )}

                {/* RAZOR */}
                {(selectedEntity as any).razorEntries?.length > 0 && (
                  <div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Linked RAZOR Intelligence</div>
                    {(selectedEntity as any).razorEntries.map((r: any) => (
                      <div key={r.id} className="py-1.5 border-b border-border/30 text-sm">
                        <div className="flex items-center gap-2">
                          <Badge className="text-xs bg-amber-500/20 text-amber-400 border-amber-500/30">{r.severity}</Badge>
                          <span className="text-foreground">{r.title}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* AI Synthesis button */}
                <Button className="w-full bg-purple-600 hover:bg-purple-700"
                  onClick={() => aiSynthesisMutation.mutate({ id: (selectedEntity as any).id })}
                  disabled={aiSynthesisMutation.isPending}>
                  {aiSynthesisMutation.isPending ? <Loader2 size={14} className="animate-spin mr-2" /> : <Sparkles size={14} className="mr-2" />}
                  AI Profile Synthesis
                </Button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Add Entity Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="bg-background border-border text-foreground max-w-lg">
          <DialogHeader><DialogTitle>Add Entity to Register</DialogTitle></DialogHeader>
          <div className="space-y-3 mt-2">
            <Select value={newEntity.entityType} onValueChange={v => setNewEntity(p => ({ ...p, entityType: v as any }))}>
              <SelectTrigger className="bg-card border-border text-foreground"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-card border-border">
                {["Person", "Organisation", "Vessel", "Vehicle", "Location", "Other"].map(t => (
                  <SelectItem key={t} value={t}>{TYPE_ICONS[t]} {t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input placeholder="Full Name / Entity Name *" value={newEntity.name}
              onChange={e => setNewEntity(p => ({ ...p, name: e.target.value }))}
              className="bg-card border-border text-foreground" />
            <Input placeholder="Aliases (comma separated)" value={newEntity.aliases}
              onChange={e => setNewEntity(p => ({ ...p, aliases: e.target.value }))}
              className="bg-card border-border text-foreground" />
            {newEntity.entityType === "Person" && (
              <>
                <Input placeholder="Nationality" value={newEntity.nationality}
                  onChange={e => setNewEntity(p => ({ ...p, nationality: e.target.value }))}
                  className="bg-card border-border text-foreground" />
                <Input placeholder="Employer" value={newEntity.employer}
                  onChange={e => setNewEntity(p => ({ ...p, employer: e.target.value }))}
                  className="bg-card border-border text-foreground" />
                <Input placeholder="Job Title" value={newEntity.jobTitle}
                  onChange={e => setNewEntity(p => ({ ...p, jobTitle: e.target.value }))}
                  className="bg-card border-border text-foreground" />
              </>
            )}
            <Select value={newEntity.riskRating} onValueChange={v => setNewEntity(p => ({ ...p, riskRating: v as any }))}>
              <SelectTrigger className="bg-card border-border text-foreground"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-card border-border">
                {["UNASSESSED", "LOW", "MEDIUM", "HIGH", "CRITICAL"].map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
            <Textarea placeholder="Initial summary / notes" value={newEntity.summary}
              onChange={e => setNewEntity(p => ({ ...p, summary: e.target.value }))}
              className="bg-card border-border text-foreground min-h-[80px]" />
            <Input placeholder="Analyst" value={newEntity.analyst}
              onChange={e => setNewEntity(p => ({ ...p, analyst: e.target.value }))}
              className="bg-card border-border text-foreground" />
            <Button className="w-full bg-purple-600 hover:bg-purple-700"
              onClick={() => createMutation.mutate(newEntity)}
              disabled={!newEntity.name || createMutation.isPending}>
              {createMutation.isPending ? <Loader2 size={14} className="animate-spin mr-1" /> : null}
              Add Entity
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
