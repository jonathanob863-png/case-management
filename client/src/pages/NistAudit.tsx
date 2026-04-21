import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Link } from "wouter";
import {
  Shield, Sparkles, Loader2, Plus, RefreshCw, ChevronDown, ChevronRight,
  CheckCircle, AlertTriangle, XCircle, Clock, BarChart2, FileSearch, BookOpen
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const S = {
  bg: "#0a0e14", surface: "#0d1117", card: "rgba(22,27,34,0.95)",
  border: "rgba(48,54,61,0.8)", text: "#e6edf3", muted: "#8b949e",
  accent: "#1e90ff", success: "#2ed573", warning: "#ffa502",
  danger: "#ff4757", purple: "#9c5fff",
};

const FUNCTION_COLORS: Record<string, string> = {
  Govern: "#f59e0b", Identify: "#3b82f6", Protect: "#10b981",
  Detect: "#f97316", Respond: "#ef4444", Recover: "#8b5cf6",
};

const STATUS_COLORS: Record<string, string> = {
  Met: S.success, Partial: S.warning, "Not Met": S.danger,
  "In Progress": S.accent, "Not Applicable": S.muted,
};

function ScoreBar({ label, score, color, total, met }: { label: string; score: number; color: string; total: number; met: number }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <span style={{ fontSize: 12, color: S.text, fontWeight: 600 }}>{label}</span>
        <span style={{ fontSize: 12, color, fontWeight: 700 }}>{score}% ({met}/{total})</span>
      </div>
      <div style={{ height: 6, background: "rgba(255,255,255,0.06)", borderRadius: 3, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${score}%`, background: color, borderRadius: 3, transition: "width 0.5s" }} />
      </div>
    </div>
  );
}

function ControlRow({ ctrl, onSave }: { ctrl: any; onSave: (id: number, data: any) => void }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    status: ctrl.status, maturityLevel: ctrl.maturityLevel ?? "1",
    evidence: ctrl.evidence ?? "", owner: ctrl.owner ?? "", notes: ctrl.notes ?? "",
  });

  const fnColor = FUNCTION_COLORS[ctrl.functionArea] ?? S.accent;
  const statusColor = STATUS_COLORS[ctrl.status] ?? S.muted;

  return (
    <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 10, overflow: "hidden", marginBottom: 6 }}>
      <div
        style={{ padding: "10px 14px", display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}
        onClick={() => setOpen(v => !v)}
      >
        {open ? <ChevronDown size={14} style={{ color: S.muted, flexShrink: 0 }} /> : <ChevronRight size={14} style={{ color: S.muted, flexShrink: 0 }} />}
        <span style={{ background: `${fnColor}20`, color: fnColor, border: `1px solid ${fnColor}40`, borderRadius: 5, padding: "1px 7px", fontSize: 10, fontWeight: 700, flexShrink: 0 }}>{ctrl.functionArea}</span>
        <span style={{ background: "rgba(255,255,255,0.06)", color: S.muted, borderRadius: 5, padding: "1px 7px", fontSize: 10, fontWeight: 600, flexShrink: 0 }}>{ctrl.categoryRef}</span>
        <span style={{ color: S.text, fontSize: 13, fontWeight: 500, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ctrl.categoryTitle}</span>
        <span style={{ background: `${statusColor}20`, color: statusColor, border: `1px solid ${statusColor}40`, borderRadius: 5, padding: "2px 8px", fontSize: 11, fontWeight: 600, flexShrink: 0 }}>{ctrl.status}</span>
        <span style={{ background: "rgba(255,255,255,0.04)", color: S.muted, borderRadius: 5, padding: "2px 7px", fontSize: 10, flexShrink: 0 }}>ML{ctrl.maturityLevel ?? "1"}</span>
      </div>

      {open && (
        <div style={{ padding: "12px 14px", borderTop: `1px solid ${S.border}`, background: "rgba(255,255,255,0.01)" }}>
          <p style={{ color: S.muted, fontSize: 12, lineHeight: 1.6, margin: "0 0 12px" }}>{ctrl.requirement}</p>
          {ctrl.owner && <p style={{ color: S.accent, fontSize: 11, margin: "0 0 4px" }}>Owner: {ctrl.owner}</p>}
          {ctrl.evidence && <p style={{ color: S.muted, fontSize: 11, margin: "0 0 4px" }}>Evidence: {ctrl.evidence}</p>}
          {ctrl.notes && <p style={{ color: S.muted, fontSize: 11, margin: "0 0 12px" }}>Notes: {ctrl.notes}</p>}

          {!editing ? (
            <button onClick={() => setEditing(true)}
              style={{ background: `${S.accent}15`, border: `1px solid ${S.accent}30`, borderRadius: 6, padding: "5px 12px", color: S.accent, fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
              Edit Control
            </button>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                <div>
                  <label style={{ fontSize: 10, color: S.muted, display: "block", marginBottom: 3 }}>Status</label>
                  <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
                    style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 5, padding: "5px 8px", color: S.text, fontSize: 12 }}>
                    {["Met", "Partial", "Not Met", "In Progress", "Not Applicable"].map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 10, color: S.muted, display: "block", marginBottom: 3 }}>Maturity Level (1–4)</label>
                  <select value={form.maturityLevel} onChange={e => setForm(f => ({ ...f, maturityLevel: e.target.value }))}
                    style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 5, padding: "5px 8px", color: S.text, fontSize: 12 }}>
                    {["1", "2", "3", "4"].map(s => <option key={s}>Level {s}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 10, color: S.muted, display: "block", marginBottom: 3 }}>Owner</label>
                  <input value={form.owner} onChange={e => setForm(f => ({ ...f, owner: e.target.value }))} placeholder="Team / person"
                    style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 5, padding: "5px 8px", color: S.text, fontSize: 12 }} />
                </div>
              </div>
              <div>
                <label style={{ fontSize: 10, color: S.muted, display: "block", marginBottom: 3 }}>Evidence Reference</label>
                <input value={form.evidence} onChange={e => setForm(f => ({ ...f, evidence: e.target.value }))} placeholder="Document, URL, or reference"
                  style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 5, padding: "5px 8px", color: S.text, fontSize: 12 }} />
              </div>
              <div>
                <label style={{ fontSize: 10, color: S.muted, display: "block", marginBottom: 3 }}>Notes</label>
                <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2}
                  style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 5, padding: "5px 8px", color: S.text, fontSize: 12, resize: "vertical" }} />
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={() => { onSave(ctrl.id, { ...form, maturityLevel: form.maturityLevel.replace("Level ", "") as any }); setEditing(false); }}
                  style={{ background: `${S.success}15`, border: `1px solid ${S.success}30`, borderRadius: 6, padding: "5px 14px", color: S.success, fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
                  Save
                </button>
                <button onClick={() => setEditing(false)}
                  style={{ background: "rgba(255,255,255,0.04)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "5px 14px", color: S.muted, fontSize: 11, cursor: "pointer" }}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function NistAudit() {
  const { data: controls, refetch } = trpc.auditFrameworks.nistList.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: stats, refetch: refetchStats } = trpc.auditFrameworks.nistStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const seedMut = trpc.auditFrameworks.nistSeed.useMutation({ onSuccess: (d) => { toast.success(d.seeded > 0 ? `Seeded ${d.seeded} NIST CSF controls` : "Already seeded"); refetch(); refetchStats(); } });
  const updateMut = trpc.auditFrameworks.nistUpdate.useMutation({ onSuccess: () => { toast.success("Control updated"); refetch(); refetchStats(); } });
  const aiMut = trpc.auditFrameworks.nistAiGapAssessment.useMutation({ onSuccess: (d) => setAiResult(d.assessment), onError: () => toast.error("AI assessment failed") });

  const [filterFn, setFilterFn] = useState("All");
  const [filterStatus, setFilterStatus] = useState("All");
  const [aiResult, setAiResult] = useState("");
  const [aiFilter, setAiFilter] = useState("");

  const functions = ["All", "Govern", "Identify", "Protect", "Detect", "Respond", "Recover"];
  const statuses = ["All", "Met", "Partial", "Not Met", "In Progress", "Not Applicable"];

  const filtered = (controls ?? []).filter(c => {
    if (filterFn !== "All" && c.functionArea !== filterFn) return false;
    if (filterStatus !== "All" && c.status !== filterStatus) return false;
    return true;
  });

  const total = controls?.length ?? 0;

  return (
    <div style={{ background: S.bg, minHeight: "100vh", padding: 20, color: S.text }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: "rgba(59,130,246,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Shield size={20} style={{ color: "#3b82f6" }} />
          </div>
          <div>
            <h1 style={{ color: S.text, fontSize: 20, fontWeight: 700, margin: 0 }}>NIST CSF 2.0</h1>
            <p style={{ color: S.muted, fontSize: 12, margin: 0 }}>NIST Cybersecurity Framework — Control Register & Gap Assessment</p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {total === 0 && (
            <button onClick={() => seedMut.mutate()} disabled={seedMut.isPending}
              style={{ background: "rgba(59,130,246,0.15)", border: "1px solid rgba(59,130,246,0.3)", borderRadius: 8, padding: "6px 14px", color: "#3b82f6", fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
              {seedMut.isPending ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
              Seed Controls
            </button>
          )}
          <Link href="/sops/120006">
            <button style={{ background: "rgba(168,85,247,0.1)", border: "1px solid rgba(168,85,247,0.3)", borderRadius: 8, padding: "6px 14px", color: "#a855f7", fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
              <BookOpen size={12} /> SOP
            </button>
          </Link>
          <Link href="/findings-register?standard=NIST">
            <button style={{ background: "rgba(30,144,255,0.1)", border: "1px solid rgba(30,144,255,0.3)", borderRadius: 8, padding: "6px 14px", color: "#1e90ff", fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
              <FileSearch size={12} /> Findings Register
            </button>
          </Link>
          <button onClick={() => { refetch(); refetchStats(); }}
            style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${S.border}`, borderRadius: 8, padding: "6px 10px", color: S.muted, cursor: "pointer" }}>
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Stats */}
      {stats && total > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 10, marginBottom: 20 }}>
          {[
            { label: "Overall Score", value: `${stats.score}%`, color: stats.score >= 70 ? S.success : stats.score >= 40 ? S.warning : S.danger, icon: BarChart2 },
            { label: "Met", value: stats.met, color: S.success, icon: CheckCircle },
            { label: "Partial", value: stats.partial, color: S.warning, icon: Clock },
            { label: "Not Met", value: stats.notMet, color: S.danger, icon: XCircle },
            { label: "Total Controls", value: stats.total, color: S.accent, icon: Shield },
          ].map(s => (
            <div key={s.label} style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 10, padding: "12px 16px", display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 36, height: 36, borderRadius: 8, background: `${s.color}18`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <s.icon size={18} style={{ color: s.color }} />
              </div>
              <div>
                <div style={{ fontSize: 20, fontWeight: 700, color: S.text, lineHeight: 1 }}>{s.value}</div>
                <div style={{ fontSize: 11, color: S.muted, marginTop: 2 }}>{s.label}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Function scores */}
      {stats && Object.keys(stats.byFunction).length > 0 && (
        <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 16, marginBottom: 20 }}>
          <h3 style={{ color: S.text, fontSize: 13, fontWeight: 600, margin: "0 0 12px" }}>Score by Function</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 8 }}>
            {Object.entries(stats.byFunction).map(([fn, d]) => (
              <ScoreBar key={fn} label={fn} score={(d as any).score} color={FUNCTION_COLORS[fn] ?? S.accent} total={(d as any).total} met={Math.round((d as any).met)} />
            ))}
          </div>
        </div>
      )}

      {/* AI Gap Assessment */}
      <div style={{ background: S.card, border: "1px solid rgba(156,95,255,0.3)", borderRadius: 12, padding: 16, marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <Sparkles size={15} style={{ color: S.purple }} />
          <h3 style={{ color: S.purple, fontSize: 13, fontWeight: 600, margin: 0 }}>AI Gap Assessment</h3>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <select value={aiFilter} onChange={e => setAiFilter(e.target.value)}
            style={{ background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "5px 10px", color: S.text, fontSize: 12 }}>
            <option value="">All Functions</option>
            {["Govern", "Identify", "Protect", "Detect", "Respond", "Recover"].map(f => <option key={f}>{f}</option>)}
          </select>
          <button onClick={() => aiMut.mutate({ functionArea: aiFilter || undefined })} disabled={aiMut.isPending || total === 0}
            style={{ background: `${S.purple}15`, border: `1px solid ${S.purple}30`, borderRadius: 6, padding: "5px 14px", color: S.purple, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
            {aiMut.isPending ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
            Run Assessment
          </button>
        </div>
        {aiResult && (
          <div style={{ marginTop: 12, background: "rgba(156,95,255,0.05)", border: "1px solid rgba(156,95,255,0.2)", borderRadius: 8, padding: 12 }}>
            <pre style={{ color: S.text, fontSize: 12, lineHeight: 1.7, whiteSpace: "pre-wrap", margin: 0 }}>{aiResult}</pre>
          </div>
        )}
      </div>

      {/* Filters */}
      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ color: S.muted, fontSize: 12 }}>Filter:</span>
        {functions.map(f => (
          <button key={f} onClick={() => setFilterFn(f)}
            style={{ background: filterFn === f ? `${FUNCTION_COLORS[f] ?? S.accent}20` : "rgba(255,255,255,0.03)", border: `1px solid ${filterFn === f ? (FUNCTION_COLORS[f] ?? S.accent) + "50" : S.border}`, borderRadius: 6, padding: "3px 10px", color: filterFn === f ? (FUNCTION_COLORS[f] ?? S.accent) : S.muted, fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
            {f}
          </button>
        ))}
        <span style={{ color: S.muted, fontSize: 12, marginLeft: 8 }}>Status:</span>
        {statuses.map(s => (
          <button key={s} onClick={() => setFilterStatus(s)}
            style={{ background: filterStatus === s ? `${STATUS_COLORS[s] ?? S.accent}20` : "rgba(255,255,255,0.03)", border: `1px solid ${filterStatus === s ? (STATUS_COLORS[s] ?? S.accent) + "50" : S.border}`, borderRadius: 6, padding: "3px 10px", color: filterStatus === s ? (STATUS_COLORS[s] ?? S.accent) : S.muted, fontSize: 11, cursor: "pointer" }}>
            {s}
          </button>
        ))}
        <span style={{ color: S.muted, fontSize: 11, marginLeft: "auto" }}>{filtered.length} controls</span>
      </div>

      {/* Controls */}
      {total === 0 ? (
        <div style={{ textAlign: "center", padding: 60, color: S.muted }}>
          <Shield size={40} style={{ margin: "0 auto 12px", opacity: 0.3 }} />
          <p style={{ fontSize: 14 }}>No controls yet. Click "Seed Controls" to load the NIST CSF 2.0 control register.</p>
        </div>
      ) : (
        <div>
          {filtered.map(ctrl => (
            <ControlRow key={ctrl.id} ctrl={ctrl} onSave={(id, data) => updateMut.mutate({ id, ...data })} />
          ))}
          {filtered.length === 0 && (
            <div style={{ textAlign: "center", padding: 40, color: S.muted }}>
              <p>No controls match the current filters.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
