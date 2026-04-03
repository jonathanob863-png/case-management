import { useState, useRef, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Download, BookOpen, Search, X, ChevronDown } from "lucide-react";
import { toast } from "sonner";

// Colours matching the ISO Audit Tracker dark theme
const S = {
  bg: "#0a0e14",
  surface: "#0d1117",
  card: "rgba(22,27,34,0.95)",
  border: "rgba(48,54,61,0.8)",
  text: "#e6edf3",
  muted: "#8b949e",
  accent: "#1e90ff",
};

function downloadSopHtml(sop: { title: string; content?: string | null; version?: string | null; owner?: string | null; category?: string | null }) {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${sop.title}</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; max-width: 860px; margin: 40px auto; padding: 0 24px; color: #1a1a2e; }
  h1 { font-size: 1.6rem; font-weight: 700; margin-bottom: 4px; }
  .meta { font-size: 0.8rem; color: #6b7280; margin-bottom: 24px; }
  .content { line-height: 1.75; font-size: 0.95rem; white-space: pre-wrap; }
  @media print { body { margin: 20px; } }
</style>
</head>
<body>
<h1>${sop.title}</h1>
<div class="meta">
  ${sop.category ? `Category: ${sop.category} &nbsp;|&nbsp; ` : ""}
  ${sop.version ? `Version: ${sop.version} &nbsp;|&nbsp; ` : ""}
  ${sop.owner ? `Owner: ${sop.owner}` : ""}
</div>
<hr />
<div class="content">${(sop.content ?? "No content available.").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</div>
</body>
</html>`;
  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${sop.title.replace(/[^a-z0-9]/gi, "_")}.html`;
  a.click();
  URL.revokeObjectURL(url);
  toast.success("Downloaded — open in browser and use Print → Save as PDF");
}

interface Props {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  style?: React.CSSProperties;
}

/**
 * Drop-in replacement for plain evidence text inputs in the ISO Audit Tracker.
 * Shows a searchable dropdown of all SOPs from the database, plus a download
 * button for the currently selected/typed document.
 */
export default function SopEvidenceSelector({ value, onChange, placeholder, style }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  const { data: sops = [] } = trpc.sop.list.useQuery({ search: search || undefined }, { staleTime: 30_000 });

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const selectedSop = sops.find(s => s.title === value);

  const handleSelect = (sop: typeof sops[0]) => {
    onChange(`${sop.title}${sop.version ? ` (${sop.version})` : ""}`);
    setOpen(false);
    setSearch("");
  };

  return (
    <div ref={ref} style={{ position: "relative", ...style }}>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        {/* Text input — still editable for free-text references */}
        <div style={{ position: "relative", flex: 1 }}>
          <input
            value={value}
            onChange={e => onChange(e.target.value)}
            onFocus={() => setOpen(true)}
            placeholder={placeholder ?? "Select SOP or type a reference…"}
            style={{
              width: "100%",
              background: "rgba(0,0,0,0.4)",
              border: `1px solid ${S.border}`,
              borderRadius: 6,
              padding: "8px 32px 8px 12px",
              color: S.text,
              fontSize: 13,
              boxSizing: "border-box",
            }}
          />
          <button
            type="button"
            onClick={() => setOpen(o => !o)}
            style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: S.muted, padding: 0, display: "flex" }}
          >
            <ChevronDown size={14} />
          </button>
        </div>
        {/* Download button — only shown when a known SOP is selected */}
        {(selectedSop || value.trim()) && (
          <button
            type="button"
            title="Download this SOP"
            onClick={() => {
              if (selectedSop) {
                downloadSopHtml(selectedSop);
              } else {
                toast.info("Type an exact SOP title to enable download, or select from the dropdown.");
              }
            }}
            style={{
              background: `${S.accent}15`,
              border: `1px solid ${S.accent}30`,
              borderRadius: 6,
              padding: "7px 10px",
              color: S.accent,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 4,
              fontSize: 12,
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            <Download size={13} /> Download
          </button>
        )}
      </div>

      {/* Dropdown */}
      {open && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            right: 0,
            zIndex: 9999,
            background: S.surface,
            border: `1px solid ${S.border}`,
            borderRadius: 8,
            boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
            maxHeight: 280,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* Search bar */}
          <div style={{ padding: "8px 10px", borderBottom: `1px solid ${S.border}`, display: "flex", alignItems: "center", gap: 6 }}>
            <Search size={13} style={{ color: S.muted, flexShrink: 0 }} />
            <input
              autoFocus
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search SOPs…"
              style={{ flex: 1, background: "none", border: "none", outline: "none", color: S.text, fontSize: 13 }}
            />
            {search && (
              <button type="button" onClick={() => setSearch("")} style={{ background: "none", border: "none", cursor: "pointer", color: S.muted, padding: 0 }}>
                <X size={12} />
              </button>
            )}
          </div>

          {/* SOP list */}
          <div style={{ overflowY: "auto", flex: 1 }}>
            {sops.length === 0 ? (
              <div style={{ padding: "16px 12px", color: S.muted, fontSize: 12, textAlign: "center" }}>No SOPs found</div>
            ) : (
              sops.map(sop => (
                <button
                  key={sop.id}
                  type="button"
                  onClick={() => handleSelect(sop)}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 10,
                    padding: "9px 12px",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    textAlign: "left",
                    borderBottom: `1px solid ${S.border}30`,
                    transition: "background 0.1s",
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = "rgba(30,144,255,0.08)")}
                  onMouseLeave={e => (e.currentTarget.style.background = "none")}
                >
                  <BookOpen size={13} style={{ color: S.accent, marginTop: 2, flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ color: S.text, fontSize: 13, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {sop.title}
                    </div>
                    <div style={{ color: S.muted, fontSize: 11, marginTop: 1, display: "flex", gap: 8 }}>
                      {sop.category && <span>{sop.category}</span>}
                      {sop.version && <span>{sop.version}</span>}
                      {(sop as any).approvalStatus === "approved" && (
                        <span style={{ color: "#4ade80" }}>✓ Approved</span>
                      )}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Footer hint */}
          <div style={{ padding: "6px 12px", borderTop: `1px solid ${S.border}`, color: S.muted, fontSize: 11 }}>
            {sops.length} SOP{sops.length !== 1 ? "s" : ""} available · You can also type a free-text reference above
          </div>
        </div>
      )}
    </div>
  );
}
