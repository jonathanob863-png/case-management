import { FileText, BookOpen } from "lucide-react";
import { useLocation } from "wouter";

// Map sopKey → human-readable search term used in SOP Bot
const SOP_KEY_TO_SEARCH: Record<string, string> = {
  "triveracore-user-guide": "Team Operations Portal Platform User Guide",
  "case-management": "Case Management",
  "razor-intelligence": "RAZOR Intelligence",
  "monitoring-searches": "Monitoring Searches",
  "sop-bot": "SOP BOT",
  "scorecard": "Scorecard Dashboard",
  "reports-dashboard": "Reports Dashboard",
  "automated-reports": "Automated Report Builder",
  "hours-capacity": "Hours Capacity",
  "iso-audit-tracker": "ISO Audit Tracker",
  "service-requests": "Service Request Portal",
  "analyst-workflow": "Analyst Workflow",
  "manager-approval-process": "Manager Approval Process",
  "workspace-integrations": "Workspace Integrations",
};

interface SopDownloadButtonProps {
  sopKey: string;
  label?: string;
  variant?: "button" | "icon" | "compact";
}

export default function SopDownloadButton({ sopKey, label = "View SOP", variant = "button" }: SopDownloadButtonProps) {
  const [, setLocation] = useLocation();

  const handleOpen = () => {
    const searchTerm = SOP_KEY_TO_SEARCH[sopKey] ?? sopKey;
    // Navigate to SOP Bot with the search term as a query param
    setLocation(`/sop-bot?search=${encodeURIComponent(searchTerm)}`);
  };

  if (variant === "icon") {
    return (
      <button
        onClick={handleOpen}
        title={label}
        style={{
          background: "rgba(30,144,255,0.1)",
          border: "1px solid rgba(30,144,255,0.25)",
          borderRadius: 8,
          padding: "6px 8px",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          gap: 4,
          color: "#1e90ff",
        }}
      >
        <BookOpen size={14} />
      </button>
    );
  }

  if (variant === "compact") {
    return (
      <button
        onClick={handleOpen}
        style={{
          background: "rgba(30,144,255,0.08)",
          border: "1px solid rgba(30,144,255,0.2)",
          borderRadius: 6,
          padding: "4px 10px",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          gap: 5,
          color: "#58a6ff",
          fontSize: 12,
          fontWeight: 500,
        }}
      >
        <FileText size={12} />
        {label}
      </button>
    );
  }

  return (
    <button
      onClick={handleOpen}
      style={{
        background: "rgba(30,144,255,0.1)",
        border: "1px solid rgba(30,144,255,0.3)",
        borderRadius: 8,
        padding: "8px 16px",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        gap: 6,
        color: "#1e90ff",
        fontSize: 13,
        fontWeight: 600,
      }}
    >
      <BookOpen size={14} />
      {label}
    </button>
  );
}
