import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Blocks, Search, Plus, Edit3, Copy, Trash2, RotateCcw, ChevronRight,
  FileText, Shield, BookOpen, ClipboardList, Eye, Save, X,
  CheckCircle2, AlertTriangle, Layers, Filter, FolderOpen
} from "lucide-react";
import SopDownloadButton from "@/components/SopDownloadButton";
import { STALE_STATIC } from "../lib/queryConfig";

const CATEGORY_META: Record<string, { label: string; icon: React.ReactNode; color: string; desc: string }> = {
  case: { label: "Case Templates", icon: <FolderOpen size={16} />, color: "text-blue-400", desc: "Service request & case type definitions with SLAs, PHC, and search requirements" },
  report: { label: "Report Templates", icon: <FileText size={16} />, color: "text-emerald-400", desc: "Structured report section layouts for IR, Due Diligence, ORP, RA, FinCrime, Crypto" },
  playbook: { label: "IR Playbooks", icon: <Shield size={16} />, color: "text-red-400", desc: "Incident response playbooks with MITRE ATT&CK mapping and step-by-step procedures" },
  review: { label: "Review Templates", icon: <ClipboardList size={16} />, color: "text-purple-400", desc: "Periodic intelligence review structures for country, subject, topic, and incident reviews" },
  search: { label: "Search Configs", icon: <Search size={16} />, color: "text-cyan-400", desc: "OSINT and monitoring search configurations and saved queries" },
  sop: { label: "SOP Templates", icon: <BookOpen size={16} />, color: "text-amber-400", desc: "Standard operating procedures and working instructions" },
};

const ALL_CATEGORIES = Object.keys(CATEGORY_META);

export default function TemplateManager() {
  const { user } = useAuth();
  const [activeCategory, setActiveCategory] = useState<string>("case");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingTemplate, setEditingTemplate] = useState<any>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<any>(null);

  const summaryQ = trpc.templateManager.getCategorySummary.useQuery(undefined, { staleTime: STALE_STATIC });
  const listQ = trpc.templateManager.list.useQuery({ category: activeCategory, search: searchQuery || undefined });
  const seedMut = trpc.templateManager.seed.useMutation();
  const saveMut = trpc.templateManager.save.useMutation();
  const createMut = trpc.templateManager.create.useMutation();
  const deleteMut = trpc.templateManager.delete.useMutation();
  const resetMut = trpc.templateManager.resetToDefault.useMutation();
  const duplicateMut = trpc.templateManager.duplicate.useMutation();
  const utils = trpc.useUtils();

  const invalidateAll = () => {
    utils.templateManager.list.invalidate();
    utils.templateManager.getCategorySummary.invalidate();
  };

  const handleSeed = async () => {
    try {
      await seedMut.mutateAsync();
      invalidateAll();
      toast.success("System templates seeded successfully");
    } catch { toast.error("Failed to seed templates"); }
  };

  const handleSave = async (data: any) => {
    try {
      await saveMut.mutateAsync(data);
      invalidateAll();
      setEditingTemplate(null);
      toast.success("Template saved");
    } catch { toast.error("Failed to save template"); }
  };

  const handleCreate = async (data: any) => {
    try {
      await createMut.mutateAsync(data);
      invalidateAll();
      setShowCreateDialog(false);
      toast.success("Template created");
    } catch { toast.error("Failed to create template"); }
  };

  const handleDelete = async (tenantTemplateId: number) => {
    try {
      await deleteMut.mutateAsync({ tenantTemplateId });
      invalidateAll();
      setShowDeleteConfirm(null);
      toast.success("Template deleted");
    } catch { toast.error("Failed to delete template"); }
  };

  const handleReset = async (platformTemplateId: number) => {
    try {
      await resetMut.mutateAsync({ platformTemplateId });
      invalidateAll();
      toast.success("Reset to system default");
    } catch { toast.error("Failed to reset template"); }
  };

  const handleDuplicate = async (id: number, source: "platform" | "tenant") => {
    try {
      await duplicateMut.mutateAsync({ id, source });
      invalidateAll();
      toast.success("Template duplicated");
    } catch { toast.error("Failed to duplicate template"); }
  };

  const templates = listQ.data ?? [];
  const summary = summaryQ.data ?? {};

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <div className="border-b border-border px-6 py-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <Blocks className="text-primary" size={22} />
            <div>
              <h1 className="text-xl font-bold text-foreground">Template Manager</h1>
              <p className="text-xs text-muted-foreground">
                Manage, customise, and create templates for your team. Edits are copy-on-write — system defaults are never modified.
              </p>
            </div>
            <SopDownloadButton sopKey="template-manager" label="SOP" variant="compact" />
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleSeed} disabled={seedMut.isPending}
              className="text-xs border-border bg-transparent text-muted-foreground hover:text-foreground">
              <RotateCcw size={12} className="mr-1" /> Re-Seed Defaults
            </Button>
            <Button size="sm" onClick={() => setShowCreateDialog(true)}
              className="text-xs bg-primary text-primary-foreground hover:bg-primary/90">
              <Plus size={12} className="mr-1" /> New Template
            </Button>
          </div>
        </div>
      </div>

      <div className="flex">
        {/* Category sidebar */}
        <div className="w-64 shrink-0 border-r border-border p-4 space-y-1">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-3">Categories</div>
          {ALL_CATEGORIES.map(cat => {
            const meta = CATEGORY_META[cat];
            const s = summary[cat];
            const count = (s?.platform ?? 0) + (s?.custom ?? 0);
            const customised = (s?.customised ?? 0) + (s?.custom ?? 0);
            return (
              <button
                key={cat}
                onClick={() => { setActiveCategory(cat); setSearchQuery(""); }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-sm transition-colors ${
                  activeCategory === cat
                    ? "bg-primary/10 text-primary border border-primary/20"
                    : "text-muted-foreground hover:text-foreground hover:bg-card"
                }`}
              >
                <span className={meta.color}>{meta.icon}</span>
                <span className="flex-1 truncate">{meta.label}</span>
                <span className="text-[10px] text-muted-foreground">{count}</span>
                {customised > 0 && (
                  <span className="text-[10px] bg-amber-900/30 text-amber-400 px-1.5 rounded">
                    {customised} edited
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-border">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-2">Legend</div>
            <div className="space-y-1.5 text-[10px] text-muted-foreground">
              <div className="flex items-center gap-1.5"><CheckCircle2 size={10} className="text-emerald-400" /> System default</div>
              <div className="flex items-center gap-1.5"><Edit3 size={10} className="text-amber-400" /> Team customised</div>
              <div className="flex items-center gap-1.5"><Plus size={10} className="text-blue-400" /> Team created</div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 p-6 space-y-4">
          {/* Category header */}
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <span className={CATEGORY_META[activeCategory]?.color}>{CATEGORY_META[activeCategory]?.icon}</span>
                {CATEGORY_META[activeCategory]?.label}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">{CATEGORY_META[activeCategory]?.desc}</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search templates..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="pl-8 h-8 text-xs w-56 bg-card border-border"
                />
              </div>
            </div>
          </div>

          {/* Templates list */}
          {listQ.isLoading ? (
            <div className="text-center py-12 text-muted-foreground text-sm">Loading templates...</div>
          ) : templates.length === 0 ? (
            <div className="text-center py-12">
              <Layers size={32} className="mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground text-sm">No templates found in this category.</p>
              <p className="text-xs text-muted-foreground mt-1">Click "Re-Seed Defaults" to populate system templates, or create a new one.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {templates.map((t: any) => (
                <div
                  key={`${t.platformTemplateId ?? "custom"}-${t.tenantTemplateId ?? t.id}`}
                  className="bg-background border border-border rounded-lg p-4 hover:border-primary/30 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-foreground">{t.name}</span>
                        {t.isCustomised && t.isSystem && (
                          <Badge className="bg-amber-900/30 text-amber-400 text-[10px] px-1.5">Customised</Badge>
                        )}
                        {!t.isSystem && (
                          <Badge className="bg-blue-900/30 text-blue-400 text-[10px] px-1.5">Team Created</Badge>
                        )}
                        {t.isSystem && !t.isCustomised && (
                          <Badge className="bg-emerald-900/30 text-emerald-400 text-[10px] px-1.5">System Default</Badge>
                        )}
                        {t.serviceType && (
                          <Badge className="bg-card text-muted-foreground text-[10px] px-1.5">{t.serviceType}</Badge>
                        )}
                        {t.subCategory && (
                          <span className="text-[10px] text-muted-foreground">{t.subCategory}</span>
                        )}
                      </div>
                      {t.description && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{t.description}</p>
                      )}
                      <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground">
                        {t.editedByName && <span>Last edited by: {t.editedByName}</span>}
                        {t.version && <span>v{t.version}</span>}
                        {t.content && typeof t.content === "object" && (
                          <span>
                            {t.content.sections ? `${Array.isArray(t.content.sections) ? t.content.sections.length : 0} sections` : ""}
                            {t.content.phases ? `${Array.isArray(t.content.phases) ? t.content.phases.length : 0} phases` : ""}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1.5 flex-shrink-0">
                      <Button
                        variant="ghost" size="sm"
                        className="h-7 text-xs text-primary hover:bg-primary/10 px-2"
                        onClick={() => setEditingTemplate(t)}
                      >
                        <Edit3 size={11} className="mr-1" /> Edit
                      </Button>
                      <Button
                        variant="ghost" size="sm"
                        className="h-7 text-xs text-muted-foreground hover:text-foreground px-2"
                        onClick={() => handleDuplicate(
                          t.tenantTemplateId ?? t.platformTemplateId,
                          t.tenantTemplateId ? "tenant" : "platform"
                        )}
                        disabled={duplicateMut.isPending}
                      >
                        <Copy size={11} className="mr-1" /> Duplicate
                      </Button>
                      {t.isCustomised && t.isSystem && (
                        <Button
                          variant="ghost" size="sm"
                          className="h-7 text-xs text-amber-400 hover:bg-amber-900/20 px-2"
                          onClick={() => handleReset(t.platformTemplateId)}
                          disabled={resetMut.isPending}
                        >
                          <RotateCcw size={11} className="mr-1" /> Reset
                        </Button>
                      )}
                      {(t.tenantTemplateId && !t.isSystem) && (
                        <Button
                          variant="ghost" size="sm"
                          className="h-7 text-xs text-red-400 hover:bg-red-900/20 px-2"
                          onClick={() => setShowDeleteConfirm(t)}
                        >
                          <Trash2 size={11} className="mr-1" /> Delete
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Edit Dialog */}
      {editingTemplate && (
        <TemplateEditDialog
          template={editingTemplate}
          category={activeCategory}
          onSave={handleSave}
          onClose={() => setEditingTemplate(null)}
          isPending={saveMut.isPending}
        />
      )}

      {/* Create Dialog */}
      {showCreateDialog && (
        <TemplateCreateDialog
          defaultCategory={activeCategory}
          onCreate={handleCreate}
          onClose={() => setShowCreateDialog(false)}
          isPending={createMut.isPending}
        />
      )}

      {/* Delete Confirm */}
      {showDeleteConfirm && (
        <Dialog open onOpenChange={() => setShowDeleteConfirm(null)}>
          <DialogContent className="bg-background border-border max-w-md">
            <DialogHeader>
              <DialogTitle className="text-foreground flex items-center gap-2">
                <AlertTriangle size={16} className="text-red-400" /> Delete Template
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              Are you sure you want to delete <strong className="text-foreground">{showDeleteConfirm.name}</strong>? This action cannot be undone.
            </p>
            <DialogFooter className="gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowDeleteConfirm(null)}
                className="bg-transparent border-border text-muted-foreground">Cancel</Button>
              <Button size="sm" variant="destructive" onClick={() => handleDelete(showDeleteConfirm.tenantTemplateId)}
                disabled={deleteMut.isPending}>
                {deleteMut.isPending ? "Deleting..." : "Delete"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

// ─── Edit Dialog ──────────────────────────────────────────────────────────────
function TemplateEditDialog({ template, category, onSave, onClose, isPending }: {
  template: any;
  category: string;
  onSave: (data: any) => void;
  onClose: () => void;
  isPending: boolean;
}) {
  const [name, setName] = useState(template.name ?? "");
  const [description, setDescription] = useState(template.description ?? "");
  const [serviceType, setServiceType] = useState(template.serviceType ?? "");
  const [subCategory, setSubCategory] = useState(template.subCategory ?? "");
  const [contentStr, setContentStr] = useState(
    template.content ? JSON.stringify(template.content, null, 2) : "{}"
  );
  const [metadataStr, setMetadataStr] = useState(
    template.metadata ? JSON.stringify(template.metadata, null, 2) : "{}"
  );
  const [contentError, setContentError] = useState("");
  const [metadataError, setMetadataError] = useState("");

  const handleSubmit = () => {
    let content: any;
    let metadata: any;
    try { content = JSON.parse(contentStr); setContentError(""); } catch { setContentError("Invalid JSON"); return; }
    try { metadata = JSON.parse(metadataStr); setMetadataError(""); } catch { setMetadataError("Invalid JSON"); return; }

    onSave({
      platformTemplateId: template.platformTemplateId ?? null,
      tenantTemplateId: template.tenantTemplateId ?? null,
      category,
      subCategory: subCategory || null,
      name,
      description: description || null,
      content,
      serviceType: serviceType || null,
      metadata,
    });
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="bg-background border-border max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground flex items-center gap-2">
            <Edit3 size={16} className="text-primary" />
            Edit Template
            {template.isSystem && !template.isCustomised && (
              <Badge className="bg-amber-900/30 text-amber-400 text-[10px] ml-2">
                Will create team copy
              </Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Name</label>
              <Input value={name} onChange={e => setName(e.target.value)} className="bg-card border-border text-sm" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Service Type</label>
              <Input value={serviceType} onChange={e => setServiceType(e.target.value)} className="bg-card border-border text-sm" placeholder="IR, Due Diligence, ORP, RA..." />
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Sub-Category</label>
            <Input value={subCategory} onChange={e => setSubCategory(e.target.value)} className="bg-card border-border text-sm" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Description</label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} className="bg-card border-border text-sm" rows={2} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Content (JSON)</label>
            <Textarea
              value={contentStr}
              onChange={e => { setContentStr(e.target.value); setContentError(""); }}
              className={`bg-card border-border text-xs font-mono ${contentError ? "border-red-500" : ""}`}
              rows={10}
            />
            {contentError && <p className="text-[10px] text-red-400 mt-0.5">{contentError}</p>}
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Metadata (JSON)</label>
            <Textarea
              value={metadataStr}
              onChange={e => { setMetadataStr(e.target.value); setMetadataError(""); }}
              className={`bg-card border-border text-xs font-mono ${metadataError ? "border-red-500" : ""}`}
              rows={5}
            />
            {metadataError && <p className="text-[10px] text-red-400 mt-0.5">{metadataError}</p>}
          </div>
        </div>

        <DialogFooter className="gap-2 mt-4">
          <Button variant="outline" size="sm" onClick={onClose} className="bg-transparent border-border text-muted-foreground">Cancel</Button>
          <Button size="sm" onClick={handleSubmit} disabled={isPending || !name.trim()} className="bg-primary text-primary-foreground">
            <Save size={12} className="mr-1" /> {isPending ? "Saving..." : "Save Template"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Create Dialog ────────────────────────────────────────────────────────────
function TemplateCreateDialog({ defaultCategory, onCreate, onClose, isPending }: {
  defaultCategory: string;
  onCreate: (data: any) => void;
  onClose: () => void;
  isPending: boolean;
}) {
  const [category, setCategory] = useState(defaultCategory);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [serviceType, setServiceType] = useState("");
  const [subCategory, setSubCategory] = useState("");
  const [contentStr, setContentStr] = useState("{}");
  const [contentError, setContentError] = useState("");

  const handleSubmit = () => {
    let content: any;
    try { content = JSON.parse(contentStr); setContentError(""); } catch { setContentError("Invalid JSON"); return; }
    onCreate({
      category,
      subCategory: subCategory || null,
      name,
      description: description || null,
      content,
      serviceType: serviceType || null,
      metadata: null,
    });
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="bg-background border-border max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground flex items-center gap-2">
            <Plus size={16} className="text-primary" /> Create New Template
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Category</label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="bg-card border-border text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ALL_CATEGORIES.map(c => (
                    <SelectItem key={c} value={c}>{CATEGORY_META[c].label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Service Type</label>
              <Input value={serviceType} onChange={e => setServiceType(e.target.value)} className="bg-card border-border text-sm" placeholder="e.g. IR, Due Diligence, ORP..." />
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Name</label>
            <Input value={name} onChange={e => setName(e.target.value)} className="bg-card border-border text-sm" placeholder="Template name" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Sub-Category</label>
            <Input value={subCategory} onChange={e => setSubCategory(e.target.value)} className="bg-card border-border text-sm" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Description</label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} className="bg-card border-border text-sm" rows={2} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Content (JSON)</label>
            <Textarea
              value={contentStr}
              onChange={e => { setContentStr(e.target.value); setContentError(""); }}
              className={`bg-card border-border text-xs font-mono ${contentError ? "border-red-500" : ""}`}
              rows={8}
              placeholder='{"sections": ["Section 1", "Section 2"]}'
            />
            {contentError && <p className="text-[10px] text-red-400 mt-0.5">{contentError}</p>}
          </div>
        </div>

        <DialogFooter className="gap-2 mt-4">
          <Button variant="outline" size="sm" onClick={onClose} className="bg-transparent border-border text-muted-foreground">Cancel</Button>
          <Button size="sm" onClick={handleSubmit} disabled={isPending || !name.trim()} className="bg-primary text-primary-foreground">
            <Plus size={12} className="mr-1" /> {isPending ? "Creating..." : "Create Template"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
