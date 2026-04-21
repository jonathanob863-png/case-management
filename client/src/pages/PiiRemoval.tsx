import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Trash2, Plus, Search, ExternalLink, CheckCircle, Clock,
  AlertCircle, RefreshCw, Loader2, ChevronDown, ChevronUp,
  User, Globe, Shield, Eye
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const ITEM_STATUS_COLOR: Record<string, string> = {
  pending: "bg-yellow-900/20 text-yellow-400 border-yellow-900",
  requested: "bg-blue-900/20 text-primary border-blue-900",
  removed: "bg-green-900/20 text-green-400 border-green-900",
  unremovable: "bg-red-900/20 text-red-400 border-red-900",
  not_applicable: "bg-background/20 text-muted-foreground border-border",
};

type ItemStatus = "pending" | "requested" | "removed" | "unremovable" | "not_applicable";

function AnalysisDetail({ analysisId, onClose }: { analysisId: number; onClose: () => void }) {
  const { data, isLoading, refetch } = trpc.piiRemoval.get.useQuery({ id: analysisId });
  const updateMut = trpc.piiRemoval.updateItem.useMutation({
    onSuccess: () => { toast.success("Status updated"); refetch(); },
  });

  if (isLoading) return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <Loader2 size={24} className="animate-spin text-muted-foreground" />
    </div>
  );

  const analysis = data as any;
  const items = analysis?.items ?? [];

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-background border border-border rounded-xl w-full max-w-3xl max-h-[80vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div>
            <h2 className="text-base font-semibold text-foreground">{analysis?.subject_name}</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{items.length} items identified · Created {new Date(analysis?.created_at).toLocaleDateString()}</p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground text-lg leading-none">×</button>
        </div>
        <div className="overflow-y-auto flex-1 p-5 space-y-2">
          {items.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Shield size={32} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm">No items found in this analysis</p>
            </div>
          ) : items.map((item: any) => (
            <div key={item.id} className="border border-border rounded-lg p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-semibold text-foreground">{item.platform}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-900/20 text-primary border border-blue-900 capitalize">{item.pii_type}</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border capitalize ${ITEM_STATUS_COLOR[item.removal_status] ?? "bg-background/20 text-muted-foreground border-border"}`}>
                      {item.removal_status?.replace("_", " ")}
                    </span>
                  </div>
                  {item.data_found && <p className="text-xs text-muted-foreground mb-1">{item.data_found}</p>}
                  {item.opt_out_url && (
                    <a href={item.opt_out_url} target="_blank" rel="noopener noreferrer"
                      className="text-xs text-primary hover:text-primary flex items-center gap-1 w-fit">
                      Opt-Out Link <ExternalLink size={10} />
                    </a>
                  )}
                </div>
                <select
                  value={item.removal_status}
                  onChange={e => updateMut.mutate({ itemId: item.id, status: e.target.value as ItemStatus })}
                  className="text-xs rounded-md bg-card border border-border text-foreground px-2 py-1 outline-none shrink-0"
                >
                  <option value="pending">Pending</option>
                  <option value="requested">Requested</option>
                  <option value="removed">Removed</option>
                  <option value="unremovable">Unremovable</option>
                  <option value="not_applicable">N/A</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function PlatformOptOuts() {
  const { data: platforms = [] } = trpc.piiRemoval.getPlatformOptOuts.useQuery(undefined, { staleTime: STALE_STANDARD });
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <div>
      <h2 className="text-base font-semibold text-foreground mb-3 flex items-center gap-2">
        <Globe size={16} className="text-primary" />
        Platform Opt-Out Directory
      </h2>
      <div className="space-y-2">
        {(platforms as any[]).map((p: any) => (
          <div key={p.platform} className="border border-border rounded-lg overflow-hidden">
            <button
              onClick={() => setExpanded(expanded === p.platform ? null : p.platform)}
              className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-card transition-colors"
            >
              <span className="text-sm font-medium text-foreground">{p.platform}</span>
              <div className="flex items-center gap-2">
                <a href={p.url} target="_blank" rel="noopener noreferrer"
                  onClick={e => e.stopPropagation()}
                  className="text-xs text-primary hover:text-primary flex items-center gap-1">
                  Opt-Out <ExternalLink size={10} />
                </a>
                {expanded === p.platform ? <ChevronUp size={14} className="text-muted-foreground" /> : <ChevronDown size={14} className="text-muted-foreground" />}
              </div>
            </button>
            {expanded === p.platform && (
              <div className="px-4 pb-3 text-xs text-muted-foreground border-t border-border pt-2">
                {p.instructions}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PiiRemoval() {
  const { data: analyses = [], isLoading, refetch } = trpc.piiRemoval.list.useQuery(undefined, { staleTime: STALE_STANDARD });
  const createMut = trpc.piiRemoval.create.useMutation({
    onSuccess: () => { toast.success("PII analysis created — AI is scanning for data exposure"); refetch(); setShowCreate(false); resetForm(); },
    onError: (e) => toast.error(e.message),
  });

  const [showCreate, setShowCreate] = useState(false);
  const [activeTab, setActiveTab] = useState<"analyses" | "platforms">("analyses");
  const [search, setSearch] = useState("");
  const [viewingId, setViewingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    subjectName: "", subjectEmail: "", subjectPhone: "", subjectAddress: "", subjectEmployer: "", subjectDob: "",
  });

  function resetForm() {
    setForm({ subjectName: "", subjectEmail: "", subjectPhone: "", subjectAddress: "", subjectEmployer: "", subjectDob: "" });
  }

  const filtered = (analyses as any[]).filter((r: any) =>
    !search || r.subject_name?.toLowerCase().includes(search.toLowerCase())
  );

  const stats = {
    total: (analyses as any[]).length,
    pending: (analyses as any[]).filter((r: any) => (r.pending_items ?? 0) > 0).length,
    completed: (analyses as any[]).filter((r: any) => (r.pending_items ?? 0) === 0 && (r.total_items ?? 0) > 0).length,
    items: (analyses as any[]).reduce((sum: number, r: any) => sum + (r.total_items ?? 0), 0),
  };

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-6">
      {viewingId && <AnalysisDetail analysisId={viewingId} onClose={() => setViewingId(null)} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Trash2 size={20} className="text-red-400" />
            PII Removal
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">AI-powered personal data exposure analysis and removal tracking</p>
        </div>
        <Button size="sm" onClick={() => setShowCreate(v => !v)} className="gap-1.5">
          <Plus size={14} /> New Analysis
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Total Analyses", value: stats.total, color: "text-foreground" },
          { label: "With Pending Items", value: stats.pending, color: "text-yellow-400" },
          { label: "Fully Cleared", value: stats.completed, color: "text-green-400" },
          { label: "Total Items", value: stats.items, color: "text-primary" },
        ].map(s => (
          <div key={s.label} className="bg-card border border-border rounded-lg p-3 text-center">
            <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Create form */}
      {showCreate && (
        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Shield size={14} className="text-primary" />
            New PII Exposure Analysis
          </h3>
          <p className="text-xs text-muted-foreground">The AI will scan for likely data exposure across known data brokers and platforms based on the information provided.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Subject Name *</label>
              <Input value={form.subjectName} onChange={e => setForm(f => ({ ...f, subjectName: e.target.value }))}
                placeholder="Full name" className="bg-background border-border text-foreground h-9 text-sm" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Email</label>
              <Input value={form.subjectEmail} onChange={e => setForm(f => ({ ...f, subjectEmail: e.target.value }))}
                placeholder="email@example.com" className="bg-background border-border text-foreground h-9 text-sm" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Phone</label>
              <Input value={form.subjectPhone} onChange={e => setForm(f => ({ ...f, subjectPhone: e.target.value }))}
                placeholder="+44 7700 000000" className="bg-background border-border text-foreground h-9 text-sm" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Employer</label>
              <Input value={form.subjectEmployer} onChange={e => setForm(f => ({ ...f, subjectEmployer: e.target.value }))}
                placeholder="Company name" className="bg-background border-border text-foreground h-9 text-sm" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Address</label>
              <Input value={form.subjectAddress} onChange={e => setForm(f => ({ ...f, subjectAddress: e.target.value }))}
                placeholder="City, Country" className="bg-background border-border text-foreground h-9 text-sm" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Date of Birth</label>
              <Input type="date" value={form.subjectDob} onChange={e => setForm(f => ({ ...f, subjectDob: e.target.value }))}
                className="bg-background border-border text-foreground h-9 text-sm" />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button size="sm" variant="outline" onClick={() => { setShowCreate(false); resetForm(); }}>Cancel</Button>
            <Button size="sm" disabled={!form.subjectName || createMut.isPending}
              onClick={() => createMut.mutate({
                subjectName: form.subjectName,
                subjectEmail: form.subjectEmail || undefined,
                subjectPhone: form.subjectPhone || undefined,
                subjectAddress: form.subjectAddress || undefined,
                subjectEmployer: form.subjectEmployer || undefined,
                subjectDob: form.subjectDob || undefined,
              })}>
              {createMut.isPending ? <Loader2 size={14} className="animate-spin mr-1" /> : <Shield size={14} className="mr-1" />}
              Run AI Analysis
            </Button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border">
        {(["analyses", "platforms"] as const).map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium capitalize transition-colors border-b-2 -mb-px ${
              activeTab === tab ? "border-blue-500 text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}>
            {tab === "analyses" ? "Exposure Analyses" : "Platform Directory"}
          </button>
        ))}
      </div>

      {activeTab === "analyses" && (
        <div className="space-y-3">
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search by subject name..."
              className="w-full h-9 pl-9 pr-4 rounded-lg bg-card border border-border text-foreground text-sm placeholder-gray-600 focus:outline-none focus:border-blue-500" />
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 size={20} className="animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Trash2 size={36} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm font-medium text-muted-foreground">No analyses yet</p>
              <p className="text-xs mt-1">Create a new analysis to scan for PII exposure across data brokers and platforms.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map((analysis: any) => {
                const removedItems = analysis.removed_items ?? 0;
                const totalItems = analysis.total_items ?? 0;
                const pendingItems = analysis.pending_items ?? 0;
                const pct = totalItems > 0 ? Math.round((removedItems / totalItems) * 100) : 0;
                return (
                  <div key={analysis.id} className="border border-border rounded-lg p-4 hover:bg-card transition-colors cursor-pointer"
                    onClick={() => setViewingId(analysis.id)}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <User size={13} className="text-muted-foreground" />
                          <span className="text-sm font-semibold text-foreground">{analysis.subject_name}</span>
                          {pendingItems > 0 && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-yellow-900/20 text-yellow-400 border border-yellow-900">
                              {pendingItems} pending
                            </span>
                          )}
                          {pendingItems === 0 && totalItems > 0 && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-green-900/20 text-green-400 border border-green-900">
                              Cleared
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          <span>{totalItems} items identified</span>
                          <span>{removedItems} removed</span>
                          <span>Created {new Date(analysis.created_at).toLocaleDateString()}</span>
                        </div>
                        {totalItems > 0 && (
                          <div className="mt-2 h-1.5 bg-[#21262d] rounded-full overflow-hidden w-48">
                            <div className="h-full bg-green-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                          </div>
                        )}
                      </div>
                      <Eye size={14} className="text-muted-foreground shrink-0" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === "platforms" && <PlatformOptOuts />}
    </div>
  );
}
