import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

/**
 * Hook for server-side PDF export of reports.
 * Returns mutation hooks for each report type.
 */
export function useReportExport() {
  const exportIr = trpc.reportExport.exportIr.useMutation({
    onSuccess: (data) => {
      window.open(data.url, "_blank");
      toast.success(`Downloaded: ${data.filename}`);
    },
    onError: (err) => toast.error("Export failed: " + err.message),
  });

  const exportDdrs = trpc.reportExport.exportDdrs.useMutation({
    onSuccess: (data) => {
      window.open(data.url, "_blank");
      toast.success(`Downloaded: ${data.filename}`);
    },
    onError: (err) => toast.error("Export failed: " + err.message),
  });

  const exportOrp = trpc.reportExport.exportOrp.useMutation({
    onSuccess: (data) => {
      window.open(data.url, "_blank");
      toast.success(`Downloaded: ${data.filename}`);
    },
    onError: (err) => toast.error("Export failed: " + err.message),
  });

  const exportRa = trpc.reportExport.exportRa.useMutation({
    onSuccess: (data) => {
      window.open(data.url, "_blank");
      toast.success(`Downloaded: ${data.filename}`);
    },
    onError: (err) => toast.error("Export failed: " + err.message),
  });

  const exportShiftBrief = trpc.reportExport.exportShiftBrief.useMutation({
    onSuccess: (data) => {
      window.open(data.url, "_blank");
      toast.success(`Downloaded: ${data.filename}`);
    },
    onError: (err) => toast.error("Export failed: " + err.message),
  });

  return { exportIr, exportDdrs, exportOrp, exportRa, exportShiftBrief };
}
