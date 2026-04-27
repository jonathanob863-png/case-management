/**
 * TrainingCentre.tsx
 * Unified Training Centre — replaces UnifiedTraining, TrainingPortal, Videos
 * Features:
 *  - Module browser by category
 *  - Step-by-step guided walkthrough per module
 *  - SOP and WI viewer with Word (.docx) download
 *  - Google Docs export via backend
 *  - Links to the 13-week curriculum and learning tracks
 */
import { useState, useCallback } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  GraduationCap, BookOpen, ChevronRight, ChevronLeft, Download,
  ExternalLink, CheckCircle2, Clock, BarChart2, FileText, Shield,
  Briefcase, Inbox, LayoutDashboard, Database, Network, ShieldCheck,
  AlertTriangle, Scale, LayoutGrid, TrendingUp, ArrowLeft, Play,
  Search, X, FileDown, Loader2, Award
} from "lucide-react";
import { TRAINING_MODULES, CATEGORY_CONFIG, LEVEL_CONFIG, type TrainingModule } from "@/data/trainingModules";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { saveAs } from "file-saver";
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel,
  AlignmentType, BorderStyle, TableRow, TableCell, Table,
  WidthType
} from "docx";
import { STALE_STATIC } from "../lib/queryConfig";

// ─── Icon map ────────────────────────────────────────────────────────────────
const ICON_MAP: Record<string, React.ElementType> = {
  LayoutDashboard, Briefcase, Inbox, Shield, BookOpen, GraduationCap,
  Database, Network, ShieldCheck, AlertTriangle, Scale, LayoutGrid,
  BarChart2, TrendingUp, FileText,
};

// ─── Word document generator ─────────────────────────────────────────────────
async function generateDocx(module: TrainingModule, docType: "sop" | "wi"): Promise<void> {
  const isSop = docType === "sop";
  const doc = isSop ? module.sop : module.wi;
  const title = isSop
    ? `${module.sop.docNumber} — ${module.title} Standard Operating Procedure`
    : `${module.wi.docNumber} — ${module.title} Working Instruction`;

  const children: any[] = [
    new Paragraph({
      text: title,
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
    new Paragraph({
      children: [
        new TextRun({ text: "Document Number: ", bold: true }),
        new TextRun(isSop ? module.sop.docNumber : module.wi.docNumber),
        new TextRun("    "),
        new TextRun({ text: "Version: ", bold: true }),
        new TextRun(isSop ? module.sop.version : module.wi.version),
        new TextRun("    "),
        new TextRun({ text: "Date: ", bold: true }),
        new TextRun(new Date().toLocaleDateString("en-GB")),
      ],
      spacing: { after: 300 },
    }),
    new Paragraph({
      text: "1. Purpose",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 300, after: 150 },
    }),
    new Paragraph({
      text: isSop ? module.sop.purpose : module.wi.purpose,
      spacing: { after: 200 },
    }),
  ];

  if (isSop) {
    const sop = module.sop;
    children.push(
      new Paragraph({ text: "2. Scope", heading: HeadingLevel.HEADING_1, spacing: { before: 300, after: 150 } }),
      new Paragraph({ text: sop.scope, spacing: { after: 200 } }),
      new Paragraph({ text: "3. Responsibilities", heading: HeadingLevel.HEADING_1, spacing: { before: 300, after: 150 } }),
      ...sop.responsibilities.map(r => new Paragraph({ text: `• ${r}`, spacing: { after: 100 } })),
      new Paragraph({ text: "4. Procedure", heading: HeadingLevel.HEADING_1, spacing: { before: 300, after: 150 } }),
      ...sop.sections.flatMap(s => [
        new Paragraph({ text: s.heading, heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }),
        new Paragraph({ text: s.content, spacing: { after: 150 } }),
      ]),
      new Paragraph({ text: "5. References", heading: HeadingLevel.HEADING_1, spacing: { before: 300, after: 150 } }),
      ...sop.references.map(r => new Paragraph({ text: `• ${r}`, spacing: { after: 80 } })),
    );
  } else {
    const wi = module.wi;
    children.push(
      new Paragraph({ text: "2. Step-by-Step Instructions", heading: HeadingLevel.HEADING_1, spacing: { before: 300, after: 150 } }),
      ...wi.steps.flatMap(s => [
        new Paragraph({
          children: [
            new TextRun({ text: `Step ${s.step}: ${s.action}`, bold: true }),
          ],
          spacing: { before: 200, after: 80 },
        }),
        new Paragraph({ text: s.detail, spacing: { after: 80 } }),
        ...(s.note ? [new Paragraph({
          children: [new TextRun({ text: `Note: ${s.note}`, italics: true, color: "666666" })],
          spacing: { after: 100 },
        })] : []),
      ]),
      new Paragraph({ text: "3. Common Errors and Resolutions", heading: HeadingLevel.HEADING_1, spacing: { before: 300, after: 150 } }),
      ...wi.commonErrors.flatMap(e => [
        new Paragraph({
          children: [new TextRun({ text: `Error: ${e.error}`, bold: true, color: "C0392B" })],
          spacing: { before: 150, after: 60 },
        }),
        new Paragraph({
          children: [new TextRun({ text: `Resolution: ${e.resolution}` })],
          spacing: { after: 100 },
        }),
      ]),
    );
  }

  const document = new Document({ sections: [{ children }] });
  const blob = await Packer.toBlob(document);
  const filename = `${isSop ? module.sop.docNumber : module.wi.docNumber}_${module.title.replace(/\s+/g, "_")}.docx`;
  saveAs(blob, filename);
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function ModuleCard({ module, onClick }: { module: TrainingModule; onClick: () => void }) {
  const Icon = ICON_MAP[module.icon] ?? FileText;
  const cat = CATEGORY_CONFIG[module.category];
  const lvl = LEVEL_CONFIG[module.level];
  return (
    <button
      onClick={onClick}
      style={{
        background: "var(--card)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        padding: "20px",
        textAlign: "left",
        cursor: "pointer",
        transition: "border-color 0.15s, background 0.15s",
        width: "100%",
      }}
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = cat.color; (e.currentTarget as HTMLElement).style.background = "oklch(0.150 0.012 250)"; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "oklch(1 0 0 / 7%)"; (e.currentTarget as HTMLElement).style.background = "oklch(0.130 0.012 250)"; }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
        <div style={{ width: 40, height: 40, borderRadius: 10, background: cat.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <Icon style={{ width: 18, height: 18, color: cat.color }} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4, flexWrap: "wrap" }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: "var(--foreground)" }}>{module.title}</span>
            <span style={{ fontSize: 10, fontWeight: 600, padding: "2px 7px", borderRadius: 4, background: cat.bg, color: cat.color }}>{cat.label}</span>
          </div>
          <p style={{ fontSize: 12, color: "oklch(0.560 0.012 250)", margin: "0 0 10px", lineHeight: 1.5, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {module.overview.slice(0, 120)}…
          </p>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "var(--muted-foreground)" }}>
              <Clock style={{ width: 11, height: 11 }} />{module.duration}
            </span>
            <span style={{ fontSize: 11, fontWeight: 600, color: lvl.color }}>{lvl.label}</span>
            <span style={{ fontSize: 11, color: "var(--muted-foreground)" }}>{module.walkthrough.length} steps</span>
          </div>
        </div>
        <ChevronRight style={{ width: 16, height: 16, color: "var(--muted-foreground)", flexShrink: 0, marginTop: 4 }} />
      </div>
    </button>
  );
}

type DocTab = "overview" | "walkthrough" | "sop" | "wi";

function ModuleDetail({ module, onBack, allProgress }: { module: TrainingModule; onBack: () => void; allProgress: any[] }) {
  const [tab, setTab] = useState<DocTab>("overview");
  const [step, setStep] = useState(0);
  const [downloading, setDownloading] = useState<"sop" | "wi" | null>(null);
  const [generatingCert, setGeneratingCert] = useState(false);
  const { user } = useAuth();
  const Icon = ICON_MAP[module.icon] ?? FileText;
  const cat = CATEGORY_CONFIG[module.category];
  const lvl = LEVEL_CONFIG[module.level];
  const utils = trpc.useUtils();

  // Progress tracking
  const myProgress = allProgress.find((p: any) => p.moduleId === module.id);
  const completedSteps: number[] = myProgress?.completedSteps ?? [];
  const pct = module.walkthrough.length > 0 ? Math.round((completedSteps.length / module.walkthrough.length) * 100) : 0;
  const isComplete = !!myProgress?.completedAt;

  const upsertProgress = trpc.trainingProgress.upsert.useMutation({
    onSuccess: () => utils.trainingProgress.getAll.invalidate(),
  });
  const markComplete = trpc.trainingProgress.markComplete.useMutation({
    onSuccess: () => { utils.trainingProgress.getAll.invalidate(); toast.success("Module marked as complete! 🎉"); },
  });

  const handleStepComplete = (stepIdx: number) => {
    const updated = completedSteps.includes(stepIdx)
      ? completedSteps.filter(s => s !== stepIdx)
      : [...completedSteps, stepIdx];
    upsertProgress.mutate({ moduleId: module.id, completedSteps: updated });
    // Auto-mark complete when all steps done
    if (updated.length === module.walkthrough.length && !isComplete) {
      markComplete.mutate({ moduleId: module.id });
    }
  };

  const handleDownload = useCallback(async (docType: "sop" | "wi") => {
    setDownloading(docType);
    try {
      await generateDocx(module, docType);
      toast.success(`${docType.toUpperCase()} downloaded successfully`);
      // Track download
      upsertProgress.mutate({
        moduleId: module.id,
        completedSteps,
        sopDownloaded: docType === "sop" ? true : (myProgress?.sopDownloaded ?? false),
        wiDownloaded: docType === "wi" ? true : (myProgress?.wiDownloaded ?? false),
      });
    } catch (err) {
      toast.error("Download failed — please try again");
    } finally {
      setDownloading(null);
    }
  }, [module, completedSteps, myProgress]);

  const handleDownloadCertificate = useCallback(async () => {
    if (!isComplete) return;
    setGeneratingCert(true);
    try {
      const certId = `CERT-${module.id.toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
      const completedDate = myProgress?.completedAt
        ? new Date(myProgress.completedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
        : new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
      const recipientName = user?.name ?? "Team Member";

      // Build certificate HTML
      const certHtml = `
        <div id="training-certificate" style="width:794px;height:562px;background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%);border:3px solid ${cat.color};border-radius:16px;padding:48px;box-sizing:border-box;font-family:'Segoe UI',Arial,sans-serif;position:relative;overflow:hidden;">
          <div style="position:absolute;top:0;left:0;right:0;bottom:0;background:radial-gradient(ellipse at 20% 50%,${cat.color}18 0%,transparent 60%);pointer-events:none;"></div>
          <div style="display:flex;flex-direction:column;align-items:center;text-align:center;height:100%;justify-content:space-between;position:relative;z-index:1;">
            <div>
              <div style="font-size:11px;font-weight:700;letter-spacing:0.18em;color:${cat.color};text-transform:uppercase;margin-bottom:8px;">Certificate of Completion</div>
              <div style="font-size:28px;font-weight:800;color:#f1f5f9;margin-bottom:4px;">Team Operations Portal</div>
              <div style="font-size:13px;color:#64748b;">Training & Development Programme</div>
            </div>
            <div>
              <div style="font-size:13px;color:#94a3b8;margin-bottom:8px;">This certifies that</div>
              <div style="font-size:32px;font-weight:800;color:#f1f5f9;margin-bottom:8px;border-bottom:2px solid ${cat.color};padding-bottom:8px;min-width:320px;">${recipientName}</div>
              <div style="font-size:13px;color:#94a3b8;margin-bottom:4px;">has successfully completed</div>
              <div style="font-size:20px;font-weight:700;color:${cat.color};margin-bottom:4px;">${module.title}</div>
              <div style="font-size:12px;color:#64748b;">${module.walkthrough.length} steps &nbsp;·&nbsp; ${module.duration} &nbsp;·&nbsp; ${lvl.label}</div>
            </div>
            <div style="display:flex;justify-content:space-between;width:100%;align-items:flex-end;">
              <div style="text-align:left;">
                <div style="font-size:11px;color:#475569;">Date of Completion</div>
                <div style="font-size:13px;font-weight:600;color:#94a3b8;">${completedDate}</div>
              </div>
              <div style="text-align:center;">
                <div style="width:56px;height:56px;border-radius:50%;background:${cat.color}20;border:2px solid ${cat.color};display:flex;align-items:center;justify-content:center;margin:0 auto 4px;">
                  <span style="font-size:24px;">🎓</span>
                </div>
              </div>
              <div style="text-align:right;">
                <div style="font-size:11px;color:#475569;">Certificate ID</div>
                <div style="font-size:11px;font-weight:600;color:#64748b;font-family:monospace;">${certId}</div>
              </div>
            </div>
          </div>
        </div>`;

      // Sanitise certificate HTML before injecting into DOM (XSS defence-in-depth)
      const DOMPurify = (await import('dompurify')).default;
      const sanitisedHtml = DOMPurify.sanitize(certHtml, {
        ALLOWED_TAGS: ['div', 'span'],
        ALLOWED_ATTR: ['style', 'id'],
      });
      const wrapper = document.createElement("div");
      wrapper.style.cssText = "position:fixed;top:-9999px;left:-9999px;z-index:-1;";
      wrapper.innerHTML = sanitisedHtml;
      document.body.appendChild(wrapper);

      const { default: jsPDF } = await import("jspdf");
      const { default: html2canvas } = await import("html2canvas");
      const el = wrapper.querySelector("#training-certificate") as HTMLElement;
      const canvas = await html2canvas(el, { scale: 2, useCORS: true, backgroundColor: null });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ orientation: "landscape", unit: "px", format: [794, 562] });
      pdf.addImage(imgData, "PNG", 0, 0, 794, 562);
      pdf.save(`Certificate_${module.title.replace(/\s+/g, "_")}_${recipientName.replace(/\s+/g, "_")}.pdf`);
      document.body.removeChild(wrapper);
      toast.success("Certificate downloaded!");
    } catch (err) {
      toast.error("Certificate generation failed — please try again");
    } finally {
      setGeneratingCert(false);
    }
  }, [isComplete, module, myProgress, user, cat, lvl]);

  const TABS: { id: DocTab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "walkthrough", label: "Walkthrough" },
    { id: "sop", label: "SOP" },
    { id: "wi", label: "Working Instruction" },
  ];

  const s = { base: "oklch(0.095 0.010 250)", card: "oklch(0.130 0.012 250)", border: "oklch(1 0 0 / 7%)", muted: "oklch(0.540 0.012 250)", text: "oklch(0.920 0.004 250)" };

  return (
    <div>
      {/* Back button + header */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
        <button onClick={onBack} style={{ display: "flex", alignItems: "center", gap: 6, background: s.card, border: `1px solid ${s.border}`, borderRadius: 8, padding: "7px 14px", color: s.muted, cursor: "pointer", fontSize: 13, fontFamily: "inherit" }}>
          <ArrowLeft style={{ width: 14, height: 14 }} /> Back to Modules
        </button>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 36, height: 36, borderRadius: 9, background: cat.bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon style={{ width: 17, height: 17, color: cat.color }} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: s.text }}>{module.title}</h2>
            <div style={{ display: "flex", gap: 8, marginTop: 3 }}>
              <span style={{ fontSize: 10, fontWeight: 600, padding: "2px 7px", borderRadius: 4, background: cat.bg, color: cat.color }}>{cat.label}</span>
              <span style={{ fontSize: 11, fontWeight: 600, color: lvl.color }}>{lvl.label}</span>
              <span style={{ fontSize: 11, color: s.muted, display: "flex", alignItems: "center", gap: 3 }}><Clock style={{ width: 11, height: 11 }} />{module.duration}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div style={{ display: "flex", gap: 4, marginBottom: 24, background: s.card, border: `1px solid ${s.border}`, borderRadius: 10, padding: 5, width: "fit-content" }}>
        {TABS.map(t => (
          <button key={t.id} onClick={() => { setTab(t.id); setStep(0); }} style={{ padding: "7px 16px", borderRadius: 7, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: tab === t.id ? 600 : 500, background: tab === t.id ? cat.color : "transparent", color: tab === t.id ? "white" : s.muted, transition: "all 0.15s" }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Download buttons (visible on SOP and WI tabs) */}
      {(tab === "sop" || tab === "wi") && (
        <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
          <button
            onClick={() => handleDownload(tab)}
            disabled={downloading === tab}
            style={{ display: "flex", alignItems: "center", gap: 7, background: "oklch(0.620 0.230 250)", border: "none", borderRadius: 8, padding: "9px 18px", color: "white", cursor: downloading === tab ? "not-allowed" : "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit", opacity: downloading === tab ? 0.7 : 1 }}
          >
            {downloading === tab ? <Loader2 style={{ width: 14, height: 14, animation: "spin 1s linear infinite" }} /> : <FileDown style={{ width: 14, height: 14 }} />}
            Download as Word (.docx)
          </button>
        </div>
      )}

      {/* ── Overview Tab ── */}
      {tab === "overview" && (
        <div style={{ display: "grid", gap: 20 }}>
          <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 24 }}>
            <h3 style={{ margin: "0 0 12px", fontSize: 15, fontWeight: 700, color: s.text }}>About This Module</h3>
            <p style={{ margin: 0, fontSize: 14, color: "oklch(0.720 0.012 250)", lineHeight: 1.7 }}>{module.overview}</p>
          </div>
          <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 24 }}>
            <h3 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 700, color: s.text }}>Learning Objectives</h3>
            <div style={{ display: "grid", gap: 10 }}>
              {module.objectives.map((obj, i) => (
                <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <CheckCircle2 style={{ width: 16, height: 16, color: cat.color, flexShrink: 0, marginTop: 1 }} />
                  <span style={{ fontSize: 14, color: "oklch(0.720 0.012 250)", lineHeight: 1.5 }}>{obj}</span>
                </div>
              ))}
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 20 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: s.muted, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Documents Available</div>
              <div style={{ display: "flex", gap: 8, flexDirection: "column" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <FileText style={{ width: 14, height: 14, color: cat.color }} />
                  <span style={{ fontSize: 13, color: s.text }}>{module.sop.docNumber}</span>
                  <span style={{ fontSize: 11, color: s.muted }}>SOP</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <FileText style={{ width: 14, height: 14, color: cat.color }} />
                  <span style={{ fontSize: 13, color: s.text }}>{module.wi.docNumber}</span>
                  <span style={{ fontSize: 11, color: s.muted }}>Working Instruction</span>
                </div>
              </div>
            </div>
            <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 20 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: s.muted, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Quick Stats</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontSize: 13, color: s.muted }}>Walkthrough steps</span>
                  <span style={{ fontSize: 13, fontWeight: 600, color: s.text }}>{module.walkthrough.length}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontSize: 13, color: s.muted }}>SOP sections</span>
                  <span style={{ fontSize: 13, fontWeight: 600, color: s.text }}>{module.sop.sections.length}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontSize: 13, color: s.muted }}>WI steps</span>
                  <span style={{ fontSize: 13, fontWeight: 600, color: s.text }}>{module.wi.steps.length}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontSize: 13, color: s.muted }}>Common errors covered</span>
                  <span style={{ fontSize: 13, fontWeight: 600, color: s.text }}>{module.wi.commonErrors.length}</span>
                </div>
              </div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button onClick={() => setTab("walkthrough")} style={{ display: "flex", alignItems: "center", gap: 7, background: cat.color, border: "none", borderRadius: 8, padding: "10px 20px", color: "white", cursor: "pointer", fontSize: 14, fontWeight: 600, fontFamily: "inherit" }}>
              <Play style={{ width: 14, height: 14 }} /> {isComplete ? "Review Walkthrough" : "Start Walkthrough"}
            </button>
            <button onClick={() => handleDownload("sop")} disabled={downloading === "sop"} style={{ display: "flex", alignItems: "center", gap: 7, background: s.card, border: `1px solid ${s.border}`, borderRadius: 8, padding: "10px 20px", color: s.muted, cursor: "pointer", fontSize: 14, fontWeight: 600, fontFamily: "inherit" }}>
              <FileDown style={{ width: 14, height: 14 }} /> Download SOP
            </button>
            <button onClick={() => handleDownload("wi")} disabled={downloading === "wi"} style={{ display: "flex", alignItems: "center", gap: 7, background: s.card, border: `1px solid ${s.border}`, borderRadius: 8, padding: "10px 20px", color: s.muted, cursor: "pointer", fontSize: 14, fontWeight: 600, fontFamily: "inherit" }}>
              <FileDown style={{ width: 14, height: 14 }} /> Download WI
            </button>
            {isComplete && (
              <button
                onClick={handleDownloadCertificate}
                disabled={generatingCert}
                style={{ display: "flex", alignItems: "center", gap: 7, background: "#4ade8020", border: "1px solid #4ade8040", borderRadius: 8, padding: "10px 20px", color: "#4ade80", cursor: generatingCert ? "not-allowed" : "pointer", fontSize: 14, fontWeight: 600, fontFamily: "inherit", opacity: generatingCert ? 0.7 : 1 }}
              >
                {generatingCert ? <Loader2 style={{ width: 14, height: 14, animation: "spin 1s linear infinite" }} /> : <Award style={{ width: 14, height: 14 }} />}
                {generatingCert ? "Generating..." : "Download Certificate"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Walkthrough Tab ── */}
      {tab === "walkthrough" && (
        <div>
          {/* Completion progress */}
          <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 10, padding: "12px 16px", marginBottom: 16, display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ fontSize: 12, color: s.muted }}>Your progress</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: isComplete ? "#4ade80" : cat.color }}>{isComplete ? "✓ Complete" : `${pct}%`}</span>
              </div>
              <div style={{ height: 6, borderRadius: 3, background: "oklch(1 0 0 / 8%)" }}>
                <div style={{ height: "100%", borderRadius: 3, background: isComplete ? "#4ade80" : cat.color, width: `${pct}%`, transition: "width 0.3s" }} />
              </div>
            </div>
            {!isComplete && completedSteps.length === module.walkthrough.length && (
              <button onClick={() => markComplete.mutate({ moduleId: module.id })} style={{ background: "#4ade8020", border: "1px solid #4ade8040", borderRadius: 7, padding: "6px 14px", color: "#4ade80", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>Mark Complete</button>
            )}
          </div>
          {/* Step progress dots */}
          <div style={{ display: "flex", gap: 6, marginBottom: 24 }}>
            {module.walkthrough.map((_, i) => (
              <div key={i} role="button" tabIndex={0} onClick={() => setStep(i)} style={{ flex: 1, height: 4, borderRadius: 2, background: completedSteps.includes(i) ? "#4ade80" : i === step ? cat.color : "oklch(1 0 0 / 10%)", cursor: "pointer", transition: "background 0.2s" }} />
            ))}
          </div>
          {/* Step card */}
          <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 14, padding: 28, marginBottom: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
              <div style={{ width: 36, height: 36, borderRadius: "50%", background: cat.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <span style={{ fontSize: 14, fontWeight: 800, color: cat.color }}>{module.walkthrough[step].stepNumber}</span>
              </div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: s.text }}>{module.walkthrough[step].title}</h3>
            </div>
            <p style={{ margin: "0 0 16px", fontSize: 14, color: "oklch(0.720 0.012 250)", lineHeight: 1.7 }}>{module.walkthrough[step].description}</p>
            {module.walkthrough[step].tips && module.walkthrough[step].tips!.length > 0 && (
              <div style={{ background: `${cat.color}12`, border: `1px solid ${cat.color}30`, borderRadius: 8, padding: "12px 16px" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: cat.color, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Tips</div>
                {module.walkthrough[step].tips!.map((tip, i) => (
                  <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", marginBottom: i < module.walkthrough[step].tips!.length - 1 ? 6 : 0 }}>
                    <span style={{ color: cat.color, fontSize: 12, marginTop: 1 }}>→</span>
                    <span style={{ fontSize: 13, color: "oklch(0.720 0.012 250)" }}>{tip}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          {/* Navigation */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <button onClick={() => setStep(s2 => Math.max(0, s2 - 1))} disabled={step === 0} style={{ display: "flex", alignItems: "center", gap: 6, background: s.card, border: `1px solid ${s.border}`, borderRadius: 8, padding: "9px 18px", color: step === 0 ? "oklch(0.360 0.012 250)" : s.muted, cursor: step === 0 ? "not-allowed" : "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}>
              <ChevronLeft style={{ width: 14, height: 14 }} /> Previous
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ fontSize: 13, color: s.muted }}>Step {step + 1} of {module.walkthrough.length}</span>
              <button
                onClick={() => handleStepComplete(step)}
                style={{ display: "flex", alignItems: "center", gap: 6, background: completedSteps.includes(step) ? "#4ade8020" : "oklch(1 0 0 / 5%)", border: `1px solid ${completedSteps.includes(step) ? "#4ade8040" : "oklch(1 0 0 / 12%)"}`, borderRadius: 7, padding: "6px 12px", color: completedSteps.includes(step) ? "#4ade80" : s.muted, cursor: "pointer", fontSize: 12, fontWeight: 600, fontFamily: "inherit" }}
              >
                <CheckCircle2 style={{ width: 13, height: 13 }} />
                {completedSteps.includes(step) ? "Done" : "Mark step done"}
              </button>
            </div>
            {step < module.walkthrough.length - 1 ? (
              <button onClick={() => { handleStepComplete(step); setStep(s2 => s2 + 1); }} style={{ display: "flex", alignItems: "center", gap: 6, background: cat.color, border: "none", borderRadius: 8, padding: "9px 18px", color: "white", cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}>
                Next <ChevronRight style={{ width: 14, height: 14 }} />
              </button>
            ) : (
              <button onClick={() => { handleStepComplete(step); setTab("sop"); }} style={{ display: "flex", alignItems: "center", gap: 6, background: cat.color, border: "none", borderRadius: 8, padding: "9px 18px", color: "white", cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}>
                View SOP <ChevronRight style={{ width: 14, height: 14 }} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── SOP Tab ── */}
      {tab === "sop" && (
        <div style={{ display: "grid", gap: 16 }}>
          <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 24 }}>
            <div style={{ display: "flex", gap: 16, marginBottom: 16, flexWrap: "wrap" }}>
              {[["Document Number", module.sop.docNumber], ["Version", module.sop.version], ["Date", new Date().toLocaleDateString("en-GB")]].map(([k, v]) => (
                <div key={k}>
                  <div style={{ fontSize: 10, fontWeight: 600, color: s.muted, textTransform: "uppercase", letterSpacing: "0.08em" }}>{k}</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: s.text, marginTop: 2 }}>{v}</div>
                </div>
              ))}
            </div>
            <div style={{ borderTop: `1px solid ${s.border}`, paddingTop: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: s.muted, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Purpose</div>
              <p style={{ margin: 0, fontSize: 14, color: "oklch(0.720 0.012 250)", lineHeight: 1.7 }}>{module.sop.purpose}</p>
            </div>
          </div>
          <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 24 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: s.muted, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>Scope</div>
            <p style={{ margin: 0, fontSize: 14, color: "oklch(0.720 0.012 250)", lineHeight: 1.7 }}>{module.sop.scope}</p>
          </div>
          <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 24 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: s.muted, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>Responsibilities</div>
            {module.sop.responsibilities.map((r, i) => (
              <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 8 }}>
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: cat.color, flexShrink: 0, marginTop: 5 }} />
                <span style={{ fontSize: 14, color: "oklch(0.720 0.012 250)", lineHeight: 1.6 }}>{r}</span>
              </div>
            ))}
          </div>
          {module.sop.sections.map((sec, i) => (
            <div key={i} style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 24 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: s.text, marginBottom: 10 }}>{sec.heading}</div>
              <p style={{ margin: 0, fontSize: 14, color: "oklch(0.720 0.012 250)", lineHeight: 1.7 }}>{sec.content}</p>
            </div>
          ))}
          <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 24 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: s.muted, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>References</div>
            {module.sop.references.map((r, i) => (
              <div key={i} style={{ fontSize: 13, color: cat.color, marginBottom: 4 }}>• {r}</div>
            ))}
          </div>
        </div>
      )}

      {/* ── WI Tab ── */}
      {tab === "wi" && (
        <div style={{ display: "grid", gap: 16 }}>
          <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 24 }}>
            <div style={{ display: "flex", gap: 16, marginBottom: 16, flexWrap: "wrap" }}>
              {[["Document Number", module.wi.docNumber], ["Version", module.wi.version], ["Date", new Date().toLocaleDateString("en-GB")]].map(([k, v]) => (
                <div key={k}>
                  <div style={{ fontSize: 10, fontWeight: 600, color: s.muted, textTransform: "uppercase", letterSpacing: "0.08em" }}>{k}</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: s.text, marginTop: 2 }}>{v}</div>
                </div>
              ))}
            </div>
            <div style={{ borderTop: `1px solid ${s.border}`, paddingTop: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: s.muted, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Purpose</div>
              <p style={{ margin: 0, fontSize: 14, color: "oklch(0.720 0.012 250)", lineHeight: 1.7 }}>{module.wi.purpose}</p>
            </div>
          </div>
          <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 24 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: s.muted, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 16 }}>Step-by-Step Instructions</div>
            {module.wi.steps.map((st, i) => (
              <div key={i} style={{ display: "flex", gap: 14, marginBottom: i < module.wi.steps.length - 1 ? 20 : 0 }}>
                <div style={{ width: 28, height: 28, borderRadius: "50%", background: cat.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: 12, fontWeight: 800, color: cat.color }}>{st.step}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: s.text, marginBottom: 4 }}>{st.action}</div>
                  <p style={{ margin: "0 0 4px", fontSize: 13, color: "oklch(0.720 0.012 250)", lineHeight: 1.6 }}>{st.detail}</p>
                  {st.note && <p style={{ margin: 0, fontSize: 12, color: "oklch(0.620 0.012 250)", fontStyle: "italic" }}>Note: {st.note}</p>}
                </div>
              </div>
            ))}
          </div>
          <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 24 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: s.muted, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 16 }}>Common Errors & Resolutions</div>
            {module.wi.commonErrors.map((ce, i) => (
              <div key={i} style={{ marginBottom: i < module.wi.commonErrors.length - 1 ? 16 : 0, padding: "12px 16px", background: "var(--background)", borderRadius: 8, borderLeft: "3px solid #f87171" }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#f87171", marginBottom: 4 }}>Error: {ce.error}</div>
                <div style={{ fontSize: 13, color: "oklch(0.720 0.012 250)" }}>Resolution: {ce.resolution}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function TrainingCentre() {
  const [selectedModule, setSelectedModule] = useState<TrainingModule | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [showLeaderboard, setShowLeaderboard] = useState(false);

  const { user } = useAuth();
  const isAdminOrManager = user?.role === 'admin' || user?.role === 'manager';

  // Load all progress records for the current user
  const { data: allProgress = [] } = trpc.trainingProgress.getAll.useQuery(undefined, { staleTime: STALE_STATIC });
  // Leaderboard data (admin/manager only)
  const { data: leaderboard = [] } = trpc.trainingProgress.leaderboard.useQuery(
    undefined, { staleTime: STALE_STATIC, enabled: isAdminOrManager });

  const categories = ["all", ...Object.keys(CATEGORY_CONFIG)] as const;

  const filtered = TRAINING_MODULES.filter(m => {
    const matchesSearch = searchQuery.length < 2 || m.title.toLowerCase().includes(searchQuery.toLowerCase()) || m.overview.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCat = selectedCategory === "all" || m.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  const s = { base: "oklch(0.095 0.010 250)", card: "oklch(0.130 0.012 250)", border: "oklch(1 0 0 / 7%)", muted: "oklch(0.540 0.012 250)", text: "oklch(0.920 0.004 250)" };

  return (
    <div style={{ minHeight: "100vh", background: s.base, color: s.text, fontFamily: "'Inter', -apple-system, sans-serif" }}>
      {/* Spin animation for loader */}
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "32px 28px 64px" }}>

        {/* ── Header ── */}
        {!selectedModule && (
          <div style={{ marginBottom: 32 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, background: "rgba(37,99,235,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <GraduationCap style={{ width: 20, height: 20, color: "#60a5fa" }} />
              </div>
              <div>
                <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, letterSpacing: "-0.02em", color: s.text }}>Training Centre</h1>
                <p style={{ margin: 0, fontSize: 13, color: s.muted }}>Guided walkthroughs, SOPs, and Working Instructions for every platform module</p>
              </div>
            </div>

            {/* Quick links to curriculum */}
            <div style={{ display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap" }}>
              <a href="/training/curriculum" style={{ display: "flex", alignItems: "center", gap: 7, background: s.card, border: `1px solid ${s.border}`, borderRadius: 8, padding: "8px 16px", color: s.muted, textDecoration: "none", fontSize: 13, fontWeight: 500 }}>
                <BookOpen style={{ width: 14, height: 14 }} /> 13-Week Onboarding Curriculum
              </a>
              <a href="/training/tracks" style={{ display: "flex", alignItems: "center", gap: 7, background: s.card, border: `1px solid ${s.border}`, borderRadius: 8, padding: "8px 16px", color: s.muted, textDecoration: "none", fontSize: 13, fontWeight: 500 }}>
                <BarChart2 style={{ width: 14, height: 14 }} /> Learning Tracks
              </a>
              <a href="/training/plans" style={{ display: "flex", alignItems: "center", gap: 7, background: "rgba(37,99,235,0.12)", border: "1px solid rgba(37,99,235,0.3)", borderRadius: 8, padding: "8px 16px", color: "#60a5fa", textDecoration: "none", fontSize: 13, fontWeight: 600 }}>
                <GraduationCap style={{ width: 14, height: 14 }} /> Training Plans
              </a>
              {isAdminOrManager && (
                <button onClick={() => setShowLeaderboard(v => !v)} style={{ display: "flex", alignItems: "center", gap: 7, background: showLeaderboard ? "rgba(37,99,235,0.18)" : s.card, border: `1px solid ${showLeaderboard ? "#3b82f6" : s.border}`, borderRadius: 8, padding: "8px 16px", color: showLeaderboard ? "#60a5fa" : s.muted, cursor: "pointer", fontSize: 13, fontWeight: showLeaderboard ? 700 : 500, fontFamily: "inherit" }}>
                  <TrendingUp style={{ width: 14, height: 14 }} /> Team Leaderboard
                </button>
              )}
            </div>

            {/* Search + category filter */}
            <div style={{ display: "flex", gap: 12, marginTop: 24, flexWrap: "wrap" }}>
              <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
                <Search style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", width: 14, height: 14, color: s.muted }} />
                <input
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search modules…"
                  style={{ width: "100%", background: s.card, border: `1px solid ${s.border}`, borderRadius: 8, padding: "9px 12px 9px 36px", color: s.text, fontSize: 13, fontFamily: "inherit", outline: "none", boxSizing: "border-box" }}
                />
                {searchQuery && <button onClick={() => setSearchQuery("")} style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: s.muted, padding: 0 }}><X style={{ width: 13, height: 13 }} /></button>}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {categories.map(cat => {
                  const isAll = cat === "all";
                  const cfg = isAll ? null : CATEGORY_CONFIG[cat as keyof typeof CATEGORY_CONFIG];
                  const active = selectedCategory === cat;
                  return (
                    <button key={cat} onClick={() => setSelectedCategory(cat)} style={{ padding: "7px 14px", borderRadius: 7, border: `1px solid ${active ? (cfg?.color ?? "#60a5fa") : s.border}`, cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: active ? 700 : 500, background: active ? (cfg ? cfg.bg : "rgba(37,99,235,0.12)") : "transparent", color: active ? (cfg?.color ?? "#60a5fa") : s.muted, transition: "all 0.15s" }}>
                      {isAll ? "All" : cfg!.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stats row */}
            <div style={{ display: "flex", gap: 20, marginTop: 16 }}>
              <span style={{ fontSize: 12, color: s.muted }}>{filtered.length} module{filtered.length !== 1 ? "s" : ""}</span>
              <span style={{ fontSize: 12, color: s.muted }}>{TRAINING_MODULES.length * 2} documents (SOP + WI)</span>
              <span style={{ fontSize: 12, color: s.muted }}>All downloadable as Word</span>
            </div>
          </div>
        )}

        {/* ── Leaderboard panel ── */}
        {showLeaderboard && !selectedModule && (
          <div style={{ marginBottom: 32 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <TrendingUp style={{ width: 18, height: 18, color: "#60a5fa" }} />
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: s.text }}>Team Training Leaderboard</h2>
              </div>
              <span style={{ fontSize: 12, color: s.muted }}>{TRAINING_MODULES.length} total modules</span>
            </div>
            <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, overflow: "hidden" }}>
              {/* Header row */}
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr", padding: "10px 16px", borderBottom: `1px solid ${s.border}`, fontSize: 11, fontWeight: 700, color: s.muted, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                <span>Team Member</span>
                <span style={{ textAlign: "center" }}>Role</span>
                <span style={{ textAlign: "center" }}>Completed</span>
                <span style={{ textAlign: "center" }}>Started</span>
                <span style={{ textAlign: "right" }}>Last Active</span>
              </div>
              {leaderboard.length === 0 && (
                <div style={{ padding: "32px 16px", textAlign: "center", color: s.muted, fontSize: 13 }}>No training data yet. Progress will appear here as team members complete modules.</div>
              )}
              {leaderboard.map((row, i) => {
                const pct = TRAINING_MODULES.length > 0 ? Math.round((Number(row.modulesCompleted) / TRAINING_MODULES.length) * 100) : 0;
                const barColor = pct >= 80 ? "#4ade80" : pct >= 40 ? "#60a5fa" : "#f59e0b";
                return (
                  <div key={row.userId} style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr", padding: "12px 16px", borderBottom: i < leaderboard.length - 1 ? `1px solid ${s.border}` : "none", alignItems: "center" }}>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: s.text }}>{row.name || row.email || row.userId}</div>
                      {row.email && row.name && <div style={{ fontSize: 11, color: s.muted }}>{row.email}</div>}
                      {/* Progress bar */}
                      <div style={{ marginTop: 4, height: 4, background: "rgba(255,255,255,0.06)", borderRadius: 99, overflow: "hidden", width: "80%" }}>
                        <div style={{ height: "100%", width: `${pct}%`, background: barColor, borderRadius: 99, transition: "width 0.4s" }} />
                      </div>
                    </div>
                    <div style={{ textAlign: "center" }}>
                      <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 99, background: "rgba(255,255,255,0.06)", color: s.muted, textTransform: "capitalize" }}>{row.role}</span>
                    </div>
                    <div style={{ textAlign: "center", fontSize: 13, fontWeight: 700, color: barColor }}>{Number(row.modulesCompleted)}/{TRAINING_MODULES.length}</div>
                    <div style={{ textAlign: "center", fontSize: 13, color: s.muted }}>{Number(row.modulesStarted)}</div>
                    <div style={{ textAlign: "right", fontSize: 11, color: s.muted }}>{row.lastActivity ? new Date(row.lastActivity).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—"}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Module detail or list ── */}
        {selectedModule ? (
          <ModuleDetail module={selectedModule} onBack={() => setSelectedModule(null)} allProgress={allProgress} />
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 14 }}>
            {filtered.map(m => (
              <ModuleCard key={m.id} module={m} onClick={() => setSelectedModule(m)} />
            ))}
            {filtered.length === 0 && (
              <div style={{ gridColumn: "1/-1", textAlign: "center", padding: "60px 0", color: s.muted }}>
                <GraduationCap style={{ width: 40, height: 40, margin: "0 auto 12px", opacity: 0.3 }} />
                <p style={{ margin: 0, fontSize: 14 }}>No modules match your search</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
