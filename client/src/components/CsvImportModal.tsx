/**
 * CsvImportModal — drag-and-drop CSV upload with preview and column mapping
 * Used for both PEP and Sanctions bulk imports.
 */
import { useState, useRef, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Upload, FileText, CheckCircle2, XCircle, Loader2, AlertTriangle, X } from "lucide-react";

interface CsvImportModalProps {
  open: boolean;
  onClose: () => void;
  type: "pep" | "sanctions";
  onSuccess: (result: { inserted: number; skipped: number; total: number }) => void;
}

interface PreviewData {
  headers: string[];
  preview: Record<string, string>[];
  total: number;
}

type ImportState = "idle" | "dragging" | "previewing" | "importing" | "done" | "error";

const EXPECTED_COLUMNS = {
  pep: ["name", "nationality", "position", "tier", "date_of_birth", "aliases", "notes", "status"],
  sanctions: ["name", "list", "entity_type", "nationality", "aliases", "reason", "listed_date", "status", "reference"],
};

const TEMPLATE_ROWS = {
  pep: [
    ["John Smith", "GB", "Former Minister of Finance", "1", "1965-03-15", "J. Smith; Johnny Smith", "High-profile political figure", "active"],
    ["Maria Garcia", "ES", "Ambassador to the UN", "2", "1970-07-22", "", "Current position", "active"],
  ],
  sanctions: [
    ["Acme Trading LLC", "OFAC", "entity", "RU", "Acme Trade; AT LLC", "SDN designation for sanctions evasion", "2023-01-15", "active", "OFAC-2023-001"],
    ["Ivan Petrov", "UN", "individual", "RU", "", "Arms trafficking", "2022-06-01", "active", "UN-2022-456"],
  ],
};

export function CsvImportModal({ open, onClose, type, onSuccess }: CsvImportModalProps) {
  const [state, setState] = useState<ImportState>("idle");
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<{ inserted: number; skipped: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const label = type === "pep" ? "PEP List" : "Sanctions List";
  const endpoint = `/api/import/${type}`;

  const reset = () => {
    setState("idle");
    setPreview(null);
    setFile(null);
    setResult(null);
    setError(null);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const fetchPreview = useCallback(async (f: File) => {
    setState("previewing");
    setFile(f);
    const formData = new FormData();
    formData.append("file", f);
    try {
      const res = await fetch("/api/import/preview", { method: "POST", body: formData, credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Preview failed");
      setPreview(data);
    } catch (err: any) {
      setError(err.message);
      setState("error");
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setState("idle");
    const f = e.dataTransfer.files[0];
    if (f && (f.name.endsWith(".csv") || f.type === "text/csv")) {
      fetchPreview(f);
    } else {
      setError("Please upload a .csv file");
      setState("error");
    }
  }, [fetchPreview]);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) fetchPreview(f);
  };

  const handleImport = async () => {
    if (!file) return;
    setState("importing");
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch(endpoint, { method: "POST", body: formData, credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import failed");
      setResult(data);
      setState("done");
      onSuccess(data);
    } catch (err: any) {
      setError(err.message);
      setState("error");
    }
  };

  const downloadTemplate = () => {
    const cols = EXPECTED_COLUMNS[type];
    const rows = TEMPLATE_ROWS[type];
    const csv = [cols.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${type}_import_template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const missingCols = preview
    ? EXPECTED_COLUMNS[type].filter(c => !preview.headers.includes(c))
    : [];

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl bg-[#0d1321] border border-white/10 text-white">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center gap-2">
            <Upload size={18} className="text-blue-400" />
            Bulk Import — {label}
          </DialogTitle>
          <DialogDescription className="text-gray-400">
            Upload a CSV file to import multiple {type === "pep" ? "PEP entities" : "sanctions entries"} at once.
            Duplicate names will be skipped automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Template download */}
          <div className="flex items-center justify-between bg-white/5 border border-white/10 rounded-lg px-4 py-3">
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <FileText size={15} className="text-blue-400" />
              <span>Required columns: <span className="text-gray-300 font-mono text-xs">{EXPECTED_COLUMNS[type].join(", ")}</span></span>
            </div>
            <Button size="sm" variant="ghost" className="text-blue-400 hover:text-blue-300 text-xs" onClick={downloadTemplate}>
              Download Template
            </Button>
          </div>

          {/* Drop zone */}
          {(state === "idle" || state === "dragging") && (
            <div
              className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
                state === "dragging" ? "border-blue-500 bg-blue-500/10" : "border-white/20 hover:border-blue-500/50 hover:bg-white/5"
              }`}
              onDragOver={e => { e.preventDefault(); setState("dragging"); }}
              onDragLeave={() => setState("idle")}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={32} className="mx-auto mb-3 text-gray-500" />
              <p className="text-gray-300 font-medium mb-1">Drop your CSV file here</p>
              <p className="text-gray-500 text-sm">or click to browse — max 10 MB</p>
              <input ref={fileInputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleFileInput} />
            </div>
          )}

          {/* Preview state */}
          {state === "previewing" && preview && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-gray-300">
                  <FileText size={15} className="text-blue-400" />
                  <span className="font-medium">{file?.name}</span>
                  <Badge variant="secondary" className="bg-blue-500/20 text-blue-300 border-0 text-xs">
                    {preview.total} rows
                  </Badge>
                </div>
                <Button size="sm" variant="ghost" className="text-gray-500 hover:text-gray-300" onClick={reset}>
                  <X size={14} />
                </Button>
              </div>

              {missingCols.length > 0 && (
                <div className="flex items-start gap-2 bg-yellow-500/10 border border-yellow-500/30 rounded-lg px-3 py-2 text-sm">
                  <AlertTriangle size={15} className="text-yellow-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <span className="text-yellow-300 font-medium">Missing recommended columns: </span>
                    <span className="text-yellow-400 font-mono text-xs">{missingCols.join(", ")}</span>
                    <p className="text-yellow-500 text-xs mt-0.5">These fields will be left blank. Import can still proceed.</p>
                  </div>
                </div>
              )}

              {/* Preview table */}
              <div className="overflow-x-auto rounded-lg border border-white/10 max-h-52">
                <table className="w-full text-xs">
                  <thead className="bg-white/5 sticky top-0">
                    <tr>
                      {preview.headers.map(h => (
                        <th key={h} className="px-3 py-2 text-left text-gray-400 font-mono whitespace-nowrap border-b border-white/10">
                          {h}
                          {EXPECTED_COLUMNS[type].includes(h) && (
                            <span className="ml-1 text-green-400">✓</span>
                          )}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.preview.map((row, i) => (
                      <tr key={i} className="border-b border-white/5 hover:bg-white/3">
                        {preview.headers.map(h => (
                          <td key={h} className="px-3 py-2 text-gray-300 whitespace-nowrap max-w-[180px] truncate">
                            {row[h] || <span className="text-gray-600">—</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {preview.total > 10 && (
                <p className="text-gray-500 text-xs text-center">Showing first 10 of {preview.total} rows</p>
              )}

              <div className="flex gap-3 pt-1">
                <Button variant="ghost" className="text-gray-400" onClick={reset}>Cancel</Button>
                <Button className="flex-1 bg-blue-600 hover:bg-blue-700" onClick={handleImport}>
                  Import {preview.total} {type === "pep" ? "PEP Entities" : "Sanctions Entries"}
                </Button>
              </div>
            </div>
          )}

          {/* Importing */}
          {state === "importing" && (
            <div className="flex flex-col items-center justify-center py-12 gap-4">
              <Loader2 size={36} className="text-blue-400 animate-spin" />
              <p className="text-gray-300 font-medium">Importing records…</p>
              <p className="text-gray-500 text-sm">This may take a moment for large files</p>
            </div>
          )}

          {/* Done */}
          {state === "done" && result && (
            <div className="flex flex-col items-center justify-center py-10 gap-4">
              <CheckCircle2 size={40} className="text-green-400" />
              <div className="text-center">
                <p className="text-white font-semibold text-lg mb-1">Import Complete</p>
                <p className="text-gray-400 text-sm">
                  <span className="text-green-400 font-bold">{result.inserted}</span> records imported
                  {result.skipped > 0 && <>, <span className="text-yellow-400 font-bold">{result.skipped}</span> skipped (missing name)</>}
                  {" "}from <span className="text-gray-300 font-bold">{result.total}</span> total rows
                </p>
              </div>
              <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleClose}>Done</Button>
            </div>
          )}

          {/* Error */}
          {state === "error" && (
            <div className="flex flex-col items-center justify-center py-10 gap-4">
              <XCircle size={40} className="text-red-400" />
              <div className="text-center">
                <p className="text-white font-semibold mb-1">Import Failed</p>
                <p className="text-red-400 text-sm">{error}</p>
              </div>
              <Button variant="ghost" className="text-gray-400" onClick={reset}>Try Again</Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
