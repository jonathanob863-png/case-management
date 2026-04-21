import { trpc } from "@/lib/trpc";
import { GuardrailConfirmDialog } from "@/components/GuardrailConfirmDialog";
import { useAuth } from "@/_core/hooks/useAuth";
import SopDownloadButton from "@/components/SopDownloadButton";
import SopEvidenceSelector from "@/components/SopEvidenceSelector";
import {
  AlertTriangle, CheckCircle, XCircle, Clock, Plus, RefreshCw,
  Shield, FileText, ChevronDown, ChevronRight, Loader2, Sparkles,
  AlertCircle, TrendingUp, BarChart2, Lock, Globe, BookOpen, Download, ExternalLink, Upload
} from "lucide-react";
import { useState, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { STALE_STANDARD } from "../lib/queryConfig";

const S = {
  bg: "#0a0e14",
  surface: "#0d1117",
  card: "rgba(22,27,34,0.95)",
  border: "rgba(48,54,61,0.8)",
  text: "#e6edf3",
  muted: "#8b949e",
  accent: "#1e90ff",
  success: "#2ed573",
  warning: "#ffa502",
  danger: "#ff4757",
  purple: "#9c5fff",
  dora: "#f59e0b",
  gdpr: "#06b6d4",
};

const STATUS_COLORS: Record<string, string> = {
  Compliant: S.success,
  Partial: S.warning,
  "Non-Compliant": S.danger,
  "Not Applicable": S.muted,
  "In Progress": S.accent,
  Planned: S.muted,
  Complete: S.success,
  Cancelled: S.danger,
  Open: S.danger,
  "Pending Verification": S.warning,
  Closed: S.success,
  Overdue: "#ff6b6b",
};

const RISK_COLORS: Record<string, string> = {
  Critical: S.danger,
  High: "#ff6b6b",
  Medium: S.warning,
  Low: S.success,
};

function StatCard({ label, value, sub, color, icon: Icon }: { label: string; value: string | number; sub?: string; color: string; icon: any }) {
  return (
    <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: "16px 20px", display: "flex", alignItems: "center", gap: 14 }}>
      <div style={{ width: 44, height: 44, borderRadius: 10, background: `${color}18`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon size={20} style={{ color }} />
      </div>
      <div>
        <div style={{ fontSize: 22, fontWeight: 700, color: S.text, lineHeight: 1 }}>{value}</div>
        <div style={{ fontSize: 12, color: S.muted, marginTop: 3 }}>{label}</div>
        {sub && <div style={{ fontSize: 11, color, marginTop: 2, fontWeight: 600 }}>{sub}</div>}
      </div>
    </div>
  );
}

function ComplianceBar({ label, rate, color, total, compliant }: { label: string; rate: number; color: string; total: number; compliant: number }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span style={{ fontSize: 13, color: S.text, fontWeight: 600 }}>{label}</span>
        <span style={{ fontSize: 13, color, fontWeight: 700 }}>{rate}% ({compliant}/{total})</span>
      </div>
      <div style={{ height: 8, background: "rgba(255,255,255,0.06)", borderRadius: 4, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${rate}%`, background: color, borderRadius: 4, transition: "width 0.5s ease" }} />
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const color = STATUS_COLORS[status] ?? S.muted;
  return (
    <span style={{ background: `${color}20`, color, border: `1px solid ${color}40`, borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 600, whiteSpace: "nowrap" }}>
      {status}
    </span>
  );
}

// ─── FINDINGS REGISTER TAB ───────────────────────────────────────────────────
/** Expandable panel showing all evidence files for a finding */
const ACCEPTED_TYPES = ".pdf,.doc,.docx,.png,.jpg,.jpeg,.txt,.xlsx,.csv,.pptx,.zip";
const MAX_FILE_SIZE = 16 * 1024 * 1024;
const MIME_ICONS: Record<string, string> = {
  "application/pdf": "📄", "image/png": "🖼️", "image/jpeg": "🖼️", "image/jpg": "🖼️",
  "text/plain": "📝", "text/csv": "📊", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "📊",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "📄",
  "application/zip": "📦",
};
const formatSize = (bytes: number | null) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

type UploadProgress = { fileName: string; progress: number; status: "reading" | "uploading" | "done" | "error" };

function EvidenceDropZone({ onFilesSelected, uploading }: { onFilesSelected: (files: File[]) => void; uploading: UploadProgress[] }) {
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragging(false);
    const files = Array.from(e.dataTransfer.files).filter(f => f.size <= MAX_FILE_SIZE);
    const rejected = Array.from(e.dataTransfer.files).filter(f => f.size > MAX_FILE_SIZE);
    if (rejected.length) toast.error(`${rejected.length} file(s) exceed 16 MB limit`);
    if (files.length) onFilesSelected(files);
  }, [onFilesSelected]);
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter(f => f.size <= MAX_FILE_SIZE);
    const rejected = Array.from(e.target.files ?? []).filter(f => f.size > MAX_FILE_SIZE);
    if (rejected.length) toast.error(`${rejected.length} file(s) exceed 16 MB limit`);
    if (files.length) onFilesSelected(files);
    e.target.value = "";
  }, [onFilesSelected]);
  const activeUploads = uploading.filter(u => u.status !== "done");
  return (
    <div>
      <div
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
        style={{
          border: `2px dashed ${dragging ? S.accent : S.border}`,
          borderRadius: 8, padding: "14px 16px", textAlign: "center", cursor: "pointer",
          background: dragging ? `${S.accent}08` : "rgba(0,0,0,0.1)",
          transition: "all 0.2s",
        }}
      >
        <Upload size={18} color={dragging ? S.accent : S.muted} style={{ margin: "0 auto 6px" }} />
        <p style={{ fontSize: 11, fontWeight: 600, color: dragging ? S.accent : S.text, margin: 0 }}>
          Drop files here or click to browse
        </p>
        <p style={{ fontSize: 10, color: S.muted, margin: "3px 0 0" }}>
          PDF, DOC, images, spreadsheets — max 16 MB each — multiple files supported
        </p>
        <input ref={fileRef} type="file" multiple accept={ACCEPTED_TYPES} style={{ display: "none" }} onChange={handleInputChange} />
      </div>
      {activeUploads.length > 0 && (
        <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 4 }}>
          {activeUploads.map((u, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 8px", background: "rgba(0,0,0,0.2)", borderRadius: 6, border: `1px solid ${S.border}` }}>
              {u.status === "error" ? <XCircle size={10} color={S.danger} /> : <Loader2 size={10} className="animate-spin" style={{ color: S.accent }} />}
              <span style={{ color: u.status === "error" ? S.danger : S.text, fontSize: 10, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {u.fileName}
              </span>
              <span style={{ color: S.muted, fontSize: 10, flexShrink: 0 }}>
                {u.status === "reading" ? "Reading…" : u.status === "error" ? "Failed" : `${u.progress}%`}
              </span>
              <div style={{ width: 60, height: 4, background: "rgba(255,255,255,0.06)", borderRadius: 2, flexShrink: 0 }}>
                <div style={{ height: "100%", width: `${u.progress}%`, background: u.status === "error" ? S.danger : S.accent, borderRadius: 2, transition: "width 0.3s" }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function FindingEvidencePanel({ findingId, onUpload, onDelete }: { findingId: number; onUpload: (findingId: number, files: File[]) => void; onDelete: (fileId: number) => void }) {
  const { data: files, isLoading } = trpc.isoAudit.listFindingEvidenceFiles.useQuery({ findingId });
  const utils = trpc.useUtils();
  const [uploading, setUploading] = useState<UploadProgress[]>([]);

  const handleFilesSelected = useCallback((selectedFiles: File[]) => {
    onUpload(findingId, selectedFiles);
    // Show progress indicators
    const newProgress = selectedFiles.map(f => ({ fileName: f.name, progress: 0, status: "reading" as const }));
    setUploading(prev => [...prev, ...newProgress]);
    // Simulate progress (actual upload is handled by parent)
    selectedFiles.forEach((f, i) => {
      const idx = uploading.length + i;
      setTimeout(() => setUploading(prev => prev.map((u, j) => j === idx ? { ...u, progress: 30, status: "uploading" } : u)), 200);
      setTimeout(() => setUploading(prev => prev.map((u, j) => j === idx ? { ...u, progress: 70 } : u)), 600);
      setTimeout(() => setUploading(prev => prev.map((u, j) => j === idx ? { ...u, progress: 100, status: "done" } : u)), 1200);
    });
    // Clear completed after 2s
    setTimeout(() => setUploading(prev => prev.filter(u => u.status !== "done")), 2500);
  }, [findingId, onUpload, uploading.length]);

  return (
    <div style={{ borderTop: `1px solid ${S.border}`, padding: "8px 12px", background: "rgba(0,0,0,0.15)" }}>
      <EvidenceDropZone onFilesSelected={handleFilesSelected} uploading={uploading} />
      {isLoading && (
        <div style={{ padding: "8px 0", display: "flex", alignItems: "center", gap: 6, color: S.muted, fontSize: 11 }}>
          <Loader2 size={10} className="animate-spin" /> Loading evidence files…
        </div>
      )}
      {!isLoading && files && files.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
            <FileText size={11} style={{ color: S.accent }} />
            <span style={{ color: S.text, fontSize: 11, fontWeight: 600 }}>{files.length} evidence file{files.length !== 1 ? "s" : ""}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {files.map((f: any) => (
              <div key={f.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 8px", background: "rgba(255,255,255,0.03)", borderRadius: 6, border: `1px solid ${S.border}` }}>
                <span style={{ fontSize: 14 }}>{MIME_ICONS[f.mimeType] ?? "📁"}</span>
                <a href={f.fileUrl} target="_blank" rel="noopener noreferrer"
                  style={{ color: S.accent, fontSize: 11, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textDecoration: "none" }}>
                  {f.fileName}
                </a>
                {f.fileSize > 0 && <span style={{ color: S.muted, fontSize: 10, flexShrink: 0 }}>{formatSize(f.fileSize)}</span>}
                <span style={{ color: S.muted, fontSize: 10, flexShrink: 0 }}>{f.category?.replace(/_/g, " ")}</span>
                <span style={{ color: S.muted, fontSize: 10, flexShrink: 0 }}>{new Date(f.createdAt).toLocaleDateString()}</span>
                <button onClick={() => { onDelete(f.id); setTimeout(() => utils.isoAudit.listFindingEvidenceFiles.invalidate({ findingId }), 500); }}
                  style={{ background: `${S.danger}15`, border: `1px solid ${S.danger}30`, borderRadius: 4, padding: "2px 6px", color: S.danger, fontSize: 10, cursor: "pointer", flexShrink: 0 }}>
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
      {!isLoading && (!files || files.length === 0) && (
        <p style={{ color: S.muted, fontSize: 10, fontStyle: "italic", margin: "8px 0 0" }}>No evidence files yet.</p>
      )}
    </div>
  );
}

function FindingsRegisterTab() {
  const { user } = useAuth();
  const isAdmin = ['admin', 'manager'].includes((user as any)?.role ?? '');
  const { data: audits } = trpc.isoAudit.listAudits.useQuery(undefined, { staleTime: STALE_STANDARD });
  const [selectedAuditId, setSelectedAuditId] = useState<number | null>(null);
  const { data: findings, refetch } = trpc.isoAudit.listFindings.useQuery(
    { auditId: selectedAuditId! }, { staleTime: STALE_STANDARD, enabled: selectedAuditId !== null });
  const createMut = trpc.isoAudit.createFinding.useMutation({ onSuccess: () => { toast.success("Finding added"); refetch(); setShowCreate(false); resetForm(); } });
  const updateMut = trpc.isoAudit.updateFinding.useMutation({ onSuccess: () => { toast.success("Finding updated"); refetch(); setEditId(null); } });
  const deleteMut = trpc.isoAudit.deleteFinding.useMutation({ onSuccess: () => { toast.success("Finding deleted"); refetch(); } });
  const uploadEvidence = trpc.isoAudit.uploadFindingEvidence.useMutation({ onSuccess: () => { toast.success("Evidence file uploaded"); refetch(); } });
  const uploadEvidenceFile = trpc.isoAudit.uploadFindingEvidenceFile.useMutation();
  const deleteEvidenceFile = trpc.isoAudit.deleteFindingEvidenceFile.useMutation();
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [expandedEvidenceId, setExpandedEvidenceId] = useState<number | null>(null);
  const handleEvidenceUpload = async (findingId: number, file: File) => {
    if (file.size > 16 * 1024 * 1024) { toast.error("File must be under 16 MB"); return; }
    setUploadingId(findingId);
    try {
      const base64 = await new Promise<string>((res, rej) => {
        const reader = new FileReader();
        reader.onload = () => res((reader.result as string).split(",")[1] ?? "");
        reader.onerror = rej;
        reader.readAsDataURL(file);
      });
      await uploadEvidenceFile.mutateAsync({ findingId, fileName: file.name, fileBase64: base64, mimeType: file.type || "application/octet-stream" });
      toast.success("Evidence file uploaded");
      refetch();
    } catch { toast.error("Upload failed"); }
    finally { setUploadingId(null); }
  };
  const handleMultiFileEvidenceUpload = async (findingId: number, files: File[]) => {
    for (const file of files) {
      try {
        const base64 = await new Promise<string>((res, rej) => {
          const reader = new FileReader();
          reader.onload = () => res((reader.result as string).split(",")[1] ?? "");
          reader.onerror = rej;
          reader.readAsDataURL(file);
        });
        await uploadEvidenceFile.mutateAsync({ findingId, fileName: file.name, fileBase64: base64, mimeType: file.type || "application/octet-stream" });
      } catch { toast.error(`Failed to upload ${file.name}`); }
    }
    toast.success(`${files.length} file(s) uploaded`);
    refetch();
  };
  const handleDeleteEvidenceFile = async (fileId: number) => {
    if (!confirm("Remove this evidence file?")) return;
    try {
      await deleteEvidenceFile.mutateAsync({ fileId });
      toast.success("Evidence file removed");
    } catch { toast.error("Failed to remove file"); }
  };
  const [showCreate, setShowCreate] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [editData, setEditData] = useState({ status: "Compliant", riskRating: "Medium", findingNotes: "", evidence: "" });
  const [form, setForm] = useState({ controlDomain: "", controlRef: "", controlTitle: "", status: "Compliant", riskRating: "Medium", findingNotes: "", evidence: "", standard: "ISO 27001" });
  const resetForm = () => setForm({ controlDomain: "", controlRef: "", controlTitle: "", status: "Compliant", riskRating: "Medium", findingNotes: "", evidence: "", standard: "ISO 27001" });

  const selectedAudit = audits?.find(a => a.id === selectedAuditId);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h2 style={{ color: S.text, fontSize: 18, fontWeight: 700, margin: 0 }}>Findings Register</h2>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <select value={selectedAuditId ?? ""} onChange={e => { setSelectedAuditId(e.target.value ? parseInt(e.target.value) : null); setShowCreate(false); }}
            style={{ background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "6px 12px", color: S.text, fontSize: 12, minWidth: 220 }}>
            <option value="">Select an audit…</option>
            {audits?.map(a => <option key={a.id} value={a.id}>{a.name} ({a.standard})</option>)}
          </select>
          {selectedAuditId && (
            <button onClick={() => setShowCreate(v => !v)}
              style={{ background: `${S.accent}20`, border: `1px solid ${S.accent}40`, borderRadius: 8, padding: "6px 14px", color: S.accent, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
              <Plus size={12} /> Add Finding
            </button>
          )}
        </div>
      </div>

      {!selectedAuditId && (
        <div style={{ textAlign: "center", padding: 40, color: S.muted }}>
          <FileText size={32} style={{ margin: "0 auto 12px", opacity: 0.3 }} />
          <p>Select an audit above to view or add findings.</p>
        </div>
      )}

      {selectedAuditId && showCreate && (
        <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20, marginBottom: 20 }}>
          <h3 style={{ color: S.text, fontSize: 14, fontWeight: 600, margin: "0 0 16px" }}>Add Finding — {selectedAudit?.name}</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Control Domain *</label>
              <input value={form.controlDomain} onChange={e => setForm(f => ({ ...f, controlDomain: e.target.value }))} placeholder="e.g. Access Control"
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13 }} />
            </div>
            <div>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Control Ref *</label>
              <input value={form.controlRef} onChange={e => setForm(f => ({ ...f, controlRef: e.target.value }))} placeholder="e.g. A.9.1.1 / Art.5"
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13 }} />
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Control Title</label>
              <input value={form.controlTitle} onChange={e => setForm(f => ({ ...f, controlTitle: e.target.value }))} placeholder="e.g. Access control policy"
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13 }} />
            </div>
            <div>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Status</label>
              <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13 }}>
                {["Compliant", "Partial", "Non-Compliant", "Not Applicable"].map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Risk Rating</label>
              <select value={form.riskRating} onChange={e => setForm(f => ({ ...f, riskRating: e.target.value }))}
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13 }}>
                {["Low", "Medium", "High", "Critical"].map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Standard</label>
              <select value={form.standard} onChange={e => setForm(f => ({ ...f, standard: e.target.value }))}
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13 }}>
                {["ISO 27001", "ISO 27009", "DORA", "GDPR"].map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Evidence Reference</label>
              <SopEvidenceSelector value={form.evidence} onChange={v => setForm(f => ({ ...f, evidence: v }))} placeholder="Select SOP or type a reference…" />
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Finding Notes</label>
              <textarea value={form.findingNotes} onChange={e => setForm(f => ({ ...f, findingNotes: e.target.value }))} rows={3} placeholder="Detailed finding description, observations, and context"
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13, resize: "vertical" }} />
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
            <button onClick={() => createMut.mutate({ ...form, auditId: selectedAuditId, status: form.status as any, riskRating: form.riskRating as any, standard: form.standard as any })} disabled={!form.controlDomain || !form.controlRef || createMut.isPending}
              style={{ background: `${S.accent}20`, border: `1px solid ${S.accent}40`, borderRadius: 6, padding: "8px 20px", color: S.accent, fontSize: 13, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
              {createMut.isPending ? <Loader2 size={13} className="animate-spin" /> : null} Add Finding
            </button>
            <button onClick={() => { setShowCreate(false); resetForm(); }}
              style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 20px", color: S.muted, fontSize: 13, cursor: "pointer" }}>Cancel</button>
          </div>
        </div>
      )}

      {selectedAuditId && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {findings?.length === 0 && (
            <div style={{ textAlign: "center", padding: 40, color: S.muted }}>
              <CheckCircle size={32} style={{ margin: "0 auto 12px", opacity: 0.3 }} />
              <p>No findings recorded for this audit yet.</p>
            </div>
          )}
          {findings?.map(f => (
            <div key={f.id} style={{ background: S.card, border: `1px solid ${RISK_COLORS[f.riskRating ?? "Medium"] ?? S.border}30`, borderRadius: 10, padding: "12px 16px" }}>
              {editId === f.id ? (
                <div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
                    <div>
                      <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 3 }}>Status</label>
                      <select value={editData.status} onChange={e => setEditData(d => ({ ...d, status: e.target.value }))}
                        style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "6px 10px", color: S.text, fontSize: 12 }}>
                        {["Compliant", "Partial", "Non-Compliant", "Not Applicable"].map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 3 }}>Risk Rating</label>
                      <select value={editData.riskRating} onChange={e => setEditData(d => ({ ...d, riskRating: e.target.value }))}
                        style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "6px 10px", color: S.text, fontSize: 12 }}>
                        {["Low", "Medium", "High", "Critical"].map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div style={{ gridColumn: "1 / -1" }}>
                      <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 3 }}>Evidence Reference</label>
                      <SopEvidenceSelector value={editData.evidence} onChange={v => setEditData(d => ({ ...d, evidence: v }))} placeholder="Select SOP or type a reference…" />
                    </div>
                    <div style={{ gridColumn: "1 / -1" }}>
                      <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 3 }}>Finding Notes</label>
                      <textarea value={editData.findingNotes} onChange={e => setEditData(d => ({ ...d, findingNotes: e.target.value }))} rows={3}
                        style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "6px 10px", color: S.text, fontSize: 12, resize: "vertical" }} />
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={() => updateMut.mutate({ id: f.id, status: editData.status as any, riskRating: editData.riskRating as any, findingNotes: editData.findingNotes, evidence: editData.evidence })} disabled={updateMut.isPending}
                      style={{ background: `${S.success}20`, border: `1px solid ${S.success}40`, borderRadius: 6, padding: "5px 14px", color: S.success, fontSize: 12, cursor: "pointer" }}>Save</button>
                    <button onClick={() => setEditId(null)}
                      style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "5px 14px", color: S.muted, fontSize: 12, cursor: "pointer" }}>Cancel</button>
                  </div>
                </div>
              ) : (
                <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
                      <span style={{ color: S.accent, fontWeight: 700, fontSize: 13, fontFamily: "monospace" }}>{f.controlRef}</span>
                      {f.controlTitle && <span style={{ color: S.text, fontSize: 13, fontWeight: 600 }}>{f.controlTitle}</span>}
                      <StatusBadge status={f.status} />
                      {f.riskRating && <span style={{ background: `${RISK_COLORS[f.riskRating]}20`, color: RISK_COLORS[f.riskRating], border: `1px solid ${RISK_COLORS[f.riskRating]}40`, borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 600 }}>{f.riskRating}</span>}
                      <span style={{ background: "rgba(255,255,255,0.06)", color: S.muted, borderRadius: 6, padding: "2px 8px", fontSize: 11 }}>{f.standard}</span>
                    </div>
                    <div style={{ color: S.muted, fontSize: 12, marginBottom: 2 }}>{f.controlDomain}</div>
                    {f.findingNotes && <p style={{ color: S.text, fontSize: 12, margin: "4px 0 0", lineHeight: 1.5 }}>{f.findingNotes}</p>}
                    {f.evidence && <p style={{ color: S.muted, fontSize: 11, margin: "4px 0 0" }}>Evidence ref: {f.evidence}</p>}
                    {/* Legacy single-file evidence */}
                    {f.evidenceUrl && (
                      <p style={{ margin: "4px 0 0" }}>
                        <a href={f.evidenceUrl} target="_blank" rel="noopener noreferrer"
                          style={{ color: S.accent, fontSize: 11, display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <ExternalLink size={10} /> {f.evidenceFileName ?? "View uploaded evidence"}
                        </a>
                      </p>
                    )}
                    {/* Multi-evidence toggle */}
                    <button onClick={() => setExpandedEvidenceId(expandedEvidenceId === f.id ? null : f.id)}
                      style={{ background: "none", border: "none", color: S.accent, fontSize: 11, cursor: "pointer", padding: "4px 0 0", display: "flex", alignItems: "center", gap: 4 }}>
                      {expandedEvidenceId === f.id ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
                      Evidence Files
                    </button>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexShrink: 0, alignItems: "flex-start" }}>
                    <label title="Upload evidence file" style={{ background: `${S.success}15`, border: `1px solid ${S.success}30`, borderRadius: 6, padding: "4px 10px", color: S.success, fontSize: 11, cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}>
                      {uploadingId === f.id ? <Loader2 size={10} className="animate-spin" /> : <Upload size={10} />}
                      {uploadingId === f.id ? "Uploading\u2026" : "Upload"}
                      <input type="file" style={{ display: "none" }} accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.txt,.xlsx,.csv" onChange={e => { const file = e.target.files?.[0]; if (file) handleEvidenceUpload(f.id, file); e.target.value = ""; }} disabled={uploadingId !== null} />
                    </label>
                    <button onClick={() => { setEditId(f.id); setEditData({ status: f.status, riskRating: f.riskRating ?? "Medium", findingNotes: f.findingNotes ?? "", evidence: f.evidence ?? "" }); }}
                      style={{ background: `${S.accent}15`, border: `1px solid ${S.accent}30`, borderRadius: 6, padding: "4px 10px", color: S.accent, fontSize: 11, cursor: "pointer" }}>Edit</button>
                    {isAdmin && (
                    <button onClick={() => { if (confirm("Delete this finding?")) deleteMut.mutate({ id: f.id }); }}
                      style={{ background: `${S.danger}15`, border: `1px solid ${S.danger}30`, borderRadius: 6, padding: "4px 10px", color: S.danger, fontSize: 11, cursor: "pointer" }}>Delete</button>
                    )}
                  </div>
                </div>
              )}
              {/* Expanded evidence files panel */}
              {expandedEvidenceId === f.id && <FindingEvidencePanel findingId={f.id} onUpload={handleMultiFileEvidenceUpload} onDelete={handleDeleteEvidenceFile} />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── AUDIT CALENDAR TAB ───────────────────────────────────────────────────────
function AuditCalendarTab() {
  const { data: audits } = trpc.isoAudit.listAudits.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: allCAs } = trpc.isoAudit.listCorrectiveActions.useQuery({});
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [calendarView, setCalendarView] = useState<"month" | "year">("month");
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const monthNamesShort = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();

  // Map audit scheduled dates to day numbers
  const auditsByDay: Record<number, typeof audits> = {};
  audits?.forEach(a => {
    if (!a.scheduledDate) return;
    const d = new Date(a.scheduledDate);
    if (d.getFullYear() === viewYear && d.getMonth() === viewMonth) {
      const day = d.getDate();
      if (!auditsByDay[day]) auditsByDay[day] = [];
      auditsByDay[day]!.push(a);
    }
  });

  // Map corrective action target dates to day numbers
  const casByDay: Record<number, any[]> = {};
  allCAs?.forEach((ca: any) => {
    if (!ca.targetDate) return;
    const d = new Date(ca.targetDate);
    if (d.getFullYear() === viewYear && d.getMonth() === viewMonth) {
      const day = d.getDate();
      if (!casByDay[day]) casByDay[day] = [];
      casByDay[day]!.push(ca);
    }
  });

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDayOfMonth; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const prevMonth = () => { if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); } else setViewMonth(m => m - 1); setSelectedDay(null); };
  const nextMonth = () => { if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); } else setViewMonth(m => m + 1); setSelectedDay(null); };

  // Upcoming audits list
  const upcoming = audits?.filter(a => {
    if (!a.scheduledDate) return false;
    const d = new Date(a.scheduledDate);
    return d >= today && a.status !== "Cancelled" && a.status !== "Complete";
  }).sort((a, b) => new Date(a.scheduledDate!).getTime() - new Date(b.scheduledDate!).getTime()).slice(0, 8) ?? [];

  const overdue = audits?.filter(a => {
    if (!a.scheduledDate) return false;
    const d = new Date(a.scheduledDate);
    return d < today && a.status !== "Complete" && a.status !== "Cancelled";
  }) ?? [];

  // Overdue corrective actions
  const overdueCAs = allCAs?.filter((ca: any) => {
    if (!ca.targetDate) return false;
    return new Date(ca.targetDate) < today && ca.status !== "Closed";
  }) ?? [];

  // Year view — count events per month
  const yearMonthData = monthNames.map((name, mi) => {
    const auditCount = audits?.filter(a => {
      if (!a.scheduledDate) return false;
      const d = new Date(a.scheduledDate);
      return d.getFullYear() === viewYear && d.getMonth() === mi;
    }).length ?? 0;
    const caCount = allCAs?.filter((ca: any) => {
      if (!ca.targetDate) return false;
      const d = new Date(ca.targetDate);
      return d.getFullYear() === viewYear && d.getMonth() === mi;
    }).length ?? 0;
    const overdueCount = audits?.filter(a => {
      if (!a.scheduledDate) return false;
      const d = new Date(a.scheduledDate);
      return d.getFullYear() === viewYear && d.getMonth() === mi && d < today && a.status !== "Complete" && a.status !== "Cancelled";
    }).length ?? 0;
    return { name, shortName: monthNamesShort[mi], mi, auditCount, caCount, overdueCount };
  });

  // Detail for selected day
  const selectedAudits = selectedDay ? (auditsByDay[selectedDay] ?? []) : [];
  const selectedCAs = selectedDay ? (casByDay[selectedDay] ?? []) : [];

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <h2 style={{ color: S.text, fontSize: 18, fontWeight: 700, margin: 0 }}>Audit Calendar</h2>
        <div style={{ display: "flex", gap: 4 }}>
          <button onClick={() => setCalendarView("month")} style={{ background: calendarView === "month" ? `${S.accent}20` : "rgba(255,255,255,0.04)", border: `1px solid ${calendarView === "month" ? S.accent : S.border}`, borderRadius: 6, padding: "5px 12px", color: calendarView === "month" ? S.accent : S.muted, cursor: "pointer", fontSize: 12, fontWeight: 600 }}>Month</button>
          <button onClick={() => setCalendarView("year")} style={{ background: calendarView === "year" ? `${S.accent}20` : "rgba(255,255,255,0.04)", border: `1px solid ${calendarView === "year" ? S.accent : S.border}`, borderRadius: 6, padding: "5px 12px", color: calendarView === "year" ? S.accent : S.muted, cursor: "pointer", fontSize: 12, fontWeight: 600 }}>Year</button>
        </div>
      </div>

      {/* Legend */}
      <div style={{ display: "flex", gap: 16, marginBottom: 16, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <div style={{ width: 10, height: 10, borderRadius: 2, background: S.accent }} />
          <span style={{ fontSize: 11, color: S.muted }}>Audit</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <div style={{ width: 10, height: 10, borderRadius: 2, background: S.warning }} />
          <span style={{ fontSize: 11, color: S.muted }}>Corrective Action Due</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <div style={{ width: 10, height: 10, borderRadius: 2, background: S.danger }} />
          <span style={{ fontSize: 11, color: S.muted }}>Overdue</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <div style={{ width: 10, height: 10, borderRadius: 2, background: S.success }} />
          <span style={{ fontSize: 11, color: S.muted }}>Complete</span>
        </div>
      </div>

      {calendarView === "year" ? (
        /* ── Year View ─────────────────────────────────────────────────────── */
        <div>
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 16, marginBottom: 20 }}>
            <button onClick={() => setViewYear(y => y - 1)} style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "4px 10px", color: S.muted, cursor: "pointer", fontSize: 14 }}>‹</button>
            <span style={{ color: S.text, fontWeight: 700, fontSize: 18 }}>{viewYear}</span>
            <button onClick={() => setViewYear(y => y + 1)} style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "4px 10px", color: S.muted, cursor: "pointer", fontSize: 14 }}>›</button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
            {yearMonthData.map(m => {
              const isCurrent = m.mi === today.getMonth() && viewYear === today.getFullYear();
              const hasOverdue = m.overdueCount > 0;
              return (
                <button
                  key={m.mi}
                  onClick={() => { setViewMonth(m.mi); setCalendarView("month"); }}
                  style={{
                    background: isCurrent ? `${S.accent}12` : S.card,
                    border: `1px solid ${isCurrent ? S.accent : hasOverdue ? S.danger + "60" : S.border}`,
                    borderRadius: 12,
                    padding: 16,
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <div style={{ fontSize: 14, fontWeight: 700, color: isCurrent ? S.accent : S.text, marginBottom: 10 }}>{m.name}</div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {m.auditCount > 0 && (
                      <span style={{ background: `${S.accent}20`, color: S.accent, borderRadius: 4, padding: "2px 6px", fontSize: 10, fontWeight: 600 }}>
                        {m.auditCount} audit{m.auditCount !== 1 ? "s" : ""}
                      </span>
                    )}
                    {m.caCount > 0 && (
                      <span style={{ background: `${S.warning}20`, color: S.warning, borderRadius: 4, padding: "2px 6px", fontSize: 10, fontWeight: 600 }}>
                        {m.caCount} CA{m.caCount !== 1 ? "s" : ""}
                      </span>
                    )}
                    {m.overdueCount > 0 && (
                      <span style={{ background: `${S.danger}20`, color: S.danger, borderRadius: 4, padding: "2px 6px", fontSize: 10, fontWeight: 600 }}>
                        {m.overdueCount} overdue
                      </span>
                    )}
                    {m.auditCount === 0 && m.caCount === 0 && (
                      <span style={{ color: S.muted, fontSize: 10 }}>No events</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* ── Month View ────────────────────────────────────────────────────── */
        <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: 20, alignItems: "start" }}>
          {/* Calendar */}
          <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <button onClick={prevMonth} style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "4px 10px", color: S.muted, cursor: "pointer", fontSize: 14 }}>‹</button>
              <span style={{ color: S.text, fontWeight: 700, fontSize: 15 }}>{monthNames[viewMonth]} {viewYear}</span>
              <button onClick={nextMonth} style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "4px 10px", color: S.muted, cursor: "pointer", fontSize: 14 }}>›</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: 8 }}>
              {["Su","Mo","Tu","We","Th","Fr","Sa"].map(d => (
                <div key={d} style={{ textAlign: "center", fontSize: 11, color: S.muted, fontWeight: 600, padding: "4px 0" }}>{d}</div>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
              {cells.map((day, i) => {
                if (day === null) return <div key={`empty-${i}`} />;
                const dayAudits = auditsByDay[day] ?? [];
                const dayCAs = casByDay[day] ?? [];
                const isToday = day === today.getDate() && viewMonth === today.getMonth() && viewYear === today.getFullYear();
                const isSelected = day === selectedDay;
                const hasEvents = dayAudits.length > 0 || dayCAs.length > 0;
                return (
                  <div
                    key={day}
                    onClick={() => hasEvents ? setSelectedDay(day === selectedDay ? null : day) : undefined}
                    style={{
                      minHeight: 62,
                      background: isSelected ? `${S.accent}20` : isToday ? `${S.accent}10` : "rgba(255,255,255,0.02)",
                      border: `1px solid ${isSelected ? S.accent : isToday ? `${S.accent}60` : S.border}`,
                      borderRadius: 6,
                      padding: "4px 6px",
                      cursor: hasEvents ? "pointer" : "default",
                    }}
                  >
                    <div style={{ fontSize: 11, color: isToday ? S.accent : S.muted, fontWeight: isToday ? 700 : 400, marginBottom: 2 }}>{day}</div>
                    {dayAudits.map(a => (
                      <div key={`a-${a.id}`} style={{ background: `${STATUS_COLORS[a.status] ?? S.accent}20`, color: STATUS_COLORS[a.status] ?? S.accent, borderRadius: 3, padding: "1px 4px", fontSize: 9, fontWeight: 600, marginBottom: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={`Audit: ${a.name}`}>
                        {a.name.slice(0, 12)}{a.name.length > 12 ? "…" : ""}
                      </div>
                    ))}
                    {dayCAs.map((ca: any) => (
                      <div key={`ca-${ca.id}`} style={{ background: `${ca.status === "Overdue" ? S.danger : S.warning}20`, color: ca.status === "Overdue" ? S.danger : S.warning, borderRadius: 3, padding: "1px 4px", fontSize: 9, fontWeight: 600, marginBottom: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={`CA: ${ca.description}`}>
                        CA: {(ca.description ?? "").slice(0, 10)}{(ca.description ?? "").length > 10 ? "…" : ""}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>

            {/* Selected Day Detail */}
            {selectedDay !== null && (selectedAudits.length > 0 || selectedCAs.length > 0) && (
              <div style={{ marginTop: 16, background: "rgba(255,255,255,0.03)", border: `1px solid ${S.border}`, borderRadius: 10, padding: 16 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                  <span style={{ color: S.text, fontWeight: 700, fontSize: 14 }}>{selectedDay} {monthNames[viewMonth]} {viewYear}</span>
                  <button onClick={() => setSelectedDay(null)} style={{ background: "none", border: "none", color: S.muted, cursor: "pointer", fontSize: 16 }}>×</button>
                </div>
                {selectedAudits.map(a => (
                  <div key={a.id} style={{ marginBottom: 10, paddingBottom: 10, borderBottom: `1px solid ${S.border}` }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                      <Shield size={12} style={{ color: S.accent }} />
                      <span style={{ color: S.text, fontSize: 13, fontWeight: 600 }}>{a.name}</span>
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <StatusBadge status={a.status} />
                      <span style={{ fontSize: 11, color: S.muted }}>{a.standard}</span>
                      <span style={{ fontSize: 11, color: S.muted }}>{a.auditType}</span>
                      {a.leadAuditor && <span style={{ fontSize: 11, color: S.muted }}>Lead: {a.leadAuditor}</span>}
                    </div>
                  </div>
                ))}
                {selectedCAs.map((ca: any) => (
                  <div key={ca.id} style={{ marginBottom: 10, paddingBottom: 10, borderBottom: `1px solid ${S.border}` }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                      <AlertCircle size={12} style={{ color: S.warning }} />
                      <span style={{ color: S.text, fontSize: 13, fontWeight: 600 }}>Corrective Action</span>
                    </div>
                    <p style={{ color: S.muted, fontSize: 12, margin: "4px 0" }}>{ca.description}</p>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <StatusBadge status={ca.status} />
                      {ca.priority && <span style={{ background: `${RISK_COLORS[ca.priority] ?? S.muted}20`, color: RISK_COLORS[ca.priority] ?? S.muted, borderRadius: 4, padding: "1px 6px", fontSize: 10, fontWeight: 600 }}>{ca.priority}</span>}
                      {ca.actionOwner && <span style={{ fontSize: 11, color: S.muted }}>Owner: {ca.actionOwner}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Overdue Audits */}
            {overdue.length > 0 && (
              <div style={{ background: `${S.danger}10`, border: `1px solid ${S.danger}30`, borderRadius: 12, padding: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
                  <AlertTriangle size={14} style={{ color: S.danger }} />
                  <span style={{ color: S.danger, fontWeight: 700, fontSize: 13 }}>Overdue Audits ({overdue.length})</span>
                </div>
                {overdue.map(a => (
                  <div key={a.id} style={{ marginBottom: 8 }}>
                    <div style={{ color: S.text, fontSize: 12, fontWeight: 600 }}>{a.name}</div>
                    <div style={{ color: S.muted, fontSize: 11 }}>{a.standard} · {a.auditType} · {a.scheduledDate ? new Date(a.scheduledDate).toLocaleDateString() : "No date"}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Overdue Corrective Actions */}
            {overdueCAs.length > 0 && (
              <div style={{ background: `${S.warning}10`, border: `1px solid ${S.warning}30`, borderRadius: 12, padding: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
                  <AlertCircle size={14} style={{ color: S.warning }} />
                  <span style={{ color: S.warning, fontWeight: 700, fontSize: 13 }}>Overdue Actions ({overdueCAs.length})</span>
                </div>
                {overdueCAs.slice(0, 6).map((ca: any) => (
                  <div key={ca.id} style={{ marginBottom: 8 }}>
                    <div style={{ color: S.text, fontSize: 12, fontWeight: 600 }}>{(ca.description ?? "").slice(0, 60)}{(ca.description ?? "").length > 60 ? "…" : ""}</div>
                    <div style={{ display: "flex", gap: 6, marginTop: 2, flexWrap: "wrap" }}>
                      {ca.priority && <span style={{ background: `${RISK_COLORS[ca.priority] ?? S.muted}20`, color: RISK_COLORS[ca.priority] ?? S.muted, borderRadius: 4, padding: "1px 6px", fontSize: 10, fontWeight: 600 }}>{ca.priority}</span>}
                      <span style={{ color: S.muted, fontSize: 11 }}>{ca.targetDate ? new Date(ca.targetDate).toLocaleDateString() : ""}</span>
                    </div>
                  </div>
                ))}
                {overdueCAs.length > 6 && <p style={{ color: S.muted, fontSize: 11, marginTop: 4 }}>+{overdueCAs.length - 6} more</p>}
              </div>
            )}

            {/* Upcoming Audits */}
            <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
                <Clock size={14} style={{ color: S.accent }} />
                <span style={{ color: S.accent, fontWeight: 700, fontSize: 13 }}>Upcoming Audits</span>
              </div>
              {upcoming.length === 0 && <p style={{ color: S.muted, fontSize: 12 }}>No upcoming audits scheduled.</p>}
              {upcoming.map(a => (
                <div key={a.id} style={{ marginBottom: 10, paddingBottom: 10, borderBottom: `1px solid ${S.border}` }}>
                  <div style={{ color: S.text, fontSize: 12, fontWeight: 600 }}>{a.name}</div>
                  <div style={{ display: "flex", gap: 6, marginTop: 3, flexWrap: "wrap" }}>
                    <span style={{ background: `${STATUS_COLORS[a.status]}20`, color: STATUS_COLORS[a.status], borderRadius: 4, padding: "1px 6px", fontSize: 10, fontWeight: 600 }}>{a.status}</span>
                    <span style={{ color: S.muted, fontSize: 11 }}>{a.standard}</span>
                    <span style={{ color: S.muted, fontSize: 11 }}>{a.scheduledDate ? new Date(a.scheduledDate).toLocaleDateString() : ""}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── DORA TAB ─────────────────────────────────────────────────────────────────
function DoraTab() {
  const { data: controls, refetch } = trpc.isoAudit.listDoraControls.useQuery(undefined, { staleTime: STALE_STANDARD });
  const seedMut = trpc.isoAudit.seedDoraControls.useMutation({ onSuccess: () => { toast.success("DORA controls seeded"); refetch(); } });
  const upsertMut = trpc.isoAudit.upsertDoraControl.useMutation({ onSuccess: () => { toast.success("Control updated"); refetch(); } });
  const [editing, setEditing] = useState<number | null>(null);
  const [editData, setEditData] = useState<Record<string, string>>({});

  const startEdit = (ctrl: any) => {
    setEditing(ctrl.id);
    setEditData({ status: ctrl.status, evidence: ctrl.evidence ?? "", owner: ctrl.owner ?? "", notes: ctrl.notes ?? "" });
  };

  const saveEdit = (ctrl: any) => {
    upsertMut.mutate({ id: ctrl.id, articleRef: ctrl.articleRef, articleTitle: ctrl.articleTitle, requirement: ctrl.requirement, ...editData } as any);
    setEditing(null);
  };

  const compliant = controls?.filter(c => c.status === "Compliant").length ?? 0;
  const total = controls?.length ?? 0;
  const rate = total > 0 ? Math.round((compliant / total) * 100) : 0;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div>
          <h2 style={{ color: S.dora, fontSize: 18, fontWeight: 700, margin: 0 }}>DORA — Digital Operational Resilience Act</h2>
          <p style={{ color: S.muted, fontSize: 12, margin: "4px 0 0" }}>EU Regulation 2022/2554 — Financial Entities ICT Resilience</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {total === 0 && (
            <button onClick={() => seedMut.mutate()} disabled={seedMut.isPending}
              style={{ background: `${S.dora}20`, border: `1px solid ${S.dora}40`, borderRadius: 8, padding: "6px 14px", color: S.dora, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
              {seedMut.isPending ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
              Seed DORA Controls
            </button>
          )}
        </div>
      </div>

      {total > 0 && (
        <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 16, marginBottom: 20 }}>
          <ComplianceBar label="DORA Compliance Rate" rate={rate} color={rate >= 80 ? S.success : rate >= 50 ? S.warning : S.danger} total={total} compliant={compliant} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {["Compliant", "Partial", "Non-Compliant", "In Progress", "Not Applicable"].map(s => {
              const count = controls?.filter(c => c.status === s).length ?? 0;
              return count > 0 ? (
                <span key={s} style={{ background: `${STATUS_COLORS[s]}15`, color: STATUS_COLORS[s], border: `1px solid ${STATUS_COLORS[s]}30`, borderRadius: 6, padding: "3px 10px", fontSize: 11, fontWeight: 600 }}>
                  {s}: {count}
                </span>
              ) : null;
            })}
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {controls?.map(ctrl => (
          <div key={ctrl.id} style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 10, overflow: "hidden" }}>
            <div style={{ padding: "12px 16px", display: "flex", alignItems: "flex-start", gap: 12 }}>
              <div style={{ flexShrink: 0, marginTop: 2 }}>
                <span style={{ background: `${S.dora}20`, color: S.dora, border: `1px solid ${S.dora}30`, borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 700 }}>{ctrl.articleRef}</span>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span style={{ color: S.text, fontWeight: 600, fontSize: 13 }}>{ctrl.articleTitle}</span>
                  <StatusBadge status={ctrl.status} />
                </div>
                <p style={{ color: S.muted, fontSize: 12, margin: "4px 0 0", lineHeight: 1.5 }}>{ctrl.requirement}</p>
                {ctrl.owner && <p style={{ color: S.accent, fontSize: 11, margin: "4px 0 0" }}>Owner: {ctrl.owner}</p>}
                {ctrl.evidence && <p style={{ color: S.muted, fontSize: 11, margin: "4px 0 0" }}>Evidence: {ctrl.evidence}</p>}
              </div>
              <button onClick={() => editing === ctrl.id ? setEditing(null) : startEdit(ctrl)}
                style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "4px 10px", color: S.muted, fontSize: 11, cursor: "pointer", flexShrink: 0 }}>
                {editing === ctrl.id ? "Cancel" : "Edit"}
              </button>
            </div>
            {editing === ctrl.id && (
              <div style={{ padding: "12px 16px", borderTop: `1px solid ${S.border}`, background: "rgba(255,255,255,0.02)", display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Status</label>
                    <select value={editData.status} onChange={e => setEditData(d => ({ ...d, status: e.target.value }))}
                      style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "6px 10px", color: S.text, fontSize: 12 }}>
                      {["Compliant", "Partial", "Non-Compliant", "In Progress", "Not Applicable"].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Owner</label>
                    <input value={editData.owner} onChange={e => setEditData(d => ({ ...d, owner: e.target.value }))} placeholder="Responsible team/person"
                      style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "6px 10px", color: S.text, fontSize: 12 }} />
                  </div>
                </div>
                <div>
                  <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Evidence Reference</label>
                  <SopEvidenceSelector value={editData.evidence} onChange={v => setEditData(d => ({ ...d, evidence: v }))} placeholder="Select SOP or type a reference…" />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Notes</label>
                  <textarea value={editData.notes} onChange={e => setEditData(d => ({ ...d, notes: e.target.value }))} rows={2} placeholder="Additional notes"
                    style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "6px 10px", color: S.text, fontSize: 12, resize: "vertical" }} />
                </div>
                <button onClick={() => saveEdit(ctrl)} disabled={upsertMut.isPending}
                  style={{ alignSelf: "flex-start", background: `${S.dora}20`, border: `1px solid ${S.dora}40`, borderRadius: 6, padding: "6px 16px", color: S.dora, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
                  {upsertMut.isPending ? <Loader2 size={12} className="animate-spin" /> : null}
                  Save
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── ISO 27009 TAB ───────────────────────────────────────────────────────────
const SECTORS = ["All", "General", "Financial Services", "Healthcare", "Cloud Services", "Telecommunications", "Critical Infrastructure", "Intelligence & Security"];
const ISO27009_COLOR = "#8b5cf6";

function Iso27009Tab() {
  const { data: controls, refetch } = trpc.isoAudit.listIso27009Controls.useQuery(undefined, { staleTime: STALE_STANDARD });
  const seedMut = trpc.isoAudit.seedIso27009Controls.useMutation({ onSuccess: () => { toast.success("ISO 27009 controls seeded"); refetch(); } });
  const upsertMut = trpc.isoAudit.upsertIso27009Control.useMutation({ onSuccess: () => { toast.success("Control updated"); refetch(); } });
  const aiMut = trpc.isoAudit.aiAssessIso27009.useMutation({ onSuccess: (d) => setAiResult(String(d.assessment)) });
  const [editing, setEditing] = useState<number | null>(null);
  const [editData, setEditData] = useState<Record<string, string>>({});
  const [sectorFilter, setSectorFilter] = useState("All");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [aiResult, setAiResult] = useState("");
  const [aiSector, setAiSector] = useState("General");

  const allControls = (controls as any[]) ?? [];
  const filtered = sectorFilter === "All" ? allControls : allControls.filter((c: any) => c.sector === sectorFilter);
  const compliant = filtered.filter((c: any) => c.status === "Compliant").length;
  const total = filtered.length;
  const rate = total > 0 ? Math.round((compliant / total) * 100) : 0;

  // Group by sector for display
  const bySector: Record<string, any[]> = {};
  for (const c of filtered) {
    if (!bySector[c.sector]) bySector[c.sector] = [];
    bySector[c.sector].push(c);
  }

  const startEdit = (ctrl: any) => {
    setEditing(ctrl.id);
    setEditData({ status: ctrl.status, evidence: ctrl.evidence ?? "", owner: ctrl.owner ?? "", notes: ctrl.notes ?? "" });
  };

  const saveEdit = (ctrl: any) => {
    upsertMut.mutate({ id: ctrl.id, clauseRef: ctrl.clause_ref, clauseTitle: ctrl.clause_title, sector: ctrl.sector, requirement: ctrl.requirement, guidance: ctrl.guidance ?? "", ...editData } as any);
    setEditing(null);
  };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
        <div>
          <h2 style={{ color: ISO27009_COLOR, fontSize: 18, fontWeight: 700, margin: 0 }}>ISO/IEC 27009 — Sector-Specific Security Controls</h2>
          <p style={{ color: S.muted, fontSize: 12, margin: "4px 0 0" }}>Sector-specific extensions to ISO 27001 Annex A · Financial Services · Healthcare · Cloud · Telecoms · Critical Infrastructure · Intelligence</p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {allControls.length === 0 && (
            <button onClick={() => seedMut.mutate()} disabled={seedMut.isPending}
              style={{ background: `${ISO27009_COLOR}20`, border: `1px solid ${ISO27009_COLOR}40`, borderRadius: 8, padding: "6px 14px", color: ISO27009_COLOR, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
              {seedMut.isPending ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
              Seed ISO 27009 Controls
            </button>
          )}
        </div>
      </div>

      {/* Sector filter */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
        {SECTORS.map(s => (
          <button key={s} onClick={() => setSectorFilter(s)}
            style={{ background: sectorFilter === s ? `${ISO27009_COLOR}20` : "rgba(255,255,255,0.03)", border: `1px solid ${sectorFilter === s ? ISO27009_COLOR + "50" : S.border}`, borderRadius: 6, padding: "4px 12px", color: sectorFilter === s ? ISO27009_COLOR : S.muted, fontSize: 11, fontWeight: sectorFilter === s ? 600 : 400, cursor: "pointer" }}>
            {s}
          </button>
        ))}
      </div>

      {total > 0 && (
        <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 16, marginBottom: 20 }}>
          <ComplianceBar label={`ISO 27009 Compliance Rate${sectorFilter !== "All" ? ` — ${sectorFilter}` : ""}`} rate={rate} color={rate >= 80 ? S.success : rate >= 50 ? S.warning : S.danger} total={total} compliant={compliant} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
            {["Compliant", "Partial", "Non-Compliant", "In Progress", "Not Applicable"].map(st => {
              const count = filtered.filter((c: any) => c.status === st).length;
              return count > 0 ? (
                <span key={st} style={{ background: `${STATUS_COLORS[st]}15`, color: STATUS_COLORS[st], border: `1px solid ${STATUS_COLORS[st]}30`, borderRadius: 6, padding: "3px 10px", fontSize: 11, fontWeight: 600 }}>
                  {st}: {count}
                </span>
              ) : null;
            })}
          </div>
        </div>
      )}

      {/* AI Gap Assessment */}
      <div style={{ background: S.card, border: `1px solid rgba(139,92,246,0.3)`, borderRadius: 12, padding: 16, marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <Sparkles size={14} style={{ color: ISO27009_COLOR }} />
          <span style={{ color: ISO27009_COLOR, fontWeight: 600, fontSize: 13 }}>AI Sector Gap Assessment</span>
        </div>
        <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          <select value={aiSector} onChange={e => setAiSector(e.target.value)}
            style={{ background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "6px 12px", color: S.text, fontSize: 12, flex: 1 }}>
            {SECTORS.filter(s => s !== "All").map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <button onClick={() => aiMut.mutate({ sector: aiSector })} disabled={aiMut.isPending}
            style={{ background: `${ISO27009_COLOR}20`, border: `1px solid ${ISO27009_COLOR}40`, borderRadius: 6, padding: "6px 16px", color: ISO27009_COLOR, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
            {aiMut.isPending ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
            Assess {aiSector}
          </button>
        </div>
        {aiResult && (
          <div style={{ background: `${ISO27009_COLOR}08`, border: `1px solid ${ISO27009_COLOR}20`, borderRadius: 8, padding: 14 }}>
            <pre style={{ color: S.text, fontSize: 12, lineHeight: 1.7, whiteSpace: "pre-wrap", margin: 0 }}>{aiResult}</pre>
          </div>
        )}
      </div>

      {/* Controls grouped by sector */}
      {Object.entries(bySector).map(([sector, ctrls]) => (
        <div key={sector} style={{ marginBottom: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <div style={{ width: 3, height: 16, borderRadius: 2, background: ISO27009_COLOR }} />
            <span style={{ color: ISO27009_COLOR, fontWeight: 700, fontSize: 13, textTransform: "uppercase", letterSpacing: "0.05em" }}>{sector}</span>
            <span style={{ color: S.muted, fontSize: 11 }}>({ctrls.length} controls)</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {ctrls.map((ctrl: any) => (
              <div key={ctrl.id} style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 10, overflow: "hidden" }}>
                <div style={{ padding: "12px 16px", display: "flex", alignItems: "flex-start", gap: 12 }}>
                  <div style={{ flexShrink: 0, marginTop: 2 }}>
                    <span style={{ background: `${ISO27009_COLOR}20`, color: ISO27009_COLOR, border: `1px solid ${ISO27009_COLOR}30`, borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 700 }}>{ctrl.clause_ref}</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span style={{ color: S.text, fontWeight: 600, fontSize: 13 }}>{ctrl.clause_title}</span>
                      <StatusBadge status={ctrl.status} />
                    </div>
                    <p style={{ color: S.muted, fontSize: 12, margin: "4px 0 0", lineHeight: 1.5 }}>{ctrl.requirement}</p>
                    {ctrl.guidance && expandedId === ctrl.id && (
                      <p style={{ color: `${ISO27009_COLOR}cc`, fontSize: 11, margin: "6px 0 0", lineHeight: 1.5, fontStyle: "italic" }}>Guidance: {ctrl.guidance}</p>
                    )}
                    {ctrl.owner && <p style={{ color: S.accent, fontSize: 11, margin: "4px 0 0" }}>Owner: {ctrl.owner}</p>}
                    {ctrl.evidence && <p style={{ color: S.muted, fontSize: 11, margin: "4px 0 0" }}>Evidence: {ctrl.evidence}</p>}
                  </div>
                  <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                    {ctrl.guidance && (
                      <button onClick={() => setExpandedId(expandedId === ctrl.id ? null : ctrl.id)}
                        style={{ background: "rgba(255,255,255,0.04)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "4px 8px", color: S.muted, fontSize: 11, cursor: "pointer" }}>
                        {expandedId === ctrl.id ? "Less" : "Guidance"}
                      </button>
                    )}
                    <button onClick={() => editing === ctrl.id ? setEditing(null) : startEdit(ctrl)}
                      style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "4px 10px", color: S.muted, fontSize: 11, cursor: "pointer" }}>
                      {editing === ctrl.id ? "Cancel" : "Edit"}
                    </button>
                  </div>
                </div>
                {editing === ctrl.id && (
                  <div style={{ padding: "12px 16px", borderTop: `1px solid ${S.border}`, background: "rgba(255,255,255,0.02)", display: "flex", flexDirection: "column", gap: 10 }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                      <div>
                        <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Status</label>
                        <select value={editData.status} onChange={e => setEditData(d => ({ ...d, status: e.target.value }))}
                          style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "6px 10px", color: S.text, fontSize: 12 }}>
                          {["Compliant", "Partial", "Non-Compliant", "In Progress", "Not Applicable"].map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                      <div>
                        <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Owner</label>
                        <input value={editData.owner} onChange={e => setEditData(d => ({ ...d, owner: e.target.value }))} placeholder="Responsible team/person"
                          style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "6px 10px", color: S.text, fontSize: 12 }} />
                      </div>
                    </div>
                    <div>
                      <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Evidence Reference</label>
                      <SopEvidenceSelector value={editData.evidence} onChange={v => setEditData(d => ({ ...d, evidence: v }))} placeholder="Select SOP or type a reference…" />
                    </div>
                    <div>
                      <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Notes</label>
                      <textarea value={editData.notes} onChange={e => setEditData(d => ({ ...d, notes: e.target.value }))} rows={2} placeholder="Additional notes"
                        style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "6px 10px", color: S.text, fontSize: 12, resize: "vertical" }} />
                    </div>
                    <button onClick={() => saveEdit(ctrl)} disabled={upsertMut.isPending}
                      style={{ alignSelf: "flex-start", background: `${ISO27009_COLOR}20`, border: `1px solid ${ISO27009_COLOR}40`, borderRadius: 6, padding: "6px 16px", color: ISO27009_COLOR, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
                      {upsertMut.isPending ? <Loader2 size={12} className="animate-spin" /> : null}
                      Save
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}

      {allControls.length === 0 && (
        <div style={{ textAlign: "center", padding: 40, color: S.muted }}>
          <Shield size={40} style={{ margin: "0 auto 12px", opacity: 0.3 }} />
          <p>No ISO 27009 controls yet. Click "Seed ISO 27009 Controls" to load the authoritative sector-specific control register.</p>
        </div>
      )}
    </div>
  );
}

// ─── GDPR TAB ─────────────────────────────────────────────────────────────────
function GdprTab() {
  const { data: controls, refetch } = trpc.isoAudit.listGdprControls.useQuery(undefined, { staleTime: STALE_STANDARD });
  const seedMut = trpc.isoAudit.seedGdprControls.useMutation({ onSuccess: () => { toast.success("GDPR controls seeded"); refetch(); } });
  const upsertMut = trpc.isoAudit.upsertGdprControl.useMutation({ onSuccess: () => { toast.success("Control updated"); refetch(); } });
  const [editing, setEditing] = useState<number | null>(null);
  const [editData, setEditData] = useState<Record<string, string>>({});

  const startEdit = (ctrl: any) => {
    setEditing(ctrl.id);
    setEditData({ status: ctrl.status, evidence: ctrl.evidence ?? "", owner: ctrl.owner ?? "", notes: ctrl.notes ?? "" });
  };

  const saveEdit = (ctrl: any) => {
    upsertMut.mutate({ id: ctrl.id, articleRef: ctrl.articleRef, articleTitle: ctrl.articleTitle, requirement: ctrl.requirement, ...editData } as any);
    setEditing(null);
  };

  const compliant = controls?.filter(c => c.status === "Compliant").length ?? 0;
  const total = controls?.length ?? 0;
  const rate = total > 0 ? Math.round((compliant / total) * 100) : 0;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div>
          <h2 style={{ color: S.gdpr, fontSize: 18, fontWeight: 700, margin: 0 }}>GDPR — General Data Protection Regulation</h2>
          <p style={{ color: S.muted, fontSize: 12, margin: "4px 0 0" }}>EU Regulation 2016/679 — Data Protection Compliance</p>
        </div>
        {total === 0 && (
          <button onClick={() => seedMut.mutate()} disabled={seedMut.isPending}
            style={{ background: `${S.gdpr}20`, border: `1px solid ${S.gdpr}40`, borderRadius: 8, padding: "6px 14px", color: S.gdpr, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
            {seedMut.isPending ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
            Seed GDPR Controls
          </button>
        )}
      </div>

      {total > 0 && (
        <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 16, marginBottom: 20 }}>
          <ComplianceBar label="GDPR Compliance Rate" rate={rate} color={rate >= 80 ? S.success : rate >= 50 ? S.warning : S.danger} total={total} compliant={compliant} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {["Compliant", "Partial", "Non-Compliant", "In Progress", "Not Applicable"].map(s => {
              const count = controls?.filter(c => c.status === s).length ?? 0;
              return count > 0 ? (
                <span key={s} style={{ background: `${STATUS_COLORS[s]}15`, color: STATUS_COLORS[s], border: `1px solid ${STATUS_COLORS[s]}30`, borderRadius: 6, padding: "3px 10px", fontSize: 11, fontWeight: 600 }}>
                  {s}: {count}
                </span>
              ) : null;
            })}
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {controls?.map(ctrl => (
          <div key={ctrl.id} style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 10, overflow: "hidden" }}>
            <div style={{ padding: "12px 16px", display: "flex", alignItems: "flex-start", gap: 12 }}>
              <div style={{ flexShrink: 0, marginTop: 2 }}>
                <span style={{ background: `${S.gdpr}20`, color: S.gdpr, border: `1px solid ${S.gdpr}30`, borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 700 }}>{ctrl.articleRef}</span>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span style={{ color: S.text, fontWeight: 600, fontSize: 13 }}>{ctrl.articleTitle}</span>
                  <StatusBadge status={ctrl.status} />
                </div>
                <p style={{ color: S.muted, fontSize: 12, margin: "4px 0 0", lineHeight: 1.5 }}>{ctrl.requirement}</p>
                {ctrl.owner && <p style={{ color: S.accent, fontSize: 11, margin: "4px 0 0" }}>Owner: {ctrl.owner}</p>}
                {ctrl.evidence && <p style={{ color: S.muted, fontSize: 11, margin: "4px 0 0" }}>Evidence: {ctrl.evidence}</p>}
              </div>
              <button onClick={() => editing === ctrl.id ? setEditing(null) : startEdit(ctrl)}
                style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "4px 10px", color: S.muted, fontSize: 11, cursor: "pointer", flexShrink: 0 }}>
                {editing === ctrl.id ? "Cancel" : "Edit"}
              </button>
            </div>
            {editing === ctrl.id && (
              <div style={{ padding: "12px 16px", borderTop: `1px solid ${S.border}`, background: "rgba(255,255,255,0.02)", display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Status</label>
                    <select value={editData.status} onChange={e => setEditData(d => ({ ...d, status: e.target.value }))}
                      style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "6px 10px", color: S.text, fontSize: 12 }}>
                      {["Compliant", "Partial", "Non-Compliant", "In Progress", "Not Applicable"].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Owner</label>
                    <input value={editData.owner} onChange={e => setEditData(d => ({ ...d, owner: e.target.value }))} placeholder="Responsible team/person"
                      style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "6px 10px", color: S.text, fontSize: 12 }} />
                  </div>
                </div>
                <div>
                  <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Evidence Reference</label>
                  <SopEvidenceSelector value={editData.evidence} onChange={v => setEditData(d => ({ ...d, evidence: v }))} placeholder="Select SOP or type a reference…" />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Notes</label>
                  <textarea value={editData.notes} onChange={e => setEditData(d => ({ ...d, notes: e.target.value }))} rows={2} placeholder="Additional notes"
                    style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "6px 10px", color: S.text, fontSize: 12, resize: "vertical" }} />
                </div>
                <button onClick={() => saveEdit(ctrl)} disabled={upsertMut.isPending}
                  style={{ alignSelf: "flex-start", background: `${S.gdpr}20`, border: `1px solid ${S.gdpr}40`, borderRadius: 6, padding: "6px 16px", color: S.gdpr, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
                  {upsertMut.isPending ? <Loader2 size={12} className="animate-spin" /> : null}
                  Save
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── AUDITS TAB ─────────────────────────────────────────────────────
function AuditsTab() {
  const { user } = useAuth();
  const isAdmin = ['admin', 'manager'].includes((user as any)?.role ?? '');
  const { data: audits, refetch } = trpc.isoAudit.listAudits.useQuery(undefined, { staleTime: STALE_STANDARD });
  const createMut = trpc.isoAudit.createAudit.useMutation({ onSuccess: () => { toast.success("Audit created"); refetch(); setShowCreate(false); resetForm(); } });
  const updateStatusMut = trpc.isoAudit.updateAuditStatus.useMutation({ onSuccess: () => { toast.success("Status updated"); refetch(); } });
  const deleteMut = trpc.isoAudit.deleteAudit.useMutation({ onSuccess: () => { toast.success("Audit deleted"); refetch(); } });

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", standard: "ISO 27001", auditType: "Internal", scheduledDate: "", leadAuditor: "", scope: "" });

  const resetForm = () => setForm({ name: "", standard: "ISO 27001", auditType: "Internal", scheduledDate: "", leadAuditor: "", scope: "" });

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h2 style={{ color: S.text, fontSize: 18, fontWeight: 700, margin: 0 }}>Audit Programme</h2>
        <button onClick={() => setShowCreate(v => !v)}
          style={{ background: `${S.accent}20`, border: `1px solid ${S.accent}40`, borderRadius: 8, padding: "6px 14px", color: S.accent, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
          <Plus size={12} /> New Audit
        </button>
      </div>

      {showCreate && (
        <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20, marginBottom: 20 }}>
          <h3 style={{ color: S.text, fontSize: 14, fontWeight: 600, margin: "0 0 16px" }}>Create New Audit</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Audit Name *</label>
              <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. ISO 27001 Internal Audit Q2 2026"
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13 }} />
            </div>
            <div>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Standard</label>
              <select value={form.standard} onChange={e => setForm(f => ({ ...f, standard: e.target.value }))}
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13 }}>
                {["ISO 27001", "ISO 27009", "DORA", "GDPR", "Combined"].map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Audit Type</label>
              <select value={form.auditType} onChange={e => setForm(f => ({ ...f, auditType: e.target.value }))}
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13 }}>
                {["Internal", "External", "Surveillance", "Certification", "Gap Assessment"].map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Scheduled Date</label>
              <input type="date" value={form.scheduledDate} onChange={e => setForm(f => ({ ...f, scheduledDate: e.target.value }))}
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13 }} />
            </div>
            <div>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Lead Auditor</label>
              <input value={form.leadAuditor} onChange={e => setForm(f => ({ ...f, leadAuditor: e.target.value }))} placeholder="Name"
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13 }} />
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Scope</label>
              <textarea value={form.scope} onChange={e => setForm(f => ({ ...f, scope: e.target.value }))} rows={2} placeholder="Audit scope and objectives"
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13, resize: "vertical" }} />
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
            <button onClick={() => createMut.mutate(form as any)} disabled={!form.name || createMut.isPending}
              style={{ background: `${S.accent}20`, border: `1px solid ${S.accent}40`, borderRadius: 6, padding: "8px 20px", color: S.accent, fontSize: 13, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
              {createMut.isPending ? <Loader2 size={13} className="animate-spin" /> : null}
              Create Audit
            </button>
            <button onClick={() => { setShowCreate(false); resetForm(); }}
              style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 20px", color: S.muted, fontSize: 13, cursor: "pointer" }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {audits?.length === 0 && (
          <div style={{ textAlign: "center", padding: 40, color: S.muted }}>
            <Shield size={32} style={{ margin: "0 auto 12px", opacity: 0.3 }} />
            <p>No audits yet. Create your first audit to get started.</p>
          </div>
        )}
        {audits?.map(audit => (
          <div key={audit.id} style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 10, padding: "14px 16px" }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span style={{ color: S.text, fontWeight: 700, fontSize: 14 }}>{audit.name}</span>
                  <StatusBadge status={audit.status} />
                  <span style={{ background: "rgba(255,255,255,0.06)", color: S.muted, borderRadius: 6, padding: "2px 8px", fontSize: 11 }}>{audit.standard}</span>
                  <span style={{ background: "rgba(255,255,255,0.06)", color: S.muted, borderRadius: 6, padding: "2px 8px", fontSize: 11 }}>{audit.auditType}</span>
                </div>
                <div style={{ display: "flex", gap: 16, marginTop: 6, flexWrap: "wrap" }}>
                  {audit.leadAuditor && <span style={{ color: S.muted, fontSize: 12 }}>Lead: {audit.leadAuditor}</span>}
                  {audit.scheduledDate && <span style={{ color: S.muted, fontSize: 12 }}>Scheduled: {new Date(audit.scheduledDate).toLocaleDateString()}</span>}
                  {audit.complianceScore != null && <span style={{ color: S.success, fontSize: 12, fontWeight: 600 }}>Score: {audit.complianceScore}%</span>}
                </div>
                {audit.scope && <p style={{ color: S.muted, fontSize: 12, margin: "6px 0 0" }}>{audit.scope}</p>}
              </div>
              <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                <select value={audit.status} onChange={e => updateStatusMut.mutate({ id: audit.id, status: e.target.value as any })}
                  style={{ background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "4px 8px", color: S.text, fontSize: 11 }}>
                  {["Planned", "In Progress", "Complete", "Cancelled"].map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                {isAdmin && (
                <GuardrailConfirmDialog
                  actionLabel="Delete audit and all findings"
                  actionDescription="purge audit and all findings"
                  onConfirm={() => deleteMut.mutate({ id: audit.id })}
                >
                  <button style={{ background: `${S.danger}15`, border: `1px solid ${S.danger}30`, borderRadius: 6, padding: "4px 8px", color: S.danger, fontSize: 11, cursor: "pointer" }}>
                    Delete
                  </button>
                </GuardrailConfirmDialog>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Expandable panel showing all evidence files for a corrective action — with drag-and-drop */
function CaEvidencePanel({ caId, onUpload, onDelete }: { caId: number; onUpload: (caId: number, files: File[]) => void; onDelete: (fileId: number) => void }) {
  const { data: files, isLoading } = trpc.isoAudit.listCorrectiveActionEvidenceFiles.useQuery({ caId });
  const utils = trpc.useUtils();
  const [uploading, setUploading] = useState<UploadProgress[]>([]);

  const handleFilesSelected = useCallback((selectedFiles: File[]) => {
    onUpload(caId, selectedFiles);
    const newProgress = selectedFiles.map(f => ({ fileName: f.name, progress: 0, status: "reading" as const }));
    setUploading(prev => [...prev, ...newProgress]);
    selectedFiles.forEach((_, i) => {
      const idx = uploading.length + i;
      setTimeout(() => setUploading(prev => prev.map((u, j) => j === idx ? { ...u, progress: 30, status: "uploading" } : u)), 200);
      setTimeout(() => setUploading(prev => prev.map((u, j) => j === idx ? { ...u, progress: 70 } : u)), 600);
      setTimeout(() => setUploading(prev => prev.map((u, j) => j === idx ? { ...u, progress: 100, status: "done" } : u)), 1200);
    });
    setTimeout(() => setUploading(prev => prev.filter(u => u.status !== "done")), 2500);
  }, [caId, onUpload, uploading.length]);

  return (
    <div style={{ borderTop: `1px solid ${S.border}`, padding: "8px 12px", marginTop: 6, background: "rgba(0,0,0,0.15)" }}>
      <EvidenceDropZone onFilesSelected={handleFilesSelected} uploading={uploading} />
      {isLoading && (
        <div style={{ padding: "8px 0", display: "flex", alignItems: "center", gap: 6, color: S.muted, fontSize: 11 }}>
          <Loader2 size={10} className="animate-spin" /> Loading evidence files…
        </div>
      )}
      {!isLoading && files && files.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
            <FileText size={11} style={{ color: S.accent }} />
            <span style={{ color: S.text, fontSize: 11, fontWeight: 600 }}>{files.length} evidence file{files.length !== 1 ? "s" : ""}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {files.map((f: any) => (
              <div key={f.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 8px", background: "rgba(255,255,255,0.03)", borderRadius: 6, border: `1px solid ${S.border}` }}>
                <span style={{ fontSize: 14 }}>{MIME_ICONS[f.mimeType] ?? "📁"}</span>
                <a href={f.fileUrl} target="_blank" rel="noopener noreferrer"
                  style={{ color: S.accent, fontSize: 11, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textDecoration: "none" }}>
                  {f.fileName}
                </a>
                {f.fileSize > 0 && <span style={{ color: S.muted, fontSize: 10, flexShrink: 0 }}>{formatSize(f.fileSize)}</span>}
                <span style={{ color: S.muted, fontSize: 10, flexShrink: 0 }}>{new Date(f.createdAt).toLocaleDateString()}</span>
                <button onClick={() => { onDelete(f.id); setTimeout(() => utils.isoAudit.listCorrectiveActionEvidenceFiles.invalidate({ caId }), 500); }}
                  style={{ background: `${S.danger}15`, border: `1px solid ${S.danger}30`, borderRadius: 4, padding: "2px 6px", color: S.danger, fontSize: 10, cursor: "pointer", flexShrink: 0 }}>
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
      {!isLoading && (!files || files.length === 0) && (
        <p style={{ color: S.muted, fontSize: 10, fontStyle: "italic", margin: "8px 0 0" }}>No evidence files yet.</p>
      )}
    </div>
  );
}

// ─── CORRECTIVE ACTIONS TAB ─────────────────────────────────────────────────────────────
function CorrectiveActionsTab() {
  const { user } = useAuth();
  const isAdmin = ['admin', 'manager'].includes((user as any)?.role ?? '');
  const { data: audits } = trpc.isoAudit.listAudits.useQuery(undefined, { staleTime: STALE_STANDARD }); const { data: cas, refetch } = trpc.isoAudit.listCorrectiveActions.useQuery({});
  const createMut = trpc.isoAudit.createCorrectiveAction.useMutation({ onSuccess: () => { toast.success("Corrective action created"); refetch(); setShowCreate(false); } });
  const updateMut = trpc.isoAudit.updateCorrectiveAction.useMutation({ onSuccess: () => { toast.success("Updated"); refetch(); } });
  const scanMut = trpc.isoAudit.scanOverdueActions.useMutation({ onSuccess: (r: any) => { toast.success(r.marked > 0 ? `${r.marked} action${r.marked !== 1 ? 's' : ''} marked overdue` : 'No new overdue actions found'); refetch(); } });

  const uploadCaMut = trpc.isoAudit.uploadCorrectiveActionEvidenceFile.useMutation();
  const deleteCaEvidenceFile = trpc.isoAudit.deleteFindingEvidenceFile.useMutation();
  const [uploadingCaId, setUploadingCaId] = useState<number | null>(null);
  const [expandedCaEvidenceId, setExpandedCaEvidenceId] = useState<number | null>(null);
  const handleCaEvidenceUpload = async (caId: number, auditId: number, file: File) => {
    if (file.size > 16 * 1024 * 1024) { toast.error("File too large (max 16 MB)"); return; }
    setUploadingCaId(caId);
    try {
      const base64 = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res((r.result as string).split(",")[1]); r.onerror = rej; r.readAsDataURL(file); });
      await uploadCaMut.mutateAsync({ caId, auditId, fileName: file.name, fileBase64: base64, mimeType: file.type || "application/octet-stream" });
      toast.success("Evidence uploaded");
      refetch();
    } catch { toast.error("Upload failed"); }
    finally { setUploadingCaId(null); }
  };
  const handleMultiCaEvidenceUpload = async (caId: number, files: File[]) => {
    // Find the audit ID for this CA
    const ca = cas?.find(c => c.id === caId);
    const auditId = ca?.auditId ?? 0;
    for (const file of files) {
      try {
        const base64 = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res((r.result as string).split(",")[1]); r.onerror = rej; r.readAsDataURL(file); });
        await uploadCaMut.mutateAsync({ caId, auditId, fileName: file.name, fileBase64: base64, mimeType: file.type || "application/octet-stream" });
      } catch { toast.error(`Failed to upload ${file.name}`); }
    }
    toast.success(`${files.length} file(s) uploaded`);
    refetch();
  };
  const handleDeleteCaEvidenceFile = async (fileId: number) => {
    if (!confirm("Remove this evidence file?")) return;
    try {
      await deleteCaEvidenceFile.mutateAsync({ fileId });
      toast.success("Evidence file removed");
    } catch { toast.error("Failed to remove file"); }
  };

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ auditId: "", description: "", rootCause: "", actionOwner: "", targetDate: "", priority: "Medium", standard: "ISO 27001" });

  const overdue = cas?.filter(c => c.targetDate && new Date(c.targetDate) < new Date() && c.status !== "Closed") ?? [];
  const critical = cas?.filter(c => c.priority === "Critical" && c.status !== "Closed") ?? [];

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h2 style={{ color: S.text, fontSize: 18, fontWeight: 700, margin: 0 }}>Corrective Actions</h2>
        <div style={{ display: "flex", gap: 8 }}>
          {isAdmin && (
          <button onClick={() => scanMut.mutate()} disabled={scanMut.isPending}
            style={{ background: "rgba(255,107,107,0.1)", border: "1px solid rgba(255,107,107,0.3)", borderRadius: 8, padding: "6px 12px", color: "#ff6b6b", fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, opacity: scanMut.isPending ? 0.6 : 1 }}>
            <AlertTriangle size={12} /> Scan Overdue
          </button>
          )}
          {isAdmin && (
          <button onClick={() => setShowCreate(v => !v)}
            style={{ background: `${S.accent}20`, border: `1px solid ${S.accent}40`, borderRadius: 8, padding: "6px 14px", color: S.accent, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
            <Plus size={12} /> New Corrective Action
          </button>
          )}
        </div>
      </div>

      {(overdue.length > 0 || critical.length > 0) && (
        <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
          {overdue.length > 0 && (
            <div style={{ background: `${S.danger}15`, border: `1px solid ${S.danger}30`, borderRadius: 8, padding: "8px 14px", display: "flex", alignItems: "center", gap: 8 }}>
              <AlertTriangle size={14} style={{ color: S.danger }} />
              <span style={{ color: S.danger, fontSize: 12, fontWeight: 600 }}>{overdue.length} Overdue Action{overdue.length > 1 ? "s" : ""}</span>
            </div>
          )}
          {critical.length > 0 && (
            <div style={{ background: `${S.danger}15`, border: `1px solid ${S.danger}30`, borderRadius: 8, padding: "8px 14px", display: "flex", alignItems: "center", gap: 8 }}>
              <AlertCircle size={14} style={{ color: S.danger }} />
              <span style={{ color: S.danger, fontSize: 12, fontWeight: 600 }}>{critical.length} Critical Open Action{critical.length > 1 ? "s" : ""}</span>
            </div>
          )}
        </div>
      )}

      {showCreate && (
        <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20, marginBottom: 20 }}>
          <h3 style={{ color: S.text, fontSize: 14, fontWeight: 600, margin: "0 0 16px" }}>New Corrective Action</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Audit *</label>
              <select value={form.auditId} onChange={e => setForm(f => ({ ...f, auditId: e.target.value }))}
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13 }}>
                <option value="">Select audit…</option>
                {audits?.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Standard</label>
              <select value={form.standard} onChange={e => setForm(f => ({ ...f, standard: e.target.value }))}
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13 }}>
                {["ISO 27001", "ISO 27009", "DORA", "GDPR"].map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Description *</label>
              <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={2} placeholder="What needs to be corrected?"
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13, resize: "vertical" }} />
            </div>
            <div>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Action Owner</label>
              <input value={form.actionOwner} onChange={e => setForm(f => ({ ...f, actionOwner: e.target.value }))} placeholder="Name"
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13 }} />
            </div>
            <div>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Target Date</label>
              <input type="date" value={form.targetDate} onChange={e => setForm(f => ({ ...f, targetDate: e.target.value }))}
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13 }} />
            </div>
            <div>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Priority</label>
              <select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13 }}>
                {["Low", "Medium", "High", "Critical"].map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, color: S.muted, display: "block", marginBottom: 4 }}>Root Cause</label>
              <input value={form.rootCause} onChange={e => setForm(f => ({ ...f, rootCause: e.target.value }))} placeholder="Why did this occur?"
                style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 12px", color: S.text, fontSize: 13 }} />
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
            <button onClick={() => createMut.mutate({ ...form, auditId: parseInt(form.auditId), priority: form.priority as any, standard: form.standard as any })}
              disabled={!form.description || !form.auditId || createMut.isPending}
              style={{ background: `${S.accent}20`, border: `1px solid ${S.accent}40`, borderRadius: 6, padding: "8px 20px", color: S.accent, fontSize: 13, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
              {createMut.isPending ? <Loader2 size={13} className="animate-spin" /> : null}
              Create
            </button>
            <button onClick={() => setShowCreate(false)}
              style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px 20px", color: S.muted, fontSize: 13, cursor: "pointer" }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {cas?.length === 0 && (
          <div style={{ textAlign: "center", padding: 40, color: S.muted }}>
            <CheckCircle size={32} style={{ margin: "0 auto 12px", opacity: 0.3 }} />
            <p>No corrective actions. Great work!</p>
          </div>
        )}
        {cas?.map(ca => {
          const isOverdue = ca.targetDate && new Date(ca.targetDate) < new Date() && ca.status !== "Closed";
          return (
            <div key={ca.id} style={{ background: S.card, border: `1px solid ${isOverdue ? S.danger + "50" : S.border}`, borderRadius: 10, padding: "12px 16px" }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <StatusBadge status={isOverdue ? "Overdue" : ca.status} />
                    <span style={{ background: `${RISK_COLORS[ca.priority ?? "Medium"]}20`, color: RISK_COLORS[ca.priority ?? "Medium"], border: `1px solid ${RISK_COLORS[ca.priority ?? "Medium"]}30`, borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 600 }}>{ca.priority}</span>
                    <span style={{ background: "rgba(255,255,255,0.06)", color: S.muted, borderRadius: 6, padding: "2px 8px", fontSize: 11 }}>{ca.standard}</span>
                  </div>
                  <p style={{ color: S.text, fontSize: 13, margin: "6px 0 0", fontWeight: 500 }}>{ca.description}</p>
                  <div style={{ display: "flex", gap: 16, marginTop: 4, flexWrap: "wrap" }}>
                    {ca.actionOwner && <span style={{ color: S.muted, fontSize: 12 }}>Owner: {ca.actionOwner}</span>}
                    {ca.targetDate && <span style={{ color: isOverdue ? S.danger : S.muted, fontSize: 12 }}>Due: {new Date(ca.targetDate).toLocaleDateString()}</span>}
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-end", flexShrink: 0 }}>
                  <select value={ca.status} onChange={e => updateMut.mutate({ id: ca.id, status: e.target.value as any })}
                    style={{ background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "4px 8px", color: S.text, fontSize: 11 }}>
                    {["Open", "In Progress", "Pending Verification", "Closed"].map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <label title="Upload closure evidence" style={{ background: `${S.success}15`, border: `1px solid ${S.success}30`, borderRadius: 6, padding: "4px 10px", color: S.success, fontSize: 11, cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}>
                    <Upload size={11} />
                    {uploadingCaId === ca.id ? "Uploading…" : "Evidence"}
                    <input type="file" style={{ display: "none" }} accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.txt,.xlsx,.csv" onChange={e => { const file = e.target.files?.[0]; if (file) handleCaEvidenceUpload(ca.id, ca.auditId ?? 0, file); e.target.value = ""; }} disabled={uploadingCaId !== null} />
                  </label>
                </div>
              </div>
              {/* Legacy single-file evidence */}
              {(ca as any).evidenceFileName && (
                <div style={{ marginTop: 8, paddingTop: 8, borderTop: `1px solid ${S.border}` }}>
                  <a href={(ca as any).evidenceUrl} target="_blank" rel="noopener noreferrer" style={{ color: S.accent, fontSize: 11, display: "flex", alignItems: "center", gap: 4, textDecoration: "none" }}>
                    <ExternalLink size={11} /> {(ca as any).evidenceFileName}
                  </a>
                </div>
              )}
              {/* Multi-evidence toggle */}
              <button onClick={() => setExpandedCaEvidenceId(expandedCaEvidenceId === ca.id ? null : ca.id)}
                style={{ background: "none", border: "none", color: S.accent, fontSize: 11, cursor: "pointer", padding: "6px 0 0", display: "flex", alignItems: "center", gap: 4 }}>
                {expandedCaEvidenceId === ca.id ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
                Evidence Files
              </button>
              {expandedCaEvidenceId === ca.id && <CaEvidencePanel caId={ca.id} onUpload={handleMultiCaEvidenceUpload} onDelete={handleDeleteCaEvidenceFile} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── SOPs & WORKING INSTRUCTIONS TAB ────────────────────────────────────────
function SopsReferenceTab() {
  const utils = trpc.useUtils();
  const [loading, setLoading] = useState<string | null>(null);

  const sops = [
    {
      key: "iso-audit-tracker",
      title: "ISO Audit Tracker — SOP & Working Instructions",
      description: "Full procedures for managing ISO 27001, ISO 27009, DORA, and GDPR audit cycles, findings, corrective actions, and compliance tracking.",
      standards: ["ISO 27001", "ISO 27009", "DORA", "GDPR"],
      color: S.accent,
    },
    {
      key: "case-management",
      title: "Case Management — SOP & Working Instructions",
      description: "End-to-end case lifecycle procedures including intake, triage, escalation, and closure. Relevant for audit evidence of incident management controls.",
      standards: ["ISO 27001 A.16"],
      color: S.purple,
    },
    {
      key: "razor-intelligence",
      title: "RAZOR Intelligence — SOP & Working Instructions",
      description: "Threat intelligence feed management, shift brief generation, and escalation procedures. Relevant for ISO 27001 threat management controls.",
      standards: ["ISO 27001 A.12", "DORA Art.17"],
      color: S.warning,
    },
    {
      key: "monitoring-searches",
      title: "Monitoring Searches — SOP & Working Instructions",
      description: "OSINT monitoring procedures, boolean query management, and alert triage. Relevant for DORA continuous monitoring requirements.",
      standards: ["DORA Art.10", "ISO 27001 A.12"],
      color: S.success,
    },
    {
      key: "sop-bot",
      title: "SOP BOT — Working Instructions",
      description: "Procedures for maintaining, querying, and updating the SOP knowledge base. Ensures procedural documentation is current for audit purposes.",
      standards: ["ISO 27001 A.7"],
      color: "#06b6d4",
    },
    {
      key: "scorecard",
      title: "Scorecard Dashboard — SOP & Working Instructions",
      description: "KPI tracking, performance review, and weekly scorecard procedures. Relevant for management review evidence under ISO 27001 Clause 9.",
      standards: ["ISO 27001 Cl.9"],
      color: "#f59e0b",
    },
    {
      key: "reports-dashboard",
      title: "Reports Dashboard — SOP & Working Instructions",
      description: "Report generation procedures for Due Diligence, ORP, IR, RA, FCR, and Crypto reports. Provides audit trail evidence for reporting obligations.",
      standards: ["GDPR Art.33", "DORA Art.19"],
      color: S.danger,
    },
  ];

  const handleDownload = async (key: string, title: string) => {
    setLoading(key);
    try {
      const data = await utils.sopDownload.getContent.fetch({ key });
      const blob = new Blob([data.content], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = data.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Downloaded: ${title}`);
    } catch {
      toast.error("Failed to download document");
    } finally {
      setLoading(null);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ color: S.text, fontSize: 18, fontWeight: 700, margin: "0 0 6px" }}>SOPs & Working Instructions</h2>
        <p style={{ color: S.muted, fontSize: 13, margin: 0 }}>Download the standard operating procedures and working instructions for each dashboard. These documents serve as evidence of documented procedures for ISO 27001, DORA, and GDPR audits.</p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 14 }}>
        {sops.map(sop => (
          <div key={sop.key} style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
              <div style={{ width: 36, height: 36, borderRadius: 8, background: `${sop.color}18`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <BookOpen size={16} style={{ color: sop.color }} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ color: S.text, fontSize: 13, fontWeight: 600, lineHeight: 1.4, marginBottom: 6 }}>{sop.title}</div>
                <p style={{ color: S.muted, fontSize: 12, margin: 0, lineHeight: 1.5 }}>{sop.description}</p>
              </div>
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {sop.standards.map(s => (
                <span key={s} style={{ background: `${sop.color}15`, color: sop.color, border: `1px solid ${sop.color}30`, borderRadius: 5, padding: "2px 8px", fontSize: 10, fontWeight: 700 }}>{s}</span>
              ))}
            </div>
            <button
              onClick={() => handleDownload(sop.key, sop.title)}
              disabled={loading === sop.key}
              style={{ background: `${sop.color}15`, border: `1px solid ${sop.color}30`, borderRadius: 8, padding: "8px 14px", color: sop.color, fontSize: 12, fontWeight: 600, cursor: loading === sop.key ? "not-allowed" : "pointer", display: "flex", alignItems: "center", gap: 6, alignSelf: "flex-start", opacity: loading === sop.key ? 0.6 : 1 }}>
              {loading === sop.key ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
              Download (.md)
            </button>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 24, background: `rgba(30,144,255,0.06)`, border: `1px solid rgba(30,144,255,0.2)`, borderRadius: 10, padding: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <ExternalLink size={14} style={{ color: S.accent }} />
          <span style={{ color: S.accent, fontSize: 13, fontWeight: 600 }}>Audit Evidence Note</span>
        </div>
        <p style={{ color: S.muted, fontSize: 12, margin: 0, lineHeight: 1.6 }}>
          These SOP documents constitute documented information as required by ISO 27001 Clause 7.5, DORA Article 11 (ICT operational procedures), and GDPR Article 24 (technical and organisational measures). Download and store them in your document management system as part of your evidence pack for internal and external audits.
        </p>
      </div>
    </div>
  );
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function IsoAuditTracker() {
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState<"overview" | "iso27009" | "dora" | "gdpr" | "audits" | "findings" | "calendar" | "cas" | "sops">("overview");
  const [exportingPack, setExportingPack] = useState(false);
  const utils = trpc.useUtils();

  const handleExportEvidencePack = async () => {
    setExportingPack(true);
    try {
      const data = await utils.isoAudit.getEvidencePack.fetch();
      if (!data.sops || data.sops.length === 0) {
        toast.info("No SOPs linked as evidence yet. Use the SOP Evidence Selector in each control to link documents.");
        return;
      }
      // Dynamically import JSZip
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      const folder = zip.folder("ISO_Evidence_Pack")!;

      // Add a manifest
      const manifest = [
        "ISO 27001 Evidence Pack",
        `Generated: ${new Date().toISOString()}`,
        `Total controls with evidence: ${data.totalControls}`,
        `Unique SOP documents: ${data.uniqueDocuments}`,
        "",
        "Documents included:",
        ...(data.sops as any[]).map((s: any, i: number) => `${i + 1}. ${s.title} (v${s.version ?? '1.0'}) — ${s.category ?? 'General'}`),
      ].join("\n");
      folder.file("00_MANIFEST.txt", manifest);

      // Add each SOP as an HTML document
      for (const sop of data.sops as any[]) {
        const safeTitle = (sop.title as string).replace(/[^a-z0-9]/gi, "_").substring(0, 60);
        const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${sop.title}</title><style>body{font-family:Arial,sans-serif;max-width:800px;margin:40px auto;padding:0 20px;color:#1a1a1a}h1{color:#1e3a5f;border-bottom:2px solid #1e3a5f;padding-bottom:8px}h2{color:#2c5282;margin-top:24px}pre{white-space:pre-wrap;font-family:inherit;line-height:1.6}.meta{background:#f7f9fc;border:1px solid #e2e8f0;border-radius:6px;padding:12px;margin-bottom:20px;font-size:13px}</style></head><body><h1>${sop.title}</h1><div class="meta"><strong>Version:</strong> ${sop.version ?? '1.0'} &nbsp;|&nbsp; <strong>Category:</strong> ${sop.category ?? 'General'} &nbsp;|&nbsp; <strong>Owner:</strong> ${sop.owner ?? 'Compliance Team'} &nbsp;|&nbsp; <strong>Last Updated:</strong> ${new Date(sop.updatedAt).toLocaleDateString()}</div><pre>${(sop.content ?? '').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre></body></html>`;
        folder.file(`${safeTitle}.html`, html);
      }

      // Add evidence reference list
      const evidenceList = [
        "Evidence References",
        "====================",
        "",
        ...((data.summary as string[]).map((e, i) => `${i + 1}. ${e}`)),
      ].join("\n");
      folder.file("EVIDENCE_REFERENCES.txt", evidenceList);

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ISO_Evidence_Pack_${new Date().toISOString().split("T")[0]}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Evidence pack exported: ${data.uniqueDocuments} SOP documents`);
    } catch (e) {
      toast.error("Failed to export evidence pack");
    } finally {
      setExportingPack(false);
    }
  };
  const { data: stats, refetch: refetchStats } = trpc.isoAudit.getDashboardStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const [aiAuditId, setAiAuditId] = useState("");
  const [aiStandard, setAiStandard] = useState<"ISO 27001" | "ISO 27009" | "DORA" | "GDPR">("ISO 27001");
  const [aiAssessment, setAiAssessment] = useState("");
  const aiMut = trpc.isoAudit.aiAssessCompliance.useMutation({
    onSuccess: (data) => setAiAssessment(typeof data.assessment === 'string' ? data.assessment : String(data.assessment ?? '')),
    onError: () => toast.error("AI assessment failed"),
  });
  const { data: audits } = trpc.isoAudit.listAudits.useQuery(undefined, { staleTime: STALE_STANDARD });

  const tabs = [
    { id: "overview", label: "Overview", icon: BarChart2 },
    { id: "iso27009", label: "ISO 27009", icon: Lock },
    { id: "dora", label: "DORA", icon: TrendingUp },
    { id: "gdpr", label: "GDPR", icon: Globe },
    { id: "audits", label: "Audits", icon: FileText },
    { id: "findings", label: "Findings Register", icon: AlertCircle },
    { id: "calendar", label: "Audit Calendar", icon: Clock },
    { id: "cas", label: "Corrective Actions", icon: AlertTriangle },
    { id: "sops", label: "SOPs & Working Instructions", icon: BookOpen },
  ] as const;

  return (
    <div style={{ background: S.bg, minHeight: "100vh", padding: 20, color: S.text }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: "rgba(30,144,255,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Shield size={20} style={{ color: S.accent }} />
          </div>
          <div>
            <h1 style={{ color: S.text, fontSize: 20, fontWeight: 700, margin: 0 }}>ISO Audit Tracker</h1>
            <p style={{ color: S.muted, fontSize: 12, margin: 0 }}>ISO 27001 · ISO 27009 · DORA · GDPR</p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button
            onClick={handleExportEvidencePack}
            disabled={exportingPack}
            style={{ background: `rgba(46,213,115,0.12)`, border: `1px solid rgba(46,213,115,0.3)`, borderRadius: 8, padding: "6px 14px", color: "#2ed573", fontSize: 12, fontWeight: 600, cursor: exportingPack ? "not-allowed" : "pointer", display: "flex", alignItems: "center", gap: 6, opacity: exportingPack ? 0.6 : 1 }}
          >
            {exportingPack ? <><Loader2 size={12} className="animate-spin" /> Exporting…</> : <><Download size={12} /> Export Evidence Pack</>}
          </button>
          <SopDownloadButton sopKey="iso-audit-tracker" label="SOP & Working Instructions" variant="compact" />
          <button onClick={() => navigate("/gdpr-compliance")} style={{ background: "rgba(6,182,212,0.1)", border: "1px solid rgba(6,182,212,0.3)", borderRadius: 8, padding: "6px 12px", color: "#06b6d4", fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 5 }}>
            <Globe size={12} /> GDPR
          </button>
          <button onClick={() => navigate("/compliance")} style={{ background: "rgba(156,95,255,0.1)", border: "1px solid rgba(156,95,255,0.3)", borderRadius: 8, padding: "6px 12px", color: "#9c5fff", fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 5 }}>
            <BookOpen size={12} /> Compliance Hub
          </button>
          <button onClick={() => refetchStats()} style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${S.border}`, borderRadius: 8, padding: "6px 10px", color: S.muted, cursor: "pointer" }}>
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Stats Row */}
      {stats && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12, marginBottom: 24 }}>
          <StatCard label="Total Audits" value={stats.totalAudits} sub={`${stats.activeAudits} active`} color={S.accent} icon={FileText} />
          <StatCard label="ISO Compliance" value={`${stats.complianceRate}%`} sub={`${stats.compliantFindings}/${stats.totalFindings} controls`} color={stats.complianceRate >= 80 ? S.success : stats.complianceRate >= 50 ? S.warning : S.danger} icon={CheckCircle} />
          <StatCard label="DORA Rate" value={`${stats.doraRate}%`} sub={`${stats.doraCompliant}/${stats.doraControls} articles`} color={stats.doraRate >= 80 ? S.success : stats.doraRate >= 50 ? S.warning : S.danger} icon={TrendingUp} />
          <StatCard label="GDPR Rate" value={`${stats.gdprRate}%`} sub={`${stats.gdprCompliant}/${stats.gdprControls} articles`} color={stats.gdprRate >= 80 ? S.success : stats.gdprRate >= 50 ? S.warning : S.danger} icon={Lock} />
          <StatCard label="Open CAs" value={stats.openCAs} sub={stats.overdueCAs > 0 ? `${stats.overdueCAs} overdue` : "none overdue"} color={stats.overdueCAs > 0 ? S.danger : S.success} icon={AlertTriangle} />
          <StatCard label="Critical Open CAs" value={stats.criticalOpenCAs} sub={stats.criticalOpenCAs > 0 ? "Immediate action required" : "None critical"} color={stats.criticalOpenCAs > 0 ? S.danger : S.success} icon={AlertCircle} />
        </div>
      )}

      {/* Compliance Overview Bars */}
      {stats && stats.totalFindings > 0 && (
        <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20, marginBottom: 24 }}>
          <h3 style={{ color: S.text, fontSize: 14, fontWeight: 600, margin: "0 0 16px" }}>Compliance Overview</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 20 }}>
            <div>
              <ComplianceBar label="ISO 27001/27009 Findings" rate={stats.complianceRate} color={stats.complianceRate >= 80 ? S.success : stats.complianceRate >= 50 ? S.warning : S.danger} total={stats.totalFindings} compliant={stats.compliantFindings} />
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <span style={{ background: `${S.success}15`, color: S.success, borderRadius: 6, padding: "2px 8px", fontSize: 11 }}>Compliant: {stats.compliantFindings}</span>
                <span style={{ background: `${S.warning}15`, color: S.warning, borderRadius: 6, padding: "2px 8px", fontSize: 11 }}>Partial: {stats.partialFindings}</span>
                <span style={{ background: `${S.danger}15`, color: S.danger, borderRadius: 6, padding: "2px 8px", fontSize: 11 }}>Non-Compliant: {stats.nonCompliantFindings}</span>
              </div>
            </div>
            <div>
              <ComplianceBar label="DORA Articles" rate={stats.doraRate} color={stats.doraRate >= 80 ? S.success : stats.doraRate >= 50 ? S.warning : S.danger} total={stats.doraControls} compliant={stats.doraCompliant} />
              <ComplianceBar label="GDPR Articles" rate={stats.gdprRate} color={stats.gdprRate >= 80 ? S.success : stats.gdprRate >= 50 ? S.warning : S.danger} total={stats.gdprControls} compliant={stats.gdprCompliant} />
            </div>
          </div>
        </div>
      )}

      {/* AI Assessment Panel */}
      <div style={{ background: S.card, border: `1px solid rgba(156,95,255,0.3)`, borderRadius: 12, padding: 20, marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
          <Sparkles size={16} style={{ color: S.purple }} />
          <h3 style={{ color: S.purple, fontSize: 14, fontWeight: 600, margin: 0 }}>AI Compliance Assessment</h3>
        </div>
        <div style={{ display: "flex", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
          <select value={aiAuditId} onChange={e => setAiAuditId(e.target.value)}
            style={{ background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "6px 12px", color: S.text, fontSize: 12, flex: 1, minWidth: 200 }}>
            <option value="">Select audit…</option>
            {audits?.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <select value={aiStandard} onChange={e => setAiStandard(e.target.value as any)}
            style={{ background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "6px 12px", color: S.text, fontSize: 12 }}>
            {["ISO 27001", "ISO 27009", "DORA", "GDPR"].map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <button onClick={() => aiMut.mutate({ auditId: parseInt(aiAuditId), standard: aiStandard })}
            disabled={!aiAuditId || aiMut.isPending}
            style={{ background: `${S.purple}20`, border: `1px solid ${S.purple}40`, borderRadius: 6, padding: "6px 16px", color: S.purple, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
            {aiMut.isPending ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
            Assess Compliance
          </button>
        </div>
        {aiAssessment && (
          <div style={{ background: "rgba(156,95,255,0.05)", border: `1px solid rgba(156,95,255,0.2)`, borderRadius: 8, padding: 14 }}>
            <pre style={{ color: S.text, fontSize: 12, lineHeight: 1.7, whiteSpace: "pre-wrap", margin: 0 }}>{aiAssessment}</pre>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="tabs-scroll" style={{ display: "flex", gap: 4, marginBottom: 20, borderBottom: `1px solid ${S.border}`, paddingBottom: 0 }}>
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            style={{
              background: activeTab === tab.id ? `${S.accent}15` : "transparent",
              border: "none",
              borderBottom: activeTab === tab.id ? `2px solid ${S.accent}` : "2px solid transparent",
              padding: "8px 16px",
              color: activeTab === tab.id ? S.accent : S.muted,
              fontSize: 13,
              fontWeight: activeTab === tab.id ? 600 : 400,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 6,
              marginBottom: -1,
            }}>
            <tab.icon size={14} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === "iso27009" && <Iso27009Tab />}
      {activeTab === "dora" && <DoraTab />}
      {activeTab === "gdpr" && <GdprTab />}
      {activeTab === "audits" && <AuditsTab />}
      {activeTab === "findings" && <FindingsRegisterTab />}
      {activeTab === "calendar" && <AuditCalendarTab />}
      {activeTab === "cas" && <CorrectiveActionsTab />}
      {activeTab === "sops" && <SopsReferenceTab />}
      {activeTab === "overview" && (
        <div style={{ textAlign: "center", padding: 40, color: S.muted }}>
          <Shield size={48} style={{ margin: "0 auto 16px", opacity: 0.3 }} />
          <p style={{ fontSize: 14 }}>Select a tab above to manage audits, DORA controls, GDPR controls, or corrective actions.</p>
          <p style={{ fontSize: 12, marginTop: 8 }}>Start by seeding the DORA and GDPR control frameworks, then create your first audit.</p>
        </div>
      )}
    </div>
  );
}
