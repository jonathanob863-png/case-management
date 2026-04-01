import { trpc } from "@/lib/trpc";
import { Download, FileText, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface SopDownloadButtonProps {
  sopKey: string;
  label?: string;
  variant?: "button" | "icon" | "compact";
}

export default function SopDownloadButton({ sopKey, label = "Download SOP", variant = "button" }: SopDownloadButtonProps) {
  const [loading, setLoading] = useState(false);
  const utils = trpc.useUtils();

  const handleDownload = async () => {
    setLoading(true);
    try {
      const data = await utils.sopDownload.getContent.fetch({ key: sopKey });
      // Create a blob and trigger download
      const blob = new Blob([data.content], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = data.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Downloaded: ${data.title}`);
    } catch (e) {
      toast.error("Failed to download SOP document");
    } finally {
      setLoading(false);
    }
  };

  if (variant === "icon") {
    return (
      <button
        onClick={handleDownload}
        disabled={loading}
        title={label}
        style={{
          background: "rgba(30,144,255,0.1)",
          border: "1px solid rgba(30,144,255,0.25)",
          borderRadius: 8,
          padding: "6px 8px",
          cursor: loading ? "not-allowed" : "pointer",
          opacity: loading ? 0.6 : 1,
          display: "flex",
          alignItems: "center",
          gap: 4,
          color: "#1e90ff",
        }}
      >
        {loading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
      </button>
    );
  }

  if (variant === "compact") {
    return (
      <button
        onClick={handleDownload}
        disabled={loading}
        style={{
          background: "rgba(30,144,255,0.08)",
          border: "1px solid rgba(30,144,255,0.2)",
          borderRadius: 6,
          padding: "4px 10px",
          cursor: loading ? "not-allowed" : "pointer",
          opacity: loading ? 0.6 : 1,
          display: "flex",
          alignItems: "center",
          gap: 5,
          color: "#58a6ff",
          fontSize: 12,
          fontWeight: 500,
        }}
      >
        {loading ? <Loader2 size={12} className="animate-spin" /> : <FileText size={12} />}
        {label}
      </button>
    );
  }

  return (
    <button
      onClick={handleDownload}
      disabled={loading}
      style={{
        background: "rgba(30,144,255,0.1)",
        border: "1px solid rgba(30,144,255,0.3)",
        borderRadius: 8,
        padding: "8px 16px",
        cursor: loading ? "not-allowed" : "pointer",
        opacity: loading ? 0.6 : 1,
        display: "flex",
        alignItems: "center",
        gap: 6,
        color: "#1e90ff",
        fontSize: 13,
        fontWeight: 600,
      }}
    >
      {loading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
      {label}
    </button>
  );
}
