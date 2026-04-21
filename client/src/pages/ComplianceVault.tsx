import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import { PageLoadingState } from "@/components/PageLoadingState";
import { GuardrailConfirmDialog } from "@/components/GuardrailConfirmDialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import {
  FileText, Upload, Search, FolderOpen, AlertTriangle, Archive,
  RotateCcw, Trash2, Download, Clock, CheckCircle, Eye, History,
  Plus, Filter, X, Shield, Tag
} from "lucide-react";
import { DropZone, createDropZoneFile, type DropZoneFile } from "@/components/DropZone";
import { STALE_STANDARD } from "../lib/queryConfig";

const CATEGORIES = [
  "Policies & Procedures", "Audit Reports", "Certifications",
  "Risk Assessments", "Training Records", "Incident Reports",
  "Regulatory Filings", "Due Diligence Records", "Board Minutes",
  "SOP / Working Instructions",
];

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
  archived: "bg-zinc-500/10 text-muted-foreground border-zinc-500/30",
  expired: "bg-red-500/10 text-red-400 border-red-500/30",
  draft: "bg-amber-500/10 text-amber-400 border-amber-500/30",
};

type Doc = {
  id: number; title: string; category: string; subcategory?: string;
  description?: string; fileUrl: string; fileKey: string; fileName: string;
  fileSize: number; mimeType?: string; version: number; parentDocId?: number;
  status: string; expiryDate?: string; expiryAlertDays?: number;
  tags?: string; uploadedByName?: string; approvedByName?: string;
  approvedAt?: string; notes?: string; createdAt: string; updatedAt: string;
};

function formatBytes(bytes: number) {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

function formatDate(d: string | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function isExpiringSoon(doc: Doc, days = 30): boolean {
  if (!doc.expiryDate) return false;
  const exp = new Date(doc.expiryDate);
  const now = new Date();
  const diff = (exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
  return diff <= days && diff > 0;
}

function isExpired(doc: Doc): boolean {
  if (!doc.expiryDate) return false;
  return new Date(doc.expiryDate) < new Date();
}

export default function ComplianceVault() {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [showUpload, setShowUpload] = useState(false);
  const [showDetail, setShowDetail] = useState<Doc | null>(null);
  const [showVersions, setShowVersions] = useState<number | null>(null);
  const [showEdit, setShowEdit] = useState<Doc | null>(null);

  // Upload form state
  const [uploadForm, setUploadForm] = useState({
    title: "", category: "General", subcategory: "", description: "",
    expiryDate: "", expiryAlertDays: 30, tags: "", notes: "",
  });
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  // Edit form state
  const [editForm, setEditForm] = useState({
    title: "", category: "", subcategory: "", description: "",
    expiryDate: "", expiryAlertDays: 30, tags: "", notes: "",
  });

  // New version upload
  const [showNewVersion, setShowNewVersion] = useState<number | null>(null);
  const [versionFile, setVersionFile] = useState<File | null>(null);
  const [versionNotes, setVersionNotes] = useState("");

  const utils = trpc.useUtils();

  const docsQuery = trpc.complianceVault.list.useQuery({
    category: categoryFilter !== "all" ? categoryFilter : undefined,
    status: statusFilter !== "all" ? (statusFilter as any) : undefined,
    search: search || undefined,
  });

  const statsQuery = trpc.complianceVault.stats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const expiringQuery = trpc.complianceVault.getExpiringSoon.useQuery({ days: 30 });

  const uploadMut = trpc.complianceVault.upload.useMutation({
    onSuccess: () => {
      toast.success("Document uploaded");
      setShowUpload(false);
      setUploadFile(null);
      setUploadForm({ title: "", category: "General", subcategory: "", description: "", expiryDate: "", expiryAlertDays: 30, tags: "", notes: "" });
      utils.complianceVault.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const uploadVersionMut = trpc.complianceVault.uploadVersion.useMutation({
    onSuccess: () => {
      toast.success("New version uploaded");
      setShowNewVersion(null);
      setVersionFile(null);
      setVersionNotes("");
      utils.complianceVault.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMut = trpc.complianceVault.update.useMutation({
    onSuccess: () => {
      toast.success("Document updated");
      setShowEdit(null);
      utils.complianceVault.invalidate();
    },
  });

  const archiveMut = trpc.complianceVault.archive.useMutation({
    onMutate: async ({ id }) => {
      await utils.complianceVault.list.cancel();
      const prev = utils.complianceVault.list.getData();
      utils.complianceVault.list.setData(undefined, (old: any) =>
        Array.isArray(old) ? old.map((d: any) => d.id === id ? { ...d, status: "archived" } : d) : old
      );
      return { prev };
    },
    onError: (_e: any, _v: any, ctx: any) => { if (ctx?.prev) utils.complianceVault.list.setData(undefined, ctx.prev); },
    onSettled: () => { toast.success("Document archived"); utils.complianceVault.invalidate(); },
  });

  const restoreMut = trpc.complianceVault.restore.useMutation({
    onMutate: async ({ id }) => {
      await utils.complianceVault.list.cancel();
      const prev = utils.complianceVault.list.getData();
      utils.complianceVault.list.setData(undefined, (old: any) =>
        Array.isArray(old) ? old.map((d: any) => d.id === id ? { ...d, status: "active" } : d) : old
      );
      return { prev };
    },
    onError: (_e: any, _v: any, ctx: any) => { if (ctx?.prev) utils.complianceVault.list.setData(undefined, ctx.prev); },
    onSettled: () => { toast.success("Document restored"); utils.complianceVault.invalidate(); },
  });

  const deleteMut = trpc.complianceVault.delete.useMutation({
    onMutate: async ({ id }) => {
      await utils.complianceVault.list.cancel();
      const prev = utils.complianceVault.list.getData();
      utils.complianceVault.list.setData(undefined, (old: any) =>
        Array.isArray(old) ? old.filter((d: any) => d.id !== id) : old
      );
      return { prev };
    },
    onError: (_e: any, _v: any, ctx: any) => { if (ctx?.prev) utils.complianceVault.list.setData(undefined, ctx.prev); },
    onSettled: () => { toast.success("Document deleted"); setShowDetail(null); utils.complianceVault.invalidate(); },
  });

  const approveMut = trpc.complianceVault.approve.useMutation({
    onMutate: async ({ id }) => {
      await utils.complianceVault.list.cancel();
      const prev = utils.complianceVault.list.getData();
      utils.complianceVault.list.setData(undefined, (old: any) =>
        Array.isArray(old) ? old.map((d: any) => d.id === id ? { ...d, status: "approved" } : d) : old
      );
      return { prev };
    },
    onError: (_e: any, _v: any, ctx: any) => { if (ctx?.prev) utils.complianceVault.list.setData(undefined, ctx.prev); },
    onSettled: () => { toast.success("Document approved"); utils.complianceVault.invalidate(); },
  });

  const docs = (docsQuery.data || []) as Doc[];
  const stats = statsQuery.data;
  const expiring = (expiringQuery.data || []) as Doc[];

  const handleUpload = async () => {
    if (!uploadFile) return toast.error("No file selected");
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(",")[1];
      uploadMut.mutate({
        ...uploadForm,
        fileName: uploadFile.name,
        fileData: base64,
        mimeType: uploadFile.type,
        expiryAlertDays: uploadForm.expiryAlertDays,
        tags: uploadForm.tags ? uploadForm.tags.split(",").map(t => t.trim()).filter(Boolean) : undefined,
        expiryDate: uploadForm.expiryDate || undefined,
      });
    };
    reader.readAsDataURL(uploadFile);
  };

  const handleVersionUpload = async () => {
    if (!versionFile || !showNewVersion) return;
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(",")[1];
      uploadVersionMut.mutate({
        parentDocId: showNewVersion,
        fileName: versionFile.name,
        fileData: base64,
        mimeType: versionFile.type,
        notes: versionNotes || undefined,
      });
    };
    reader.readAsDataURL(versionFile);
  };

  const parseTags = (t: string | undefined): string[] => {
    if (!t) return [];
    try { return JSON.parse(t); } catch { return []; }
  };

  const _pageLoading = docsQuery.isLoading || statsQuery.isLoading;

  const _pageError = docsQuery.error || statsQuery.error;


  return (

    <PageLoadingState isLoading={_pageLoading} error={_pageError}>
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Shield className="text-primary" size={24} />
            Compliance Document Vault
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Centralised store for policies, certifications, audit evidence, and regulatory filings
          </p>
        </div>
        <Button onClick={() => setShowUpload(true)} className="bg-blue-600 hover:bg-blue-700">
          <Upload size={16} className="mr-2" /> Upload Document
        </Button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-background border border-zinc-800 rounded-lg p-4">
          <div className="text-muted-foreground text-xs uppercase tracking-wider">Total Documents</div>
          <div className="text-2xl font-bold text-foreground mt-1">{stats?.total || 0}</div>
        </div>
        <div className="bg-background border border-zinc-800 rounded-lg p-4">
          <div className="text-muted-foreground text-xs uppercase tracking-wider">Categories</div>
          <div className="text-2xl font-bold text-foreground mt-1">{(stats?.byCategory as any[])?.length || 0}</div>
        </div>
        <div className="bg-background border border-zinc-800 rounded-lg p-4">
          <div className="text-muted-foreground text-xs uppercase tracking-wider flex items-center gap-1">
            <AlertTriangle size={12} className="text-amber-400" /> Expiring Soon
          </div>
          <div className="text-2xl font-bold text-amber-400 mt-1">{stats?.expiringSoon || 0}</div>
        </div>
        <div className="bg-background border border-zinc-800 rounded-lg p-4">
          <div className="text-muted-foreground text-xs uppercase tracking-wider">Archived</div>
          <div className="text-2xl font-bold text-muted-foreground mt-1">{stats?.archived || 0}</div>
        </div>
      </div>

      {/* Expiring Soon Alert */}
      {expiring.length > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4">
          <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm mb-2">
            <AlertTriangle size={16} /> Documents Expiring Within 30 Days
          </div>
          <div className="space-y-1">
            {expiring.slice(0, 5).map((d) => (
              <div key={d.id} className="flex items-center justify-between text-sm">
                <span className="text-foreground">{d.title}</span>
                <span className="text-amber-400">{formatDate(d.expiryDate)}</span>
              </div>
            ))}
            {expiring.length > 5 && (
              <div className="text-xs text-amber-400/70">+{expiring.length - 5} more</div>
            )}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <Input
            placeholder="Search documents..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-background border-border"
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-[200px] bg-background border-border">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[150px] bg-background border-border">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
            <SelectItem value="expired">Expired</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Document List */}
      <div className="bg-background border border-zinc-800 rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-800 text-muted-foreground text-xs uppercase tracking-wider">
              <th className="text-left p-3">Document</th>
              <th className="text-left p-3">Category</th>
              <th className="text-left p-3">Version</th>
              <th className="text-left p-3">Status</th>
              <th className="text-left p-3">Expiry</th>
              <th className="text-left p-3">Uploaded</th>
              <th className="text-right p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {docs.length === 0 && (
              <tr><td colSpan={7} className="text-center text-zinc-500 py-12">
                <FolderOpen size={32} className="mx-auto mb-2 opacity-50" />
                No documents found
              </td></tr>
            )}
            {docs.map((doc) => (
              <tr key={doc.id} className="border-b border-zinc-800/50 hover:bg-card/30">
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    <FileText size={16} className="text-primary shrink-0" />
                    <div>
                      <div className="text-foreground font-medium">{doc.title}</div>
                      <div className="text-zinc-500 text-xs">{doc.fileName} · {formatBytes(doc.fileSize)}</div>
                    </div>
                  </div>
                </td>
                <td className="p-3 text-muted-foreground">{doc.category}</td>
                <td className="p-3 text-muted-foreground">v{doc.version}</td>
                <td className="p-3">
                  <Badge variant="outline" className={STATUS_COLORS[doc.status] || ""}>
                    {doc.status}
                  </Badge>
                  {isExpiringSoon(doc) && (
                    <Badge variant="outline" className="ml-1 bg-amber-500/10 text-amber-400 border-amber-500/30 text-[10px]">
                      EXPIRING
                    </Badge>
                  )}
                  {isExpired(doc) && (
                    <Badge variant="outline" className="ml-1 bg-red-500/10 text-red-400 border-red-500/30 text-[10px]">
                      EXPIRED
                    </Badge>
                  )}
                </td>
                <td className="p-3 text-muted-foreground text-xs">{formatDate(doc.expiryDate)}</td>
                <td className="p-3">
                  <div className="text-muted-foreground text-xs">{doc.uploadedByName || "—"}</div>
                  <div className="text-zinc-500 text-[10px]">{formatDate(doc.createdAt)}</div>
                </td>
                <td className="p-3">
                  <div className="flex items-center justify-end gap-1">
                    <Button variant="ghost" size="sm" onClick={() => setShowDetail(doc)} title="View">
                      <Eye size={14} />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => window.open(doc.fileUrl, "_blank")} title="Download">
                      <Download size={14} />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => { setShowEdit(doc); setEditForm({ title: doc.title, category: doc.category, subcategory: doc.subcategory || "", description: doc.description || "", expiryDate: doc.expiryDate ? new Date(doc.expiryDate).toISOString().split("T")[0] : "", expiryAlertDays: doc.expiryAlertDays || 30, tags: parseTags(doc.tags).join(", "), notes: doc.notes || "" }); }} title="Edit">
                      <FileText size={14} />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setShowNewVersion(doc.id)} title="New Version">
                      <History size={14} />
                    </Button>
                    {doc.status === "active" ? (
                      <Button variant="ghost" size="sm" onClick={() => archiveMut.mutate({ id: doc.id })} title="Archive">
                        <Archive size={14} />
                      </Button>
                    ) : doc.status === "archived" ? (
                      <Button variant="ghost" size="sm" onClick={() => restoreMut.mutate({ id: doc.id })} title="Restore">
                        <RotateCcw size={14} />
                      </Button>
                    ) : null}
                    {doc.status === "draft" && (
                      <Button variant="ghost" size="sm" onClick={() => approveMut.mutate({ id: doc.id })} title="Approve" className="text-emerald-400">
                        <CheckCircle size={14} />
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Upload Dialog */}
      <Dialog open={showUpload} onOpenChange={setShowUpload}>
        <DialogContent className="max-w-lg bg-background border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground">Upload Document</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">File</label>
              <DropZone
                multiple={false}
                maxSizeMb={25}
                onFilesSelected={(files) => setUploadFile(files[0] || null)}
                files={uploadFile ? [{ file: uploadFile, id: 'upload', progress: 0, status: 'pending' }] : []}
                onRemove={() => setUploadFile(null)}
                compact
                label="Drop document here or click to browse"
                description="Max 25 MB · PDF, DOCX, XLSX, or any document"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Title</label>
              <Input value={uploadForm.title} onChange={(e) => setUploadForm(f => ({ ...f, title: e.target.value }))} className="bg-card border-border" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Category</label>
                <Select value={uploadForm.category} onValueChange={(v) => setUploadForm(f => ({ ...f, category: v }))}>
                  <SelectTrigger className="bg-card border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Subcategory</label>
                <Input value={uploadForm.subcategory} onChange={(e) => setUploadForm(f => ({ ...f, subcategory: e.target.value }))} className="bg-card border-border" placeholder="Optional" />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Description</label>
              <Textarea value={uploadForm.description} onChange={(e) => setUploadForm(f => ({ ...f, description: e.target.value }))} className="bg-card border-border" rows={2} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Expiry Date</label>
                <Input type="date" value={uploadForm.expiryDate} onChange={(e) => setUploadForm(f => ({ ...f, expiryDate: e.target.value }))} className="bg-card border-border" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Alert Days Before Expiry</label>
                <Input type="number" value={uploadForm.expiryAlertDays} onChange={(e) => setUploadForm(f => ({ ...f, expiryAlertDays: parseInt(e.target.value) || 30 }))} className="bg-card border-border" />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Tags (comma-separated)</label>
              <Input value={uploadForm.tags} onChange={(e) => setUploadForm(f => ({ ...f, tags: e.target.value }))} className="bg-card border-border" placeholder="e.g. ISO27001, GDPR, Annual" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Notes</label>
              <Textarea value={uploadForm.notes} onChange={(e) => setUploadForm(f => ({ ...f, notes: e.target.value }))} className="bg-card border-border" rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowUpload(false)}>Cancel</Button>
            <Button onClick={handleUpload} disabled={uploadMut.isPending} className="bg-blue-600 hover:bg-blue-700">
              {uploadMut.isPending ? "Uploading..." : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      {showEdit && (
        <Dialog open={!!showEdit} onOpenChange={() => setShowEdit(null)}>
          <DialogContent className="max-w-lg bg-background border-border">
            <DialogHeader>
              <DialogTitle className="text-foreground">Edit Document</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Title</label>
                <Input value={editForm.title} onChange={(e) => setEditForm(f => ({ ...f, title: e.target.value }))} className="bg-card border-border" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Category</label>
                  <Select value={editForm.category} onValueChange={(v) => setEditForm(f => ({ ...f, category: v }))}>
                    <SelectTrigger className="bg-card border-border"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Subcategory</label>
                  <Input value={editForm.subcategory} onChange={(e) => setEditForm(f => ({ ...f, subcategory: e.target.value }))} className="bg-card border-border" />
                </div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Description</label>
                <Textarea value={editForm.description} onChange={(e) => setEditForm(f => ({ ...f, description: e.target.value }))} className="bg-card border-border" rows={2} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Expiry Date</label>
                  <Input type="date" value={editForm.expiryDate} onChange={(e) => setEditForm(f => ({ ...f, expiryDate: e.target.value }))} className="bg-card border-border" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Alert Days</label>
                  <Input type="number" value={editForm.expiryAlertDays} onChange={(e) => setEditForm(f => ({ ...f, expiryAlertDays: parseInt(e.target.value) || 30 }))} className="bg-card border-border" />
                </div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Tags</label>
                <Input value={editForm.tags} onChange={(e) => setEditForm(f => ({ ...f, tags: e.target.value }))} className="bg-card border-border" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Notes</label>
                <Textarea value={editForm.notes} onChange={(e) => setEditForm(f => ({ ...f, notes: e.target.value }))} className="bg-card border-border" rows={2} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowEdit(null)}>Cancel</Button>
              <Button onClick={() => updateMut.mutate({
                id: showEdit.id,
                title: editForm.title,
                category: editForm.category,
                subcategory: editForm.subcategory || undefined,
                description: editForm.description || undefined,
                expiryDate: editForm.expiryDate || null,
                expiryAlertDays: editForm.expiryAlertDays,
                tags: editForm.tags ? editForm.tags.split(",").map(t => t.trim()).filter(Boolean) : undefined,
                notes: editForm.notes || undefined,
              })} className="bg-blue-600 hover:bg-blue-700">
                Save Changes
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Detail Dialog */}
      {showDetail && (
        <Dialog open={!!showDetail} onOpenChange={() => setShowDetail(null)}>
          <DialogContent className="max-w-lg bg-background border-border">
            <DialogHeader>
              <DialogTitle className="text-foreground flex items-center gap-2">
                <FileText size={18} className="text-primary" />
                {showDetail.title}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><span className="text-zinc-500">Category:</span> <span className="text-foreground">{showDetail.category}</span></div>
                <div><span className="text-zinc-500">Status:</span> <Badge variant="outline" className={STATUS_COLORS[showDetail.status]}>{showDetail.status}</Badge></div>
                <div><span className="text-zinc-500">Version:</span> <span className="text-foreground">v{showDetail.version}</span></div>
                <div><span className="text-zinc-500">Size:</span> <span className="text-foreground">{formatBytes(showDetail.fileSize)}</span></div>
                <div><span className="text-zinc-500">Uploaded by:</span> <span className="text-foreground">{showDetail.uploadedByName || "—"}</span></div>
                <div><span className="text-zinc-500">Uploaded:</span> <span className="text-foreground">{formatDate(showDetail.createdAt)}</span></div>
                {showDetail.expiryDate && (
                  <div><span className="text-zinc-500">Expires:</span> <span className={isExpired(showDetail) ? "text-red-400" : isExpiringSoon(showDetail) ? "text-amber-400" : "text-foreground"}>{formatDate(showDetail.expiryDate)}</span></div>
                )}
                {showDetail.approvedByName && (
                  <div><span className="text-zinc-500">Approved by:</span> <span className="text-foreground">{showDetail.approvedByName}</span></div>
                )}
              </div>
              {showDetail.description && (
                <div><span className="text-zinc-500 text-xs">Description:</span><p className="text-foreground mt-1">{showDetail.description}</p></div>
              )}
              {parseTags(showDetail.tags).length > 0 && (
                <div className="flex items-center gap-1 flex-wrap">
                  <Tag size={12} className="text-zinc-500" />
                  {parseTags(showDetail.tags).map(t => (
                    <Badge key={t} variant="outline" className="text-[10px] bg-card border-border">{t}</Badge>
                  ))}
                </div>
              )}
              {showDetail.notes && (
                <div><span className="text-zinc-500 text-xs">Notes:</span><p className="text-muted-foreground mt-1 text-xs">{showDetail.notes}</p></div>
              )}
            </div>
            <DialogFooter className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => window.open(showDetail.fileUrl, "_blank")}>
                <Download size={14} className="mr-1" /> Download
              </Button>
              <GuardrailConfirmDialog
                actionLabel="Delete compliance document"
                actionDescription="delete compliance vault document"
                onConfirm={() => deleteMut.mutate({ id: showDetail.id })}
              >
                <Button variant="outline" size="sm" className="text-red-400 border-red-500/30">
                  <Trash2 size={14} className="mr-1" /> Delete
                </Button>
              </GuardrailConfirmDialog>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* New Version Dialog */}
      {showNewVersion && (
        <Dialog open={!!showNewVersion} onOpenChange={() => setShowNewVersion(null)}>
          <DialogContent className="max-w-md bg-background border-border">
            <DialogHeader>
              <DialogTitle className="text-foreground">Upload New Version</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">File</label>
                <DropZone
                  multiple={false}
                  maxSizeMb={25}
                  onFilesSelected={(files) => setVersionFile(files[0] || null)}
                  files={versionFile ? [{ file: versionFile, id: 'version', progress: 0, status: 'pending' }] : []}
                  onRemove={() => setVersionFile(null)}
                  compact
                  label="Drop new version here or click to browse"
                  description="Max 25 MB"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Version Notes</label>
                <Textarea value={versionNotes} onChange={(e) => setVersionNotes(e.target.value)} className="bg-card border-border" rows={2} placeholder="What changed in this version?" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowNewVersion(null)}>Cancel</Button>
              <Button onClick={handleVersionUpload} disabled={uploadVersionMut.isPending} className="bg-blue-600 hover:bg-blue-700">
                {uploadVersionMut.isPending ? "Uploading..." : "Upload Version"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
    </PageLoadingState>
  );
}
