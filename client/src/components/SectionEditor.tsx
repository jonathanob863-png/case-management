/**
 * SectionEditor — Universal inline section editor with:
 *  • Add / Edit / Delete per section
 *  • AI writing assistant (grammar, spelling, sentence improvement)
 *  • Archive button — snapshots current content to the archive table
 *  • Undo — reverts the last edit within the current session
 *  • Archive history drawer — browse & restore past archived versions
 *  • External search launcher — opens a configurable search URL in a new tab
 *
 * Usage:
 *   <SectionEditor
 *     label="Key Findings"
 *     value={form.keyFindings}
 *     onChange={(v) => setForm(f => ({ ...f, keyFindings: v }))}
 *     context="Financial crime investigation key findings"
 *     archiveConfig={{ module: "investigation_case_files", recordId: caseFile.id, sectionKey: "keyFindings" }}
 *   />
 */
import { useState, useRef, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Brain, Edit3, Trash2, Plus, Check, X,
  ChevronDown, ChevronUp, Loader2, Sparkles,
  CheckCircle, AlertCircle, RotateCcw, Copy,
  Archive, History, ExternalLink, Undo2
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
export interface ArchiveConfig {
  module: string;
  recordId: number;
  sectionKey: string;
}

export interface SearchLauncherConfig {
  label: string;
  buildUrl: (text: string) => string;
  icon?: React.ReactNode;
}

export interface SectionEditorProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  context?: string;
  rows?: number;
  listMode?: boolean;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  guidance?: string;
  accentClass?: string;
  allowAddItems?: boolean;
  mono?: boolean;
  readOnly?: boolean;
  className?: string;
  /** Archive configuration — enables archive/restore functionality */
  archiveConfig?: ArchiveConfig;
  /** External search launchers — opens search in new browser tab */
  searchLaunchers?: SearchLauncherConfig[];
}

// ─── AI Suggestion Overlay ────────────────────────────────────────────────────
function AiSuggestionOverlay({
  original,
  suggestion,
  onAccept,
  onReject,
  onClose,
}: {
  original: string;
  suggestion: string;
  onAccept: () => void;
  onReject: () => void;
  onClose: () => void;
}) {
  const [view, setView] = useState<"suggestion" | "diff">("suggestion");

  const buildDiff = () => {
    const origWords = original.split(/\s+/);
    const suggWords = suggestion.split(/\s+/);
    const result: { word: string; type: "same" | "added" | "removed" }[] = [];
    const maxLen = Math.max(origWords.length, suggWords.length);
    for (let i = 0; i < maxLen; i++) {
      const o = origWords[i];
      const s = suggWords[i];
      if (o === s) {
        result.push({ word: s, type: "same" });
      } else {
        if (o) result.push({ word: o, type: "removed" });
        if (s) result.push({ word: s, type: "added" });
      }
    }
    return result;
  };

  return (
    <div className="mt-2 bg-[#0d1a30] border border-blue-500/30 rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 bg-blue-500/10 border-b border-blue-500/20">
        <div className="flex items-center gap-2">
          <Sparkles size={14} className="text-blue-400" />
          <span className="text-blue-300 text-xs font-medium">AI Writing Suggestion</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setView(v => v === "suggestion" ? "diff" : "suggestion")}
            className="text-xs text-foreground/40 hover:text-foreground/70 px-2 py-0.5 rounded border border-white/10 hover:border-white/20 transition-all"
          >
            {view === "suggestion" ? "Show changes" : "Show result"}
          </button>
          <button onClick={onClose} className="text-foreground/30 hover:text-foreground/60 ml-1">
            <X size={14} />
          </button>
        </div>
      </div>
      <div className="p-4">
        {view === "suggestion" ? (
          <div className="text-foreground/80 text-sm whitespace-pre-wrap leading-relaxed">{suggestion}</div>
        ) : (
          <div className="text-sm leading-relaxed flex flex-wrap gap-x-1">
            {buildDiff().map((item, i) => (
              <span
                key={i}
                className={
                  item.type === "added"
                    ? "bg-emerald-500/20 text-emerald-300 px-0.5 rounded"
                    : item.type === "removed"
                    ? "bg-red-500/20 text-red-300 px-0.5 rounded line-through"
                    : "text-foreground/70"
                }
              >
                {item.word}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="flex gap-2 px-4 pb-3">
        <Button size="sm" onClick={onAccept} className="bg-emerald-600 hover:bg-emerald-700 text-foreground gap-1.5 text-xs">
          <CheckCircle size={12} /> Accept
        </Button>
        <Button size="sm" variant="outline" onClick={onReject} className="border-white/10 text-foreground/60 hover:text-foreground gap-1.5 text-xs">
          <RotateCcw size={12} /> Reject
        </Button>
        <button
          onClick={() => { navigator.clipboard.writeText(suggestion); toast.success("Copied to clipboard"); }}
          className="ml-auto text-foreground/30 hover:text-foreground/60 transition-all"
          title="Copy suggestion"
        >
          <Copy size={14} />
        </button>
      </div>
    </div>
  );
}

// ─── Archive History Drawer ──────────────────────────────────────────────────
function ArchiveHistoryDrawer({
  config,
  onRestore,
  onClose,
}: {
  config: ArchiveConfig;
  onRestore: (content: string) => void;
  onClose: () => void;
}) {
  const { data: archives = [], refetch } = trpc.sectionArchive.list.useQuery({
    module: config.module,
    recordId: config.recordId,
    sectionKey: config.sectionKey,
  });

  const restoreMutation = trpc.sectionArchive.restore.useMutation({
    onSuccess: (data) => {
      onRestore(data.content);
      refetch();
      toast.success("Archived version restored");
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.sectionArchive.delete.useMutation({
    onSuccess: () => { refetch(); toast.success("Archive entry deleted"); },
    onError: (e) => toast.error(e.message),
  });

  const [expandedId, setExpandedId] = useState<number | null>(null);

  return (
    <div className="mt-2 bg-[#0a1020] border border-white/15 rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 bg-white/5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <History size={14} className="text-amber-400" />
          <span className="text-amber-300 text-xs font-medium">Archive History</span>
          <Badge className="bg-white/10 text-foreground/40 text-xs">{archives.length}</Badge>
        </div>
        <button onClick={onClose} className="text-foreground/30 hover:text-foreground/60">
          <X size={14} />
        </button>
      </div>

      <div className="max-h-72 overflow-y-auto divide-y divide-white/5">
        {archives.length === 0 ? (
          <div className="px-4 py-8 text-center text-foreground/20 text-sm italic">
            No archived versions yet
          </div>
        ) : (
          (archives as any[]).map((a: any) => (
            <div key={a.id} className="px-4 py-3 hover:bg-white/3 transition-all">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <span className="text-foreground/50 text-xs">
                    {new Date(a.archivedAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                    {" "}
                    {new Date(a.archivedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                  <span className="text-foreground/30 text-xs">by {a.archivedBy}</span>
                  {a.restoredAt && <Badge className="bg-emerald-500/15 text-emerald-400 text-xs">Restored</Badge>}
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => setExpandedId(expandedId === a.id ? null : a.id)}
                    className="text-xs text-foreground/40 hover:text-foreground/70 px-1.5 py-0.5 rounded hover:bg-white/10 transition-all"
                  >
                    {expandedId === a.id ? "Hide" : "Preview"}
                  </button>
                  <button
                    onClick={() => restoreMutation.mutate({ id: a.id })}
                    disabled={restoreMutation.isPending}
                    className="text-xs text-blue-400 hover:text-blue-300 px-1.5 py-0.5 rounded hover:bg-blue-500/15 transition-all"
                  >
                    Restore
                  </button>
                  <button
                    onClick={() => { if (confirm("Permanently delete this archive entry?")) deleteMutation.mutate({ id: a.id }); }}
                    className="text-xs text-red-400/60 hover:text-red-400 px-1.5 py-0.5 rounded hover:bg-red-500/15 transition-all"
                  >
                    <Trash2 size={10} />
                  </button>
                </div>
              </div>
              {a.notes && <div className="text-foreground/30 text-xs mb-1">{a.notes}</div>}
              {expandedId === a.id && (
                <div className="mt-2 bg-black/30 border border-white/10 rounded-lg p-3 text-foreground/60 text-xs whitespace-pre-wrap max-h-40 overflow-y-auto font-mono">
                  {a.content}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ─── List Item Editor ─────────────────────────────────────────────────────────
function ListItemEditor({
  items,
  onChange,
  context,
  mono,
  placeholder,
}: {
  items: string[];
  onChange: (items: string[]) => void;
  context?: string;
  mono?: boolean;
  placeholder?: string;
}) {
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editValue, setEditValue] = useState("");
  const [addValue, setAddValue] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [aiLoading, setAiLoading] = useState<number | null>(null);
  const [aiSuggestion, setAiSuggestion] = useState<{ idx: number; text: string } | null>(null);

  const improveMutation = trpc.aiWriting.improve.useMutation({
    onSuccess: (data, variables) => {
      const idx = variables.itemIndex ?? -1;
      setAiSuggestion({ idx, text: data.improved });
      setAiLoading(null);
    },
    onError: (e) => { toast.error(`AI error: ${e.message}`); setAiLoading(null); },
  });

  const startEdit = (idx: number) => {
    setEditingIdx(idx);
    setEditValue(items[idx]);
  };

  const saveEdit = () => {
    if (editingIdx === null) return;
    const updated = [...items];
    updated[editingIdx] = editValue;
    onChange(updated);
    setEditingIdx(null);
    setEditValue("");
  };

  const deleteItem = (idx: number) => {
    onChange(items.filter((_, i) => i !== idx));
    if (aiSuggestion?.idx === idx) setAiSuggestion(null);
  };

  const addItem = () => {
    if (!addValue.trim()) return;
    onChange([...items, addValue.trim()]);
    setAddValue("");
    setShowAdd(false);
  };

  const runAi = (idx: number, text: string) => {
    setAiLoading(idx);
    setAiSuggestion(null);
    improveMutation.mutate({ text, context, itemIndex: idx });
  };

  return (
    <div className="space-y-1.5">
      {items.map((item, idx) => (
        <div key={idx}>
          {editingIdx === idx ? (
            <div className="flex gap-2 items-start">
              <Textarea
                value={editValue}
                onChange={e => setEditValue(e.target.value)}
                className={`flex-1 bg-black/30 border-blue-500/40 text-foreground text-sm resize-none ${mono ? "font-mono" : ""}`}
                rows={2}
                autoFocus
              />
              <div className="flex flex-col gap-1">
                <Button size="sm" onClick={saveEdit} className="bg-emerald-600 hover:bg-emerald-700 text-foreground h-7 w-7 p-0">
                  <Check size={12} />
                </Button>
                <Button size="sm" variant="outline" onClick={() => setEditingIdx(null)} className="border-white/10 text-foreground/50 h-7 w-7 p-0">
                  <X size={12} />
                </Button>
              </div>
            </div>
          ) : (
            <div className="group flex items-start gap-2 p-2.5 rounded-lg border border-transparent hover:bg-white/5 hover:border-white/10 transition-all">
              <span className="text-foreground/30 text-xs mt-0.5 flex-shrink-0 w-5 text-right">{idx + 1}.</span>
              <div className={`flex-1 text-sm text-foreground/80 ${mono ? "font-mono" : ""}`}>{item}</div>
              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-all flex-shrink-0">
                <button
                  onClick={() => runAi(idx, item)}
                  disabled={aiLoading === idx}
                  className="w-6 h-6 rounded flex items-center justify-center text-blue-400 hover:bg-blue-500/20 transition-all"
                  title="AI writing assistant"
                >
                  {aiLoading === idx ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                </button>
                <button onClick={() => startEdit(idx)} className="w-6 h-6 rounded flex items-center justify-center text-foreground/40 hover:bg-white/10 transition-all" title="Edit">
                  <Edit3 size={11} />
                </button>
                <button onClick={() => deleteItem(idx)} className="w-6 h-6 rounded flex items-center justify-center text-red-400/60 hover:bg-red-500/20 transition-all" title="Delete">
                  <Trash2 size={11} />
                </button>
              </div>
            </div>
          )}
          {aiSuggestion?.idx === idx && (
            <div className="ml-7">
              <AiSuggestionOverlay
                original={item}
                suggestion={aiSuggestion.text}
                onAccept={() => {
                  const updated = [...items];
                  updated[idx] = aiSuggestion.text;
                  onChange(updated);
                  setAiSuggestion(null);
                  toast.success("AI suggestion accepted");
                }}
                onReject={() => setAiSuggestion(null)}
                onClose={() => setAiSuggestion(null)}
              />
            </div>
          )}
        </div>
      ))}

      {showAdd ? (
        <div className="flex gap-2 items-start mt-2">
          <Textarea
            value={addValue}
            onChange={e => setAddValue(e.target.value)}
            placeholder={placeholder || "Enter new item..."}
            className={`flex-1 bg-black/30 border-white/20 text-foreground text-sm resize-none ${mono ? "font-mono" : ""}`}
            rows={2}
            autoFocus
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); addItem(); } }}
          />
          <div className="flex flex-col gap-1">
            <Button size="sm" onClick={addItem} className="bg-blue-600 hover:bg-blue-700 text-foreground h-7 w-7 p-0">
              <Check size={12} />
            </Button>
            <Button size="sm" variant="outline" onClick={() => { setShowAdd(false); setAddValue(""); }} className="border-white/10 text-foreground/50 h-7 w-7 p-0">
              <X size={12} />
            </Button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-1.5 text-xs text-foreground/30 hover:text-foreground/60 px-2 py-1.5 rounded-lg hover:bg-white/5 transition-all border border-dashed border-white/10 hover:border-white/20 w-full mt-1"
        >
          <Plus size={12} /> Add item
        </button>
      )}
    </div>
  );
}

// ─── Main SectionEditor ───────────────────────────────────────────────────────
export function SectionEditor({
  label,
  value,
  onChange,
  placeholder,
  context,
  rows = 5,
  listMode = false,
  collapsible = false,
  defaultCollapsed = false,
  guidance,
  accentClass = "text-foreground/60",
  allowAddItems = false,
  mono = false,
  readOnly = false,
  className = "",
  archiveConfig,
  searchLaunchers,
}: SectionEditorProps) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);
  const [isEditing, setIsEditing] = useState(false);
  const [editBuffer, setEditBuffer] = useState(value);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [showArchiveHistory, setShowArchiveHistory] = useState(false);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Sync editBuffer when value changes externally
  useEffect(() => {
    if (!isEditing) setEditBuffer(value);
  }, [value, isEditing]);

  const improveMutation = trpc.aiWriting.improve.useMutation({
    onSuccess: (data) => {
      setAiSuggestion(data.improved);
      setAiLoading(false);
    },
    onError: (e) => {
      toast.error(`AI writing assistant: ${e.message}`);
      setAiLoading(false);
    },
  });

  const archiveMutation = trpc.sectionArchive.archive.useMutation({
    onSuccess: () => toast.success(`${label} archived successfully`),
    onError: (e) => toast.error(`Archive failed: ${e.message}`),
  });

  const listItems = listMode
    ? value.split("\n").filter(l => l.trim().length > 0)
    : [];

  const startEdit = () => {
    setEditBuffer(value);
    setIsEditing(true);
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  const saveEdit = () => {
    // Push current value to undo stack before saving
    if (value && value !== editBuffer) {
      setUndoStack(prev => [...prev.slice(-9), value]);
    }
    onChange(editBuffer);
    setIsEditing(false);
    setAiSuggestion(null);
  };

  const cancelEdit = () => {
    setEditBuffer(value);
    setIsEditing(false);
    setAiSuggestion(null);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) {
      toast.error("Nothing to undo");
      return;
    }
    const prev = undoStack[undoStack.length - 1];
    setUndoStack(s => s.slice(0, -1));
    onChange(prev);
    toast.success("Reverted to previous version");
  };

  const handleArchive = () => {
    if (!archiveConfig) return;
    if (!value || !value.trim()) {
      toast.error("Nothing to archive — section is empty");
      return;
    }
    archiveMutation.mutate({
      module: archiveConfig.module,
      recordId: archiveConfig.recordId,
      sectionKey: archiveConfig.sectionKey,
      content: value,
    });
  };

  const handleClearSection = () => {
    if (!value || !value.trim()) return;
    if (!confirm(`Clear "${label}"? The current content will be lost. Consider archiving first.`)) return;
    setUndoStack(prev => [...prev.slice(-9), value]);
    onChange("");
    toast.success(`${label} cleared`);
  };

  const runAi = () => {
    const textToImprove = isEditing ? editBuffer : value;
    if (!textToImprove.trim()) {
      toast.error("Nothing to improve — add some text first");
      return;
    }
    setAiLoading(true);
    setAiSuggestion(null);
    improveMutation.mutate({ text: textToImprove, context });
  };

  const acceptSuggestion = () => {
    if (!aiSuggestion) return;
    setUndoStack(prev => [...prev.slice(-9), value]);
    onChange(aiSuggestion);
    setEditBuffer(aiSuggestion);
    setAiSuggestion(null);
    toast.success("AI suggestion accepted");
  };

  const isEmpty = !value || value.trim().length === 0;

  return (
    <div className={`bg-white/4 border border-white/8 rounded-xl overflow-hidden ${className}`}>
      {/* Section Header */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/8 bg-white/3">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {collapsible && (
            <button onClick={() => setIsCollapsed(c => !c)} className="text-foreground/30 hover:text-foreground/60 transition-all">
              {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
            </button>
          )}
          <span className={`text-xs font-semibold uppercase tracking-wide ${accentClass}`}>{label}</span>
          {isEmpty && !isEditing && (
            <Badge className="bg-amber-500/15 text-amber-400 border-amber-500/20 border text-xs">Empty</Badge>
          )}
        </div>

        {!readOnly && !isCollapsed && (
          <div className="flex items-center gap-1">
            {/* Search launchers */}
            {searchLaunchers && searchLaunchers.length > 0 && value.trim() && (
              <div className="flex items-center gap-0.5 mr-1 border-r border-white/10 pr-1">
                {searchLaunchers.map((sl, i) => (
                  <button
                    key={i}
                    onClick={() => window.open(sl.buildUrl(value.trim().split("\n")[0]), "_blank")}
                    className="flex items-center gap-1 px-1.5 py-1 rounded text-xs text-foreground/40 hover:bg-white/10 hover:text-foreground/70 transition-all"
                    title={`Search: ${sl.label}`}
                  >
                    {sl.icon || <ExternalLink size={10} />}
                    <span className="hidden lg:inline">{sl.label}</span>
                  </button>
                ))}
              </div>
            )}

            {/* AI button */}
            <button
              onClick={runAi}
              disabled={aiLoading || isEmpty}
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-all ${
                aiLoading ? "text-blue-400/60 cursor-not-allowed" : "text-blue-400 hover:bg-blue-500/15 hover:text-blue-300"
              }`}
              title="AI writing assistant — grammar, spelling, sentence improvement"
            >
              {aiLoading ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
              <span className="hidden sm:inline">AI</span>
            </button>

            {/* Undo */}
            {undoStack.length > 0 && (
              <button
                onClick={handleUndo}
                className="flex items-center gap-1 px-2 py-1 rounded text-xs text-amber-400 hover:bg-amber-500/15 transition-all"
                title={`Undo (${undoStack.length} version${undoStack.length > 1 ? "s" : ""} available)`}
              >
                <Undo2 size={12} />
              </button>
            )}

            {/* Archive */}
            {archiveConfig && (
              <>
                <button
                  onClick={handleArchive}
                  disabled={isEmpty || archiveMutation.isPending}
                  className="flex items-center gap-1 px-2 py-1 rounded text-xs text-purple-400 hover:bg-purple-500/15 hover:text-purple-300 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                  title="Archive current content"
                >
                  {archiveMutation.isPending ? <Loader2 size={12} className="animate-spin" /> : <Archive size={12} />}
                </button>
                <button
                  onClick={() => setShowArchiveHistory(!showArchiveHistory)}
                  className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-all ${
                    showArchiveHistory ? "text-amber-300 bg-amber-500/15" : "text-foreground/40 hover:bg-white/10 hover:text-foreground/70"
                  }`}
                  title="View archive history"
                >
                  <History size={12} />
                </button>
              </>
            )}

            {isEditing ? (
              <>
                <button onClick={saveEdit} className="flex items-center gap-1 px-2 py-1 rounded text-xs text-emerald-400 hover:bg-emerald-500/15 transition-all">
                  <Check size={12} /> Save
                </button>
                <button onClick={cancelEdit} className="flex items-center gap-1 px-2 py-1 rounded text-xs text-foreground/40 hover:bg-white/10 transition-all">
                  <X size={12} /> Cancel
                </button>
              </>
            ) : (
              <>
                <button onClick={startEdit} className="flex items-center gap-1 px-2 py-1 rounded text-xs text-foreground/50 hover:bg-white/10 hover:text-foreground/80 transition-all">
                  <Edit3 size={12} /> Edit
                </button>
                {value && (
                  <button
                    onClick={handleClearSection}
                    className="flex items-center gap-1 px-2 py-1 rounded text-xs text-red-400/60 hover:bg-red-500/15 hover:text-red-400 transition-all"
                    title="Clear section"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Guidance */}
      {guidance && !isCollapsed && (
        <div className="px-4 py-2 bg-white/2 border-b border-white/5">
          <p className="text-foreground/35 text-xs">{guidance}</p>
        </div>
      )}

      {/* Content */}
      {!isCollapsed && (
        <div className="p-4">
          {listMode && !isEditing ? (
            <ListItemEditor
              items={listItems}
              onChange={(items) => onChange(items.join("\n"))}
              context={context}
              mono={mono}
              placeholder={placeholder}
            />
          ) : isEditing ? (
            <Textarea
              ref={textareaRef}
              value={editBuffer}
              onChange={e => setEditBuffer(e.target.value)}
              placeholder={placeholder || `Enter ${label.toLowerCase()}...`}
              className={`w-full bg-black/30 border-blue-500/30 text-foreground text-sm resize-none focus:border-blue-500/60 ${mono ? "font-mono" : ""}`}
              rows={rows}
            />
          ) : (
            <div
              className={`text-sm text-foreground/75 whitespace-pre-wrap min-h-[60px] cursor-pointer rounded-lg p-1 -m-1 hover:bg-white/3 transition-all ${mono ? "font-mono" : ""}`}
              onClick={readOnly ? undefined : startEdit}
              title={readOnly ? undefined : "Click to edit"}
            >
              {isEmpty ? (
                <span className="text-foreground/20 italic">
                  {placeholder || `Click Edit to add ${label.toLowerCase()}...`}
                </span>
              ) : value}
            </div>
          )}

          {/* AI Suggestion overlay */}
          {aiSuggestion && !listMode && (
            <AiSuggestionOverlay
              original={isEditing ? editBuffer : value}
              suggestion={aiSuggestion}
              onAccept={acceptSuggestion}
              onReject={() => setAiSuggestion(null)}
              onClose={() => setAiSuggestion(null)}
            />
          )}

          {/* Archive History Drawer */}
          {showArchiveHistory && archiveConfig && (
            <ArchiveHistoryDrawer
              config={archiveConfig}
              onRestore={(content) => {
                setUndoStack(prev => [...prev.slice(-9), value]);
                onChange(content);
                setShowArchiveHistory(false);
              }}
              onClose={() => setShowArchiveHistory(false)}
            />
          )}
        </div>
      )}
    </div>
  );
}

// ─── Evidence Register Editor ─────────────────────────────────────────────────
export interface EvidenceItem {
  ref: string;
  type: string;
  description: string;
  source: string;
  dateObtained: string;
}

export function EvidenceRegisterEditor({
  value,
  onChange,
  readOnly = false,
  archiveConfig,
}: {
  value: string;
  onChange: (v: string) => void;
  readOnly?: boolean;
  archiveConfig?: ArchiveConfig;
}) {
  const parseItems = (raw: string): EvidenceItem[] =>
    raw.split("\n")
      .filter(l => l.trim())
      .map(line => {
        const parts = line.split("|").map(p => p.trim());
        return {
          ref: parts[0] || "",
          type: parts[1] || "",
          description: parts[2] || "",
          source: parts[3] || "",
          dateObtained: parts[4] || "",
        };
      });

  const serialise = (items: EvidenceItem[]): string =>
    items.map(i => `${i.ref} | ${i.type} | ${i.description} | ${i.source} | ${i.dateObtained}`).join("\n");

  const [items, setItems] = useState<EvidenceItem[]>(() => parseItems(value));
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editItem, setEditItem] = useState<EvidenceItem | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newItem, setNewItem] = useState<EvidenceItem>({ ref: "", type: "", description: "", source: "", dateObtained: "" });
  const [aiLoading, setAiLoading] = useState<number | null>(null);
  const [aiSuggestion, setAiSuggestion] = useState<{ idx: number; text: string } | null>(null);
  const [showArchiveHistory, setShowArchiveHistory] = useState(false);

  const improveMutation = trpc.aiWriting.improve.useMutation({
    onSuccess: (data, variables) => {
      setAiSuggestion({ idx: variables.itemIndex ?? -1, text: data.improved });
      setAiLoading(null);
    },
    onError: (e) => { toast.error(e.message); setAiLoading(null); },
  });

  const archiveMutation = trpc.sectionArchive.archive.useMutation({
    onSuccess: () => toast.success("Evidence register archived"),
    onError: (e) => toast.error(e.message),
  });

  // Sync items when value changes externally
  useEffect(() => {
    setItems(parseItems(value));
  }, [value]);

  const commit = (updated: EvidenceItem[]) => {
    setItems(updated);
    onChange(serialise(updated));
  };

  const startEdit = (idx: number) => {
    setEditingIdx(idx);
    setEditItem({ ...items[idx] });
  };

  const saveEdit = () => {
    if (editingIdx === null || !editItem) return;
    const updated = [...items];
    updated[editingIdx] = editItem;
    commit(updated);
    setEditingIdx(null);
    setEditItem(null);
  };

  const deleteItem = (idx: number) => {
    commit(items.filter((_, i) => i !== idx));
  };

  const addItem = () => {
    if (!newItem.description.trim()) return;
    const nextRef = `E${String(items.length + 1).padStart(3, "0")}`;
    commit([...items, { ...newItem, ref: newItem.ref || nextRef }]);
    setNewItem({ ref: "", type: "", description: "", source: "", dateObtained: "" });
    setShowAdd(false);
  };

  const EVIDENCE_TYPES = ["Document", "Financial Record", "Digital Evidence", "Witness Statement", "OSINT", "Photograph", "Video", "Audio", "Forensic Report", "Legal Order", "Other"];

  const FieldInput = ({ label, value, onChange: onFieldChange, wide }: { label: string; value: string; onChange: (v: string) => void; wide?: boolean }) => (
    <div className={wide ? "col-span-2" : ""}>
      <label className="text-foreground/30 text-xs mb-0.5 block">{label}</label>
      <input
        value={value}
        onChange={e => onFieldChange(e.target.value)}
        className="w-full bg-black/30 border border-white/10 rounded-lg px-2 py-1.5 text-foreground text-xs focus:border-blue-500/40 focus:outline-none"
      />
    </div>
  );

  return (
    <div className="bg-white/4 border border-white/8 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/8 bg-white/3">
        <span className="text-xs font-semibold uppercase tracking-wide text-foreground/60">Evidence Register</span>
        <div className="flex items-center gap-2">
          <span className="text-foreground/30 text-xs">{items.length} item{items.length !== 1 ? "s" : ""}</span>
          {archiveConfig && (
            <>
              <button
                onClick={() => {
                  if (!value.trim()) { toast.error("Nothing to archive"); return; }
                  archiveMutation.mutate({ module: archiveConfig.module, recordId: archiveConfig.recordId, sectionKey: archiveConfig.sectionKey, content: value });
                }}
                disabled={archiveMutation.isPending}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded text-xs text-purple-400 hover:bg-purple-500/15 transition-all"
                title="Archive evidence register"
              >
                <Archive size={11} />
              </button>
              <button
                onClick={() => setShowArchiveHistory(!showArchiveHistory)}
                className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-xs transition-all ${showArchiveHistory ? "text-amber-300 bg-amber-500/15" : "text-foreground/40 hover:bg-white/10"}`}
                title="Archive history"
              >
                <History size={11} />
              </button>
            </>
          )}
          {!readOnly && (
            <button
              onClick={() => setShowAdd(true)}
              className="flex items-center gap-1 px-2 py-1 rounded text-xs text-blue-400 hover:bg-blue-500/15 transition-all"
            >
              <Plus size={12} /> Add Evidence
            </button>
          )}
        </div>
      </div>

      {/* Archive History */}
      {showArchiveHistory && archiveConfig && (
        <ArchiveHistoryDrawer
          config={archiveConfig}
          onRestore={(content) => {
            onChange(content);
            setShowArchiveHistory(false);
          }}
          onClose={() => setShowArchiveHistory(false)}
        />
      )}

      {/* Column Headers */}
      <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-white/2 border-b border-white/5 text-foreground/30 text-xs font-medium">
        <div className="col-span-1">Ref</div>
        <div className="col-span-2">Type</div>
        <div className="col-span-4">Description</div>
        <div className="col-span-3">Source</div>
        <div className="col-span-2">Date</div>
      </div>

      {/* Items */}
      <div className="divide-y divide-white/5">
        {items.length === 0 && (
          <div className="px-4 py-6 text-center text-foreground/20 text-sm italic">
            No evidence logged yet — click "Add Evidence" to begin
          </div>
        )}
        {items.map((item, idx) => (
          <div key={idx}>
            {editingIdx === idx && editItem ? (
              <div className="p-4 bg-blue-500/5 border-l-2 border-blue-500/40">
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <FieldInput label="Reference" value={editItem.ref} onChange={v => setEditItem(e => ({ ...e!, ref: v }))} />
                  <div>
                    <label className="text-foreground/30 text-xs mb-0.5 block">Type</label>
                    <select
                      value={editItem.type}
                      onChange={e => setEditItem(ei => ({ ...ei!, type: e.target.value }))}
                      className="w-full bg-black/30 border border-white/10 rounded-lg px-2 py-1.5 text-foreground text-xs focus:border-blue-500/40 focus:outline-none"
                    >
                      {EVIDENCE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <FieldInput label="Description" value={editItem.description} onChange={v => setEditItem(e => ({ ...e!, description: v }))} wide />
                  <FieldInput label="Source" value={editItem.source} onChange={v => setEditItem(e => ({ ...e!, source: v }))} />
                  <FieldInput label="Date Obtained" value={editItem.dateObtained} onChange={v => setEditItem(e => ({ ...e!, dateObtained: v }))} />
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={saveEdit} className="bg-emerald-600 hover:bg-emerald-700 text-foreground text-xs gap-1"><Check size={11} /> Save</Button>
                  <Button size="sm" variant="outline" onClick={() => { setEditingIdx(null); setEditItem(null); }} className="border-white/10 text-foreground/50 text-xs gap-1"><X size={11} /> Cancel</Button>
                </div>
              </div>
            ) : (
              <div className="group grid grid-cols-12 gap-2 px-4 py-2.5 hover:bg-white/3 transition-all items-start">
                <div className="col-span-1 text-foreground/50 text-xs font-mono">{item.ref}</div>
                <div className="col-span-2 text-foreground/50 text-xs">{item.type}</div>
                <div className="col-span-4 text-foreground/80 text-xs">{item.description}</div>
                <div className="col-span-3 text-foreground/50 text-xs">{item.source}</div>
                <div className="col-span-1 text-foreground/40 text-xs">{item.dateObtained}</div>
                {!readOnly && (
                  <div className="col-span-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-all justify-end">
                    <button
                      onClick={() => { setAiLoading(idx); improveMutation.mutate({ text: item.description, context: "evidence description for investigation report", itemIndex: idx }); }}
                      disabled={aiLoading === idx}
                      className="w-5 h-5 rounded flex items-center justify-center text-blue-400 hover:bg-blue-500/20 transition-all"
                      title="AI improve description"
                    >
                      {aiLoading === idx ? <Loader2 size={10} className="animate-spin" /> : <Sparkles size={10} />}
                    </button>
                    <button onClick={() => startEdit(idx)} className="w-5 h-5 rounded flex items-center justify-center text-foreground/40 hover:bg-white/10 transition-all" title="Edit">
                      <Edit3 size={10} />
                    </button>
                    <button onClick={() => deleteItem(idx)} className="w-5 h-5 rounded flex items-center justify-center text-red-400/60 hover:bg-red-500/20 transition-all" title="Delete">
                      <Trash2 size={10} />
                    </button>
                  </div>
                )}
              </div>
            )}

            {aiSuggestion?.idx === idx && (
              <div className="px-4 pb-3">
                <AiSuggestionOverlay
                  original={item.description}
                  suggestion={aiSuggestion.text}
                  onAccept={() => {
                    const updated = [...items];
                    updated[idx] = { ...updated[idx], description: aiSuggestion.text };
                    commit(updated);
                    setAiSuggestion(null);
                    toast.success("Description updated");
                  }}
                  onReject={() => setAiSuggestion(null)}
                  onClose={() => setAiSuggestion(null)}
                />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Add new evidence form */}
      {showAdd && (
        <div className="p-4 bg-blue-500/5 border-t border-blue-500/20">
          <div className="text-blue-400 text-xs font-medium mb-3">New Evidence Item</div>
          <div className="grid grid-cols-2 gap-3 mb-3">
            <FieldInput label="Reference (auto if blank)" value={newItem.ref} onChange={v => setNewItem(n => ({ ...n, ref: v }))} />
            <div>
              <label className="text-foreground/30 text-xs mb-0.5 block">Type</label>
              <select
                value={newItem.type}
                onChange={e => setNewItem(n => ({ ...n, type: e.target.value }))}
                className="w-full bg-black/30 border border-white/10 rounded-lg px-2 py-1.5 text-foreground text-xs focus:border-blue-500/40 focus:outline-none"
              >
                <option value="">Select type...</option>
                {EVIDENCE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <FieldInput label="Description *" value={newItem.description} onChange={v => setNewItem(n => ({ ...n, description: v }))} wide />
            <FieldInput label="Source" value={newItem.source} onChange={v => setNewItem(n => ({ ...n, source: v }))} />
            <FieldInput label="Date Obtained" value={newItem.dateObtained} onChange={v => setNewItem(n => ({ ...n, dateObtained: v }))} />
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={addItem} disabled={!newItem.description.trim()} className="bg-blue-600 hover:bg-blue-700 text-foreground text-xs gap-1"><Plus size={11} /> Add</Button>
            <Button size="sm" variant="outline" onClick={() => setShowAdd(false)} className="border-white/10 text-foreground/50 text-xs gap-1"><X size={11} /> Cancel</Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default SectionEditor;
