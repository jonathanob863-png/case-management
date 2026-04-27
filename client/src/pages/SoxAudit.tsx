import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Link } from "wouter";
import {
  FileText, Sparkles, Loader2, Plus, RefreshCw, ChevronDown, ChevronRight,
  CheckCircle, AlertTriangle, XCircle, Clock, BarChart2, Shield, FileSearch, BookOpen
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const S = {
  bg: "#0a0e14", surface: "#0d1117", card: "rgba(22,27,34,0.95)",
  border: "rgba(48,54,61,0.8)", text: "#e6edf3", muted: "#8b949e",
  accent: "#f59e0b", success: "#2ed573", warning: "#ffa502",
  danger: "#ff4757", purple: "#9c5fff",
};

const SECTION_COLORS: Record<string, string> = {
  "Section 302": "#3b82f6", "Section 404": "#f59e0b",
  "Section 409": "#10b981", "Section 802": "#8b5cf6",
  "Section 906": "#ef4444", "IT Controls": "#06b6d4",
};

const STATUS_COLORS: Record<string, string> = {
  Effective: S.success, Deficient: S.warning,
  "Material Weakness": S.danger, "In Progress": "#3b82f6", "Not Applicable": S.muted,
};

const TYPE_COLORS: Record<string, string> = {
  Preventive: "#3b82f6", Detective: "#f59e0b", Corrective: "#10b981",
};

function ScoreBar({ label, score, color, total, effective }: { label: string; score: number; color: string; total: number; effective: number }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <span style={{ fontSize: 12, color: S.text, fontWeight: 600 }}>{label}</span>
        <span style={{ fontSize: 12, color, fontWeight: 700 }}>{score}% ({effective}/{total})</span>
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
    status: ctrl.status, controlType: ctrl.controlType ?? "Preventive",
    testingFrequency: ctrl.testingFrequency ?? "Annual",
    lastTested: ctrl.lastTested ? new Date(ctrl.lastTested).toISOString().split("T")[0] : "",
    nextTest: ctrl.nextTest ? new Date(ctrl.nextTest).toISOString().split("T")[0] : "",
    evidence: ctrl.evidence ?? "", owner: ctrl.owner ?? "", notes: ctrl.notes ?? "",
  });

  const sectionColor = SECTION_COLORS[ctrl.section] ?? S.accent;
  const statusColor = STATUS_COLORS[ctrl.status] ?? S.muted;
  const typeColor = TYPE_COLORS[ctrl.controlType] ?? S.muted;

  return (
    <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 10, overflow: "hidden", marginBottom: 6 }}>
      <div style={{ padding: "10px 14px", display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }} role="button" tabIndex={0} onClick={() => setOpen(v => !v)}>
        {open ? <ChevronDown size={14} style={{ color: S.muted, flexShrink: 0 }} /> : <ChevronRight size={14} style={{ color: S.muted, flexShrink: 0 }} />}
        <span style={{ background: `${sectionColor}20`, color: sectionColor, border: `1px solid ${sectionColor}40`, borderRadius: 5, padding: "1px 7px", fontSize: 10, fontWeight: 700, flexShrink: 0 }}>{ctrl.section}</span>
        <span style={{ background: "rgba(255,255,255,0.06)", color: S.muted, borderRadius: 5, padding: "1px 7px", fontSize: 10, fontWeight: 600, flexShrink: 0 }}>{ctrl.controlRef}</span>
        <span style={{ color: S.text, fontSize: 13, fontWeight: 500, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ctrl.controlTitle}</span>
        <span style={{ background: `${typeColor}15`, color: typeColor, borderRadius: 5, padding: "2px 7px", fontSize: 10, fontWeight: 600, flexShrink: 0 }}>{ctrl.controlType}</span>
        <span style={{ background: `${statusColor}20`, color: statusColor, border: `1px solid ${statusColor}40`, borderRadius: 5, padding: "2px 8px", fontSize: 11, fontWeight: 600, flexShrink: 0 }}>{ctrl.status}</span>
      </div>

      {open && (
        <div style={{ padding: "12px 14px", borderTop: `1px solid ${S.border}`, background: "rgba(255,255,255,0.01)" }}>
          <p style={{ color: S.muted, fontSize: 12, lineHeight: 1.6, margin: "0 0 12px" }}>{ctrl.requirement}</p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
            {ctrl.owner && <span style={{ color: S.accent, fontSize: 11 }}>Owner: {ctrl.owner}</span>}
            {ctrl.testingFrequency && <span style={{ color: S.muted, fontSize: 11 }}>Testing: {ctrl.testingFrequency}</span>}
            {ctrl.lastTested && <span style={{ color: S.muted, fontSize: 11 }}>Last tested: {new Date(ctrl.lastTested).toLocaleDateString()}</span>}
            {ctrl.nextTest && <span style={{ color: S.warning, fontSize: 11 }}>Next test: {new Date(ctrl.nextTest).toLocaleDateString()}</span>}
          </div>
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
                    {["Effective", "Deficient", "Material Weakness", "In Progress", "Not Applicable"].map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 10, color: S.muted, display: "block", marginBottom: 3 }}>Control Type</label>
                  <select value={form.controlType} onChange={e => setForm(f => ({ ...f, controlType: e.target.value }))}
                    style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 5, padding: "5px 8px", color: S.text, fontSize: 12 }}>
                    {["Preventive", "Detective", "Corrective"].map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 10, color: S.muted, display: "block", marginBottom: 3 }}>Testing Frequency</label>
                  <select value={form.testingFrequency} onChange={e => setForm(f => ({ ...f, testingFrequency: e.target.value }))}
                    style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 5, padding: "5px 8px", color: S.text, fontSize: 12 }}>
                    {["Annual", "Quarterly", "Monthly", "Continuous"].map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 10, color: S.muted, display: "block", marginBottom: 3 }}>Last Tested</label>
                  <input type="date" value={form.lastTested} onChange={e => setForm(f => ({ ...f, lastTested: e.target.value }))}
                    style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 5, padding: "5px 8px", color: S.text, fontSize: 12 }} />
                </div>
                <div>
                  <label style={{ fontSize: 10, color: S.muted, display: "block", marginBottom: 3 }}>Next Test</label>
                  <input type="date" value={form.nextTest} onChange={e => setForm(f => ({ ...f, nextTest: e.target.value }))}
                    style={{ width: "100%", background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 5, padding: "5px 8px", color: S.text, fontSize: 12 }} />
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

export default function SoxAudit() {
  const { data: controls, refetch } = trpc.auditFrameworks.soxList.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: stats, refetch: refetchStats } = trpc.auditFrameworks.soxStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const seedMut = trpc.auditFrameworks.soxSeed.useMutation({ onSuccess: (d) => { toast.success(d.seeded > 0 ? `Seeded ${d.seeded} SOX controls` : "Already seeded"); refetch(); refetchStats(); } });
  const updateMut = trpc.auditFrameworks.soxUpdate.useMutation({ onSuccess: () => { toast.success("Control updated"); refetch(); refetchStats(); } });
  const aiMut = trpc.auditFrameworks.soxAiGapAssessment.useMutation({ onSuccess: (d) => setAiResult(d.assessment), onError: () => toast.error("AI assessment failed") });

  const [filterSection, setFilterSection] = useState("All");
  const [filterStatus, setFilterStatus] = useState("All");
  const [aiResult, setAiResult] = useState("");
  const [aiSection, setAiSection] = useState("");

  const sections = ["All", "Section 302", "Section 404", "Section 409", "Section 802", "Section 906", "IT Controls"];
  const statuses = ["All", "Effective", "Deficient", "Material Weakness", "In Progress", "Not Applicable"];
  const total = controls?.length ?? 0;

  const filtered = (controls ?? []).filter(c => {
    if (filterSection !== "All" && c.section !== filterSection) return false;
    if (filterStatus !== "All" && c.status !== filterStatus) return false;
    return true;
  });

  return (
    <div style={{ background: S.bg, minHeight: "100vh", padding: 20, color: S.text }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: "rgba(245,158,11,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <FileText size={20} style={{ color: "#f59e0b" }} />
          </div>
          <div>
            <h1 style={{ color: S.text, fontSize: 20, fontWeight: 700, margin: 0 }}>SOX Compliance</h1>
            <p style={{ color: S.muted, fontSize: 12, margin: 0 }}>Sarbanes-Oxley Act — Internal Controls over Financial Reporting</p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {total === 0 && (
            <button onClick={() => seedMut.mutate()} disabled={seedMut.isPending}
              style={{ background: "rgba(245,158,11,0.15)", border: "1px solid rgba(245,158,11,0.3)", borderRadius: 8, padding: "6px 14px", color: "#f59e0b", fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
              {seedMut.isPending ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
              Seed Controls
            </button>
          )}
          <Link href="/sops/120006">
            <button style={{ background: "rgba(168,85,247,0.1)", border: "1px solid rgba(168,85,247,0.3)", borderRadius: 8, padding: "6px 14px", color: "#a855f7", fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
              <BookOpen size={12} /> SOP
            </button>
          </Link>
          <Link href="/findings-register?standard=SOX">
            <button style={{ background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.3)", borderRadius: 8, padding: "6px 14px", color: "#f59e0b", fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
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
            { label: "Effectiveness Rate", value: `${stats.score}%`, color: stats.score >= 80 ? S.success : stats.score >= 60 ? S.warning : S.danger, icon: BarChart2 },
            { label: "Effective", value: stats.effective, color: S.success, icon: CheckCircle },
            { label: "Deficient", value: stats.deficient, color: S.warning, icon: AlertTriangle },
            { label: "Material Weakness", value: stats.materialWeakness, color: S.danger, icon: XCircle },
            { label: "Total Controls", value: stats.total, color: "#f59e0b", icon: Shield },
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

      {/* Section scores */}
      {stats && Object.keys(stats.bySection).length > 0 && (
        <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 16, marginBottom: 20 }}>
          <h3 style={{ color: S.text, fontSize: 13, fontWeight: 600, margin: "0 0 12px" }}>Effectiveness by Section</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 8 }}>
            {Object.entries(stats.bySection).map(([sec, d]) => (
              <ScoreBar key={sec} label={sec} score={(d as any).score} color={SECTION_COLORS[sec] ?? S.accent} total={(d as any).total} effective={(d as any).effective} />
            ))}
          </div>
        </div>
      )}

      {/* AI Gap Assessment */}
      <div style={{ background: S.card, border: "1px solid rgba(156,95,255,0.3)", borderRadius: 12, padding: 16, marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <Sparkles size={15} style={{ color: S.purple }} />
          <h3 style={{ color: S.purple, fontSize: 13, fontWeight: 600, margin: 0 }}>AI Audit Committee Assessment</h3>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <select value={aiSection} onChange={e => setAiSection(e.target.value)}
            style={{ background: "rgba(0,0,0,0.4)", border: `1px solid ${S.border}`, borderRadius: 6, padding: "5px 10px", color: S.text, fontSize: 12 }}>
            <option value="">All Sections</option>
            {["Section 302", "Section 404", "Section 409", "Section 802", "Section 906", "IT Controls"].map(s => <option key={s}>{s}</option>)}
          </select>
          <button onClick={() => aiMut.mutate({ section: aiSection || undefined })} disabled={aiMut.isPending || total === 0}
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
        <span style={{ color: S.muted, fontSize: 12 }}>Section:</span>
        {sections.map(s => (
          <button key={s} onClick={() => setFilterSection(s)}
            style={{ background: filterSection === s ? `${SECTION_COLORS[s] ?? S.accent}20` : "rgba(255,255,255,0.03)", border: `1px solid ${filterSection === s ? (SECTION_COLORS[s] ?? S.accent) + "50" : S.border}`, borderRadius: 6, padding: "3px 10px", color: filterSection === s ? (SECTION_COLORS[s] ?? S.accent) : S.muted, fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
            {s}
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
          <FileText size={40} style={{ margin: "0 auto 12px", opacity: 0.3 }} />
          <p style={{ fontSize: 14 }}>No controls yet. Click "Seed Controls" to load the SOX control register.</p>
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
