import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  BookOpen, Search, Plus, ExternalLink, Trash2, Bot, Loader2,
  Pencil, Copy, Tag, Download, History, X, FileText, Clock, User,
  Recycle, RotateCcw, CheckCircle2, SendHorizonal, ShieldCheck, AlertCircle,
  CalendarClock, TriangleAlert
} from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Streamdown } from "streamdown";

const CATEGORIES = ["Monitoring","Investigation","Onboarding","Case Management","Reporting","Tools","Compliance","General"];

// ── Open SOP in new tab ──────────────────────────────────────────────────────
function openSopInNewTab(sop: { title: string; content?: string | null; version?: string | null; owner?: string | null; category?: string | null }) {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${sop.title}</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; max-width: 860px; margin: 40px auto; padding: 0 24px; color: #1a1a2e; background: #fff; }
  h1 { font-size: 1.6rem; font-weight: 700; margin-bottom: 4px; color: #0d1b2a; }
  .meta { font-size: 0.8rem; color: #6b7280; margin-bottom: 24px; display: flex; gap: 16px; flex-wrap: wrap; }
  .meta span { display: flex; align-items: center; gap: 4px; }
  .badge { background: #e0e7ff; color: #3730a3; padding: 2px 10px; border-radius: 99px; font-size: 0.75rem; font-weight: 600; }
  .content { line-height: 1.75; font-size: 0.95rem; white-space: pre-wrap; color: #374151; }
  .divider { border: none; border-top: 1px solid #e5e7eb; margin: 20px 0; }
  @media print { body { margin: 20px; } }
</style>
</head>
<body>
<h1>${sop.title}</h1>
<div class="meta">
  ${sop.category ? `<span><span class="badge">${sop.category}</span></span>` : ""}
  ${sop.version ? `<span>Version: <strong>${sop.version}</strong></span>` : ""}
  ${sop.owner ? `<span>Owner: <strong>${sop.owner}</strong></span>` : ""}
</div>
<hr class="divider" />
<div class="content">${(sop.content ?? "No content available.").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</div>
</body>
</html>`;
  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank");
}

// ── Download SOP as HTML (printable PDF) ────────────────────────────────────
function downloadSop(sop: { title: string; content?: string | null; version?: string | null; owner?: string | null; category?: string | null }) {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${sop.title}</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; max-width: 860px; margin: 40px auto; padding: 0 24px; color: #1a1a2e; }
  h1 { font-size: 1.6rem; font-weight: 700; margin-bottom: 4px; }
  .meta { font-size: 0.8rem; color: #6b7280; margin-bottom: 24px; }
  .content { line-height: 1.75; font-size: 0.95rem; white-space: pre-wrap; }
  @media print { body { margin: 20px; } }
</style>
</head>
<body>
<h1>${sop.title}</h1>
<div class="meta">
  ${sop.category ? `Category: ${sop.category} &nbsp;|&nbsp; ` : ""}
  ${sop.version ? `Version: ${sop.version} &nbsp;|&nbsp; ` : ""}
  ${sop.owner ? `Owner: ${sop.owner}` : ""}
</div>
<hr />
<div class="content">${(sop.content ?? "No content available.").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</div>
</body>
</html>`;
  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${sop.title.replace(/[^a-z0-9]/gi, "_")}.html`;
  a.click();
  URL.revokeObjectURL(url);
  toast.success("Downloaded — open in browser and use Print → Save as PDF");
}

// ── Version History Panel ────────────────────────────────────────────────────
function VersionHistoryPanel({ sopId, onClose }: { sopId: number; onClose: () => void }) {
  const { data: versions, isLoading } = trpc.sop.getVersionHistory.useQuery({ sopId });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end"
      style={{ background: "rgba(0,0,0,0.5)" }}
      onClick={onClose}
    >
      <div
        className="h-full w-full max-w-md overflow-y-auto"
        style={{ background: "var(--background)", borderLeft: "1px solid rgba(255,255,255,0.1)" }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 sticky top-0" style={{ background: "var(--background)", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          <div className="flex items-center gap-2">
            <History className="w-4 h-4" style={{ color: "#60a5fa" }} />
            <span className="font-semibold text-sm" style={{ color: "var(--foreground)" }}>Version History</span>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-3">
          {isLoading && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          )}
          {!isLoading && (!versions || versions.length === 0) && (
            <div className="text-center py-8">
              <History className="w-8 h-8 mx-auto mb-2 opacity-30" style={{ color: "#60a5fa" }} />
              <p className="text-sm" style={{ color: "#475569" }}>No version history yet. Edits will be tracked here.</p>
            </div>
          )}
          {(versions ?? []).map((v, i) => (
            <div
              key={v.id}
              className="rounded-xl p-4 space-y-2"
              style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {v.version && (
                    <Badge className="text-xs" style={{ background: "rgba(37,99,235,0.15)", border: "1px solid rgba(37,99,235,0.3)", color: "#60a5fa" }}>
                      {v.version}
                    </Badge>
                  )}
                  <span className="text-xs font-semibold" style={{ color: "var(--foreground)" }}>
                    {i === 0 ? "Previous version" : `Version ${(versions ?? []).length - i}`}
                  </span>
                </div>
                <span className="text-xs" style={{ color: "#475569" }}>
                  {new Date(v.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
              {v.edited_by_name && (
                <div className="flex items-center gap-1.5 text-xs" style={{ color: "var(--muted-foreground)" }}>
                  <User className="w-3 h-3" />
                  {v.edited_by_name}
                </div>
              )}
              {v.change_note && (
                <div className="text-xs rounded-lg px-3 py-2" style={{ background: "rgba(255,255,255,0.04)", color: "var(--muted-foreground)" }}>
                  {v.change_note}
                </div>
              )}
              {v.content && (
                <details className="text-xs" style={{ color: "#475569" }}>
                  <summary className="cursor-pointer hover:text-foreground select-none">View content snapshot</summary>
                  <div className="mt-2 rounded p-2 whitespace-pre-wrap" style={{ background: "rgba(0,0,0,0.2)", maxHeight: 200, overflowY: "auto" }}>
                    {v.content}
                  </div>
                </details>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Main SopBot component ────────────────────────────────────────────────────
export default function SopBot() {
  // Pre-populate search from URL query param (e.g. ?search=Case+Management)
  const initialSearch = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("search") ?? "" : "";
  const [search, setSearch] = useState(initialSearch);
  const [category, setCategory] = useState("all");
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiAnswer, setAiAnswer] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editSop, setEditSop] = useState<{id:number;title:string;category:string;content:string;tags:string;driveUrl:string;version:string;owner:string;changeNote:string;expiresAt:string}|null>(null);
  const [tagFilter, setTagFilter] = useState("");
  const [historyForSopId, setHistoryForSopId] = useState<number | null>(null);
  const [form, setForm] = useState({ title: "", category: "", content: "", tags: "", driveUrl: "", version: "", owner: "" });

  const { data: sops, refetch } = trpc.sop.list.useQuery({ search: search || undefined, category: category === "all" ? undefined : category });
  const createMut = trpc.sop.create.useMutation({ onSuccess: () => { refetch(); setAddOpen(false); setForm({ title: "", category: "", content: "", tags: "", driveUrl: "", version: "", owner: "" }); toast.success("SOP added"); } });
  const deleteMut = trpc.sop.delete.useMutation({ onSuccess: () => { refetch(); toast.success("SOP removed"); } });
  const updateMut = trpc.sop.update.useMutation({ onSuccess: () => { refetch(); setEditOpen(false); setEditSop(null); toast.success("SOP updated — version saved to history"); } });
  const askMut = trpc.sop.askAI.useMutation({ onSuccess: (data) => setAiAnswer(String(data.answer)) });
  const resolveQueryMut = trpc.sop.aiResolveQuery.useMutation();
  const gapMut = trpc.sop.aiAnalyseGaps.useMutation();
  const [resolveQuery, setResolveQuery] = useState("");
  const [resolveResult, setResolveResult] = useState<any>(null);
  const [resolveLoading, setResolveLoading] = useState(false);
  const [gapResult, setGapResult] = useState<any>(null);
  const [gapLoading, setGapLoading] = useState(false);
  const [showAdvancedAI, setShowAdvancedAI] = useState(false);
  const [showRecycleBin, setShowRecycleBin] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const utils = trpc.useUtils();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const submitForReviewMut = trpc.sop.submitForReview.useMutation({
    onSuccess: () => { refetch(); toast.success("SOP submitted for review — reviewer will be notified"); },
    onError: (e) => toast.error(e.message),
  });
  const approveSopMut = trpc.sop.approve.useMutation({
    onSuccess: () => { refetch(); toast.success("SOP approved ✓"); },
    onError: (e) => toast.error(e.message),
  });
  const rejectSopMut = trpc.sop.reject.useMutation({
    onSuccess: () => { refetch(); toast.success("SOP sent back to draft"); },
    onError: (e) => toast.error(e.message),
  });
  const { data: deletedSops = [] } = trpc.sop.listDeleted.useQuery(undefined, { enabled: showRecycleBin });
  const restoreSopMut = trpc.sop.restore.useMutation({
    onSuccess: () => { toast.success('SOP restored'); utils.sop.listDeleted.invalidate(); refetch(); },
  });

  // ── Expiry ───────────────────────────────────────────────────────────────────────
  const [showExpiring, setShowExpiring] = useState(false);
  const { data: expiringSops, refetch: refetchExpiring } = trpc.sop.getExpiring.useQuery(
    { days: 30 },
    { enabled: showExpiring }
  );
  const setExpiryMut = trpc.sop.setExpiry.useMutation({
    onSuccess: () => { refetch(); refetchExpiring(); toast.success('Expiry date updated'); },
    onError: (e) => toast.error(e.message),
  });
  const sendDigestMut = trpc.sop.sendExpiryDigest.useMutation({
    onSuccess: (data) => {
      if (data.count > 0) toast.success(`Digest sent — ${data.count} expiring SOP${data.count !== 1 ? 's' : ''} included`);
      else toast.info('No SOPs expiring within 30 days — digest skipped');
    },
    onError: (e) => toast.error(e.message),
  });

  // Helper: days until expiry
  const daysUntil = (ts: number) => Math.ceil((ts - Date.now()) / 86400000);
  // Helper: is a SOP expiring within 30 days?
  const isExpiringSoon = (sop: any) => sop.expiresAt && daysUntil(sop.expiresAt) <= 30 && daysUntil(sop.expiresAt) >= 0;

  const handleResolve = async () => {
    setResolveLoading(true);
    try {
      const res = await resolveQueryMut.mutateAsync({ question: resolveQuery });
      setResolveResult(res);
      toast.success("Multi-step resolution complete");
    } catch { toast.error("Resolution failed"); }
    finally { setResolveLoading(false); }
  };

  const handleGapAnalysis = async () => {
    setGapLoading(true);
    try {
      const res = await gapMut.mutateAsync();
      setGapResult(res);
      toast.success("Gap analysis complete");
    } catch { toast.error("Gap analysis failed"); }
    finally { setGapLoading(false); }
  };

  const filteredSops = (tagFilter ? sops?.filter(s => s.tags?.split(",").map(t => t.trim()).includes(tagFilter)) : sops)
    ?.filter(s => statusFilter === "all" || (s as any).approvalStatus === statusFilter || (!((s as any).approvalStatus) && statusFilter === "draft"));
  const allTags: string[] = Array.from(new Set((sops ?? []).flatMap(s => s.tags ? s.tags.split(",").map(t => t.trim()).filter(Boolean) : [])));

  const handleAsk = () => {
    if (!aiQuestion.trim()) return;
    const context = sops?.slice(0, 5).map(s => `${s.title}: ${s.content ?? ""}`).join("\n\n") ?? "";
    askMut.mutate({ question: aiQuestion, context });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(30,144,255,0.15)", border: "1px solid rgba(30,144,255,0.3)" }}>
            <BookOpen className="w-5 h-5" style={{ color: "var(--primary)" }} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">SOP & Working Instructions</h1>
            <p className="text-xs text-muted-foreground">Search, query, and manage standard operating procedures</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className={`h-8 text-xs ${showExpiring ? 'border-amber-500 text-amber-400 bg-amber-500/10' : ''}`}
            onClick={() => setShowExpiring(v => !v)}
          >
            <CalendarClock size={13} className="mr-1.5" />
            Expiring Soon
            {expiringSops && expiringSops.length > 0 && (
              <span className="ml-1.5 text-xs font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(245,158,11,0.25)", color: "#f59e0b" }}>{expiringSops.length}</span>
            )}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className={`h-8 text-xs ${showRecycleBin ? 'border-orange-500 text-orange-400 bg-orange-500/10' : ''}`}
            onClick={() => setShowRecycleBin(v => !v)}
          >
            <Recycle size={13} className="mr-1.5" /> Recycle Bin
          </Button>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button size="sm" style={{ background: "linear-gradient(135deg,#1e90ff,#9c5fff)", border: "none" }}>
              <Plus className="w-4 h-4 mr-1" /> Add SOP
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Add SOP / Working Instruction</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Title *" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
                <SelectTrigger><SelectValue placeholder="Category" /></SelectTrigger>
                <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
              <Textarea placeholder="Content / description" rows={6} value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))} />
              <Input placeholder="Tags (comma separated)" value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} />
              <Input placeholder="Google Drive URL (optional)" value={form.driveUrl} onChange={e => setForm(f => ({ ...f, driveUrl: e.target.value }))} />
              <div className="flex gap-2">
                <Input placeholder="Version (e.g. v1.0)" value={form.version} onChange={e => setForm(f => ({ ...f, version: e.target.value }))} />
                <Input placeholder="Owner" value={form.owner} onChange={e => setForm(f => ({ ...f, owner: e.target.value }))} />
              </div>
              <Button className="w-full" disabled={!form.title || createMut.isPending} onClick={() => createMut.mutate(form)}>
                {createMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save SOP"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {/* AI Ask */}
      <div className="rounded-xl p-4 space-y-3" style={{ background: "rgba(156,95,255,0.08)", border: "1px solid rgba(156,95,255,0.2)" }}>
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4" style={{ color: "#9c5fff" }} />
          <span className="text-sm font-semibold" style={{ color: "#9c5fff" }}>Ask SOP BOT</span>
        </div>
        <div className="flex gap-2">
          <Input placeholder="Ask a question about team procedures..." value={aiQuestion} onChange={e => setAiQuestion(e.target.value)} onKeyDown={e => e.key === "Enter" && handleAsk()} className="flex-1" />
          <Button onClick={handleAsk} disabled={askMut.isPending || !aiQuestion.trim()} style={{ background: "rgba(156,95,255,0.2)", border: "1px solid rgba(156,95,255,0.3)", color: "#9c5fff" }}>
            {askMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
          </Button>
        </div>
        {aiAnswer && (
          <div className="rounded-lg p-3 text-sm" style={{ background: "rgba(0,0,0,0.2)", border: "1px solid rgba(255,255,255,0.06)" }}>
            <Streamdown>{aiAnswer}</Streamdown>
          </div>
        )}
      </div>

      {/* Advanced AI */}
      <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(30,144,255,0.2)" }}>
        <button
          className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold"
          style={{ background: "rgba(30,144,255,0.08)", color: "var(--primary)" }}
          onClick={() => setShowAdvancedAI(a => !a)}
        >
          <span>Advanced AI — Multi-Step Resolver & Gap Analyser</span>
          <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{showAdvancedAI ? "Hide" : "Show"}</span>
        </button>
        {showAdvancedAI && (
          <div className="p-4 space-y-4" style={{ background: "rgba(0,0,0,0.15)" }}>
            <div>
              <div className="text-xs font-semibold text-primary mb-2">Multi-Step SOP Resolver</div>
              <p className="text-xs text-muted-foreground mb-3">Describe a complex operational scenario and the AI will search your SOP library, cross-reference procedures, and produce a step-by-step resolution plan.</p>
              <div className="flex gap-2">
                <input value={resolveQuery} onChange={e => setResolveQuery(e.target.value)} placeholder="e.g. Suspicious login from foreign IP on executive account during off-hours" style={{ flex: 1, background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "8px 12px", color: "var(--foreground)", fontSize: 13 }} />
                <button onClick={handleResolve} disabled={resolveLoading} style={{ background: "rgba(30,144,255,0.2)", border: "1px solid rgba(30,144,255,0.3)", borderRadius: 8, padding: "8px 16px", color: "var(--primary)", fontWeight: 600, fontSize: 13, cursor: resolveLoading ? "not-allowed" : "pointer", opacity: resolveLoading ? 0.6 : 1 }}>
                  {resolveLoading ? "Resolving..." : "Resolve"}
                </button>
              </div>
              {resolveResult && (
                <div className="mt-3 rounded-lg p-3 text-sm space-y-2" style={{ background: "rgba(0,0,0,0.25)", border: "1px solid rgba(30,144,255,0.15)" }}>
                  {resolveResult.referencedSops?.length > 0 && (
                    <div>
                      <div className="text-xs font-semibold text-primary mb-1">SOPs Referenced ({resolveResult.referencedSops.length}):</div>
                      <div className="flex flex-wrap gap-1">
                        {resolveResult.referencedSops.map((s: {id:number;title:string;category:string|null}, i: number) => (
                          <span key={i} className="text-xs px-2 py-0.5 rounded" style={{ background: "rgba(30,144,255,0.15)", color: "#58a6ff" }}>{s.title}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-semibold text-primary mb-1">Resolution Plan:</div>
                    <div className="text-xs text-muted-foreground whitespace-pre-wrap">{resolveResult.answer}</div>
                  </div>
                </div>
              )}
            </div>
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: 16 }}>
              <div className="text-xs font-semibold text-purple-400 mb-2">SOP Library Gap Analyser</div>
              <p className="text-xs text-muted-foreground mb-3">Scan your entire SOP library to identify coverage gaps, outdated procedures, and recommended new SOPs.</p>
              <button onClick={handleGapAnalysis} disabled={gapLoading} style={{ background: "rgba(88,28,135,0.3)", border: "1px solid rgba(88,28,135,0.5)", borderRadius: 8, padding: "8px 16px", color: "#c084fc", fontWeight: 600, fontSize: 13, cursor: gapLoading ? "not-allowed" : "pointer", opacity: gapLoading ? 0.6 : 1 }}>
                {gapLoading ? "Analysing..." : "Analyse Gaps"}
              </button>
              {gapResult && (
                <div className="mt-3 rounded-lg p-3 text-sm" style={{ background: "rgba(0,0,0,0.25)", border: "1px solid rgba(88,28,135,0.15)" }}>
                  <div className="text-xs text-muted-foreground mb-2">Analysed {gapResult.sopCount} SOPs</div>
                  <div className="text-xs text-muted-foreground whitespace-pre-wrap">{gapResult.analysis}</div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Search & filter */}
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search SOPs..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All categories" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {allTags.length > 0 && (
        <div className="flex gap-1.5 flex-wrap items-center">
          <Tag className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          {tagFilter && <button onClick={() => setTagFilter("")} className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground hover:text-foreground">✕ Clear</button>}
          {allTags.map(tag => (
            <button key={tag} onClick={() => setTagFilter(tf => tf === tag ? "" : tag)} className="text-xs px-2 py-0.5 rounded-full transition-colors" style={{ background: tagFilter === tag ? "rgba(30,144,255,0.25)" : "rgba(30,144,255,0.08)", color: "var(--primary)", border: `1px solid ${tagFilter === tag ? "rgba(30,144,255,0.5)" : "transparent"}` }}>{tag}</button>
          ))}
        </div>
      )}

      {/* Status filter bar */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs text-muted-foreground">Status:</span>
        {["all","draft","in_review","approved"].map(s => (
          <button key={s} onClick={() => setStatusFilter(s)} className="text-xs px-3 py-1 rounded-full transition-colors" style={{ background: statusFilter === s ? "rgba(30,144,255,0.25)" : "rgba(30,144,255,0.06)", color: statusFilter === s ? "#60a5fa" : "#64748b", border: `1px solid ${statusFilter === s ? "rgba(30,144,255,0.4)" : "transparent"}` }}>
            {s === "all" ? "All" : s === "draft" ? "Draft" : s === "in_review" ? "In Review" : "Approved"}
          </button>
        ))}
      </div>

      {/* SOP list */}
      {!sops ? (
        <div className="flex items-center justify-center h-32"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
      ) : sops.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No SOPs found. Add your first SOP to get started.</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {(filteredSops ?? []).map(sop => (
            <div key={sop.id} className="rounded-xl p-4 flex items-start justify-between gap-4" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="flex-1 min-w-0">
                {/* Clickable title opens in new tab */}
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <button
                    onClick={() => openSopInNewTab(sop)}
                    className="font-semibold text-sm hover:underline text-left"
                    style={{ color: "#60a5fa" }}
                    title="Open in new tab"
                  >
                    {sop.title}
                  </button>
                  {sop.category && <Badge variant="outline" className="text-xs">{sop.category}</Badge>}
                  {sop.version && <Badge variant="secondary" className="text-xs">{sop.version}</Badge>}
                  {sop.owner && <span className="text-xs text-muted-foreground">{sop.owner}</span>}
                  {sop.updatedAt && <span className="text-xs text-muted-foreground">Updated {new Date(sop.updatedAt).toLocaleDateString()}</span>}
                  {/* Expiry warning badge */}
                  {isExpiringSoon(sop) && (
                    <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(245,158,11,0.12)", color: "#f59e0b", border: "1px solid rgba(245,158,11,0.3)" }}>
                      <TriangleAlert className="w-3 h-3" />
                      Expires in {daysUntil((sop as any).expiresAt)}d
                    </span>
                  )}
                  {/* Approval status badge */}
                  {(sop as any).approvalStatus === "approved" ? (
                    <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(74,222,128,0.12)", color: "#4ade80", border: "1px solid rgba(74,222,128,0.25)" }}><CheckCircle2 className="w-3 h-3" /> Approved</span>
                  ) : (sop as any).approvalStatus === "in_review" ? (
                    <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(251,191,36,0.12)", color: "#fbbf24", border: "1px solid rgba(251,191,36,0.25)" }}><Clock className="w-3 h-3" /> In Review</span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(148,163,184,0.1)", color: "var(--muted-foreground)", border: "1px solid rgba(148,163,184,0.15)" }}><AlertCircle className="w-3 h-3" /> Draft</span>
                  )}
                </div>
                {sop.content && <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{sop.content}</p>}
                {sop.tags && (
                  <div className="flex gap-1 flex-wrap">
                    {sop.tags.split(",").map(t => t.trim()).filter(Boolean).map(tag => (
                      <button key={tag} onClick={() => setTagFilter(tf => tf === tag ? "" : tag)} className="text-xs px-2 py-0.5 rounded-full transition-colors" style={{ background: tagFilter === tag ? "rgba(30,144,255,0.25)" : "rgba(30,144,255,0.1)", color: "var(--primary)" }}>{tag}</button>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {/* Open in new tab */}
                <Button size="icon" variant="ghost" className="h-8 w-8" title="Open in new tab" onClick={() => openSopInNewTab(sop)}>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Button>
                {/* Download */}
                <Button size="icon" variant="ghost" className="h-8 w-8" title="Download as HTML (print to PDF)" onClick={() => downloadSop(sop)}>
                  <Download className="w-3.5 h-3.5" />
                </Button>
                {/* Version history */}
                <Button size="icon" variant="ghost" className="h-8 w-8" title="Version history" onClick={() => setHistoryForSopId(sop.id)}>
                  <History className="w-3.5 h-3.5" />
                </Button>
                {/* Copy */}
                <Button size="icon" variant="ghost" className="h-8 w-8" title="Copy content" onClick={() => { navigator.clipboard.writeText(sop.content ?? sop.title); toast.success("Copied"); }}>
                  <Copy className="w-3.5 h-3.5" />
                </Button>
                {/* Edit */}
                <Button size="icon" variant="ghost" className="h-8 w-8" title="Edit SOP" onClick={() => { setEditSop({ id: sop.id, title: sop.title, category: sop.category ?? "", content: sop.content ?? "", tags: sop.tags ?? "", driveUrl: sop.driveUrl ?? "", version: sop.version ?? "", owner: sop.owner ?? "", changeNote: "", expiresAt: (sop as any).expiresAt ? new Date((sop as any).expiresAt).toISOString().slice(0,10) : "" }); setEditOpen(true); }}>
                  <Pencil className="w-3.5 h-3.5" />
                </Button>
                {/* External Drive link */}
                {sop.driveUrl && (
                  <a href={sop.driveUrl} target="_blank" rel="noreferrer">
                    <Button size="icon" variant="ghost" className="h-8 w-8" title="Open in Google Drive"><FileText className="w-3.5 h-3.5" /></Button>
                  </a>
                )}
                {/* Approval workflow buttons */}
                {(sop as any).approvalStatus !== "approved" && (sop as any).approvalStatus !== "in_review" && (
                  <Button size="sm" variant="ghost" className="h-8 text-xs px-2" title="Submit for review" onClick={() => submitForReviewMut.mutate({ id: sop.id, portalUrl: window.location.origin })} disabled={submitForReviewMut.isPending}>
                    <SendHorizonal className="w-3.5 h-3.5 mr-1" /> Review
                  </Button>
                )}
                {isAdmin && (sop as any).approvalStatus === "in_review" && (
                  <>
                    <Button size="sm" variant="ghost" className="h-8 text-xs px-2" title="Approve SOP" style={{ color: "#4ade80" }} onClick={() => approveSopMut.mutate({ id: sop.id, portalUrl: window.location.origin })} disabled={approveSopMut.isPending}>
                      <ShieldCheck className="w-3.5 h-3.5 mr-1" /> Approve
                    </Button>
                    <Button size="sm" variant="ghost" className="h-8 text-xs px-2" title="Send back to draft" style={{ color: "#f87171" }} onClick={() => rejectSopMut.mutate({ id: sop.id, notes: "Returned to draft for revision", portalUrl: window.location.origin })} disabled={rejectSopMut.isPending}>
                      <AlertCircle className="w-3.5 h-3.5 mr-1" /> Reject
                    </Button>
                  </>
                )}
                {/* Delete */}
                <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => deleteMut.mutate({ id: sop.id })}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit SOP Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Edit SOP / Working Instruction</DialogTitle></DialogHeader>
          {editSop && (
            <div className="space-y-3">
              <Input placeholder="Title *" value={editSop.title} onChange={e => setEditSop(s => s ? { ...s, title: e.target.value } : s)} />
              <Select value={editSop.category} onValueChange={v => setEditSop(s => s ? { ...s, category: v } : s)}>
                <SelectTrigger><SelectValue placeholder="Category" /></SelectTrigger>
                <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
              <Textarea placeholder="Content" rows={6} value={editSop.content} onChange={e => setEditSop(s => s ? { ...s, content: e.target.value } : s)} />
              <Input placeholder="Tags (comma separated)" value={editSop.tags} onChange={e => setEditSop(s => s ? { ...s, tags: e.target.value } : s)} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Input placeholder="Version (e.g. v1.2)" value={editSop.version} onChange={e => setEditSop(s => s ? { ...s, version: e.target.value } : s)} />
                <Input placeholder="Owner" value={editSop.owner} onChange={e => setEditSop(s => s ? { ...s, owner: e.target.value } : s)} />
              </div>
              <Input placeholder="Google Drive URL" value={editSop.driveUrl} onChange={e => setEditSop(s => s ? { ...s, driveUrl: e.target.value } : s)} />
              <Input
                placeholder="Change note (for audit trail) — what changed and why?"
                value={editSop.changeNote}
                onChange={e => setEditSop(s => s ? { ...s, changeNote: e.target.value } : s)}
                style={{ borderColor: "rgba(30,144,255,0.3)" }}
              />
              {/* Expiry date */}
              <div className="space-y-1">
                <label className="text-xs font-medium" style={{ color: "var(--muted-foreground)" }}>
                  <CalendarClock className="w-3 h-3 inline mr-1" />
                  Expiry Date (optional — for ISO 27001 document control)
                </label>
                <div className="flex gap-2 items-center">
                  <input
                    type="date"
                    className="flex-1 px-3 py-2 rounded-lg text-sm"
                    style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(245,158,11,0.3)", color: "var(--foreground)" }}
                    value={editSop.expiresAt}
                    onChange={e => setEditSop(s => s ? { ...s, expiresAt: e.target.value } : s)}
                  />
                  {editSop.expiresAt && (
                    <button
                      className="text-xs px-2 py-1 rounded"
                      style={{ color: "#f87171", background: "rgba(248,113,113,0.1)" }}
                      onClick={() => setEditSop(s => s ? { ...s, expiresAt: "" } : s)}
                    >Clear</button>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs" style={{ color: "#475569" }}>
                <History className="w-3 h-3" />
                The previous version will be saved to audit history before saving.
              </div>
              <Button className="w-full" disabled={!editSop.title || updateMut.isPending} onClick={() => {
                // Save SOP content changes
                updateMut.mutate({ id: editSop.id, title: editSop.title, category: editSop.category || undefined, content: editSop.content || undefined, tags: editSop.tags || undefined, driveUrl: editSop.driveUrl || undefined, version: editSop.version || undefined, owner: editSop.owner || undefined, changeNote: editSop.changeNote || undefined });
                // Save expiry date separately
                const expiresAtMs = editSop.expiresAt ? new Date(editSop.expiresAt).getTime() : null;
                setExpiryMut.mutate({ id: editSop.id, expiresAt: expiresAtMs });
              }}>
                {updateMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Changes"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Expiring Soon Panel */}
      {showExpiring && (
        <div className="mt-6 rounded-xl overflow-hidden" style={{ border: "1px solid rgba(245,158,11,0.3)", background: "rgba(245,158,11,0.04)" }}>
          <div className="flex items-center justify-between px-5 py-3" style={{ borderBottom: "1px solid rgba(245,158,11,0.15)" }}>
            <div className="flex items-center gap-2">
              <CalendarClock size={16} style={{ color: "#f59e0b" }} />
              <h2 className="text-sm font-semibold" style={{ color: "#fbbf24" }}>SOPs Expiring Within 30 Days</h2>
              {expiringSops && (
                <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(245,158,11,0.2)", color: "#f59e0b" }}>
                  {expiringSops.length} SOP{expiringSops.length !== 1 ? 's' : ''}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <p className="text-xs" style={{ color: "#78716c" }}>Review and update before they expire · Auto-digest every Monday 08:00 UTC</p>
              {isAdmin && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  style={{ borderColor: "rgba(245,158,11,0.4)", color: "#f59e0b" }}
                  disabled={sendDigestMut.isPending}
                  onClick={() => sendDigestMut.mutate()}
                >
                  {sendDigestMut.isPending ? <Loader2 size={11} className="animate-spin mr-1" /> : <CalendarClock size={11} className="mr-1" />}
                  Send Digest Now
                </Button>
              )}
            </div>
          </div>
          {!expiringSops ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin" style={{ color: "#f59e0b" }} />
            </div>
          ) : expiringSops.length === 0 ? (
            <div className="text-center py-8" style={{ color: "#78716c" }}>
              <CalendarClock size={32} className="mx-auto mb-2 opacity-20" />
              <p className="text-sm">No SOPs expiring in the next 30 days.</p>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: "rgba(245,158,11,0.1)" }}>
              {expiringSops.map((s: any) => (
                <div key={s.id} className="flex items-center justify-between px-5 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <TriangleAlert size={14} style={{ color: daysUntil(s.expires_at) <= 7 ? "#ef4444" : "#f59e0b", flexShrink: 0 }} />
                    <span className="text-sm font-medium truncate" style={{ color: "var(--foreground)" }}>{s.title}</span>
                    <span className="text-xs shrink-0" style={{ color: "var(--muted-foreground)" }}>{s.owner}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full shrink-0" style={{
                      background: daysUntil(s.expires_at) <= 7 ? "rgba(239,68,68,0.15)" : "rgba(245,158,11,0.15)",
                      color: daysUntil(s.expires_at) <= 7 ? "#f87171" : "#f59e0b",
                      border: `1px solid ${daysUntil(s.expires_at) <= 7 ? "rgba(239,68,68,0.3)" : "rgba(245,158,11,0.3)"}`
                    }}>
                      {daysUntil(s.expires_at) <= 0 ? 'Expired' : `${daysUntil(s.expires_at)}d left`}
                    </span>
                    <span className="text-xs shrink-0" style={{ color: "var(--muted-foreground)" }}>
                      {new Date(s.expires_at).toLocaleDateString()}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs shrink-0"
                    style={{ borderColor: "rgba(245,158,11,0.4)", color: "#f59e0b" }}
                    onClick={() => {
                      const sopFull = sops?.find((x: any) => x.id === s.id);
                      if (sopFull) {
                        setEditSop({ id: sopFull.id, title: sopFull.title, category: sopFull.category ?? "", content: sopFull.content ?? "", tags: sopFull.tags ?? "", driveUrl: sopFull.driveUrl ?? "", version: sopFull.version ?? "", owner: sopFull.owner ?? "", changeNote: "", expiresAt: new Date(s.expires_at).toISOString().slice(0,10) });
                        setEditOpen(true);
                      }
                    }}
                  >
                    <Pencil size={11} className="mr-1" /> Update
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Version History Panel */}
      {historyForSopId !== null && (
        <VersionHistoryPanel sopId={historyForSopId} onClose={() => setHistoryForSopId(null)} />
      )}
      {/* Recycle Bin Panel */}
      {showRecycleBin && (
        <div className="mt-6 rounded-xl border border-orange-500/30 bg-orange-500/5 p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Recycle size={16} className="text-orange-400" />
              <h2 className="text-sm font-semibold text-orange-300">SOP Recycle Bin</h2>
              <span className="text-xs text-orange-400/60 bg-orange-500/10 px-2 py-0.5 rounded-full">{deletedSops.length} item{deletedSops.length !== 1 ? 's' : ''}</span>
            </div>
            <p className="text-xs text-muted-foreground">SOPs are permanently deleted after 90 days</p>
          </div>
          {deletedSops.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              <Recycle size={32} className="mx-auto mb-2 opacity-20" />
              Recycle Bin is empty
            </div>
          ) : (
            <div className="space-y-2">
              {deletedSops.map((s: any) => (
                <div key={s.id} className="flex items-center justify-between rounded-lg px-3 py-2.5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs text-muted-foreground shrink-0">{s.category ?? 'General'}</span>
                    <span className="text-sm text-foreground truncate">{s.title}</span>
                    {s.deletedAt && (
                      <span className="text-xs text-orange-400/60 shrink-0">
                        Deleted {new Date(s.deletedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs border-green-600/50 text-green-400 hover:bg-green-900/20 bg-transparent shrink-0"
                    onClick={() => restoreSopMut.mutate({ id: s.id })}
                    disabled={restoreSopMut.isPending}
                  >
                    <RotateCcw size={11} className="mr-1" /> Restore
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
