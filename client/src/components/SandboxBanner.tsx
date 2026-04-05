import { useSandbox } from "@/contexts/SandboxContext";
import { FlaskConical, X } from "lucide-react";

export function SandboxBanner() {
  const { isSandbox, disableSandbox } = useSandbox();

  if (!isSandbox) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] flex items-center justify-center gap-3 px-4 py-2"
      style={{
        background: "linear-gradient(90deg, #f59e0b 0%, #d97706 50%, #f59e0b 100%)",
        color: "#1c1917",
        fontFamily: "'Plus Jakarta Sans', 'DM Sans', sans-serif",
      }}>
      <FlaskConical className="w-4 h-4 shrink-0" />
      <span className="text-xs font-bold tracking-wide uppercase">
        Sandbox Mode — Changes will not affect live data
      </span>
      <button
        onClick={disableSandbox}
        className="ml-2 p-0.5 rounded hover:bg-black/10 transition-colors"
        title="Exit sandbox mode"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function SandboxToggle() {
  const { isSandbox, toggleSandbox } = useSandbox();

  return (
    <button
      onClick={toggleSandbox}
      className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
      style={{
        background: isSandbox ? "rgba(245,158,11,0.15)" : "rgba(255,255,255,0.05)",
        color: isSandbox ? "#f59e0b" : "#94a3b8",
        border: `1px solid ${isSandbox ? "rgba(245,158,11,0.3)" : "rgba(255,255,255,0.08)"}`,
      }}
      title={isSandbox ? "Exit sandbox mode" : "Enter sandbox mode — explore safely without affecting live data"}
    >
      <FlaskConical className="w-3.5 h-3.5" />
      <span>{isSandbox ? "Sandbox ON" : "Sandbox"}</span>
      <div
        className="relative w-7 h-4 rounded-full transition-colors"
        style={{ background: isSandbox ? "#f59e0b" : "rgba(255,255,255,0.15)" }}
      >
        <div
          className="absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform"
          style={{ transform: isSandbox ? "translateX(14px)" : "translateX(2px)" }}
        />
      </div>
    </button>
  );
}
