import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SectionEditor } from "@/components/SectionEditor";
import {
  Megaphone, Pin, Archive, RotateCcw, Trash2, Edit3, Plus,
  Search, Filter, Clock, User, AlertTriangle, Package,
  FileText, ChevronDown, MoreVertical, ArrowLeft
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const CATEGORIES = [
  { value: "announcement", label: "Announcement", color: "bg-blue-500/20 text-primary border-blue-500/30", icon: Megaphone },
  { value: "product_update", label: "Product Update", color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30", icon: Package },
  { value: "policy", label: "Policy Change", color: "bg-amber-500/20 text-amber-400 border-amber-500/30", icon: FileText },
  { value: "shift_note", label: "Shift Note", color: "bg-purple-500/20 text-purple-400 border-purple-500/30", icon: Clock },
  { value: "general", label: "General", color: "bg-muted/20 text-muted-foreground border-border/30", icon: FileText },
];

const PRIORITIES = [
  { value: "normal", label: "Normal", color: "text-muted-foreground" },
  { value: "important", label: "Important", color: "text-amber-400" },
  { value: "urgent", label: "Urgent", color: "text-red-400" },
];

export default function TeamUpdatesHub() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterTeam, setFilterTeam] = useState("all");
  const [showArchived, setShowArchived] = useState(false);
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [editingPost, setEditingPost] = useState<any>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  // Form state
  const [form, setForm] = useState({
    title: "", body: "", category: "general" as any, priority: "normal" as any,
    teamSlug: "general", isPinned: false,
  });

  const { data: updates = [], isLoading, refetch } = trpc.teamUpdates.list.useQuery({
    teamSlug: filterTeam !== "all" ? filterTeam : undefined,
    category: filterCategory !== "all" ? filterCategory : undefined,
    includeArchived: showArchived,
    search: search || undefined,
  });

  const { data: teams = [] } = trpc.teamUpdates.listTeams.useQuery(undefined, { staleTime: STALE_STANDARD });

  const createMut = trpc.teamUpdates.create.useMutation({
    onSuccess: () => { toast.success("Update posted"); setShowNewDialog(false); resetForm(); refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const updateMut = trpc.teamUpdates.update.useMutation({
    onSuccess: () => { toast.success("Updated"); setEditingPost(null); resetForm(); refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const deleteMut = trpc.teamUpdates.delete.useMutation({
    onSuccess: () => { toast.success("Deleted"); refetch(); },
  });
  const archiveMut = trpc.teamUpdates.archive.useMutation({
    onSuccess: () => { toast.success("Archived"); refetch(); },
  });
  const restoreMut = trpc.teamUpdates.restore.useMutation({
    onSuccess: () => { toast.success("Restored"); refetch(); },
  });
  const pinMut = trpc.teamUpdates.togglePin.useMutation({
    onSuccess: () => { refetch(); },
  });

  const resetForm = () => setForm({ title: "", body: "", category: "general", priority: "normal", teamSlug: "general", isPinned: false });

  const openEdit = (post: any) => {
    setForm({
      title: post.title, body: post.body, category: post.category,
      priority: post.priority, teamSlug: post.teamSlug, isPinned: !!post.isPinned,
    });
    setEditingPost(post);
  };

  const handleSubmit = () => {
    if (!form.title.trim() || !form.body.trim()) { toast.error("Title and body required"); return; }
    if (editingPost) {
      updateMut.mutate({ id: editingPost.id, ...form });
    } else {
      createMut.mutate(form);
    }
  };

  const getCategoryMeta = (cat: string) => CATEGORIES.find(c => c.value === cat) || CATEGORIES[4];
  const getPriorityMeta = (pri: string) => PRIORITIES.find(p => p.value === pri) || PRIORITIES[0];

  const pinnedUpdates = (updates as any[]).filter((u: any) => u.isPinned && !u.isArchived);
  const regularUpdates = (updates as any[]).filter((u: any) => !u.isPinned || u.isArchived);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <div className="bg-background/80 border-b border-border/50 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Megaphone className="w-6 h-6 text-primary" />
              Team Updates Hub
            </h1>
            <p className="text-sm text-muted-foreground mt-1">Announcements, product updates, shift notes, and policy changes</p>
          </div>
          <Button onClick={() => { resetForm(); setShowNewDialog(true); }} className="bg-blue-600 hover:bg-blue-700 gap-1.5">
            <Plus className="w-4 h-4" /> New Update
          </Button>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 mt-4 flex-wrap">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search updates..."
              className="pl-9 bg-card/50 border-border text-foreground h-9" />
          </div>
          <Select value={filterCategory} onValueChange={setFilterCategory}>
            <SelectTrigger className="w-40 h-9 bg-card/50 border-border text-foreground">
              <Filter className="w-3 h-3 mr-1" /><SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-card border-border">
              <SelectItem value="all">All Categories</SelectItem>
              {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterTeam} onValueChange={setFilterTeam}>
            <SelectTrigger className="w-36 h-9 bg-card/50 border-border text-foreground">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-card border-border">
              <SelectItem value="all">All Teams</SelectItem>
              {(teams as any[]).map((t: any) => <SelectItem key={t.slug} value={t.slug}>{t.slug}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => setShowArchived(!showArchived)}
            className={`border-border h-9 ${showArchived ? "text-amber-400" : "text-muted-foreground"}`}>
            <Archive className="w-3 h-3 mr-1" /> {showArchived ? "Showing Archived" : "Show Archived"}
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="p-6 max-w-4xl mx-auto">
        {isLoading ? (
          <div className="text-center py-20 text-muted-foreground">Loading updates...</div>
        ) : (updates as any[]).length === 0 ? (
          <div className="text-center py-20">
            <Megaphone className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground">No updates yet. Post the first one!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Pinned section */}
            {pinnedUpdates.length > 0 && (
              <div className="mb-6">
                <div className="text-xs font-semibold text-amber-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                  <Pin className="w-3 h-3" /> Pinned
                </div>
                {pinnedUpdates.map((post: any) => (
                  <PostCard key={post.id} post={post} expanded={expandedId === post.id}
                    onToggle={() => setExpandedId(expandedId === post.id ? null : post.id)}
                    onEdit={() => openEdit(post)} onDelete={() => deleteMut.mutate({ id: post.id })}
                    onArchive={() => archiveMut.mutate({ id: post.id })}
                    onRestore={() => restoreMut.mutate({ id: post.id })}
                    onTogglePin={() => pinMut.mutate({ id: post.id })}
                    getCategoryMeta={getCategoryMeta} getPriorityMeta={getPriorityMeta} />
                ))}
              </div>
            )}

            {/* Regular posts */}
            {regularUpdates.map((post: any) => (
              <PostCard key={post.id} post={post} expanded={expandedId === post.id}
                onToggle={() => setExpandedId(expandedId === post.id ? null : post.id)}
                onEdit={() => openEdit(post)} onDelete={() => deleteMut.mutate({ id: post.id })}
                onArchive={() => archiveMut.mutate({ id: post.id })}
                onRestore={() => restoreMut.mutate({ id: post.id })}
                onTogglePin={() => pinMut.mutate({ id: post.id })}
                getCategoryMeta={getCategoryMeta} getPriorityMeta={getPriorityMeta} />
            ))}
          </div>
        )}
      </div>

      {/* New/Edit Dialog */}
      <Dialog open={showNewDialog || !!editingPost} onOpenChange={v => { if (!v) { setShowNewDialog(false); setEditingPost(null); resetForm(); } }}>
        <DialogContent className="bg-background border-border text-foreground max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingPost ? "Edit Update" : "Post New Update"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Title *</label>
              <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                placeholder="Update title..." className="bg-card border-border text-foreground" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Category</label>
                <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v as any }))}>
                  <SelectTrigger className="bg-card border-border text-foreground"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Priority</label>
                <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v as any }))}>
                  <SelectTrigger className="bg-card border-border text-foreground"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {PRIORITIES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Team</label>
                <Input value={form.teamSlug} onChange={e => setForm(f => ({ ...f, teamSlug: e.target.value }))}
                  placeholder="general" className="bg-card border-border text-foreground" />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Body *</label>
              <SectionEditor label="" value={form.body} onChange={v => setForm(f => ({ ...f, body: v }))}
                placeholder="Write your update here..." rows={8} context="team update announcement" />
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" checked={form.isPinned} onChange={e => setForm(f => ({ ...f, isPinned: e.target.checked }))}
                className="w-4 h-4" id="pin-check" />
              <label htmlFor="pin-check" className="text-sm text-foreground cursor-pointer flex items-center gap-1">
                <Pin className="w-3 h-3" /> Pin this update
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => { setShowNewDialog(false); setEditingPost(null); resetForm(); }}
                className="border-border text-foreground">Cancel</Button>
              <Button onClick={handleSubmit} className="bg-blue-600 hover:bg-blue-700"
                disabled={createMut.isPending || updateMut.isPending}>
                {editingPost ? "Save Changes" : "Post Update"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── PostCard Component ─────────────────────────────────────────────────────────
function PostCard({ post, expanded, onToggle, onEdit, onDelete, onArchive, onRestore, onTogglePin, getCategoryMeta, getPriorityMeta }: {
  post: any; expanded: boolean; onToggle: () => void; onEdit: () => void;
  onDelete: () => void; onArchive: () => void; onRestore: () => void; onTogglePin: () => void;
  getCategoryMeta: (c: string) => any; getPriorityMeta: (p: string) => any;
}) {
  const [showActions, setShowActions] = useState(false);
  const cat = getCategoryMeta(post.category);
  const pri = getPriorityMeta(post.priority);
  const CatIcon = cat.icon;

  return (
    <div className={`bg-card/30 border rounded-lg overflow-hidden transition-colors ${
      post.isArchived ? "border-border/30 opacity-60" :
      post.priority === "urgent" ? "border-red-500/30" :
      post.priority === "important" ? "border-amber-500/30" : "border-border/50"
    }`}>
      {/* Header */}
      <div className="px-4 py-3 flex items-start justify-between cursor-pointer hover:bg-card/20" role="button" tabIndex={0} onClick={onToggle}>
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <div className={`p-2 rounded-lg ${cat.color} mt-0.5`}>
            <CatIcon className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-semibold text-foreground text-sm">{post.title}</h3>
              {post.isPinned && <Pin className="w-3 h-3 text-amber-400" />}
              {post.isArchived && <Badge variant="outline" className="text-xs border-border text-muted-foreground">Archived</Badge>}
              {post.priority !== "normal" && (
                <Badge variant="outline" className={`text-xs ${pri.color} border-current/30`}>
                  {post.priority === "urgent" && <AlertTriangle className="w-3 h-3 mr-0.5" />}
                  {pri.label}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><User className="w-3 h-3" /> {post.authorName}</span>
              <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {new Date(post.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
              <Badge variant="outline" className={`text-xs ${cat.color}`}>{cat.label}</Badge>
              {post.teamSlug !== "general" && <Badge variant="outline" className="text-xs border-border text-muted-foreground">{post.teamSlug}</Badge>}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 ml-2">
          <div className="relative">
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
              onClick={e => { e.stopPropagation(); setShowActions(!showActions); }}>
              <MoreVertical className="w-4 h-4" />
            </Button>
            {showActions && (
              <div className="absolute right-0 top-8 bg-card border border-border rounded-lg shadow-xl z-50 py-1 w-40"
                onClick={e => e.stopPropagation()}>
                <button onClick={() => { onEdit(); setShowActions(false); }}
                  className="w-full px-3 py-1.5 text-left text-sm text-foreground hover:bg-muted flex items-center gap-2">
                  <Edit3 className="w-3 h-3" /> Edit
                </button>
                <button onClick={() => { onTogglePin(); setShowActions(false); }}
                  className="w-full px-3 py-1.5 text-left text-sm text-foreground hover:bg-muted flex items-center gap-2">
                  <Pin className="w-3 h-3" /> {post.isPinned ? "Unpin" : "Pin"}
                </button>
                {post.isArchived ? (
                  <button onClick={() => { onRestore(); setShowActions(false); }}
                    className="w-full px-3 py-1.5 text-left text-sm text-emerald-400 hover:bg-muted flex items-center gap-2">
                    <RotateCcw className="w-3 h-3" /> Restore
                  </button>
                ) : (
                  <button onClick={() => { onArchive(); setShowActions(false); }}
                    className="w-full px-3 py-1.5 text-left text-sm text-amber-400 hover:bg-muted flex items-center gap-2">
                    <Archive className="w-3 h-3" /> Archive
                  </button>
                )}
                <div className="border-t border-border my-1" />
                <button onClick={() => { if (confirm("Delete this update permanently?")) { onDelete(); } setShowActions(false); }}
                  className="w-full px-3 py-1.5 text-left text-sm text-red-400 hover:bg-muted flex items-center gap-2">
                  <Trash2 className="w-3 h-3" /> Delete
                </button>
              </div>
            )}
          </div>
          <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`} />
        </div>
      </div>

      {/* Expanded body */}
      {expanded && (
        <div className="px-4 pb-4 border-t border-border/30">
          <div className="pt-3 text-sm text-foreground leading-relaxed whitespace-pre-wrap">{post.body}</div>
        </div>
      )}
    </div>
  );
}
