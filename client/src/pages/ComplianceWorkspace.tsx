/**
 * ComplianceWorkspace.tsx — Team Compliance Workspace
 *
 * A practical "do the work" layer for compliance teams:
 *  - Per-framework checklists (ISO 27001, NIST CSF, SOC 2, GDPR, SOX, ITIL)
 *  - Document library with upload, tagging, and expiry tracking
 *  - Team-level progress tracking per framework
 */
import { useState, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import {
  Shield, FileCheck, ShieldCheck, FileText, Settings, AlertTriangle,
  Upload, Trash2, Download, CheckCircle2, Clock, AlertCircle,
  MinusCircle, ChevronDown, ChevronRight, Plus, Search, X,
  Loader2, BarChart2, FolderOpen, Users, Calendar, Tag
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

// ── Colour theme ──────────────────────────────────────────────────────────────
const S = {
  bg: "#0a0e14", surface: "#0d1117", card: "rgba(22,27,34,0.95)",
  border: "rgba(48,54,61,0.8)", text: "#e6edf3", muted: "#8b949e",
  accent: "#06b6d4", success: "#2ed573", warning: "#ffa502",
  danger: "#ff4757", purple: "#9c5fff",
};

// ── Framework config ──────────────────────────────────────────────────────────
const FRAMEWORKS = [
  { id: "iso27001", label: "ISO 27001", icon: <FileCheck className="w-4 h-4" />, color: S.accent, desc: "Information Security Management" },
  { id: "nist",    label: "NIST CSF",  icon: <ShieldCheck className="w-4 h-4" />, color: S.success, desc: "Cybersecurity Framework 2.0" },
  { id: "soc2",    label: "SOC 2",     icon: <Shield className="w-4 h-4" />, color: S.purple, desc: "Service Organisation Controls" },
  { id: "gdpr",    label: "GDPR",      icon: <AlertTriangle className="w-4 h-4" />, color: S.warning, desc: "General Data Protection Regulation" },
  { id: "sox",     label: "SOX",       icon: <FileText className="w-4 h-4" />, color: "#ff6b9d", desc: "Sarbanes-Oxley Act" },
  { id: "itil",    label: "ITIL 4",    icon: <Settings className="w-4 h-4" />, color: "#a78bfa", desc: "IT Service Management" },
] as const;

type FrameworkId = typeof FRAMEWORKS[number]["id"];

const STATUS_CONFIG = {
  not_started:    { label: "Not Started",    color: S.muted,    icon: <MinusCircle className="w-3.5 h-3.5" /> },
  in_progress:    { label: "In Progress",    color: S.warning,  icon: <Clock className="w-3.5 h-3.5" /> },
  completed:      { label: "Completed",      color: S.success,  icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  not_applicable: { label: "N/A",            color: S.muted,    icon: <X className="w-3.5 h-3.5" /> },
};

const PRIORITY_CONFIG = {
  critical: { label: "Critical", color: S.danger },
  high:     { label: "High",     color: S.warning },
  medium:   { label: "Medium",   color: S.accent },
  low:      { label: "Low",      color: S.muted },
};

// ── Helpers ───────────────────────────────────────────────────────────────────
function ProgressRing({ pct, color, size = 56 }: { pct: number; color: string; size?: number }) {
  const r = (size - 8) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (pct / 100) * circ;
  return (
    <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={6} />
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={6}
        strokeDasharray={`${dash} ${circ - dash}`} strokeLinecap="round" />
    </svg>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function ComplianceWorkspace() {
  const { user } = useAuth();
  const [activeFramework, setActiveFramework] = useState<FrameworkId>("iso27001");
  const [activeTab, setActiveTab] = useState<"checklist" | "documents">("checklist");
  const [search, setSearch] = useState("");
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [showAddItem, setShowAddItem] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fw = FRAMEWORKS.find(f => f.id === activeFramework)!;

  // ── Queries ────────────────────────────────────────────────────────────────
  const { data: checklist = [], refetch: refetchChecklist } = trpc.complianceWorkspace.getChecklist.useQuery(
    { framework: activeFramework }
  );
  const { data: progress } = trpc.complianceWorkspace.getProgress.useQuery({ framework: activeFramework });
  const { data: allProgress = [] } = trpc.complianceWorkspace.getAllProgress.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: documents = [], refetch: refetchDocs } = trpc.complianceWorkspace.listDocuments.useQuery(
    { framework: activeFramework }
  );

  // ── Mutations ──────────────────────────────────────────────────────────────
  const updateItem = trpc.complianceWorkspace.updateChecklistItem.useMutation({
    onSuccess: () => { refetchChecklist(); toast.success("Item updated"); },
    onError: (e) => toast.error(e.message),
  });
  const addItem = trpc.complianceWorkspace.addChecklistItem.useMutation({
    onSuccess: () => { refetchChecklist(); setShowAddItem(false); toast.success("Item added"); },
    onError: (e) => toast.error(e.message),
  });
  const uploadDoc = trpc.complianceWorkspace.uploadDocument.useMutation({
    onSuccess: () => { refetchDocs(); setShowUpload(false); toast.success("Document uploaded"); },
    onError: (e) => toast.error(e.message),
  });
  const deleteDoc = trpc.complianceWorkspace.deleteDocument.useMutation({
    onSuccess: () => { refetchDocs(); toast.success("Document removed"); },
    onError: (e) => toast.error(e.message),
  });

  // ── Checklist grouping ─────────────────────────────────────────────────────
  const filtered = checklist.filter(item =>
    !search || item.title.toLowerCase().includes(search.toLowerCase()) ||
    item.category.toLowerCase().includes(search.toLowerCase())
  );
  const grouped = filtered.reduce<Record<string, any[]>>((acc, item) => {
    if (!acc[item.category]) acc[item.category] = [];
    acc[item.category].push(item);
    return acc;
  }, {});

  const toggleCategory = (cat: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat); else next.add(cat);
      return next;
    });
  };

  const pct = progress
    ? Math.round((Number(progress.completed) / Math.max(Number(progress.total) - Number(progress.notApplicable), 1)) * 100)
    : 0;

  // ── Upload handler ─────────────────────────────────────────────────────────
  const [uploadForm, setUploadForm] = useState({ title: "", description: "", category: "", tags: "", file: null as File | null });
  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) { toast.error("File must be under 15 MB"); return; }
    setUploadForm(f => ({ ...f, file, title: f.title || file.name.replace(/\.[^/.]+$/, "") }));
  }, []);

  const handleUploadSubmit = async () => {
    if (!uploadForm.file || !uploadForm.title) { toast.error("Title and file are required"); return; }
    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64 = (e.target?.result as string).split(",")[1];
      await uploadDoc.mutateAsync({
        framework: activeFramework,
        category: uploadForm.category || undefined,
        title: uploadForm.title,
        description: uploadForm.description || undefined,
        fileName: uploadForm.file!.name,
        mimeType: uploadForm.file!.type || "application/octet-stream",
        fileSize: uploadForm.file!.size,
        fileData: base64,
        tags: uploadForm.tags || undefined,
      });
    };
    reader.readAsDataURL(uploadForm.file);
  };

  // ── Add item form ──────────────────────────────────────────────────────────
  const [addForm, setAddForm] = useState({ category: "", title: "", description: "", reference: "", priority: "medium" as const });

  return (
    <div style={{ background: S.bg, minHeight: "100vh", color: S.text, fontFamily: "Inter, sans-serif" }}>
      {/* Header */}
      <div style={{ background: S.surface, borderBottom: `1px solid ${S.border}`, padding: "20px 32px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Compliance Workspace</h1>
            <p style={{ color: S.muted, fontSize: 13, margin: "4px 0 0" }}>
              Team checklists, document library, and audit readiness tracking
            </p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={() => { setActiveTab("checklist"); }}
              style={{ padding: "7px 16px", borderRadius: 6, border: `1px solid ${activeTab === "checklist" ? fw.color : S.border}`,
                background: activeTab === "checklist" ? `${fw.color}22` : "transparent",
                color: activeTab === "checklist" ? fw.color : S.muted, cursor: "pointer", fontSize: 13, fontWeight: 500 }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}><CheckCircle2 className="w-4 h-4" /> Checklists</span>
            </button>
            <button
              onClick={() => setActiveTab("documents")}
              style={{ padding: "7px 16px", borderRadius: 6, border: `1px solid ${activeTab === "documents" ? fw.color : S.border}`,
                background: activeTab === "documents" ? `${fw.color}22` : "transparent",
                color: activeTab === "documents" ? fw.color : S.muted, cursor: "pointer", fontSize: 13, fontWeight: 500 }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}><FolderOpen className="w-4 h-4" /> Documents</span>
            </button>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", height: "calc(100vh - 89px)" }}>
        {/* Sidebar — Framework selector */}
        <div style={{ width: 220, background: S.surface, borderRight: `1px solid ${S.border}`, padding: "16px 0", flexShrink: 0, overflowY: "auto" }}>
          <p style={{ color: S.muted, fontSize: 11, fontWeight: 600, letterSpacing: "0.08em", padding: "0 16px 8px", textTransform: "uppercase" }}>
            Frameworks
          </p>
          {FRAMEWORKS.map(f => {
            const prog = allProgress.find((p: any) => p.framework === f.id);
            const progPct = prog ? Math.round((Number(prog.completed) / Math.max(Number(prog.total), 1)) * 100) : 0;
            const isActive = activeFramework === f.id;
            return (
              <button key={f.id} onClick={() => setActiveFramework(f.id)}
                style={{ width: "100%", textAlign: "left", padding: "10px 16px", background: isActive ? `${f.color}18` : "transparent",
                  cursor: "pointer", border: "none", borderLeft: `3px solid ${isActive ? f.color : "transparent"}` }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ color: isActive ? f.color : S.muted }}>{f.icon}</span>
                    <span style={{ color: isActive ? S.text : S.muted, fontSize: 13, fontWeight: isActive ? 600 : 400 }}>{f.label}</span>
                  </div>
                  <span style={{ fontSize: 11, color: progPct === 100 ? S.success : S.muted, fontWeight: 600 }}>{progPct}%</span>
                </div>
                {prog && Number(prog.openCritical) > 0 && (
                  <div style={{ marginTop: 4, marginLeft: 24 }}>
                    <span style={{ fontSize: 10, color: S.danger, background: `${S.danger}22`, padding: "1px 6px", borderRadius: 4 }}>
                      {Number(prog.openCritical)} critical open
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Main content */}
        <div style={{ flex: 1, overflowY: "auto", padding: "24px 32px" }}>
          {/* Framework header + progress */}
          <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 24, flexWrap: "wrap" }}>
            <div style={{ position: "relative" }}>
              <ProgressRing pct={pct} color={fw.color} size={64} />
              <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: fw.color }}>{pct}%</span>
              </div>
            </div>
            <div>
              <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0, color: fw.color }}>{fw.label}</h2>
              <p style={{ color: S.muted, fontSize: 13, margin: "2px 0 0" }}>{fw.desc}</p>
            </div>
            {progress && (
              <div style={{ display: "flex", gap: 16, marginLeft: "auto", flexWrap: "wrap" }}>
                {[
                  { label: "Total", value: Number(progress.total), color: S.muted },
                  { label: "Completed", value: Number(progress.completed), color: S.success },
                  { label: "In Progress", value: Number(progress.inProgress), color: S.warning },
                  { label: "Open Critical", value: Number(progress.openCritical), color: S.danger },
                ].map(stat => (
                  <div key={stat.label} style={{ textAlign: "center", background: S.card, border: `1px solid ${S.border}`, borderRadius: 8, padding: "8px 16px" }}>
                    <div style={{ fontSize: 20, fontWeight: 700, color: stat.color }}>{stat.value}</div>
                    <div style={{ fontSize: 11, color: S.muted }}>{stat.label}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ── CHECKLIST TAB ─────────────────────────────────────────────── */}
          {activeTab === "checklist" && (
            <div>
              <div style={{ display: "flex", gap: 8, marginBottom: 16, alignItems: "center", flexWrap: "wrap" }}>
                <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
                  <Search className="w-4 h-4" style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: S.muted }} />
                  <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search checklist..."
                    style={{ width: "100%", paddingLeft: 32, paddingRight: 12, paddingTop: 8, paddingBottom: 8, background: S.card,
                      border: `1px solid ${S.border}`, borderRadius: 6, color: S.text, fontSize: 13, outline: "none", boxSizing: "border-box" }} />
                </div>
                <button onClick={() => setShowAddItem(true)}
                  style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", background: `${fw.color}22`,
                    border: `1px solid ${fw.color}`, borderRadius: 6, color: fw.color, cursor: "pointer", fontSize: 13, fontWeight: 500 }}>
                  <Plus className="w-4 h-4" /> Add Item
                </button>
              </div>

              {Object.entries(grouped).map(([category, items]) => {
                const isExpanded = expandedCategories.has(category);
                const catCompleted = items.filter(i => i.status === "completed").length;
                return (
                  <div key={category} style={{ marginBottom: 8, background: S.card, border: `1px solid ${S.border}`, borderRadius: 8, overflow: "hidden" }}>
                    <button onClick={() => toggleCategory(category)}
                      style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
                        padding: "12px 16px", background: "transparent", border: "none", cursor: "pointer", color: S.text }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        {isExpanded ? <ChevronDown className="w-4 h-4" style={{ color: S.muted }} /> : <ChevronRight className="w-4 h-4" style={{ color: S.muted }} />}
                        <span style={{ fontWeight: 600, fontSize: 14 }}>{category}</span>
                        <span style={{ fontSize: 12, color: S.muted }}>({items.length})</span>
                      </div>
                      <span style={{ fontSize: 12, color: catCompleted === items.length ? S.success : S.muted }}>
                        {catCompleted}/{items.length} complete
                      </span>
                    </button>
                    {isExpanded && (
                      <div style={{ borderTop: `1px solid ${S.border}` }}>
                        {items.map((item, idx) => {
                          const statusCfg = STATUS_CONFIG[item.status as keyof typeof STATUS_CONFIG];
                          const priCfg = PRIORITY_CONFIG[item.priority as keyof typeof PRIORITY_CONFIG];
                          return (
                            <div key={item.id} style={{ padding: "12px 16px 12px 40px",
                              borderBottom: idx < items.length - 1 ? `1px solid ${S.border}` : "none",
                              background: item.status === "completed" ? "rgba(46,213,115,0.04)" : "transparent" }}>
                              <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                                <div style={{ flexShrink: 0, marginTop: 2 }}>
                                  <select value={item.status}
                                    onChange={e => updateItem.mutate({ id: item.id, status: e.target.value as any })}
                                    style={{ background: `${statusCfg.color}22`, border: `1px solid ${statusCfg.color}44`,
                                      borderRadius: 4, color: statusCfg.color, fontSize: 11, padding: "2px 6px", cursor: "pointer" }}>
                                    {Object.entries(STATUS_CONFIG).map(([k, v]) => (
                                      <option key={k} value={k}>{v.label}</option>
                                    ))}
                                  </select>
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                    <span style={{ fontSize: 13, fontWeight: 500, color: item.status === "completed" ? S.muted : S.text,
                                      textDecoration: item.status === "completed" ? "line-through" : "none" }}>
                                      {item.title}
                                    </span>
                                    <span style={{ fontSize: 10, color: priCfg.color, background: `${priCfg.color}22`,
                                      padding: "1px 6px", borderRadius: 4, fontWeight: 600 }}>
                                      {priCfg.label}
                                    </span>
                                    {item.reference && (
                                      <span style={{ fontSize: 10, color: S.muted, background: "rgba(255,255,255,0.05)",
                                        padding: "1px 6px", borderRadius: 4 }}>{item.reference}</span>
                                    )}
                                  </div>
                                  {item.description && (
                                    <p style={{ fontSize: 12, color: S.muted, margin: "4px 0 0" }}>{item.description}</p>
                                  )}
                                  <div style={{ display: "flex", gap: 16, marginTop: 6, flexWrap: "wrap" }}>
                                    {item.assignee && (
                                      <span style={{ fontSize: 11, color: S.muted, display: "flex", alignItems: "center", gap: 4 }}>
                                        <Users className="w-3 h-3" /> {item.assignee}
                                      </span>
                                    )}
                                    {item.dueDate && (
                                      <span style={{ fontSize: 11, color: new Date(Number(item.dueDate)) < new Date() ? S.danger : S.muted,
                                        display: "flex", alignItems: "center", gap: 4 }}>
                                        <Calendar className="w-3 h-3" />
                                        Due {new Date(Number(item.dueDate)).toLocaleDateString()}
                                      </span>
                                    )}
                                    {item.completedBy && (
                                      <span style={{ fontSize: 11, color: S.success, display: "flex", alignItems: "center", gap: 4 }}>
                                        <CheckCircle2 className="w-3 h-3" /> {item.completedBy}
                                      </span>
                                    )}
                                  </div>
                                  {item.notes && (
                                    <p style={{ fontSize: 11, color: S.muted, margin: "6px 0 0", fontStyle: "italic",
                                      background: "rgba(255,255,255,0.03)", padding: "4px 8px", borderRadius: 4 }}>
                                      {item.notes}
                                    </p>
                                  )}
                                </div>
                                <button onClick={() => setEditingItem(item)}
                                  style={{ flexShrink: 0, background: "transparent", border: "none", color: S.muted,
                                    cursor: "pointer", padding: "2px 6px", borderRadius: 4, fontSize: 11 }}>
                                  Edit
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
              {Object.keys(grouped).length === 0 && (
                <div style={{ textAlign: "center", padding: "60px 0", color: S.muted }}>
                  <CheckCircle2 className="w-10 h-10" style={{ margin: "0 auto 12px", opacity: 0.3 }} />
                  <p>No checklist items found</p>
                </div>
              )}
            </div>
          )}

          {/* ── DOCUMENTS TAB ─────────────────────────────────────────────── */}
          {activeTab === "documents" && (
            <div>
              <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
                <button onClick={() => { setUploadForm({ title: "", description: "", category: "", tags: "", file: null }); setShowUpload(true); }}
                  style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", background: `${fw.color}22`,
                    border: `1px solid ${fw.color}`, borderRadius: 6, color: fw.color, cursor: "pointer", fontSize: 13, fontWeight: 500 }}>
                  <Upload className="w-4 h-4" /> Upload Document
                </button>
              </div>

              {documents.length === 0 ? (
                <div style={{ textAlign: "center", padding: "60px 0", color: S.muted }}>
                  <FolderOpen className="w-10 h-10" style={{ margin: "0 auto 12px", opacity: 0.3 }} />
                  <p>No documents uploaded yet for {fw.label}</p>
                  <p style={{ fontSize: 12, marginTop: 4 }}>Upload policies, procedures, evidence, and audit artefacts</p>
                </div>
              ) : (
                <div style={{ display: "grid", gap: 8 }}>
                  {documents.map((doc: any) => (
                    <div key={doc.id} style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 8, padding: "14px 16px",
                      display: "flex", alignItems: "center", gap: 12 }}>
                      <FileText className="w-8 h-8" style={{ color: fw.color, flexShrink: 0 }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 14, color: S.text, marginBottom: 2 }}>{doc.title}</div>
                        {doc.description && <p style={{ fontSize: 12, color: S.muted, margin: "0 0 4px" }}>{doc.description}</p>}
                        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                          <span style={{ fontSize: 11, color: S.muted }}>{doc.fileName}</span>
                          {doc.fileSize && <span style={{ fontSize: 11, color: S.muted }}>{(doc.fileSize / 1024).toFixed(0)} KB</span>}
                          <span style={{ fontSize: 11, color: S.muted, display: "flex", alignItems: "center", gap: 4 }}>
                            <Users className="w-3 h-3" /> {doc.uploadedByName}
                          </span>
                          <span style={{ fontSize: 11, color: S.muted }}>
                            {new Date(Number(doc.createdAt)).toLocaleDateString()}
                          </span>
                          {doc.tags && doc.tags.split(",").map((tag: string) => (
                            <span key={tag} style={{ fontSize: 10, color: fw.color, background: `${fw.color}22`,
                              padding: "1px 6px", borderRadius: 4, display: "flex", alignItems: "center", gap: 3 }}>
                              <Tag className="w-2.5 h-2.5" /> {tag.trim()}
                            </span>
                          ))}
                          {doc.expiresAt && (
                            <span style={{ fontSize: 11, color: new Date(Number(doc.expiresAt)) < new Date() ? S.danger : S.warning,
                              display: "flex", alignItems: "center", gap: 4 }}>
                              <Calendar className="w-3 h-3" />
                              Expires {new Date(Number(doc.expiresAt)).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                        {doc.fileUrl && (
                          <a href={doc.fileUrl} target="_blank" rel="noreferrer"
                            style={{ padding: "6px 10px", background: `${fw.color}22`, border: `1px solid ${fw.color}44`,
                              borderRadius: 6, color: fw.color, cursor: "pointer", display: "flex", alignItems: "center", gap: 4, fontSize: 12, textDecoration: "none" }}>
                            <Download className="w-3.5 h-3.5" /> View
                          </a>
                        )}
                        {['admin', 'manager'].includes(user?.role ?? '') && (
                          <button onClick={() => deleteDoc.mutate({ id: doc.id })}
                            style={{ padding: "6px 8px", background: `${S.danger}22`, border: `1px solid ${S.danger}44`,
                              borderRadius: 6, color: S.danger, cursor: "pointer" }}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Edit item dialog ─────────────────────────────────────────────────── */}
      <Dialog open={!!editingItem} onOpenChange={() => setEditingItem(null)}>
        <DialogContent style={{ background: S.surface, border: `1px solid ${S.border}`, color: S.text, maxWidth: 520 }}>
          <DialogHeader>
            <DialogTitle style={{ color: S.text }}>Edit Checklist Item</DialogTitle>
          </DialogHeader>
          {editingItem && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Status</label>
                <Select value={editingItem.status} onValueChange={v => setEditingItem({ ...editingItem, status: v })}>
                  <SelectTrigger style={{ background: S.card, border: `1px solid ${S.border}`, color: S.text }}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent style={{ background: S.surface, border: `1px solid ${S.border}` }}>
                    {Object.entries(STATUS_CONFIG).map(([k, v]) => (
                      <SelectItem key={k} value={k} style={{ color: S.text }}>{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Assignee</label>
                <Input value={editingItem.assignee ?? ""} onChange={e => setEditingItem({ ...editingItem, assignee: e.target.value })}
                  placeholder="Name or email" style={{ background: S.card, border: `1px solid ${S.border}`, color: S.text }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Due Date</label>
                <Input type="date" value={editingItem.dueDate ? new Date(Number(editingItem.dueDate)).toISOString().split("T")[0] : ""}
                  onChange={e => setEditingItem({ ...editingItem, dueDate: e.target.value ? new Date(e.target.value).getTime() : null })}
                  style={{ background: S.card, border: `1px solid ${S.border}`, color: S.text }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Notes</label>
                <Textarea value={editingItem.notes ?? ""} onChange={e => setEditingItem({ ...editingItem, notes: e.target.value })}
                  rows={3} placeholder="Add notes..." style={{ background: S.card, border: `1px solid ${S.border}`, color: S.text }} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingItem(null)}>Cancel</Button>
            <Button onClick={() => {
              updateItem.mutate({ id: editingItem.id, status: editingItem.status, assignee: editingItem.assignee,
                dueDate: editingItem.dueDate, notes: editingItem.notes });
              setEditingItem(null);
            }} style={{ background: fw.color, color: "#000" }} disabled={updateItem.isPending}>
              {updateItem.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Add item dialog ──────────────────────────────────────────────────── */}
      <Dialog open={showAddItem} onOpenChange={setShowAddItem}>
        <DialogContent style={{ background: S.surface, border: `1px solid ${S.border}`, color: S.text, maxWidth: 520 }}>
          <DialogHeader>
            <DialogTitle style={{ color: S.text }}>Add Checklist Item — {fw.label}</DialogTitle>
          </DialogHeader>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Category *</label>
              <Input value={addForm.category} onChange={e => setAddForm(f => ({ ...f, category: e.target.value }))}
                placeholder="e.g. Access Control" style={{ background: S.card, border: `1px solid ${S.border}`, color: S.text }} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Title *</label>
              <Input value={addForm.title} onChange={e => setAddForm(f => ({ ...f, title: e.target.value }))}
                placeholder="Checklist item title" style={{ background: S.card, border: `1px solid ${S.border}`, color: S.text }} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Description</label>
              <Textarea value={addForm.description} onChange={e => setAddForm(f => ({ ...f, description: e.target.value }))}
                rows={2} style={{ background: S.card, border: `1px solid ${S.border}`, color: S.text }} />
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Reference</label>
                <Input value={addForm.reference} onChange={e => setAddForm(f => ({ ...f, reference: e.target.value }))}
                  placeholder="e.g. ISO 27001 A.9.1" style={{ background: S.card, border: `1px solid ${S.border}`, color: S.text }} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Priority</label>
                <Select value={addForm.priority} onValueChange={v => setAddForm(f => ({ ...f, priority: v as any }))}>
                  <SelectTrigger style={{ background: S.card, border: `1px solid ${S.border}`, color: S.text }}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent style={{ background: S.surface, border: `1px solid ${S.border}` }}>
                    {Object.entries(PRIORITY_CONFIG).map(([k, v]) => (
                      <SelectItem key={k} value={k} style={{ color: S.text }}>{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddItem(false)}>Cancel</Button>
            <Button onClick={() => addItem.mutate({ framework: activeFramework, ...addForm })}
              style={{ background: fw.color, color: "#000" }} disabled={addItem.isPending || !addForm.title || !addForm.category}>
              {addItem.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add Item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Upload document dialog ───────────────────────────────────────────── */}
      <Dialog open={showUpload} onOpenChange={setShowUpload}>
        <DialogContent style={{ background: S.surface, border: `1px solid ${S.border}`, color: S.text, maxWidth: 520 }}>
          <DialogHeader>
            <DialogTitle style={{ color: S.text }}>Upload Document — {fw.label}</DialogTitle>
          </DialogHeader>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>File *</label>
              <input ref={fileInputRef} type="file" onChange={handleFileChange} accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.png,.jpg"
                style={{ display: "none" }} />
              <button onClick={() => fileInputRef.current?.click()}
                style={{ width: "100%", padding: "24px", border: `2px dashed ${uploadForm.file ? fw.color : S.border}`,
                  borderRadius: 8, background: uploadForm.file ? `${fw.color}11` : "transparent",
                  color: uploadForm.file ? fw.color : S.muted, cursor: "pointer", textAlign: "center" }}>
                {uploadForm.file ? (
                  <div><FileText className="w-6 h-6" style={{ margin: "0 auto 4px" }} /><div style={{ fontSize: 13 }}>{uploadForm.file.name}</div></div>
                ) : (
                  <div><Upload className="w-6 h-6" style={{ margin: "0 auto 4px" }} /><div style={{ fontSize: 13 }}>Click to select file (max 15 MB)</div></div>
                )}
              </button>
            </div>
            <div>
              <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Title *</label>
              <Input value={uploadForm.title} onChange={e => setUploadForm(f => ({ ...f, title: e.target.value }))}
                placeholder="Document title" style={{ background: S.card, border: `1px solid ${S.border}`, color: S.text }} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Description</label>
              <Textarea value={uploadForm.description} onChange={e => setUploadForm(f => ({ ...f, description: e.target.value }))}
                rows={2} style={{ background: S.card, border: `1px solid ${S.border}`, color: S.text }} />
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Category</label>
                <Input value={uploadForm.category} onChange={e => setUploadForm(f => ({ ...f, category: e.target.value }))}
                  placeholder="e.g. Policies" style={{ background: S.card, border: `1px solid ${S.border}`, color: S.text }} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Tags (comma-separated)</label>
                <Input value={uploadForm.tags} onChange={e => setUploadForm(f => ({ ...f, tags: e.target.value }))}
                  placeholder="policy, evidence" style={{ background: S.card, border: `1px solid ${S.border}`, color: S.text }} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowUpload(false)}>Cancel</Button>
            <Button onClick={handleUploadSubmit} style={{ background: fw.color, color: "#000" }}
              disabled={uploadDoc.isPending || !uploadForm.file || !uploadForm.title}>
              {uploadDoc.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
