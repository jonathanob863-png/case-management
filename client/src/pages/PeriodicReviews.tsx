import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, BookOpen, Plus, Search, Sparkles, GitBranch, Clock, ChevronRight, ArrowLeft, Save, History } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-slate-500/20 text-slate-400 border-slate-500/30",
  in_review: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  approved: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  published: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
};

const TYPE_ICONS: Record<string, string> = {
  country: "🌍", subject: "👤", topic: "📋", incident: "⚠️",
};

const FREQ_LABELS: Record<string, string> = {
  weekly: "Weekly", monthly: "Monthly", quarterly: "Quarterly", ad_hoc: "Ad Hoc",
};

export default function PeriodicReviews() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [newReview, setNewReview] = useState({
    title: "", subject: "", reviewType: "country" as any, reviewFrequency: "monthly" as any, analyst: "",
  });

  const { data: reviews = [], isLoading, refetch } = trpc.periodicReviews.list.useQuery({
    search: search || undefined,
    reviewType: filterType !== "all" ? filterType : undefined,
    status: filterStatus !== "all" ? filterStatus : undefined,
  });

  const { data: selectedReview, isLoading: loadingDetail, refetch: refetchDetail } = trpc.periodicReviews.get.useQuery(
    { id: selectedId! },
    { enabled: !!selectedId }
  );

  const [localSections, setLocalSections] = useState<Record<string, string>>({});
  const [sectionsInitialised, setSectionsInitialised] = useState(false);

  // Sync local sections when review loads
  if (selectedReview && !sectionsInitialised) {
    try {
      const parsed = JSON.parse((selectedReview as any).sections_json ?? "{}");
      setLocalSections(parsed);
      setSectionsInitialised(true);
    } catch {}
  }

  const createMutation = trpc.periodicReviews.create.useMutation({
    onSuccess: (data) => {
      toast({ title: `Review created: ${data.reviewRef}` });
      setShowAddDialog(false);
      refetch();
    },
  });

  const updateMutation = trpc.periodicReviews.update.useMutation({
    onSuccess: () => { toast({ title: "Saved" }); refetchDetail(); },
  });

  const saveVersionMutation = trpc.periodicReviews.saveVersion.useMutation({
    onSuccess: (data) => {
      toast({ title: `Version ${data.newVersion} saved` });
      refetchDetail();
    },
  });

  const aiDraftMutation = trpc.periodicReviews.aiDraftSections.useMutation({
    onSuccess: (data) => {
      setLocalSections(data.sections);
      setSectionsInitialised(true);
      toast({ title: `AI drafted all sections (${data.razorEntriesUsed} RAZOR entries used)` });
    },
    onError: (e) => toast({ title: "AI draft failed", description: e.message, variant: "destructive" }),
  });

  const aiDeltaMutation = trpc.periodicReviews.aiDeltaAnalysis.useMutation({
    onSuccess: (data) => {
      toast({ title: data.hasPreviousVersion ? "Delta analysis complete" : "First review — no previous version to compare" });
      // Show delta in a toast or modal — for now show in a toast
      if (data.delta) {
        setDeltaResult(data.delta);
        setShowDeltaDialog(true);
      }
    },
    onError: (e) => toast({ title: "Delta analysis failed", description: e.message, variant: "destructive" }),
  });

  const [deltaResult, setDeltaResult] = useState("");
  const [showDeltaDialog, setShowDeltaDialog] = useState(false);

  const handleSave = () => {
    if (!selectedId) return;
    updateMutation.mutate({
      id: selectedId,
      sectionsJson: JSON.stringify(localSections),
    });
  };

  const handleSaveVersion = () => {
    if (!selectedId) return;
    // First save current content, then snapshot
    updateMutation.mutate({
      id: selectedId,
      sectionsJson: JSON.stringify(localSections),
    }, {
      onSuccess: () => {
        saveVersionMutation.mutate({ id: selectedId });
      },
    });
  };

  if (selectedId && selectedReview) {
    const review = selectedReview as any;
    const sections = Object.keys(localSections);

    return (
      <div className="min-h-screen bg-[#0a0f1a] text-white">
        {/* Header */}
        <div className="bg-slate-900 border-b border-slate-700/50 px-6 py-3 flex items-center justify-between sticky top-0 z-40">
          <div className="flex items-center gap-3">
            <button onClick={() => { setSelectedId(null); setSectionsInitialised(false); }} className="text-slate-400 hover:text-white flex items-center gap-1.5 text-sm">
              <ArrowLeft size={14} /> Back
            </button>
            <div className="w-px h-5 bg-slate-700" />
            <span className="text-lg">{TYPE_ICONS[review.review_type] ?? "📋"}</span>
            <div>
              <div className="font-bold text-white">{review.title}</div>
              <div className="text-xs text-slate-400">{review.review_ref} · {review.subject} · v{review.version_number}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" className="border-slate-600 text-slate-300 h-8"
              onClick={() => { setShowHistory(true); }}>
              <History size={13} className="mr-1" /> History
            </Button>
            <Button size="sm" variant="outline" className="border-slate-600 text-slate-300 h-8"
              onClick={() => aiDeltaMutation.mutate({ id: selectedId })}
              disabled={aiDeltaMutation.isPending}>
              {aiDeltaMutation.isPending ? <Loader2 size={13} className="animate-spin mr-1" /> : <GitBranch size={13} className="mr-1" />}
              Delta Analysis
            </Button>
            <Button size="sm" className="bg-purple-600 hover:bg-purple-700 h-8"
              onClick={() => aiDraftMutation.mutate({ id: selectedId })}
              disabled={aiDraftMutation.isPending}>
              {aiDraftMutation.isPending ? <Loader2 size={13} className="animate-spin mr-1" /> : <Sparkles size={13} className="mr-1" />}
              AI Draft
            </Button>
            <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 h-8" onClick={handleSave} disabled={updateMutation.isPending}>
              {updateMutation.isPending ? <Loader2 size={13} className="animate-spin mr-1" /> : <Save size={13} className="mr-1" />}
              Save
            </Button>
            <Button size="sm" className="bg-blue-600 hover:bg-blue-700 h-8" onClick={handleSaveVersion} disabled={saveVersionMutation.isPending}>
              <GitBranch size={13} className="mr-1" /> Save Version
            </Button>
          </div>
        </div>

        {/* Status bar */}
        <div className="bg-slate-800/50 border-b border-slate-700/30 px-6 py-2 flex items-center gap-4">
          <Select value={review.status} onValueChange={v => updateMutation.mutate({ id: selectedId, status: v as any })}>
            <SelectTrigger className="w-36 h-7 text-xs bg-slate-800 border-slate-600 text-white"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700">
              {["draft", "in_review", "approved", "published"].map(s => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={review.review_frequency} onValueChange={v => updateMutation.mutate({ id: selectedId, reviewFrequency: v })}>
            <SelectTrigger className="w-32 h-7 text-xs bg-slate-800 border-slate-600 text-white"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700">
              {["weekly", "monthly", "quarterly", "ad_hoc"].map(f => <SelectItem key={f} value={f}>{FREQ_LABELS[f]}</SelectItem>)}
            </SelectContent>
          </Select>
          <span className="text-xs text-slate-500">Last updated: {new Date(review.updated_at).toLocaleString()}</span>
        </div>

        {/* Sections */}
        <div className="p-6 max-w-4xl mx-auto space-y-4">
          {sections.map(sectionName => (
            <div key={sectionName} className="bg-slate-800/30 border border-slate-700/50 rounded-lg overflow-hidden">
              <div className="px-4 py-3 bg-slate-800/50 border-b border-slate-700/30">
                <span className="font-semibold text-white text-sm">{sectionName}</span>
              </div>
              <div className="p-4">
                <Textarea
                  value={localSections[sectionName] ?? ""}
                  onChange={e => setLocalSections(prev => ({ ...prev, [sectionName]: e.target.value }))}
                  placeholder={`Draft ${sectionName.toLowerCase()}...`}
                  className="bg-slate-900/50 border-slate-600 text-slate-200 placeholder:text-slate-600 min-h-[120px] resize-none"
                />
                <div className="text-xs text-slate-600 mt-1 text-right">
                  {(localSections[sectionName] ?? "").split(/\s+/).filter(Boolean).length} words
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Version History Dialog */}
        <Dialog open={showHistory} onOpenChange={setShowHistory}>
          <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-md">
            <DialogHeader><DialogTitle>Version History</DialogTitle></DialogHeader>
            <div className="space-y-2 mt-2">
              {(review.versions ?? []).length === 0 ? (
                <p className="text-sm text-slate-400">No saved versions yet. Use "Save Version" to create a snapshot.</p>
              ) : (review.versions ?? []).map((v: any) => (
                <div key={v.id} className="flex items-center justify-between py-2 border-b border-slate-700/30">
                  <div>
                    <div className="text-sm font-medium text-white">Version {v.version_number}</div>
                    <div className="text-xs text-slate-400">{new Date(v.created_at).toLocaleString()} · {v.analyst ?? "Unknown"}</div>
                    {v.change_summary && <div className="text-xs text-slate-500 italic mt-0.5">{v.change_summary}</div>}
                  </div>
                </div>
              ))}
            </div>
          </DialogContent>
        </Dialog>

        {/* Delta Analysis Dialog */}
        <Dialog open={showDeltaDialog} onOpenChange={setShowDeltaDialog}>
          <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader><DialogTitle className="flex items-center gap-2"><GitBranch size={16} /> Delta Analysis</DialogTitle></DialogHeader>
            <div className="mt-2 text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">{deltaResult}</div>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0f1a] text-white p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-500/20 rounded-lg border border-indigo-500/30">
            <BookOpen size={20} className="text-indigo-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Periodic Reviews</h1>
            <p className="text-sm text-slate-400">Recurring intelligence reviews with version history and AI delta analysis</p>
          </div>
        </div>
        <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700" onClick={() => setShowAddDialog(true)}>
          <Plus size={14} className="mr-1" /> New Review
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <div className="relative flex-1 max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search reviews..."
            className="pl-8 bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500 h-8 text-sm" />
        </div>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-40 h-8 text-sm bg-slate-800/50 border-slate-700 text-white"><SelectValue placeholder="Type" /></SelectTrigger>
          <SelectContent className="bg-slate-800 border-slate-700">
            <SelectItem value="all">All Types</SelectItem>
            {["country", "subject", "topic", "incident"].map(t => <SelectItem key={t} value={t}>{TYPE_ICONS[t]} {t.charAt(0).toUpperCase() + t.slice(1)}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-36 h-8 text-sm bg-slate-800/50 border-slate-700 text-white"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent className="bg-slate-800 border-slate-700">
            <SelectItem value="all">All Statuses</SelectItem>
            {["draft", "in_review", "approved", "published"].map(s => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20"><Loader2 className="animate-spin text-indigo-400" /></div>
      ) : (
        <div className="space-y-2">
          {(reviews as any[]).length === 0 ? (
            <div className="text-center py-16 text-slate-500">
              <BookOpen size={40} className="mx-auto mb-3 opacity-30" />
              <p>No periodic reviews yet. Create the first one.</p>
            </div>
          ) : (reviews as any[]).map((r: any) => (
            <div key={r.id} className="bg-slate-800/30 border border-slate-700/50 rounded-lg p-4 flex items-center justify-between hover:border-indigo-500/30 transition-colors cursor-pointer"
              onClick={() => { setSelectedId(r.id); setSectionsInitialised(false); }}>
              <div className="flex items-center gap-3">
                <span className="text-xl">{TYPE_ICONS[r.review_type] ?? "📋"}</span>
                <div>
                  <div className="font-medium text-white">{r.title}</div>
                  <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-400">
                    <span className="font-mono text-indigo-400">{r.review_ref}</span>
                    <span>·</span>
                    <span>{r.subject}</span>
                    <span>·</span>
                    <span className="flex items-center gap-1"><Clock size={10} /> {FREQ_LABELS[r.review_frequency] ?? r.review_frequency}</span>
                    <span>·</span>
                    <span>v{r.version_number}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge className={`text-xs border ${STATUS_COLORS[r.status] ?? ""}`}>{r.status.replace("_", " ")}</Badge>
                <ChevronRight size={16} className="text-slate-500" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-md">
          <DialogHeader><DialogTitle>New Periodic Review</DialogTitle></DialogHeader>
          <div className="space-y-3 mt-2">
            <Input placeholder="Review Title *" value={newReview.title}
              onChange={e => setNewReview(p => ({ ...p, title: e.target.value }))}
              className="bg-slate-800 border-slate-600 text-white" />
            <Input placeholder="Subject (country, person, topic) *" value={newReview.subject}
              onChange={e => setNewReview(p => ({ ...p, subject: e.target.value }))}
              className="bg-slate-800 border-slate-600 text-white" />
            <Select value={newReview.reviewType} onValueChange={v => setNewReview(p => ({ ...p, reviewType: v as any }))}>
              <SelectTrigger className="bg-slate-800 border-slate-600 text-white"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700">
                {[["country", "🌍 Country Threat Review"], ["subject", "👤 Subject / Entity Review"], ["topic", "📋 Topic Intelligence Review"], ["incident", "⚠️ Incident Pattern Review"]].map(([v, l]) => (
                  <SelectItem key={v} value={v}>{l}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={newReview.reviewFrequency} onValueChange={v => setNewReview(p => ({ ...p, reviewFrequency: v as any }))}>
              <SelectTrigger className="bg-slate-800 border-slate-600 text-white"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700">
                {["weekly", "monthly", "quarterly", "ad_hoc"].map(f => <SelectItem key={f} value={f}>{FREQ_LABELS[f]}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input placeholder="Analyst" value={newReview.analyst}
              onChange={e => setNewReview(p => ({ ...p, analyst: e.target.value }))}
              className="bg-slate-800 border-slate-600 text-white" />
            <Button className="w-full bg-indigo-600 hover:bg-indigo-700"
              onClick={() => createMutation.mutate(newReview)}
              disabled={!newReview.title || !newReview.subject || createMutation.isPending}>
              {createMutation.isPending ? <Loader2 size={14} className="animate-spin mr-1" /> : null}
              Create Review
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
