import { useState, useMemo } from "react";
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
  CalendarClock, TriangleAlert, ChevronDown, ChevronRight, FolderOpen, Eye, Edit3
} from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Streamdown } from "streamdown";
import { STALE_STATIC } from "../lib/queryConfig";
import { TagAutoComplete } from "@/components/TagAutoComplete";

const CATEGORIES = ["Monitoring","Investigation","Onboarding","Case Management","Reporting","Tools","Compliance","General"];

const CATEGORY_ICONS: Record<string, { icon: string; color: string; bg: string }> = {
  "Monitoring":       { icon: "🔍", color: "#ef4444", bg: "rgba(239,68,68,0.08)" },
  "Investigation":    { icon: "🕵️", color: "#f59e0b", bg: "rgba(245,158,11,0.08)" },
  "Onboarding":       { icon: "🎓", color: "#8b5cf6", bg: "rgba(139,92,255,0.08)" },
  "Case Management":  { icon: "📋", color: "#3b82f6", bg: "rgba(59,130,246,0.08)" },
  "Reporting":        { icon: "📊", color: "#10b981", bg: "rgba(16,185,129,0.08)" },
  "Tools":            { icon: "🛠️", color: "#06b6d4", bg: "rgba(6,182,212,0.08)" },
  "Compliance":       { icon: "🛡️", color: "#ec4899", bg: "rgba(236,72,153,0.08)" },
  "General":          { icon: "📄", color: "#64748b", bg: "rgba(100,116,139,0.08)" },
};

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

// ── Download SOP as HTML ────────────────────────────────────────────────────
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

// ── Diff Utility ─────────────────────────────────────────────────────────────
function computeLineDiff(oldText: string, newText: string): Array<{ type: "same" | "add" | "remove"; text: string }> {
  const oldLines = oldText.split("\n");
  const newLines = newText.split("\n");
  const result: Array<{ type: "same" | "add" | "remove"; text: string }> = [];

  // Simple LCS-based diff
  const m = oldLines.length;
  const n = newLines.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = oldLines[i - 1] === newLines[j - 1]
        ? dp[i - 1][j - 1] + 1
        : Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }

  // Backtrack
  const ops: Array<{ type: "same" | "add" | "remove"; text: string }> = [];
  let i = m, j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
      ops.push({ type: "same", text: oldLines[i - 1] });
      i--; j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      ops.push({ type: "add", text: newLines[j - 1] });
      j--;
    } else {
      ops.push({ type: "remove", text: oldLines[i - 1] });
      i--;
    }
  }
  ops.reverse();
  return ops;
}

// ── Version History Panel with Diff Viewer ───────────────────────────────────
function VersionHistoryPanel({ sopId, currentContent, onClose }: { sopId: number; currentContent?: string; onClose: () => void }) {
  const { data: versions, isLoading } = trpc.sop.getVersionHistory.useQuery({ sopId });
  const [diffPair, setDiffPair] = useState<{ older: string; newer: string; olderLabel: string; newerLabel: string } | null>(null);
  const [proposingEdit, setProposingEdit] = useState(false);
  const [editContent, setEditContent] = useState("");
  const [editNote, setEditNote] = useState("");
  const updateSop = trpc.sop.update.useMutation();
  const submitForReview = trpc.sop.submitForReview.useMutation();
  const utils = trpc.useUtils();

  const handleProposeEdit = async () => {
    if (!editContent.trim()) { toast.error("Content cannot be empty"); return; }
    try {
      await updateSop.mutateAsync({ id: sopId, content: editContent, changeNote: editNote || "Proposed edit from diff review" });
      await submitForReview.mutateAsync({ id: sopId });
      utils.sop.getVersionHistory.invalidate({ sopId });
      utils.sop.list.invalidate();
      toast.success("Edit proposed and submitted for review");
      setProposingEdit(false);
      setEditContent("");
      setEditNote("");
    } catch (err: any) {
      toast.error(err.message || "Failed to propose edit");
    }
  };

  const showDiff = (olderContent: string, newerContent: string, olderLabel: string, newerLabel: string) => {
    setDiffPair({ older: olderContent, newer: newerContent, olderLabel, newerLabel });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end"
      style={{ background: "rgba(0,0,0,0.5)" }}
      onClick={onClose}
    >
      <div
        className="h-full w-full overflow-y-auto"
        style={{
          background: "var(--background)",
          borderLeft: "1px solid rgba(255,255,255,0.1)",
          maxWidth: diffPair ? "80vw" : "28rem",
          transition: "max-width 0.2s ease",
        }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 sticky top-0 z-10" style={{ background: "var(--background)", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          <div className="flex items-center gap-2">
            <History className="w-4 h-4" style={{ color: "#60a5fa" }} />
            <span className="font-semibold text-sm" style={{ color: "var(--foreground)" }}>
              {diffPair ? "Version Diff" : "Version History"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {diffPair && (
              <button
                onClick={() => setDiffPair(null)}
                className="text-xs px-3 py-1 rounded-md"
                style={{ background: "rgba(96,165,250,0.15)", color: "#60a5fa", border: "none", cursor: "pointer", fontFamily: "inherit", fontWeight: 600 }}
              >
                Back to History
              </button>
            )}
            <button onClick={onClose} className="text-muted-foreground hover:text-foreground" style={{ background: "none", border: "none", cursor: "pointer" }}>
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Propose Edit View */}
        {proposingEdit && (
          <div className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <Edit3 className="w-4 h-4" style={{ color: "#f59e0b" }} />
              <span className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>Propose Edit</span>
            </div>
            <p className="text-xs mb-3" style={{ color: "#475569" }}>
              Edit the SOP content below. When you submit, a version snapshot will be saved and the SOP will be submitted for review.
            </p>
            <textarea
              value={editContent}
              onChange={e => setEditContent(e.target.value)}
              rows={20}
              className="w-full rounded-lg p-3 text-xs mb-3"
              style={{ background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--foreground)", fontFamily: "ui-monospace, SFMono-Regular, monospace", resize: "vertical", minHeight: 300 }}
            />
            <input
              value={editNote}
              onChange={e => setEditNote(e.target.value)}
              placeholder="Change note (e.g., Updated section 3 per quarterly review)"
              className="w-full rounded-lg px-3 py-2 text-xs mb-4"
              style={{ background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--foreground)" }}
            />
            <div className="flex items-center gap-2">
              <button
                onClick={handleProposeEdit}
                disabled={updateSop.isPending || submitForReview.isPending}
                className="text-xs flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold"
                style={{ background: "rgba(245,158,11,0.15)", color: "#f59e0b", border: "1px solid rgba(245,158,11,0.3)", cursor: "pointer" }}
              >
                {(updateSop.isPending || submitForReview.isPending) ? <Loader2 className="w-3 h-3 animate-spin" /> : <SendHorizonal className="w-3 h-3" />}
                Submit for Review
              </button>
              <button
                onClick={() => { setProposingEdit(false); setEditContent(""); setEditNote(""); }}
                className="text-xs px-4 py-2 rounded-lg"
                style={{ background: "rgba(255,255,255,0.05)", color: "#94a3b8", border: "none", cursor: "pointer" }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Diff View */}
        {diffPair && !proposingEdit && (
          <div className="p-5">
            <div className="flex items-center gap-3 mb-4">
              <span className="text-xs font-bold px-2 py-1 rounded" style={{ background: "rgba(239,68,68,0.15)", color: "#f87171" }}>
                {diffPair.olderLabel}
              </span>
              <span className="text-xs" style={{ color: "#475569" }}>→</span>
              <span className="text-xs font-bold px-2 py-1 rounded" style={{ background: "rgba(34,197,94,0.15)", color: "#4ade80" }}>
                {diffPair.newerLabel}
              </span>
            </div>
            <div className="rounded-lg overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.07)" }}>
              {(() => {
                const lines = computeLineDiff(diffPair.older, diffPair.newer);
                const stats = {
                  added: lines.filter(l => l.type === "add").length,
                  removed: lines.filter(l => l.type === "remove").length,
                  same: lines.filter(l => l.type === "same").length,
                };
                return (
                  <>
                    <div className="flex items-center gap-4 px-4 py-2" style={{ background: "rgba(255,255,255,0.03)", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
                      <span className="text-xs font-semibold" style={{ color: "#4ade80" }}>+{stats.added} added</span>
                      <span className="text-xs font-semibold" style={{ color: "#f87171" }}>-{stats.removed} removed</span>
                      <span className="text-xs" style={{ color: "#475569" }}>{stats.same} unchanged</span>
                    </div>
                    <div style={{ maxHeight: "calc(100vh - 200px)", overflowY: "auto", fontSize: 12, fontFamily: "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, monospace" }}>
                      {lines.map((line, idx) => (
                        <div
                          key={idx}
                          className="flex"
                          style={{
                            background: line.type === "add" ? "rgba(34,197,94,0.08)" : line.type === "remove" ? "rgba(239,68,68,0.08)" : "transparent",
                            borderLeft: `3px solid ${line.type === "add" ? "#4ade80" : line.type === "remove" ? "#f87171" : "transparent"}`,
                          }}
                        >
                          <span
                            className="select-none text-right shrink-0"
                            style={{ width: 40, padding: "2px 8px", color: "#475569", borderRight: "1px solid rgba(255,255,255,0.05)" }}
                          >
                            {line.type === "add" ? "+" : line.type === "remove" ? "-" : " "}
                          </span>
                          <span
                            style={{
                              padding: "2px 8px",
                              whiteSpace: "pre-wrap",
                              wordBreak: "break-word",
                              color: line.type === "add" ? "#4ade80" : line.type === "remove" ? "#f87171" : "var(--muted-foreground)",
                            }}
                          >
                            {line.text || " "}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                );
              })()}
            </div>
            {/* Propose Edit from Diff */}
            <div className="mt-4 flex items-center gap-2">
              <button
                onClick={() => {
                  setEditContent(currentContent || diffPair.newer);
                  setProposingEdit(true);
                  setDiffPair(null);
                }}
                className="text-xs flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold"
                style={{ background: "rgba(245,158,11,0.15)", color: "#f59e0b", border: "1px solid rgba(245,158,11,0.3)", cursor: "pointer" }}
              >
                <Edit3 className="w-3 h-3" /> Propose Edit
              </button>
              <span className="text-xs" style={{ color: "#475569" }}>Edit the current content and submit for approval</span>
            </div>
          </div>
        )}

        {/* Version List */}
        {!diffPair && !proposingEdit && (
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
                {/* Diff buttons */}
                <div className="flex items-center gap-2">
                  {v.content && currentContent && i === 0 && (
                    <button
                      onClick={() => showDiff(v.content!, currentContent!, `v${v.version || "?"}`, "Current")}
                      className="text-xs flex items-center gap-1 px-2 py-1 rounded"
                      style={{ background: "rgba(96,165,250,0.12)", color: "#60a5fa", border: "none", cursor: "pointer", fontFamily: "inherit", fontWeight: 600 }}
                    >
                      <Eye className="w-3 h-3" /> Diff vs Current
                    </button>
                  )}
                  {v.content && i > 0 && versions && versions[i - 1]?.content && (
                    <button
                      onClick={() => showDiff(v.content!, versions[i - 1].content!, `v${v.version || "?"}`, `v${versions[i - 1].version || "?"}`)}
                      className="text-xs flex items-center gap-1 px-2 py-1 rounded"
                      style={{ background: "rgba(168,139,250,0.12)", color: "#a78bfa", border: "none", cursor: "pointer", fontFamily: "inherit", fontWeight: 600 }}
                    >
                      <Eye className="w-3 h-3" /> Diff vs Next
                    </button>
                  )}
                  {v.content && (
                    <details className="text-xs inline" style={{ color: "#475569" }}>
                      <summary className="cursor-pointer hover:text-foreground select-none inline-flex items-center gap-1 px-2 py-1 rounded" style={{ background: "rgba(255,255,255,0.04)" }}>View snapshot</summary>
                      <div className="mt-2 rounded p-2 whitespace-pre-wrap" style={{ background: "rgba(0,0,0,0.2)", maxHeight: 200, overflowY: "auto" }}>
                        {v.content}
                      </div>
                    </details>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── SOP Card ─────────────────────────────────────────────────────────────────
function SopCard({
  sop,
  isAdmin,
  tagFilter,
  setTagFilter,
  onEdit,
  onDelete,
  onHistory,
  onSubmitReview,
  onApprove,
  onReject,
  onMarkReviewed,
  submitPending,
  approvePending,
  rejectPending,
  reviewPending,
}: {
  sop: any;
  isAdmin: boolean;
  tagFilter: string;
  setTagFilter: (v: string) => void;
  onEdit: () => void;
  onDelete: () => void;
  onHistory: () => void;
  onSubmitReview: () => void;
  onApprove: () => void;
  onReject: () => void;
  onMarkReviewed: () => void;
  submitPending: boolean;
  approvePending: boolean;
  rejectPending: boolean;
  reviewPending: boolean;
}) {
  const daysUntil = (ts: number) => Math.ceil((ts - Date.now()) / 86400000);
  const isExpiringSoon = sop.expiresAt && daysUntil(sop.expiresAt) <= 30 && daysUntil(sop.expiresAt) >= 0;

  return (
    <div
      className="rounded-xl p-4 flex flex-col gap-2 group"
      style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}
    >
      {/* Title row */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <button
            onClick={() => { trackViewMut.mutate({ sopId: sop.id, source: "browse" }); openSopInNewTab(sop); }}
            className="font-semibold text-sm hover:underline text-left leading-snug"
            style={{ color: "#60a5fa" }}
            title="Open in new tab"
          >
            {sop.title}
          </button>
        </div>
        {/* Action buttons — compact row */}
        <div className="flex items-center gap-0.5 shrink-0 opacity-60 group-hover:opacity-100 transition-opacity">
          <Button size="icon" variant="ghost" className="h-7 w-7" title="Open" onClick={() => { trackViewMut.mutate({ sopId: sop.id, source: "browse" }); openSopInNewTab(sop); }}>
            <ExternalLink className="w-3 h-3" />
          </Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" title="Download" onClick={() => downloadSop(sop)}>
            <Download className="w-3 h-3" />
          </Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" title="History" onClick={onHistory}>
            <History className="w-3 h-3" />
          </Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" title="Copy" onClick={() => { navigator.clipboard.writeText(sop.content ?? sop.title); toast.success("Copied"); }}>
            <Copy className="w-3 h-3" />
          </Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" title="Edit" onClick={onEdit}>
            <Pencil className="w-3 h-3" />
          </Button>
          <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" title="Delete" onClick={onDelete}>
            <Trash2 className="w-3 h-3" />
          </Button>
        </div>
      </div>

      {/* Meta badges */}
      <div className="flex items-center gap-2 flex-wrap">
        {sop.version && <Badge variant="secondary" className="text-[10px] h-5">{sop.version}</Badge>}
        {sop.owner && <span className="text-[10px] text-muted-foreground">{sop.owner}</span>}
        {sop.updatedAt && <span className="text-[10px] text-muted-foreground">Updated {new Date(sop.updatedAt).toLocaleDateString()}</span>}
        {isExpiringSoon && (
          <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: "rgba(245,158,11,0.12)", color: "#f59e0b", border: "1px solid rgba(245,158,11,0.3)" }}>
            <TriangleAlert className="w-2.5 h-2.5" />
            Expires in {daysUntil(sop.expiresAt)}d
          </span>
        )}
        {/* Approval status */}
        {sop.approvalStatus === "approved" ? (
          <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: "rgba(74,222,128,0.12)", color: "#4ade80", border: "1px solid rgba(74,222,128,0.25)" }}><CheckCircle2 className="w-2.5 h-2.5" /> Approved</span>
        ) : sop.approvalStatus === "in_review" ? (
          <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: "rgba(251,191,36,0.12)", color: "#fbbf24", border: "1px solid rgba(251,191,36,0.25)" }}><Clock className="w-2.5 h-2.5" /> In Review</span>
        ) : (
          <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: "rgba(148,163,184,0.1)", color: "var(--muted-foreground)", border: "1px solid rgba(148,163,184,0.15)" }}><AlertCircle className="w-2.5 h-2.5" /> Draft</span>
        )}
      </div>

      {/* Content preview */}
      {sop.content && <p className="text-xs text-muted-foreground line-clamp-2">{sop.content}</p>}

      {/* Tags */}
      {sop.tags && (
        <div className="flex gap-1 flex-wrap">
          {sop.tags.split(",").map((t: string) => t.trim()).filter(Boolean).filter((t: string) => !/^\d+\.\s/.test(t)).map((tag: string) => (
            <button key={tag} onClick={() => setTagFilter(tagFilter === tag ? "" : tag)} className="text-[10px] px-2 py-0.5 rounded-full transition-colors" style={{ background: tagFilter === tag ? "rgba(30,144,255,0.25)" : "rgba(30,144,255,0.1)", color: "var(--primary)" }}>{tag}</button>
          ))}
        </div>
      )}

      {/* Review date info */}
      {sop.nextReviewDate && (
        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
          <CalendarClock className="w-3 h-3" />
          <span>Next review: {new Date(sop.nextReviewDate).toLocaleDateString()}</span>
          {sop.reviewCycle && <span className="text-muted-foreground/60">({sop.reviewCycle})</span>}
          {sop.reviewedBy && <span>• Last by: {sop.reviewedBy}</span>}
        </div>
      )}

      {/* Approval workflow + Mark as Reviewed */}
      <div className="flex items-center gap-1 mt-1 flex-wrap">
        {sop.approvalStatus !== "approved" && sop.approvalStatus !== "in_review" && (
          <Button size="sm" variant="ghost" className="h-6 text-[10px] px-2" onClick={onSubmitReview} disabled={submitPending}>
            <SendHorizonal className="w-3 h-3 mr-1" /> Submit for Review
          </Button>
        )}
        {isAdmin && sop.approvalStatus === "in_review" && (
          <>
            <Button size="sm" variant="ghost" className="h-6 text-[10px] px-2" style={{ color: "#4ade80" }} onClick={onApprove} disabled={approvePending}>
              <ShieldCheck className="w-3 h-3 mr-1" /> Approve
            </Button>
            <Button size="sm" variant="ghost" className="h-6 text-[10px] px-2" style={{ color: "#f87171" }} onClick={onReject} disabled={rejectPending}>
              <AlertCircle className="w-3 h-3 mr-1" /> Reject
            </Button>
          </>
        )}
        {sop.nextReviewDate && (
          <Button size="sm" variant="ghost" className="h-6 text-[10px] px-2" style={{ color: "#06b6d4" }} onClick={onMarkReviewed} disabled={reviewPending}>
            <CheckCircle2 className="w-3 h-3 mr-1" /> {reviewPending ? "Saving..." : "Mark as Reviewed"}
          </Button>
        )}
        {sop.driveUrl && (
          <a href={sop.driveUrl} target="_blank" rel="noreferrer">
            <Button size="sm" variant="ghost" className="h-6 text-[10px] px-2"><FileText className="w-3 h-3 mr-1" /> Drive</Button>
          </a>
        )}
      </div>
    </div>
  );
}

// ── Main SopBot component ────────────────────────────────────────────────────
export default function SopBot() {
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
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set(CATEGORIES));

  const { data: sops, refetch } = trpc.sop.list.useQuery({ search: search || undefined, category: category === "all" ? undefined : category });
  const createMut = trpc.sop.create.useMutation({ onSuccess: () => { refetch(); setAddOpen(false); setForm({ title: "", category: "", content: "", tags: "", driveUrl: "", version: "", owner: "" }); toast.success("SOP added"); } });
  const deleteMut = trpc.sop.delete.useMutation({ onSuccess: () => { refetch(); toast.success("SOP removed"); } });
  const updateMut = trpc.sop.update.useMutation({ onSuccess: () => { refetch(); setEditOpen(false); setEditSop(null); toast.success("SOP updated — version saved to history"); } });
  const askMut = trpc.sop.askAI.useMutation({ onSuccess: (data) => setAiAnswer(String(data.answer)) });
  const resolveQueryMut = trpc.sop.aiResolveQuery.useMutation();
  const gapMut = trpc.sop.aiAnalyseGaps.useMutation();
  const suggestTagsMut = trpc.sop.suggestTags.useMutation();
  const trackViewMut = trpc.sopRecommendations.trackView.useMutation();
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
    onSuccess: () => { refetch(); toast.success("SOP submitted for review"); },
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
  const { data: deletedSops = [] } = trpc.sop.listDeleted.useQuery(undefined, { staleTime: STALE_STATIC, enabled: showRecycleBin });
  const restoreSopMut = trpc.sop.restore.useMutation({
    onSuccess: () => { toast.success('SOP restored'); utils.sop.listDeleted.invalidate(); refetch(); },
  });
  const completeReviewMut = trpc.sop.completeReview.useMutation({
    onSuccess: (data) => { refetch(); toast.success(`Review completed — next review: ${new Date(data.nextReviewDate).toLocaleDateString()}`); },
    onError: (e) => toast.error(e.message),
  });

  // Expiry
  const [showExpiring, setShowExpiring] = useState(false);
  const { data: expiringSops, refetch: refetchExpiring } = trpc.sop.getExpiring.useQuery(
    { days: 30 }, { staleTime: STALE_STATIC, enabled: showExpiring });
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

  const daysUntil = (ts: number) => Math.ceil((ts - Date.now()) / 86400000);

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

  // Filter SOPs
  const filteredSops = useMemo(() => {
    let list = sops ?? [];
    if (tagFilter) list = list.filter((s: any) => s.tags?.split(",").map((t: string) => t.trim()).includes(tagFilter));
    if (statusFilter !== "all") list = list.filter((s: any) => (s.approvalStatus || "draft") === statusFilter);
    return list;
  }, [sops, tagFilter, statusFilter]);

  // Group by category
  const groupedSops = useMemo(() => {
    const groups: Record<string, any[]> = {};
    for (const cat of CATEGORIES) groups[cat] = [];
    for (const sop of filteredSops) {
      const cat = sop.category || "General";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(sop);
    }
    return groups;
  }, [filteredSops]);

  const allTags: string[] = Array.from(new Set((sops ?? []).flatMap((s: any) => s.tags ? s.tags.split(",").map((t: string) => t.trim()).filter(Boolean).filter((t: string) => !/^\d+\.\s/.test(t)) : [])));

  const handleAsk = () => {
    if (!aiQuestion.trim()) return;
    const context = sops?.slice(0, 5).map((s: any) => `${s.title}: ${s.content ?? ""}`).join("\n\n") ?? "";
    askMut.mutate({ question: aiQuestion, context });
  };

  const toggleCategory = (cat: string) => {
    setCollapsedCategories(prev => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const totalCount = filteredSops.length;
  const categoriesWithSops = Object.entries(groupedSops).filter(([, list]) => list.length > 0);

  // Auto-expand categories when search/tag/status filter is active
  const hasActiveFilter = !!(search || tagFilter || statusFilter !== "all");
  const isCategoryCollapsed = (cat: string) => hasActiveFilter ? false : collapsedCategories.has(cat);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(30,144,255,0.15)", border: "1px solid rgba(30,144,255,0.3)" }}>
            <BookOpen className="w-5 h-5" style={{ color: "var(--primary)" }} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground" style={{ fontFamily: "'Playfair Display', serif" }}>SOP & Working Instructions</h1>
            <p className="text-xs text-muted-foreground">{totalCount} documents across {categoriesWithSops.length} categories</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            size="sm"
            variant="outline"
            className={`h-8 text-xs ${showExpiring ? 'border-amber-500 text-amber-400 bg-amber-500/10' : ''}`}
            onClick={() => setShowExpiring(v => !v)}
          >
            <CalendarClock size={13} className="mr-1.5" />
            Expiring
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
            <Recycle size={13} className="mr-1.5" /> Bin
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
                <div className="flex gap-2">
                  <TagAutoComplete className="flex-1" value={form.tags} onChange={tags => setForm(f => ({ ...f, tags }))} />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    disabled={!form.title || suggestTagsMut.isPending}
                    onClick={() => {
                      suggestTagsMut.mutate(
                        { title: form.title, category: form.category || undefined, content: form.content || undefined },
                        {
                          onSuccess: (data) => {
                            if (data.tags.length > 0) {
                              const existing = form.tags ? form.tags.split(",").map(t => t.trim()).filter(Boolean) : [];
                              const merged = [...new Set([...existing, ...data.tags].map(t => t.toLowerCase()))];
                              setForm(f => ({ ...f, tags: merged.join(", ") }));
                              toast.success(`Suggested ${data.tags.length} tags`);
                            } else {
                              toast.info("No tags suggested — try adding more content");
                            }
                          },
                          onError: () => toast.error("Tag suggestion failed"),
                        }
                      );
                    }}
                    title="AI-suggest tags based on title and content"
                  >
                    {suggestTagsMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <><Tag className="w-3.5 h-3.5 mr-1" />Suggest</>}
                  </Button>
                </div>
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

      {/* AI Ask — compact */}
      <div className="rounded-xl p-4" style={{ background: "rgba(156,95,255,0.06)", border: "1px solid rgba(156,95,255,0.15)" }}>
        <div className="flex items-center gap-2 mb-3">
          <Bot className="w-4 h-4" style={{ color: "#9c5fff" }} />
          <span className="text-sm font-semibold" style={{ color: "#9c5fff" }}>Ask SOP Bot</span>
          <span className="text-[10px] text-muted-foreground ml-auto">AI-powered Q&A across all SOPs</span>
        </div>
        <div className="flex gap-2">
          <Input placeholder="Ask a question about team procedures..." value={aiQuestion} onChange={e => setAiQuestion(e.target.value)} onKeyDown={e => e.key === "Enter" && handleAsk()} className="flex-1" />
          <Button onClick={handleAsk} disabled={askMut.isPending || !aiQuestion.trim()} size="sm" style={{ background: "rgba(156,95,255,0.2)", border: "1px solid rgba(156,95,255,0.3)", color: "#9c5fff" }}>
            {askMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
          </Button>
        </div>
        {aiAnswer && (
          <div className="rounded-lg p-3 text-sm mt-3" style={{ background: "rgba(0,0,0,0.2)", border: "1px solid rgba(255,255,255,0.06)" }}>
            <Streamdown>{aiAnswer}</Streamdown>
          </div>
        )}
      </div>

      {/* Advanced AI — collapsible */}
      <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(30,144,255,0.15)" }}>
        <button
          className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-semibold"
          style={{ background: "rgba(30,144,255,0.06)", color: "var(--primary)" }}
          onClick={() => setShowAdvancedAI(a => !a)}
        >
          <span className="flex items-center gap-2">
            {showAdvancedAI ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            Advanced AI — Multi-Step Resolver & Gap Analyser
          </span>
        </button>
        {showAdvancedAI && (
          <div className="p-4 space-y-4" style={{ background: "rgba(0,0,0,0.1)" }}>
            <div>
              <div className="text-xs font-semibold text-primary mb-2">Multi-Step SOP Resolver</div>
              <p className="text-[10px] text-muted-foreground mb-3">Describe a complex operational scenario and the AI will search your SOP library, cross-reference procedures, and produce a step-by-step resolution plan.</p>
              <div className="flex gap-2">
                <input value={resolveQuery} onChange={e => setResolveQuery(e.target.value)} placeholder="e.g. Suspicious login from foreign IP on executive account during off-hours" style={{ flex: 1, background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "8px 12px", color: "var(--foreground)", fontSize: 12 }} />
                <button onClick={handleResolve} disabled={resolveLoading} style={{ background: "rgba(30,144,255,0.2)", border: "1px solid rgba(30,144,255,0.3)", borderRadius: 8, padding: "8px 16px", color: "var(--primary)", fontWeight: 600, fontSize: 12, cursor: resolveLoading ? "not-allowed" : "pointer", opacity: resolveLoading ? 0.6 : 1 }}>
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
              <p className="text-[10px] text-muted-foreground mb-3">Scan your entire SOP library to identify coverage gaps, outdated procedures, and recommended new SOPs.</p>
              <button onClick={handleGapAnalysis} disabled={gapLoading} style={{ background: "rgba(88,28,135,0.3)", border: "1px solid rgba(88,28,135,0.5)", borderRadius: 8, padding: "8px 16px", color: "#c084fc", fontWeight: 600, fontSize: 12, cursor: gapLoading ? "not-allowed" : "pointer", opacity: gapLoading ? 0.6 : 1 }}>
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

      {/* Search & filter bar — sticky */}
      <div className="sticky top-0 z-20 py-3 space-y-3" style={{ background: "var(--background)" }}>
        <div className="flex gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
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

        {/* Tags row */}
        {allTags.length > 0 && (
          <div className="flex gap-1.5 flex-wrap items-center">
            <Tag className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            {tagFilter && <button onClick={() => setTagFilter("")} className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground hover:text-foreground">✕ Clear</button>}
            {allTags.map(tag => (
              <button key={tag} onClick={() => setTagFilter(tf => tf === tag ? "" : tag)} className="text-xs px-2 py-0.5 rounded-full transition-colors" style={{ background: tagFilter === tag ? "rgba(30,144,255,0.25)" : "rgba(30,144,255,0.08)", color: "var(--primary)", border: `1px solid ${tagFilter === tag ? "rgba(30,144,255,0.5)" : "transparent"}` }}>{tag}</button>
            ))}
          </div>
        )}

        {/* Status filter */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-muted-foreground">Status:</span>
          {(["all","draft","in_review","approved"] as const).map(s => (
            <button key={s} onClick={() => setStatusFilter(s)} className="text-xs px-3 py-1 rounded-full transition-colors" style={{ background: statusFilter === s ? "rgba(30,144,255,0.25)" : "rgba(30,144,255,0.06)", color: statusFilter === s ? "#60a5fa" : "#64748b", border: `1px solid ${statusFilter === s ? "rgba(30,144,255,0.4)" : "transparent"}` }}>
              {s === "all" ? "All" : s === "draft" ? "Draft" : s === "in_review" ? "In Review" : "Approved"}
            </button>
          ))}
        </div>
      </div>

      {/* ── Categorised SOP Grid ─────────────────────────────────────────────── */}
      {!sops ? (
        <div className="flex items-center justify-center h-32"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
      ) : filteredSops.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground border border-dashed border-border rounded-xl bg-background">
          <div className="w-16 h-16 rounded-full bg-card border border-border flex items-center justify-center mx-auto mb-4">
            <BookOpen size={28} className="opacity-40" />
          </div>
          <p className="text-foreground/70 font-medium mb-1">
            {search || category !== "all" || tagFilter || statusFilter !== "all" ? "No SOPs match your filters" : "No SOPs yet"}
          </p>
          <p className="text-xs text-muted-foreground mb-4">
            {search || category !== "all" || tagFilter || statusFilter !== "all"
              ? "Try adjusting your search, category, or status filters"
              : "Create your first SOP to build your team's knowledge base"}
          </p>
          {!(search || category !== "all" || tagFilter || statusFilter !== "all") && (
            <div className="flex flex-col items-center gap-3">
              <p className="text-xs text-muted-foreground max-w-sm">SOPs are auto-seeded on server startup. If you're seeing this, the seed data may not have loaded yet. Try refreshing the page.</p>
              <div className="flex gap-4 mt-2">
                <div className="text-center">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-1"><BookOpen size={14} className="text-primary" /></div>
                  <span className="text-[10px]">85 SOPs</span>
                </div>
                <div className="text-center">
                  <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center mx-auto mb-1"><span className="text-sm">🤖</span></div>
                  <span className="text-[10px]">AI chat</span>
                </div>
                <div className="text-center">
                  <div className="w-8 h-8 rounded-lg bg-green-500/10 flex items-center justify-center mx-auto mb-1"><span className="text-sm">📋</span></div>
                  <span className="text-[10px]">8 categories</span>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {categoriesWithSops.map(([cat, sopList]) => {
            const catInfo = CATEGORY_ICONS[cat] || CATEGORY_ICONS["General"];
            const isCollapsed = isCategoryCollapsed(cat);
            return (
              <div key={cat} className="rounded-xl overflow-hidden" style={{ border: `1px solid ${catInfo.color}20` }}>
                {/* Category header */}
                <button
                  onClick={() => toggleCategory(cat)}
                  className="w-full flex items-center gap-3 px-5 py-3 text-left"
                  style={{ background: catInfo.bg }}
                >
                  <span className="text-lg">{catInfo.icon}</span>
                  <div className="flex-1">
                    <span className="text-sm font-bold" style={{ color: catInfo.color }}>{cat}</span>
                    <span className="text-[10px] ml-2 text-muted-foreground">{sopList.length} document{sopList.length !== 1 ? 's' : ''}</span>
                  </div>
                  {isCollapsed ? <ChevronRight className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                  {isCollapsed && <span className="text-[10px] text-muted-foreground ml-2">Click to expand</span>}
                </button>
                {/* SOP cards grid */}
                {!isCollapsed && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 p-4" style={{ background: "rgba(0,0,0,0.05)" }}>
                    {sopList.map((sop: any) => (
                      <SopCard
                        key={sop.id}
                        sop={sop}
                        isAdmin={isAdmin}
                        tagFilter={tagFilter}
                        setTagFilter={setTagFilter}
                        onEdit={() => {
                          setEditSop({ id: sop.id, title: sop.title, category: sop.category ?? "", content: sop.content ?? "", tags: sop.tags ?? "", driveUrl: sop.driveUrl ?? "", version: sop.version ?? "", owner: sop.owner ?? "", changeNote: "", expiresAt: sop.expiresAt ? new Date(sop.expiresAt).toISOString().slice(0,10) : "" });
                          setEditOpen(true);
                        }}
                        onDelete={() => deleteMut.mutate({ id: sop.id })}
                        onHistory={() => setHistoryForSopId(sop.id)}
                        onSubmitReview={() => submitForReviewMut.mutate({ id: sop.id, portalUrl: window.location.origin })}
                        onApprove={() => approveSopMut.mutate({ id: sop.id, portalUrl: window.location.origin })}
                        onReject={() => rejectSopMut.mutate({ id: sop.id, notes: "Returned to draft for revision", portalUrl: window.location.origin })}
                        onMarkReviewed={() => completeReviewMut.mutate({ id: sop.id })}
                        submitPending={submitForReviewMut.isPending}
                        approvePending={approveSopMut.isPending}
                        rejectPending={rejectSopMut.isPending}
                        reviewPending={completeReviewMut.isPending}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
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
              <div className="flex gap-2">
                <TagAutoComplete className="flex-1" value={editSop.tags} onChange={tags => setEditSop(s => s ? { ...s, tags } : s)} />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  disabled={!editSop.title || suggestTagsMut.isPending}
                  onClick={() => {
                    suggestTagsMut.mutate(
                      { title: editSop.title, category: editSop.category || undefined, content: editSop.content || undefined },
                      {
                        onSuccess: (data) => {
                          if (data.tags.length > 0) {
                            const existing = editSop.tags ? editSop.tags.split(",").map(t => t.trim()).filter(Boolean) : [];
                            const merged = [...new Set([...existing, ...data.tags].map(t => t.toLowerCase()))];
                            setEditSop(s => s ? { ...s, tags: merged.join(", ") } : s);
                            toast.success(`Suggested ${data.tags.length} tags`);
                          } else {
                            toast.info("No tags suggested — try adding more content");
                          }
                        },
                        onError: () => toast.error("Tag suggestion failed"),
                      }
                    );
                  }}
                  title="AI-suggest tags based on title and content"
                >
                  {suggestTagsMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <><Tag className="w-3.5 h-3.5 mr-1" />Suggest</>}
                </Button>
              </div>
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
                  Expiry Date (optional)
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
                updateMut.mutate({ id: editSop.id, title: editSop.title, category: editSop.category || undefined, content: editSop.content || undefined, tags: editSop.tags || undefined, driveUrl: editSop.driveUrl || undefined, version: editSop.version || undefined, owner: editSop.owner || undefined, changeNote: editSop.changeNote || undefined });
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
          <div className="flex items-center justify-between px-5 py-3 flex-wrap gap-2" style={{ borderBottom: "1px solid rgba(245,158,11,0.15)" }}>
            <div className="flex items-center gap-2">
              <CalendarClock size={16} style={{ color: "#f59e0b" }} />
              <h2 className="text-sm font-semibold" style={{ color: "#fbbf24" }}>SOPs Expiring Within 30 Days</h2>
              {expiringSops && (
                <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(245,158,11,0.2)", color: "#f59e0b" }}>
                  {expiringSops.length}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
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
                  Send Digest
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
                <div key={s.id} className="flex items-center justify-between px-5 py-3 flex-wrap gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <TriangleAlert size={14} style={{ color: daysUntil(s.expires_at) <= 7 ? "#ef4444" : "#f59e0b", flexShrink: 0 }} />
                    <span className="text-sm font-medium truncate" style={{ color: "var(--foreground)" }}>{s.title}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full shrink-0" style={{
                      background: daysUntil(s.expires_at) <= 7 ? "rgba(239,68,68,0.15)" : "rgba(245,158,11,0.15)",
                      color: daysUntil(s.expires_at) <= 7 ? "#f87171" : "#f59e0b",
                    }}>
                      {daysUntil(s.expires_at) <= 0 ? 'Expired' : `${daysUntil(s.expires_at)}d left`}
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
        <VersionHistoryPanel
          sopId={historyForSopId}
          currentContent={(sops ?? []).find((s: any) => s.id === historyForSopId)?.content}
          onClose={() => setHistoryForSopId(null)}
        />
      )}

      {/* Recycle Bin Panel */}
      {showRecycleBin && (
        <div className="mt-6 rounded-xl border border-orange-500/30 bg-orange-500/5 p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Recycle size={16} className="text-orange-400" />
              <h2 className="text-sm font-semibold text-orange-300">SOP Recycle Bin</h2>
              <span className="text-xs text-orange-400/60 bg-orange-500/10 px-2 py-0.5 rounded-full">{deletedSops.length}</span>
            </div>
            <p className="text-xs text-muted-foreground">Permanently deleted after 90 days</p>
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
