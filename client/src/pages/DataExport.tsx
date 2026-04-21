/**
 * DataExport.tsx — Admin Data Export & Backup Centre
 *
 * Provides per-module CSV/JSON export and full database backup.
 * Admin-only — analysts see a permission gate.
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Download, Database, FileText, Shield, Loader2,
  HardDrive, Archive, AlertTriangle, CheckCircle2,
  FileJson, FileSpreadsheet
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

function downloadBlob(data: string, filename: string, mimeType: string) {
  const blob = new Blob([data], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function DataExport() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const { data: modules = [] } = trpc.dataExport.listModules.useQuery(undefined, { staleTime: STALE_STANDARD, enabled: isAdmin });
  const { data: stats = [] } = trpc.dataExport.stats.useQuery(undefined, { staleTime: STALE_STANDARD, enabled: isAdmin });

  const exportMut = trpc.dataExport.exportModule.useMutation();
  const backupMut = trpc.dataExport.fullBackup.useMutation();

  const [exporting, setExporting] = useState<string | null>(null);
  const [backingUp, setBackingUp] = useState(false);

  const handleExport = async (moduleKey: string, format: "csv" | "json") => {
    setExporting(moduleKey);
    try {
      const result = await exportMut.mutateAsync({ moduleKey, format });
      downloadBlob(result.data, result.filename, result.mimeType);
      toast.success(`Exported ${result.rowCount.toLocaleString()} rows as ${format.toUpperCase()}`);
    } catch (err: any) {
      toast.error(err.message ?? "Export failed");
    } finally {
      setExporting(null);
    }
  };

  const handleFullBackup = async () => {
    setBackingUp(true);
    try {
      const result = await backupMut.mutateAsync();
      downloadBlob(result.data, result.filename, "application/json");
      toast.success(`Full backup: ${result.tableCount} tables, ${result.totalRows.toLocaleString()} rows`);
      if (result.errors.length > 0) {
        toast.warning(`${result.errors.length} table(s) could not be exported: ${result.errors.join(", ")}`);
      }
    } catch (err: any) {
      toast.error(err.message ?? "Backup failed");
    } finally {
      setBackingUp(false);
    }
  };

  const getRowCount = (key: string) => {
    const s = stats.find(s => s.key === key);
    return s?.rowCount ?? 0;
  };

  // Group modules by category
  const grouped = modules.reduce<Record<string, typeof modules>>((acc, mod) => {
    (acc[mod.category] ??= []).push(mod);
    return acc;
  }, {});

  if (!isAdmin) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center space-y-3">
            <Shield className="h-12 w-12 mx-auto text-muted-foreground/40" />
            <h2 className="text-xl font-semibold">Admin Access Required</h2>
            <p className="text-muted-foreground text-sm max-w-sm">
              Data export and backup features are restricted to administrators.
            </p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="p-4 md:p-6 max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Database className="h-6 w-6" /> Data Export & Backup
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Export module data as CSV/JSON or create a full database backup.
            </p>
          </div>
          <Button
            onClick={handleFullBackup}
            disabled={backingUp}
            className="shrink-0"
            variant="default"
          >
            {backingUp ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <HardDrive className="h-4 w-4 mr-2" />}
            {backingUp ? "Creating Backup…" : "Full Database Backup"}
          </Button>
        </div>

        {/* Stats Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="border rounded-lg p-3 text-center">
            <div className="text-2xl font-bold">{modules.length}</div>
            <div className="text-xs text-muted-foreground">Export Modules</div>
          </div>
          <div className="border rounded-lg p-3 text-center">
            <div className="text-2xl font-bold">{stats.reduce((sum, s) => sum + Math.max(0, s.rowCount), 0).toLocaleString()}</div>
            <div className="text-xs text-muted-foreground">Total Records</div>
          </div>
          <div className="border rounded-lg p-3 text-center">
            <div className="text-2xl font-bold">{Object.keys(grouped).length}</div>
            <div className="text-xs text-muted-foreground">Categories</div>
          </div>
          <div className="border rounded-lg p-3 text-center">
            <div className="text-2xl font-bold flex items-center justify-center gap-1">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              {stats.filter(s => s.rowCount >= 0).length}
            </div>
            <div className="text-xs text-muted-foreground">Tables Available</div>
          </div>
        </div>

        {/* Module Groups */}
        {Object.entries(grouped).map(([category, mods]) => (
          <div key={category} className="mb-6">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
              <Archive className="h-4 w-4" />
              {category}
            </h2>
            <div className="space-y-2">
              {mods.map(mod => {
                const rowCount = getRowCount(mod.key);
                const isExporting = exporting === mod.key;
                return (
                  <div
                    key={mod.key}
                    className="border rounded-lg p-3 flex flex-col sm:flex-row sm:items-center gap-2"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                        <span className="font-medium text-sm">{mod.label}</span>
                        <Badge variant="secondary" className="text-xs">
                          {rowCount >= 0 ? `${rowCount.toLocaleString()} rows` : "unavailable"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 ml-6">{mod.description}</p>
                    </div>
                    <div className="flex gap-2 shrink-0 ml-6 sm:ml-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleExport(mod.key, "csv")}
                        disabled={isExporting || rowCount <= 0}
                        aria-label={`Export ${mod.label} as CSV`}
                      >
                        {isExporting ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <FileSpreadsheet className="h-3 w-3 mr-1" />}
                        CSV
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleExport(mod.key, "json")}
                        disabled={isExporting || rowCount <= 0}
                        aria-label={`Export ${mod.label} as JSON`}
                      >
                        {isExporting ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <FileJson className="h-3 w-3 mr-1" />}
                        JSON
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {/* Disclaimer */}
        <div className="mt-8 border rounded-lg p-4 bg-muted/30 flex gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
          <div className="text-xs text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">Data Export Notice</p>
            <p>Exported data may contain personally identifiable information (PII) and sensitive operational data. Handle exports in accordance with your organisation's data protection policies and applicable regulations (GDPR, SOX, etc.).</p>
            <p>Full backups are limited to 50,000 rows per table. For larger datasets, use per-module exports with pagination.</p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
