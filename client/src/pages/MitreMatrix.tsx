import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  Shield, Loader2, Download, Target, CheckCircle2,
  AlertCircle, XCircle, ChevronRight, Crosshair, Layers
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const COVERAGE_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  full: { bg: "bg-green-600", text: "text-white", label: "Full" },
  partial: { bg: "bg-yellow-500", text: "text-black", label: "Partial" },
  none: { bg: "bg-zinc-800", text: "text-zinc-400", label: "None" },
};

const TACTIC_ORDER = [
  "Reconnaissance", "InitialAccess", "Execution", "Persistence",
  "PrivilegeEscalation", "DefenseEvasion", "CredentialAccess", "Discovery",
  "LateralMovement", "Collection", "CommandAndControl", "Exfiltration", "Impact",
];

export default function MitreMatrix() {
  const [editTech, setEditTech] = useState<any>(null);
  const [editForm, setEditForm] = useState({ coverageStatus: "none" as string, detectionRuleIds: "", kqlQueryIds: "", notes: "" });

  const { data: matrix, isLoading, refetch } = trpc.securityInvestigator.mitreGetMatrix.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: stats } = trpc.securityInvestigator.mitreGetStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const seedMut = trpc.securityInvestigator.mitreSeedMatrix.useMutation({
    onSuccess: (d) => { toast.success(`Seeded ${d.seeded} techniques into the matrix`); refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const updateMut = trpc.securityInvestigator.mitreUpdateCoverage.useMutation({
    onSuccess: () => { toast.success("Coverage updated"); setEditTech(null); refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const matrixData = matrix?.matrix ?? {};

  // Calculate overall stats
  const overallStats = (stats?.overall ?? []).reduce((acc: any, r: any) => {
    acc[r.coverageStatus] = Number(r.count);
    return acc;
  }, { full: 0, partial: 0, none: 0 } as Record<string, number>);
  const totalTechniques = overallStats.full + overallStats.partial + overallStats.none;
  const coveragePercent = totalTechniques > 0 ? Math.round(((overallStats.full + overallStats.partial * 0.5) / totalTechniques) * 100) : 0;

  const openEdit = (tech: any) => {
    setEditTech(tech);
    setEditForm({
      coverageStatus: tech.coverageStatus ?? "none",
      detectionRuleIds: tech.detectionRuleIds ?? "",
      kqlQueryIds: tech.kqlQueryIds ?? "",
      notes: tech.notes ?? "",
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Crosshair className="h-6 w-6 text-red-500" />
            MITRE ATT&CK Coverage Matrix
          </h1>
          <p className="text-muted-foreground mt-1">
            Map your detection coverage against the MITRE ATT&CK Enterprise framework (v16.1).
            Click any technique to update its coverage status.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => seedMut.mutate()} disabled={seedMut.isPending}>
            {seedMut.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Download className="h-4 w-4 mr-1" />}
            Seed Matrix
          </Button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-card border rounded-lg p-4 text-center">
          <div className="text-3xl font-bold text-cyan-500">{coveragePercent}%</div>
          <div className="text-xs text-muted-foreground mt-1">Overall Coverage</div>
        </div>
        <div className="bg-card border rounded-lg p-4 text-center">
          <div className="text-3xl font-bold">{totalTechniques}</div>
          <div className="text-xs text-muted-foreground mt-1">Total Techniques</div>
        </div>
        <div className="bg-card border rounded-lg p-4 text-center">
          <div className="text-3xl font-bold text-green-500">{overallStats.full}</div>
          <div className="text-xs text-muted-foreground mt-1">Full Coverage</div>
        </div>
        <div className="bg-card border rounded-lg p-4 text-center">
          <div className="text-3xl font-bold text-yellow-500">{overallStats.partial}</div>
          <div className="text-xs text-muted-foreground mt-1">Partial Coverage</div>
        </div>
        <div className="bg-card border rounded-lg p-4 text-center">
          <div className="text-3xl font-bold text-zinc-500">{overallStats.none}</div>
          <div className="text-xs text-muted-foreground mt-1">No Coverage</div>
        </div>
      </div>

      {/* Coverage progress bar */}
      {totalTechniques > 0 && (
        <div className="bg-card border rounded-lg p-4">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="font-medium">Detection Coverage</span>
            <span className="text-muted-foreground">{overallStats.full} full + {overallStats.partial} partial of {totalTechniques} techniques</span>
          </div>
          <div className="h-4 bg-zinc-800 rounded-full overflow-hidden flex">
            <div className="bg-green-600 h-full transition-all" style={{ width: `${(overallStats.full / totalTechniques) * 100}%` }} />
            <div className="bg-yellow-500 h-full transition-all" style={{ width: `${(overallStats.partial / totalTechniques) * 100}%` }} />
          </div>
          <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-green-600 inline-block" /> Full</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-yellow-500 inline-block" /> Partial</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-zinc-800 border border-zinc-600 inline-block" /> None</span>
          </div>
        </div>
      )}

      {/* Matrix grid */}
      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
      ) : totalTechniques === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Crosshair className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p className="text-lg font-medium">Matrix not seeded yet</p>
          <p className="text-sm mt-1">Click "Seed Matrix" to populate the MITRE ATT&CK Enterprise techniques (14 tactics, 200+ techniques).</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div className="flex gap-1" style={{ minWidth: TACTIC_ORDER.length * 160 }}>
            {TACTIC_ORDER.map(tacticKey => {
              const tactic = matrixData[tacticKey];
              if (!tactic) return null;
              const tacticStats = (stats?.byTactic ?? []).find((t: any) => t.tacticKey === tacticKey);
              const total = Number(tacticStats?.total ?? 0);
              const fullCount = Number(tacticStats?.full_count ?? 0);
              const partialCount = Number(tacticStats?.partial_count ?? 0);
              const tacticCoverage = total > 0 ? Math.round(((fullCount + partialCount * 0.5) / total) * 100) : 0;

              return (
                <div key={tacticKey} className="flex-1 min-w-[150px]">
                  {/* Tactic header */}
                  <div className="bg-card border rounded-t-lg p-2 text-center sticky top-0 z-10">
                    <div className="text-xs font-bold truncate">{tactic.tacticName}</div>
                    <div className="text-xs text-muted-foreground">{tacticCoverage}% · {total} techs</div>
                    <div className="h-1.5 bg-zinc-800 rounded-full mt-1 overflow-hidden flex">
                      <div className="bg-green-600 h-full" style={{ width: `${(fullCount / Math.max(total, 1)) * 100}%` }} />
                      <div className="bg-yellow-500 h-full" style={{ width: `${(partialCount / Math.max(total, 1)) * 100}%` }} />
                    </div>
                  </div>
                  {/* Technique cells */}
                  <div className="space-y-0.5 mt-0.5">
                    {(tactic.techniques ?? []).map((tech: any) => {
                      const cvg = COVERAGE_COLORS[tech.coverageStatus] ?? COVERAGE_COLORS.none;
                      return (
                        <div
                          key={tech.id + "-" + tech.techniqueId}
                          className={`${cvg.bg} ${cvg.text} p-1.5 text-xs cursor-pointer hover:opacity-80 transition-opacity border border-transparent hover:border-cyan-500/50 rounded-sm`}
                          onClick={() => openEdit(tech)}
                          title={`${tech.techniqueId}: ${tech.techniqueName} — ${cvg.label} coverage`}
                        >
                          <div className="font-mono text-[10px] opacity-70">{tech.techniqueId}</div>
                          <div className="truncate leading-tight">{tech.techniqueName}</div>
                          {tech.subTechniqueCount > 0 && (
                            <div className="text-[9px] opacity-60 mt-0.5">{tech.subTechniqueCount} sub-techniques</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Per-tactic breakdown table */}
      {(stats?.byTactic ?? []).length > 0 && (
        <div className="bg-card border rounded-lg overflow-hidden">
          <div className="p-4 border-b">
            <h2 className="font-semibold flex items-center gap-2"><Layers className="h-4 w-4" /> Coverage by Tactic</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="p-3 font-medium">Tactic</th>
                  <th className="p-3 font-medium text-center">Total</th>
                  <th className="p-3 font-medium text-center text-green-500">Full</th>
                  <th className="p-3 font-medium text-center text-yellow-500">Partial</th>
                  <th className="p-3 font-medium text-center text-zinc-500">None</th>
                  <th className="p-3 font-medium text-center">Coverage</th>
                </tr>
              </thead>
              <tbody>
                {(stats?.byTactic ?? []).map((t: any) => {
                  const total = Number(t.total);
                  const full = Number(t.full_count);
                  const partial = Number(t.partial_count);
                  const none = Number(t.none_count);
                  const pct = total > 0 ? Math.round(((full + partial * 0.5) / total) * 100) : 0;
                  return (
                    <tr key={t.tacticKey} className="border-b hover:bg-muted/30">
                      <td className="p-3 font-medium">{t.tacticName}</td>
                      <td className="p-3 text-center">{total}</td>
                      <td className="p-3 text-center text-green-500">{full}</td>
                      <td className="p-3 text-center text-yellow-500">{partial}</td>
                      <td className="p-3 text-center text-zinc-500">{none}</td>
                      <td className="p-3 text-center">
                        <div className="flex items-center gap-2 justify-center">
                          <div className="w-16 h-2 bg-zinc-800 rounded-full overflow-hidden flex">
                            <div className="bg-green-600 h-full" style={{ width: `${(full / Math.max(total, 1)) * 100}%` }} />
                            <div className="bg-yellow-500 h-full" style={{ width: `${(partial / Math.max(total, 1)) * 100}%` }} />
                          </div>
                          <span className="text-xs font-mono">{pct}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit dialog */}
      <Dialog open={!!editTech} onOpenChange={open => { if (!open) setEditTech(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-red-500" />
              {editTech?.techniqueId}: {editTech?.techniqueName}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Tactic</label>
              <div className="text-sm text-muted-foreground">{editTech?.tacticName}</div>
            </div>
            <div>
              <label className="text-sm font-medium">Coverage Status</label>
              <Select value={editForm.coverageStatus} onValueChange={v => setEditForm(p => ({ ...p, coverageStatus: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">
                    <span className="flex items-center gap-2"><XCircle className="h-4 w-4 text-zinc-500" /> No Coverage</span>
                  </SelectItem>
                  <SelectItem value="partial">
                    <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4 text-yellow-500" /> Partial Coverage</span>
                  </SelectItem>
                  <SelectItem value="full">
                    <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-green-500" /> Full Coverage</span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Detection Rule IDs</label>
              <Input value={editForm.detectionRuleIds} onChange={e => setEditForm(p => ({ ...p, detectionRuleIds: e.target.value }))} placeholder="e.g., DR-001, DR-042" />
            </div>
            <div>
              <label className="text-sm font-medium">Linked KQL Query IDs</label>
              <Input value={editForm.kqlQueryIds} onChange={e => setEditForm(p => ({ ...p, kqlQueryIds: e.target.value }))} placeholder="e.g., endpoint-rare-process-chains" />
            </div>
            <div>
              <label className="text-sm font-medium">Notes</label>
              <Textarea value={editForm.notes} onChange={e => setEditForm(p => ({ ...p, notes: e.target.value }))} rows={3} placeholder="Coverage notes, gaps, or improvement plans..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTech(null)}>Cancel</Button>
            <Button onClick={() => updateMut.mutate({
              tacticKey: editTech.tacticKey,
              techniqueId: editTech.techniqueId,
              coverageStatus: editForm.coverageStatus as any,
              detectionRuleIds: editForm.detectionRuleIds,
              kqlQueryIds: editForm.kqlQueryIds,
              notes: editForm.notes,
            })} disabled={updateMut.isPending}>
              {updateMut.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Save Coverage
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
