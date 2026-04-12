/**
 * Quarterly SOP Review Report
 * Generates a comprehensive report of SOP reviews completed/missed per quarter
 * with category breakdown, training coverage, and Google Docs export.
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  FileText, Download, CheckCircle2, AlertTriangle, Clock,
  BarChart3, BookOpen, Loader2, ChevronDown, ChevronRight,
  ExternalLink, TrendingUp, ShieldCheck, GraduationCap,
  Calendar, User, ArrowRight
} from "lucide-react";

const s = {
  base: "oklch(0.095 0.010 250)",
  card: "oklch(0.130 0.012 250)",
  border: "oklch(1 0 0 / 7%)",
  muted: "oklch(0.540 0.012 250)",
  text: "oklch(0.920 0.004 250)",
  accent: "#3b82f6",
  success: "#22c55e",
  warning: "#f59e0b",
  danger: "#ef4444",
  purple: "#a78bfa",
};

type ReportData = {
  quarter: string;
  year: number;
  generatedAt: string;
  generatedBy: string;
  summary: {
    totalSops: number;
    dueThisQuarter: number;
    completed: number;
    missed: number;
    upcoming: number;
    completionRate: number;
    globalTrainingCoverage: number;
  };
  categories: Array<{
    name: string;
    total: number;
    completed: number;
    missed: number;
    upcoming: number;
    trained: number;
    trainingCoverage: number;
  }>;
  completedReviews: Array<{
    sopId: number;
    title: string;
    category: string;
    reviewedBy: string;
    reviewedAt: string;
    notes: string;
  }>;
  missedReviews: Array<{
    sopId: number;
    title: string;
    category: string;
    owner: string;
    dueDate: string;
    daysPastDue: number;
  }>;
  upcomingReviews: Array<{
    sopId: number;
    title: string;
    category: string;
    owner: string;
    dueDate: string;
  }>;
  googleDocsUrl?: string;
};

function KpiCard({ label, value, icon: Icon, color, sub }: { label: string; value: string | number; icon: any; color: string; sub?: string }) {
  return (
    <div style={{
      background: s.card, border: `1px solid ${s.border}`, borderRadius: 10,
      padding: "18px 20px", minWidth: 160, flex: 1,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <Icon style={{ width: 14, height: 14, color }} />
        <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: s.muted }}>{label}</span>
      </div>
      <div style={{ fontSize: 28, fontWeight: 800, color, lineHeight: 1 }}>{value}</div>
      {sub && <div style={{ fontSize: 10, color: s.muted, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

function SectionToggle({ title, icon: Icon, count, children, defaultOpen = false }: { title: string; icon: any; count: number; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{ marginBottom: 16 }}>
      <button
        onClick={() => setOpen(!open)}
        style={{
          display: "flex", alignItems: "center", gap: 8, width: "100%",
          background: "none", border: "none", cursor: "pointer", padding: "8px 0",
        }}
      >
        {open ? <ChevronDown style={{ width: 14, height: 14, color: s.muted }} /> : <ChevronRight style={{ width: 14, height: 14, color: s.muted }} />}
        <Icon style={{ width: 14, height: 14, color: s.accent }} />
        <span style={{ fontSize: 13, fontWeight: 700, color: s.text }}>{title}</span>
        <Badge variant="outline" className="ml-2 text-xs">{count}</Badge>
      </button>
      {open && <div style={{ marginTop: 8, marginLeft: 22 }}>{children}</div>}
    </div>
  );
}

export default function QuarterlyReviewReport() {
  const { user } = useAuth();
  const currentDate = new Date();
  const currentQuarter = `Q${Math.ceil((currentDate.getMonth() + 1) / 3)}` as 'Q1' | 'Q2' | 'Q3' | 'Q4';
  const currentYear = currentDate.getFullYear();

  const [quarter, setQuarter] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4'>(currentQuarter);
  const [year, setYear] = useState(currentYear);
  const [report, setReport] = useState<ReportData | null>(null);
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);

  const generateReport = trpc.sop.generateQuarterlyReport.useMutation();

  const handleGenerate = async (exportDocs = false) => {
    if (exportDocs) setExporting(true);
    else setGenerating(true);
    try {
      const result = await generateReport.mutateAsync({
        quarter,
        year,
        exportToGoogleDocs: exportDocs,
      });
      setReport(result as unknown as ReportData);
      if (exportDocs && (result as any).googleDocsUrl) {
        window.open((result as any).googleDocsUrl, '_blank');
        toast.success('Report exported to Google Docs');
      } else if (!exportDocs) {
        toast.success('Report generated');
      }
    } catch (e: any) {
      toast.error(e.message || 'Failed to generate report');
    } finally {
      setGenerating(false);
      setExporting(false);
    }
  };

  const isAdmin = user?.role === 'admin' || user?.role === 'manager';

  return (
    <div style={{ padding: "32px 40px", maxWidth: 1100, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 28 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
            <FileText style={{ width: 20, height: 20, color: s.accent }} />
            <h1 style={{ fontSize: 22, fontWeight: 800, color: s.text, margin: 0 }}>Quarterly Review Report</h1>
          </div>
          <p style={{ fontSize: 12, color: s.muted, margin: 0 }}>
            Generate a comprehensive summary of SOP reviews completed, missed, and upcoming per quarter.
          </p>
        </div>
      </div>

      {/* Controls */}
      <div style={{
        display: "flex", alignItems: "center", gap: 12, marginBottom: 24,
        background: s.card, border: `1px solid ${s.border}`, borderRadius: 10,
        padding: "16px 20px",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Calendar style={{ width: 13, height: 13, color: s.muted }} />
          <span style={{ fontSize: 11, fontWeight: 600, color: s.muted }}>Quarter:</span>
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          {(['Q1', 'Q2', 'Q3', 'Q4'] as const).map(q => (
            <button
              key={q}
              onClick={() => setQuarter(q)}
              style={{
                padding: "5px 14px", borderRadius: 6, fontSize: 12, fontWeight: 600,
                border: `1px solid ${quarter === q ? s.accent : s.border}`,
                background: quarter === q ? `${s.accent}20` : "transparent",
                color: quarter === q ? s.accent : s.muted,
                cursor: "pointer",
              }}
            >{q}</button>
          ))}
        </div>
        <div style={{ width: 1, height: 24, background: s.border, margin: "0 8px" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 11, fontWeight: 600, color: s.muted }}>Year:</span>
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          {[2025, 2026, 2027].map(y => (
            <button
              key={y}
              onClick={() => setYear(y)}
              style={{
                padding: "5px 14px", borderRadius: 6, fontSize: 12, fontWeight: 600,
                border: `1px solid ${year === y ? s.accent : s.border}`,
                background: year === y ? `${s.accent}20` : "transparent",
                color: year === y ? s.accent : s.muted,
                cursor: "pointer",
              }}
            >{y}</button>
          ))}
        </div>
        <div style={{ flex: 1 }} />
        <Button
          onClick={() => handleGenerate(false)}
          disabled={generating || !isAdmin}
          size="sm"
          className="gap-1.5"
        >
          {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BarChart3 className="w-3.5 h-3.5" />}
          Generate Report
        </Button>
        {report && (
          <Button
            onClick={() => handleGenerate(true)}
            disabled={exporting || !isAdmin}
            size="sm"
            variant="outline"
            className="gap-1.5"
          >
            {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            Export to Google Docs
          </Button>
        )}
      </div>

      {!isAdmin && (
        <div style={{
          background: `${s.warning}15`, border: `1px solid ${s.warning}30`,
          borderRadius: 8, padding: "12px 16px", marginBottom: 20,
          fontSize: 12, color: s.warning,
        }}>
          Only managers and admins can generate quarterly review reports.
        </div>
      )}

      {/* Report Content */}
      {report && (
        <div>
          {/* Report Header */}
          <div style={{
            background: s.card, border: `1px solid ${s.border}`, borderRadius: 10,
            padding: "20px 24px", marginBottom: 20,
          }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 800, color: s.text, margin: 0 }}>
                  {report.quarter} {report.year} — SOP Review Report
                </h2>
                <p style={{ fontSize: 11, color: s.muted, margin: "4px 0 0" }}>
                  Generated {new Date(report.generatedAt).toLocaleDateString()} by {report.generatedBy}
                </p>
              </div>
              {report.googleDocsUrl && (
                <a
                  href={report.googleDocsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: s.accent, textDecoration: "none" }}
                >
                  <ExternalLink style={{ width: 12, height: 12 }} /> View in Google Docs
                </a>
              )}
            </div>
          </div>

          {/* KPI Cards */}
          <div style={{ display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap" }}>
            <KpiCard label="Total SOPs" value={report.summary.totalSops} icon={BookOpen} color={s.accent} />
            <KpiCard label="Due This Quarter" value={report.summary.dueThisQuarter} icon={Clock} color={s.purple} />
            <KpiCard label="Completed" value={report.summary.completed} icon={CheckCircle2} color={s.success} />
            <KpiCard label="Missed / Overdue" value={report.summary.missed} icon={AlertTriangle} color={report.summary.missed > 0 ? s.danger : s.success} />
            <KpiCard label="Completion Rate" value={`${report.summary.completionRate}%`} icon={TrendingUp} color={report.summary.completionRate >= 80 ? s.success : report.summary.completionRate >= 50 ? s.warning : s.danger} />
            <KpiCard label="Training Coverage" value={`${report.summary.globalTrainingCoverage}%`} icon={GraduationCap} color={report.summary.globalTrainingCoverage >= 80 ? s.success : s.warning} />
          </div>

          {/* Category Breakdown Table */}
          {report.categories.length > 0 && (
            <div style={{
              background: s.card, border: `1px solid ${s.border}`, borderRadius: 10,
              padding: "20px 24px", marginBottom: 20,
            }}>
              <h3 style={{ fontSize: 13, fontWeight: 700, color: s.text, marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
                <BarChart3 style={{ width: 14, height: 14, color: s.accent }} />
                Category Breakdown
              </h3>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                  <thead>
                    <tr style={{ borderBottom: `1px solid ${s.border}` }}>
                      {['Category', 'Total', 'Completed', 'Missed', 'Upcoming', 'Training'].map(h => (
                        <th key={h} style={{ padding: "8px 12px", textAlign: "left", fontWeight: 700, color: s.muted, fontSize: 10, textTransform: "uppercase", letterSpacing: "0.06em" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {report.categories.map((cat, i) => (
                      <tr key={i} style={{ borderBottom: `1px solid ${s.border}` }}>
                        <td style={{ padding: "10px 12px", fontWeight: 600, color: s.text }}>{cat.name}</td>
                        <td style={{ padding: "10px 12px", color: s.muted }}>{cat.total}</td>
                        <td style={{ padding: "10px 12px" }}>
                          <span style={{ color: s.success, fontWeight: 600 }}>{cat.completed}</span>
                        </td>
                        <td style={{ padding: "10px 12px" }}>
                          <span style={{ color: cat.missed > 0 ? s.danger : s.muted, fontWeight: cat.missed > 0 ? 700 : 400 }}>{cat.missed}</span>
                        </td>
                        <td style={{ padding: "10px 12px", color: s.muted }}>{cat.upcoming}</td>
                        <td style={{ padding: "10px 12px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <div style={{ width: 50, height: 5, borderRadius: 3, background: `${s.border}`, overflow: "hidden" }}>
                              <div style={{
                                width: `${cat.trainingCoverage}%`, height: "100%", borderRadius: 3,
                                background: cat.trainingCoverage >= 80 ? s.success : cat.trainingCoverage >= 50 ? s.warning : s.danger,
                              }} />
                            </div>
                            <span style={{ fontSize: 10, color: s.muted }}>{cat.trainingCoverage}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Detail Sections */}
          <div style={{
            background: s.card, border: `1px solid ${s.border}`, borderRadius: 10,
            padding: "20px 24px",
          }}>
            <SectionToggle title="Completed Reviews" icon={CheckCircle2} count={report.completedReviews.length} defaultOpen={true}>
              {report.completedReviews.length === 0 ? (
                <p style={{ fontSize: 12, color: s.muted, fontStyle: "italic" }}>No reviews completed this quarter.</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {report.completedReviews.map((r, i) => (
                    <div key={i} style={{
                      display: "flex", alignItems: "center", gap: 12, padding: "8px 12px",
                      background: `${s.success}08`, borderRadius: 6, border: `1px solid ${s.success}15`,
                    }}>
                      <CheckCircle2 style={{ width: 12, height: 12, color: s.success, flexShrink: 0 }} />
                      <div style={{ flex: 1 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: s.text }}>{r.title}</span>
                        <span style={{ fontSize: 10, color: s.muted, marginLeft: 8 }}>{r.category}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, color: s.muted }}>
                        <User style={{ width: 10, height: 10 }} /> {r.reviewedBy}
                      </div>
                      <span style={{ fontSize: 10, color: s.muted }}>{new Date(r.reviewedAt).toLocaleDateString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </SectionToggle>

            <SectionToggle title="Missed / Overdue Reviews" icon={AlertTriangle} count={report.missedReviews.length} defaultOpen={report.missedReviews.length > 0}>
              {report.missedReviews.length === 0 ? (
                <p style={{ fontSize: 12, color: s.success, fontStyle: "italic" }}>No missed reviews — all on track!</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {report.missedReviews.map((m, i) => (
                    <div key={i} style={{
                      display: "flex", alignItems: "center", gap: 12, padding: "8px 12px",
                      background: `${s.danger}08`, borderRadius: 6, border: `1px solid ${s.danger}15`,
                    }}>
                      <AlertTriangle style={{ width: 12, height: 12, color: s.danger, flexShrink: 0 }} />
                      <div style={{ flex: 1 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: s.text }}>{m.title}</span>
                        <span style={{ fontSize: 10, color: s.muted, marginLeft: 8 }}>{m.category}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: s.muted }}>
                        <User style={{ width: 10, height: 10 }} /> {m.owner}
                      </div>
                      <Badge variant="destructive" className="text-[9px] px-1.5 py-0">
                        {m.daysPastDue}d overdue
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </SectionToggle>

            <SectionToggle title="Upcoming Reviews" icon={Clock} count={report.upcomingReviews.length}>
              {report.upcomingReviews.length === 0 ? (
                <p style={{ fontSize: 12, color: s.muted, fontStyle: "italic" }}>No upcoming reviews this quarter.</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {report.upcomingReviews.map((u, i) => (
                    <div key={i} style={{
                      display: "flex", alignItems: "center", gap: 12, padding: "8px 12px",
                      background: `${s.accent}08`, borderRadius: 6, border: `1px solid ${s.accent}15`,
                    }}>
                      <Clock style={{ width: 12, height: 12, color: s.accent, flexShrink: 0 }} />
                      <div style={{ flex: 1 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: s.text }}>{u.title}</span>
                        <span style={{ fontSize: 10, color: s.muted, marginLeft: 8 }}>{u.category}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: s.muted }}>
                        <User style={{ width: 10, height: 10 }} /> {u.owner}
                      </div>
                      <span style={{ fontSize: 10, color: s.muted }}>{new Date(u.dueDate).toLocaleDateString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </SectionToggle>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!report && !generating && (
        <div style={{
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          padding: "80px 40px", background: s.card, border: `1px solid ${s.border}`, borderRadius: 10,
        }}>
          <FileText style={{ width: 40, height: 40, color: s.muted, marginBottom: 16 }} />
          <h3 style={{ fontSize: 16, fontWeight: 700, color: s.text, marginBottom: 6 }}>No Report Generated</h3>
          <p style={{ fontSize: 12, color: s.muted, textAlign: "center", maxWidth: 400 }}>
            Select a quarter and year above, then click "Generate Report" to create a comprehensive
            summary of SOP reviews for that period.
          </p>
        </div>
      )}

      {generating && (
        <div style={{
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          padding: "80px 40px", background: s.card, border: `1px solid ${s.border}`, borderRadius: 10,
        }}>
          <Loader2 style={{ width: 32, height: 32, color: s.accent, marginBottom: 16 }} className="animate-spin" />
          <p style={{ fontSize: 13, color: s.muted }}>Generating quarterly report...</p>
        </div>
      )}
    </div>
  );
}
