import { useState, useCallback, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Upload, Brain, BarChart3, Import, ChevronRight, ChevronLeft,
  CheckCircle2, FileText, Sparkles, AlertTriangle, Globe, Radio,
  X, RefreshCw, ArrowRight
} from "lucide-react";

/* ── Wizard Step Types ─────────────────────────────────────────────── */
type ParsedFeed = { name: string; url: string; category?: string };
type CategorisedFeed = ParsedFeed & { monitorId: string; region: string; confidence: string; selected: boolean };

const MONITORS = [
  { id: "elections", label: "Elections & Politics", color: "#1e90ff" },
  { id: "worldleaders", label: "World Leaders", color: "#9c5fff" },
  { id: "protest", label: "Protests & Unrest", color: "#ff4757" },
  { id: "cyber", label: "Cyber Threats", color: "#2ed573" },
  { id: "naval", label: "Naval & Maritime", color: "#1e90ff" },
  { id: "idc", label: "IDC / Intelligence", color: "#ffa502" },
  { id: "insider", label: "Insider Threats", color: "#ff6348" },
];

const REGIONS = ["GLOBAL", "AMER", "EMEA", "APAC", "LATAM"];

const STEPS = [
  { id: 1, title: "Upload OPML", icon: Upload, desc: "Drag & drop or paste your OPML file" },
  { id: 2, title: "AI Categorise", icon: Brain, desc: "AI assigns monitors and regions" },
  { id: 3, title: "Review & Adjust", icon: BarChart3, desc: "Review assignments and fix gaps" },
  { id: 4, title: "Import", icon: Import, desc: "Import selected feeds into RAZOR" },
];

/* ── Step Progress Bar ─────────────────────────────────────────────── */
function StepBar({ current }: { current: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 0, marginBottom: 32 }}>
      {STEPS.map((step, i) => {
        const done = current > step.id;
        const active = current === step.id;
        const Icon = step.icon;
        return (
          <div key={step.id} style={{ display: "flex", alignItems: "center", flex: 1 }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1 }}>
              <div style={{
                width: 44, height: 44, borderRadius: "50%",
                background: done ? "#2ed573" : active ? "rgba(30,144,255,0.15)" : "rgba(255,255,255,0.05)",
                border: `2px solid ${done ? "#2ed573" : active ? "#1e90ff" : "rgba(255,255,255,0.1)"}`,
                display: "flex", alignItems: "center", justifyContent: "center",
                transition: "all 0.3s",
              }}>
                {done ? <CheckCircle2 size={20} color="#fff" /> : <Icon size={18} color={active ? "#1e90ff" : "#888"} />}
              </div>
              <span style={{ fontSize: 11, marginTop: 6, color: active ? "#fff" : "#888", fontWeight: active ? 700 : 400 }}>
                {step.title}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div style={{
                height: 2, flex: 1, minWidth: 40,
                background: done ? "#2ed573" : "rgba(255,255,255,0.1)",
                marginBottom: 20,
              }} />
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ── Step 1: Upload ────────────────────────────────────────────────── */
function UploadStep({ onParsed }: { onParsed: (feeds: ParsedFeed[]) => void }) {
  const [dragging, setDragging] = useState(false);
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const parseOpml = useCallback((text: string) => {
    setError("");
    const feeds: ParsedFeed[] = [];
    const regex = /xmlUrl\s*=\s*"([^"]+)"/gi;
    const titleRegex = /(?:text|title)\s*=\s*"([^"]+)"/gi;
    const outlines = text.match(/<outline[^>]+xmlUrl[^>]*>/gi) || [];

    outlines.forEach(outline => {
      const urlMatch = /xmlUrl\s*=\s*"([^"]+)"/i.exec(outline);
      const titleMatch = /(?:text|title)\s*=\s*"([^"]+)"/i.exec(outline);
      const catMatch = /category\s*=\s*"([^"]+)"/i.exec(outline);
      if (urlMatch?.[1]) {
        feeds.push({
          name: titleMatch?.[1] || urlMatch[1],
          url: urlMatch[1],
          category: catMatch?.[1],
        });
      }
    });

    if (feeds.length === 0) {
      setError("No valid RSS feeds found in the OPML file. Ensure it contains <outline> elements with xmlUrl attributes.");
      return;
    }
    onParsed(feeds);
  }, [onParsed]);

  const handleFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => parseOpml(e.target?.result as string);
    reader.readAsText(file);
  }, [parseOpml]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  return (
    <div>
      {!pasteMode ? (
        <>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileRef.current?.click()}
            style={{
              border: `2px dashed ${dragging ? "#1e90ff" : "rgba(255,255,255,0.15)"}`,
              borderRadius: 12, padding: 48, textAlign: "center", cursor: "pointer",
              background: dragging ? "rgba(30,144,255,0.05)" : "rgba(255,255,255,0.02)",
              transition: "all 0.2s",
            }}
          >
            <Upload size={40} color={dragging ? "#1e90ff" : "#666"} style={{ margin: "0 auto 16px" }} />
            <p style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>
              Drop your OPML file here
            </p>
            <p style={{ fontSize: 13, color: "#888" }}>
              or click to browse — supports .opml and .xml files
            </p>
            <input
              ref={fileRef}
              type="file"
              accept=".opml,.xml"
              style={{ display: "none" }}
              onChange={(e) => { if (e.target.files?.[0]) handleFile(e.target.files[0]); }}
            />
          </div>
          <div style={{ textAlign: "center", marginTop: 16 }}>
            <Button variant="ghost" size="sm" onClick={() => setPasteMode(true)}>
              <FileText size={14} style={{ marginRight: 6 }} /> Or paste OPML text directly
            </Button>
          </div>
        </>
      ) : (
        <div>
          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="Paste your OPML/XML content here..."
            style={{
              width: "100%", minHeight: 200, padding: 16, borderRadius: 8,
              background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.1)",
              color: "#fff", fontFamily: "monospace", fontSize: 12, resize: "vertical",
            }}
          />
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <Button onClick={() => parseOpml(pasteText)} disabled={!pasteText.trim()}>
              Parse OPML
            </Button>
            <Button variant="ghost" onClick={() => { setPasteMode(false); setPasteText(""); }}>
              Back to file upload
            </Button>
          </div>
        </div>
      )}
      {error && (
        <div style={{ marginTop: 16, padding: 12, borderRadius: 8, background: "rgba(255,71,87,0.1)", border: "1px solid rgba(255,71,87,0.2)" }}>
          <AlertTriangle size={14} color="#ff4757" style={{ display: "inline", marginRight: 6 }} />
          <span style={{ color: "#ff4757", fontSize: 13 }}>{error}</span>
        </div>
      )}
    </div>
  );
}

/* ── Step 2: AI Categorise ─────────────────────────────────────────── */
function CategoriseStep({ feeds, onCategorised }: { feeds: ParsedFeed[]; onCategorised: (feeds: CategorisedFeed[]) => void }) {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const categorise = trpc.rssFeeds.autoCategorise.useMutation();

  const runCategorisation = async () => {
    setRunning(true);
    setProgress(10);

    try {
      // Process in batches of 15
      const batchSize = 15;
      const allResults: CategorisedFeed[] = [];

      for (let i = 0; i < feeds.length; i += batchSize) {
        const batch = feeds.slice(i, i + batchSize);
        setProgress(10 + Math.round((i / feeds.length) * 80));

        const result = await categorise.mutateAsync({
          feeds: batch.map(f => ({ name: f.name, url: f.url, category: f.category })),
        });

        result.results.forEach((r: any, idx: number) => {
          allResults.push({
            ...batch[idx],
            monitorId: r.monitorId,
            region: r.region,
            confidence: r.confidence,
            selected: true,
          });
        });
      }

      setProgress(100);
      setTimeout(() => onCategorised(allResults), 500);
    } catch (e: any) {
      console.error("Categorisation error:", e);
      // Fallback: assign defaults
      onCategorised(feeds.map(f => ({
        ...f,
        monitorId: "idc",
        region: "GLOBAL",
        confidence: "low",
        selected: true,
      })));
    }
  };

  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ marginBottom: 24 }}>
        <Badge variant="outline" style={{ fontSize: 14, padding: "6px 16px" }}>
          {feeds.length} feeds ready for categorisation
        </Badge>
      </div>

      {!running ? (
        <div>
          <p style={{ color: "#aaa", marginBottom: 24, fontSize: 14 }}>
            AI will analyse each feed title and URL to determine the best RAZOR monitor and region assignment.
            High-confidence matches are auto-assigned; low-confidence feeds are flagged for manual review.
          </p>
          <Button size="lg" onClick={runCategorisation}>
            <Sparkles size={18} style={{ marginRight: 8 }} />
            Run AI Categorisation
          </Button>
        </div>
      ) : (
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, marginBottom: 16 }}>
            <Brain size={24} color="#1e90ff" style={{ animation: "pulse 1.5s infinite" }} />
            <span style={{ fontSize: 16, fontWeight: 600 }}>Analysing feeds...</span>
          </div>
          <div style={{
            width: "100%", height: 8, borderRadius: 4,
            background: "rgba(255,255,255,0.05)", overflow: "hidden",
          }}>
            <div style={{
              width: `${progress}%`, height: "100%", borderRadius: 4,
              background: "linear-gradient(90deg, #1e90ff, #2ed573)",
              transition: "width 0.5s ease",
            }} />
          </div>
          <p style={{ fontSize: 12, color: "#888", marginTop: 8 }}>{progress}% complete</p>
        </div>
      )}
    </div>
  );
}

/* ── Step 3: Review & Adjust ───────────────────────────────────────── */
function ReviewStep({ feeds, onUpdate }: { feeds: CategorisedFeed[]; onUpdate: (feeds: CategorisedFeed[]) => void }) {
  const highConf = feeds.filter(f => f.confidence === "high");
  const medConf = feeds.filter(f => f.confidence === "medium");
  const lowConf = feeds.filter(f => f.confidence === "low");
  const selected = feeds.filter(f => f.selected);

  const toggleSelect = (idx: number) => {
    const updated = [...feeds];
    updated[idx].selected = !updated[idx].selected;
    onUpdate(updated);
  };

  const updateMonitor = (idx: number, monitorId: string) => {
    const updated = [...feeds];
    updated[idx].monitorId = monitorId;
    onUpdate(updated);
  };

  const updateRegion = (idx: number, region: string) => {
    const updated = [...feeds];
    updated[idx].region = region;
    onUpdate(updated);
  };

  const selectAll = () => onUpdate(feeds.map(f => ({ ...f, selected: true })));
  const deselectAll = () => onUpdate(feeds.map(f => ({ ...f, selected: false })));

  return (
    <div>
      {/* Summary bar */}
      <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
        <Badge style={{ background: "rgba(46,213,115,0.15)", color: "#2ed573" }}>
          {highConf.length} high confidence
        </Badge>
        <Badge style={{ background: "rgba(255,165,2,0.15)", color: "#ffa502" }}>
          {medConf.length} medium
        </Badge>
        <Badge style={{ background: "rgba(255,71,87,0.15)", color: "#ff4757" }}>
          {lowConf.length} low — review needed
        </Badge>
        <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
          <Button variant="ghost" size="sm" onClick={selectAll}>Select All</Button>
          <Button variant="ghost" size="sm" onClick={deselectAll}>Deselect All</Button>
        </div>
      </div>
      <p style={{ fontSize: 12, color: "#888", marginBottom: 12 }}>
        {selected.length} / {feeds.length} feeds selected for import
      </p>

      {/* Feed list */}
      <div style={{ maxHeight: 400, overflowY: "auto", borderRadius: 8, border: "1px solid rgba(255,255,255,0.08)" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ background: "rgba(255,255,255,0.03)", position: "sticky", top: 0 }}>
              <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 600 }}></th>
              <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 600 }}>Feed</th>
              <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 600 }}>Monitor</th>
              <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 600 }}>Region</th>
              <th style={{ padding: "10px 12px", textAlign: "center", fontWeight: 600 }}>Confidence</th>
            </tr>
          </thead>
          <tbody>
            {feeds.map((feed, idx) => (
              <tr key={idx} style={{
                borderBottom: "1px solid rgba(255,255,255,0.04)",
                opacity: feed.selected ? 1 : 0.4,
              }}>
                <td style={{ padding: "8px 12px" }}>
                  <input
                    type="checkbox"
                    checked={feed.selected}
                    onChange={() => toggleSelect(idx)}
                    style={{ cursor: "pointer" }}
                  />
                </td>
                <td style={{ padding: "8px 12px", maxWidth: 250, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  <div style={{ fontWeight: 500 }}>{feed.name}</div>
                  <div style={{ fontSize: 11, color: "#666", overflow: "hidden", textOverflow: "ellipsis" }}>{feed.url}</div>
                </td>
                <td style={{ padding: "8px 12px" }}>
                  <select
                    value={feed.monitorId}
                    onChange={(e) => updateMonitor(idx, e.target.value)}
                    style={{
                      background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: 4, padding: "4px 8px", color: "#fff", fontSize: 12,
                    }}
                  >
                    {MONITORS.map(m => (
                      <option key={m.id} value={m.id}>{m.label}</option>
                    ))}
                  </select>
                </td>
                <td style={{ padding: "8px 12px" }}>
                  <select
                    value={feed.region}
                    onChange={(e) => updateRegion(idx, e.target.value)}
                    style={{
                      background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: 4, padding: "4px 8px", color: "#fff", fontSize: 12,
                    }}
                  >
                    {REGIONS.map(r => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </td>
                <td style={{ padding: "8px 12px", textAlign: "center" }}>
                  <Badge style={{
                    background: feed.confidence === "high" ? "rgba(46,213,115,0.15)" :
                      feed.confidence === "medium" ? "rgba(255,165,2,0.15)" : "rgba(255,71,87,0.15)",
                    color: feed.confidence === "high" ? "#2ed573" :
                      feed.confidence === "medium" ? "#ffa502" : "#ff4757",
                    fontSize: 10,
                  }}>
                    {feed.confidence}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── Step 4: Import ────────────────────────────────────────────────── */
function ImportStep({ feeds }: { feeds: CategorisedFeed[] }) {
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ imported: number; skipped: number; errors: number } | null>(null);
  const importMutation = trpc.rssFeeds.importOpml.useMutation();
  const { toast } = useToast();

  const selected = feeds.filter(f => f.selected);

  const runImport = async () => {
    setImporting(true);
    let imported = 0, skipped = 0, errors = 0;

    // Import in batches of 20
    for (let i = 0; i < selected.length; i += 20) {
      const batch = selected.slice(i, i + 20);
      try {
        const res = await importMutation.mutateAsync({
          feeds: batch.map(f => ({
            name: f.name,
            url: f.url,
            monitorId: f.monitorId,
            region: f.region,
          })),
        });
        imported += res.imported;
        skipped += res.skipped;
      } catch {
        errors += batch.length;
      }
    }

    setResult({ imported, skipped, errors });
    setImporting(false);
    toast({
      title: "Import Complete",
      description: `${imported} feeds imported, ${skipped} duplicates skipped${errors > 0 ? `, ${errors} errors` : ""}`,
    });
  };

  if (result) {
    return (
      <div style={{ textAlign: "center", padding: 32 }}>
        <CheckCircle2 size={56} color="#2ed573" style={{ margin: "0 auto 20px" }} />
        <h3 style={{ fontSize: 22, fontWeight: 700, marginBottom: 16 }}>Import Complete</h3>
        <div style={{ display: "flex", gap: 24, justifyContent: "center", marginBottom: 24 }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 28, fontWeight: 800, color: "#2ed573" }}>{result.imported}</div>
            <div style={{ fontSize: 12, color: "#888" }}>Imported</div>
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 28, fontWeight: 800, color: "#ffa502" }}>{result.skipped}</div>
            <div style={{ fontSize: 12, color: "#888" }}>Duplicates Skipped</div>
          </div>
          {result.errors > 0 && (
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 28, fontWeight: 800, color: "#ff4757" }}>{result.errors}</div>
              <div style={{ fontSize: 12, color: "#888" }}>Errors</div>
            </div>
          )}
        </div>
        <p style={{ color: "#aaa", fontSize: 13 }}>
          New feeds will appear in RAZOR monitors and start ingesting on the next polling cycle (every 15 minutes).
          Check the Feed Health Monitor to track their status.
        </p>
      </div>
    );
  }

  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 48, fontWeight: 800, color: "#1e90ff" }}>{selected.length}</div>
        <div style={{ fontSize: 14, color: "#888" }}>feeds ready to import</div>
      </div>

      <div style={{ display: "flex", gap: 16, justifyContent: "center", flexWrap: "wrap", marginBottom: 24 }}>
        {MONITORS.map(m => {
          const count = selected.filter(f => f.monitorId === m.id).length;
          if (count === 0) return null;
          return (
            <div key={m.id} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Radio size={12} color={m.color} />
              <span style={{ fontSize: 12 }}>{m.label}: {count}</span>
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap", marginBottom: 24 }}>
        {REGIONS.map(r => {
          const count = selected.filter(f => f.region === r).length;
          if (count === 0) return null;
          return (
            <Badge key={r} variant="outline" style={{ fontSize: 11 }}>
              <Globe size={10} style={{ marginRight: 4 }} /> {r}: {count}
            </Badge>
          );
        })}
      </div>

      <Button size="lg" onClick={runImport} disabled={importing || selected.length === 0}>
        {importing ? (
          <><RefreshCw size={16} className="animate-spin" style={{ marginRight: 8 }} /> Importing...</>
        ) : (
          <><Import size={16} style={{ marginRight: 8 }} /> Import {selected.length} Feeds into RAZOR</>
        )}
      </Button>
    </div>
  );
}

/* ── Main Wizard ───────────────────────────────────────────────────── */
export default function FeedOnboardingWizard() {
  const [step, setStep] = useState(1);
  const [parsedFeeds, setParsedFeeds] = useState<ParsedFeed[]>([]);
  const [categorisedFeeds, setCategorisedFeeds] = useState<CategorisedFeed[]>([]);

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: "32px 24px" }}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 8 }}>Feed Onboarding Wizard</h1>
        <p style={{ color: "#888", fontSize: 14 }}>
          Guided flow to bulk-import RSS feeds into RAZOR with AI-powered categorisation and gap analysis.
        </p>
      </div>

      <StepBar current={step} />

      <div style={{
        background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)",
        borderRadius: 12, padding: 32, minHeight: 300,
      }}>
        {step === 1 && (
          <UploadStep onParsed={(feeds) => { setParsedFeeds(feeds); setStep(2); }} />
        )}
        {step === 2 && (
          <CategoriseStep
            feeds={parsedFeeds}
            onCategorised={(feeds) => { setCategorisedFeeds(feeds); setStep(3); }}
          />
        )}
        {step === 3 && (
          <ReviewStep
            feeds={categorisedFeeds}
            onUpdate={setCategorisedFeeds}
          />
        )}
        {step === 4 && (
          <ImportStep feeds={categorisedFeeds} />
        )}
      </div>

      {/* Navigation */}
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 20 }}>
        <Button
          variant="ghost"
          disabled={step === 1}
          onClick={() => setStep(s => Math.max(1, s - 1))}
        >
          <ChevronLeft size={16} style={{ marginRight: 4 }} /> Back
        </Button>

        {step === 3 && (
          <Button onClick={() => setStep(4)}>
            Continue to Import <ArrowRight size={16} style={{ marginLeft: 4 }} />
          </Button>
        )}
      </div>
    </div>
  );
}
