/**
 * SSEToastListener — Global component that shows toast notifications
 * when SSE events arrive, so users on any page are aware of activity.
 *
 * Placed once in App.tsx alongside <Toaster />.
 */
import { useSSEMulti } from "@/hooks/useSSE";
import { toast } from "sonner";
import { AlertTriangle, Bell, FileText, Radio, ShieldAlert } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";

export function SSEToastListener() {
  const { isAuthenticated } = useAuth();

  useSSEMulti(
    isAuthenticated
      ? {
          "case:created": (data: any) => {
            toast.info(`New case created`, {
              description: `${data.caseRef ?? "Case"}: ${data.title ?? "Untitled"}${data.priority === "high" || data.priority === "critical" ? ` (${data.priority.toUpperCase()})` : ""}`,
              icon: <FileText className="h-4 w-4 text-blue-500" />,
              duration: 5000,
            });
          },
          "case:statusChanged": (data: any) => {
            toast.info(`Case status updated`, {
              description: `${data.caseRef ?? "Case"}: ${data.title ?? ""} → ${data.status ?? "unknown"}`,
              icon: <Radio className="h-4 w-4 text-amber-500" />,
              duration: 4000,
            });
          },
          "razor:escalation": (data: any) => {
            toast.warning(`RAZOR Escalation`, {
              description: `${data.title ?? "New escalation"}${data.severity ? ` — Severity: ${data.severity}` : ""}${data.region ? ` (${data.region})` : ""}`,
              icon: <ShieldAlert className="h-4 w-4 text-red-500" />,
              duration: 8000,
            });
          },
          "razor:created": (data: any) => {
            toast.info(`New RAZOR entry`, {
              description: data.title ?? "New intelligence item added",
              icon: <AlertTriangle className="h-4 w-4 text-orange-500" />,
              duration: 4000,
            });
          },
          "notification:created": (data: any) => {
            toast(`New notification`, {
              description: data.title ?? "You have a new notification",
              icon: <Bell className="h-4 w-4 text-blue-500" />,
              duration: 4000,
            });
          },
        }
      : {}
  );

  return null; // Render nothing — purely side-effect component
}
