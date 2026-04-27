import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Link } from "wouter";
import {
  Settings, Sparkles, Loader2, Plus, RefreshCw, ChevronDown, ChevronRight,
  CheckCircle, AlertTriangle, XCircle, Clock, BarChart2, Shield, FileSearch, BookOpen
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const S = {
  bg: "#0a0e14", surface: "#0d1117", card: "rgba(22,27,34,0.95)",
  border: "rgba(48,54,61,0.8)", text: "#e6edf3", muted: "#8b949e",
  accent: "#06b6d4", success: "#2ed573", warning: "#ffa502",
  danger: "#ff4757", purple: "#9c5fff",
};

const PRACTICE_COLORS: Record<string, string> = {
  "Service Desk": "#06b6d4", "Incident Management": "#ef4444",
  "Problem Management": "#f97316", "Change Enablement": "#f59e0b",
  "Service Level Management": "#10b981", "Configuration Management": "#3b82f6",
  "Release Management": "#8b5cf6", "Availability Management": "#ec4899",
  "Capacity & Performance": "#14b8a6", "IT Asset Management": "#84cc16",
  "Continual Improvement": "#a78bfa",
};

const STATUS_COLORS: Record<string, string> = {
  Implemented: S.success, Partial: S.warning,
  "Not Implemented": S.danger, "In Progress": S.accent, "Not Applicable": S.muted,
};

function MaturityBadge({ level }: { level: string | null }) {
  const colors = ["", "#ef4444", "#f97316", "#f59e0b", "#10b981", "#06b6d4"];
  const l = parseInt(level ?? "1");
  return (
    <span style={{ background: `${colors[l]}20`, color: colors[l], border: `1px solid ${colors[l]}40`, borderRadius: 5, padding: "1px 7px", fontSize: 10, fontWeight: 700 }}>
      ML{l}
    </span>
  );
}

function ScoreBar({ label, score, color, total, impl }: { label: string; score: number; color: string; total: number; impl: number }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <span style={{ fontSize: 11, color: S.text, fontWeight: 600 }}>{label}</span>
        <span style={{ fontSize: 11, color, fontWeight: 700 }}>{score}% ({impl}/{total})</span>
      </div>
      <div style={{ height: 5, background: "rgba(255,255,255,0.06)", borderRadius: 3, overflow: "hidden" }}>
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

  const practiceColor = PRACTICE_COLORS[ctrl.practiceArea] ?? S.accent;
  const statusColor = STATUS_COLORS[ctrl.status] ?? S.muted;

  return (
    <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 10, overflow: "hidden", marginBottom: 6 }}>
      <div style={{ padding: "10px 14px", display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }} role="button" tabIndex={0} onClick={() => setOpen(v => !v)}>
        {open ? <ChevronDown size={14} style={{ color: S.muted, flexShrink: 0 }} /> : <ChevronRight size={14} style={{ color: S.muted, flexShrink: 0 }} />}
        <span style={{ background: `${practiceColor}20`, color: practiceColor, border: `1px solid ${practiceColor}40`, borderRadius: 5, padding: "1px 7px", fontSize: 10, fontWeight: 700, flexShrink: 0, maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ctrl.practiceArea}</span>
        <span style={{ background: "rgba(255,255,255,0.06)", color: S.muted, borderRadius: 5, padding: "1px 7px", fontSize: 10, fontWeight: 600, flexShrink: 0 }}>{ctrl.controlRef}</span>
        <span style={{ color: S.text, fontSize: 13, fontWeight: 500, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ctrl.controlTitle}</span>
        <MaturityBadge level={ctrl.maturityLevel} />
        <span style={{ background: `${statusColor}20`, color: statusColor, border: `1px solid ${statusColor}40`, borderRadius: 5, padding: "2px 8px", fontSize: 11, fontWeight: 600, flexShrink: 0 }}>{ctrl.status}</span>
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
                    {["Implemented", "Partial", "Not Implemented", "In Progress", "Not Applicable"].map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 10, color: S.muted, display: "block", marginBottom: 3 }}>Maturity Level (1–5)</label>
                  <select value={form.maturityLevel} onChange={e => setForm(f => ({ ...f, maturityLevel: e.target.value }))}
                    style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 5, padding: "5px 8px", color: S.text, fontSize: 12 }}>
                    {["1", "2", "3", "4", "5"].map(s => <option key={s} value={s}>Level {s}</option>)}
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
                <button onClick={() => { onSave(ctrl.id, form); setEditing(false); }}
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

export default function ItilAudit() {
  const { data: controls, refetch } = trpc.auditFrameworks.itilList.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: stats, refetch: refetchStats } = trpc.auditFrameworks.itilStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const seedMut = trpc.auditFrameworks.itilSeed.useMutation({ onSuccess: (d) => { toast.success(d.seeded > 0 ? `Seeded ${d.seeded} ITIL 4 controls` : "Already seeded"); refetch(); refetchStats(); } });
  const updateMut = trpc.auditFrameworks.itilUpdate.useMutation({ onSuccess: () => { toast.success("Control updated"); refetch(); refetchStats(); } });
  const aiMut = trpc.auditFrameworks.itilAiGapAssessment.useMutation({ onSuccess: (d) => setAiResult(d.assessment), onError: () => toast.error("AI assessment failed") });

  const [filterPractice, setFilterPractice] = useState("All");
  const [filterStatus, setFilterStatus] = useState("All");
  const [aiResult, setAiResult] = useState("");
  const [aiPractice, setAiPractice] = useState("");

  const practices = ["All", ...Object.keys(PRACTICE_COLORS)];
  const statuses = ["All", "Implemented", "Partial", "Not Implemented", "In Progress", "Not Applicable"];
  const total = controls?.length ?? 0;

  const filtered = (controls ?? []).filter(c => {
    if (filterPractice !== "All" && c.practiceArea !== filterPractice) return false;
    if (filterStatus !== "All" && c.status !== filterStatus) return false;
    return true;
  });

  return (
    <div style={{ background: S.bg, minHeight: "100vh", padding: 20, color: S.text }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: "rgba(6,182,212,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Settings size={20} style={{ color: "#06b6d4" }} />
          </div>
          <div>
            <h1 style={{ color: S.text, fontSize: 20, fontWeight: 700, margin: 0 }}>ITIL 4 Service Management</h1>
            <p style={{ color: S.muted, fontSize: 12, margin: 0 }}>IT Infrastructure Library — Practice Maturity & Control Register</p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {total === 0 && (
            <button onClick={() => seedMut.mutate()} disabled={seedMut.isPending}
              style={{ background: "rgba(6,182,212,0.15)", border: "1px solid rgba(6,182,212,0.3)", borderRadius: 8, padding: "6px 14px", color: "#06b6d4", fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
              {seedMut.isPending ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
              Seed Controls
            </button>
          )}
          <Link href="/sops/120006">
            <button style={{ background: "rgba(168,85,247,0.1)", border: "1px solid rgba(168,85,247,0.3)", borderRadius: 8, padding: "6px 14px", color: "#a855f7", fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
              <BookOpen size={12} /> SOP
            </button>
          </Link>
          <Link href="/findings-register?standard=ITIL">
            <button style={{ background: "rgba(6,182,212,0.1)", border: "1px solid rgba(6,182,212,0.3)", borderRadius: 8, padding: "6px 14px", color: "#06b6d4", fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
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
            { label: "Maturity Score", value: `${stats.score}%`, color: stats.score >= 70 ? S.success : stats.score >= 40 ? S.warning : S.danger, icon: BarChart2 },
            { label: "Implemented", value: stats.implemented, color: S.success, icon: CheckCircle },
            { label: "Partial", value: stats.partial, color: S.warning, icon: Clock },
            { label: "Not Implemented", value: stats.notImpl, color: S.danger, icon: XCircle },
            { label: "Total Controls", value: stats.total, color: "#06b6d4", icon: Shield },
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

      {/* Practice scores */}
      {stats && Object.keys(stats.byPractice).length > 0 && (
        <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 16, marginBottom: 20 }}>
          <h3 style={{ color: S.text, fontSize: 13, fontWeight: 600, margin: "0 0 12px" }}>Maturity by Practice Area</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 8 }}>
            {Object.entries(stats.byPractice).map(([p, d]) => (
              <ScoreBar key={p} label={p} score={(d as any).score} color={PRACTICE_COLORS[p] ?? S.accent} total={(d as any).total} impl={Math.round((d as any).implemented)} />
            ))}
          </div>
        </div>
      )}

      {/* AI Gap Assessment */}
      <div style={{ background: S.card, border: "1px solid rgba(156,95,255,0.3)", borderRadius: 12, padding: 16, marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <Sparkles size={15} style={{ color: S.purple }} />
          <h3 style={{ color: S.purple, fontSize: 13, fontWeight: 600, margin: 0 }}>AI Maturity Assessment</h3>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <select value={aiPractice} onChange={e => setAiPractice(e.target.value)}
            style={{ background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "5px 10px", color: S.text, fontSize: 12 }}>
            <option value="">All Practice Areas</option>
            {Object.keys(PRACTICE_COLORS).map(p => <option key={p}>{p}</option>)}
          </select>
          <button onClick={() => aiMut.mutate({ practiceArea: aiPractice || undefined })} disabled={aiMut.isPending || total === 0}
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
      <div style={{ display: "flex", gap: 6, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ color: S.muted, fontSize: 12 }}>Practice:</span>
        {practices.map(p => (
          <button key={p} onClick={() => setFilterPractice(p)}
            style={{ background: filterPractice === p ? `${PRACTICE_COLORS[p] ?? S.accent}20` : "rgba(255,255,255,0.03)", border: `1px solid ${filterPractice === p ? (PRACTICE_COLORS[p] ?? S.accent) + "50" : S.border}`, borderRadius: 6, padding: "3px 8px", color: filterPractice === p ? (PRACTICE_COLORS[p] ?? S.accent) : S.muted, fontSize: 10, fontWeight: 600, cursor: "pointer" }}>
            {p}
          </button>
        ))}
        <span style={{ color: S.muted, fontSize: 12, marginLeft: 8 }}>Status:</span>
        {statuses.map(s => (
          <button key={s} onClick={() => setFilterStatus(s)}
            style={{ background: filterStatus === s ? `${STATUS_COLORS[s] ?? S.accent}20` : "rgba(255,255,255,0.03)", border: `1px solid ${filterStatus === s ? (STATUS_COLORS[s] ?? S.accent) + "50" : S.border}`, borderRadius: 6, padding: "3px 8px", color: filterStatus === s ? (STATUS_COLORS[s] ?? S.accent) : S.muted, fontSize: 10, cursor: "pointer" }}>
            {s}
          </button>
        ))}
        <span style={{ color: S.muted, fontSize: 11, marginLeft: "auto" }}>{filtered.length} controls</span>
      </div>

      {/* Controls */}
      {total === 0 ? (
        <div style={{ textAlign: "center", padding: 60, color: S.muted }}>
          <Settings size={40} style={{ margin: "0 auto 12px", opacity: 0.3 }} />
          <p style={{ fontSize: 14 }}>No controls yet. Click "Seed Controls" to load the ITIL 4 practice register.</p>
        </div>
      ) : (
        <div>
          {filtered.map(ctrl => (
            <ControlRow key={ctrl.id} ctrl={ctrl} onSave={(id, data) => updateMut.mutate({ id, ...data })} />
          ))}
          {filtered.length === 0 && <div style={{ textAlign: "center", padding: 40, color: S.muted }}><p>No controls match the current filters.</p></div>}
        </div>
      )}
    </div>
  );
}
