import { useState, useRef, useEffect } from "react";
import { Info } from "lucide-react";

export interface TooltipDescriptor {
  title: string;
  summary: string;
  details: string;
}

/**
 * Reusable info-bubble tooltip for workspace tab labels.
 * Hover or click the ⓘ icon to reveal a 320px wide panel with title, summary, and details.
 */
export function InfoTooltip({ descriptor }: { descriptor: TooltipDescriptor }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  const handleMouseEnter = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setOpen(true), 200);
  };

  const handleMouseLeave = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setOpen(false), 300);
  };

  return (
    <div ref={ref} className="relative inline-flex" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
      <button
        onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
        className="inline-flex items-center justify-center w-4 h-4 rounded-full transition-colors"
        style={{
          background: open ? "rgba(99,102,241,0.2)" : "rgba(255,255,255,0.08)",
          border: open ? "1px solid rgba(99,102,241,0.4)" : "1px solid rgba(255,255,255,0.1)",
        }}
        aria-label={`Info about ${descriptor.title}`}
        role="button"
        tabIndex={0}
      >
        <Info className="w-2.5 h-2.5" style={{ color: open ? "#818cf8" : "#6b7280" }} />
      </button>

      {open && (
        <div
          className="absolute z-50 left-1/2 -translate-x-1/2 mt-1 top-full"
          style={{
            width: 320,
            background: "rgba(15,15,25,0.97)",
            border: "1px solid rgba(99,102,241,0.25)",
            borderRadius: 12,
            padding: "14px 16px",
            boxShadow: "0 8px 32px rgba(0,0,0,0.5), 0 0 0 1px rgba(99,102,241,0.1)",
            backdropFilter: "blur(12px)",
          }}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          {/* Arrow */}
          <div
            style={{
              position: "absolute",
              top: -6,
              left: "50%",
              transform: "translateX(-50%) rotate(45deg)",
              width: 12,
              height: 12,
              background: "rgba(15,15,25,0.97)",
              borderTop: "1px solid rgba(99,102,241,0.25)",
              borderLeft: "1px solid rgba(99,102,241,0.25)",
            }}
          />

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div
                className="w-6 h-6 rounded-md flex items-center justify-center"
                style={{ background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.3)" }}
              >
                <Info className="w-3.5 h-3.5" style={{ color: "#818cf8" }} />
              </div>
              <span className="text-sm font-semibold text-white">{descriptor.title}</span>
            </div>

            <p className="text-xs font-medium" style={{ color: "#a5b4fc", lineHeight: 1.5 }}>
              {descriptor.summary}
            </p>

            <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: 8 }}>
              <p className="text-xs" style={{ color: "#9ca3af", lineHeight: 1.6 }}>
                {descriptor.details}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
