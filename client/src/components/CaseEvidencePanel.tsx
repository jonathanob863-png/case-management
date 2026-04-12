import { useState, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileText, Trash2, Download, FolderOpen, Shield, Eye, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { DropZone, createDropZoneFile, type DropZoneFile } from "@/components/DropZone";

const CATEGORY_LABELS: Record<string, string> = {
  witness_statement: "Witness Statement",
  cctv_footage: "CCTV Footage",
  email_correspondence: "Email",
  financial_record: "Financial Record",
  identity_document: "ID Document",
  contract: "Contract",
  screenshot: "Screenshot",
  audio_recording: "Audio",
  forensic_report: "Forensic Report",
  legal_document: "Legal Document",
  other: "Other",
};

const CLASS_COLORS: Record<string, string> = {
  UNCLASSIFIED: "bg-green-500/20 text-green-400 border-green-500/30",
  RESTRICTED: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  CONFIDENTIAL: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  SECRET: "bg-red-500/20 text-red-400 border-red-500/30",
};

function formatBytes(bytes: number) {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

interface Props {
  caseId: number;
  caseRef: string;
}

export default function CaseEvidencePanel({ caseId, caseRef }: Props) {
  const utils = trpc.useUtils();
  const { data: files = [], isLoading } = trpc.caseEvidence.list.useQuery({ caseId });
  const { data: stats } = trpc.caseEvidence.stats.useQuery({ caseId });
  const uploadMut = trpc.caseEvidence.upload.useMutation({
    onSuccess: () => {
      utils.caseEvidence.list.invalidate({ caseId });
      utils.caseEvidence.stats.invalidate({ caseId });
    },
    onError: (e) => toast.error(e.message),
  });
  const deleteMut = trpc.caseEvidence.delete.useMutation({
    onSuccess: () => { utils.caseEvidence.list.invalidate({ caseId }); utils.caseEvidence.stats.invalidate({ caseId }); toast.success("Evidence removed"); },
  });

  const [category, setCategory] = useState<string>("other");
  const [classification, setClassification] = useState<string>("RESTRICTED");
  const [description, setDescription] = useState("");
  const [dropFiles, setDropFiles] = useState<DropZoneFile[]>([]);

  const handleFilesSelected = useCallback((incoming: File[]) => {
    const newEntries = incoming.map(createDropZoneFile);
    setDropFiles(prev => [...prev, ...newEntries]);

    // Upload each file
    for (const entry of newEntries) {
      const reader = new FileReader();
      // Mark as uploading
      setDropFiles(prev => prev.map(f => f.id === entry.id ? { ...f, status: "uploading" as const, progress: 30 } : f));

      reader.onload = () => {
        const base64 = (reader.result as string).split(",")[1];
        setDropFiles(prev => prev.map(f => f.id === entry.id ? { ...f, progress: 70 } : f));

        uploadMut.mutate(
          {
            caseId,
            caseRef,
            fileName: entry.file.name,
            fileData: base64,
            mimeType: entry.file.type || "application/octet-stream",
            category: category as any,
            classification: classification as any,
            description: description || undefined,
          },
          {
            onSuccess: () => {
              setDropFiles(prev => prev.map(f => f.id === entry.id ? { ...f, status: "done" as const, progress: 100 } : f));
              toast.success(`Uploaded ${entry.file.name}`);
              // Auto-remove from drop list after 2s
              setTimeout(() => setDropFiles(prev => prev.filter(f => f.id !== entry.id)), 2000);
            },
            onError: (err) => {
              setDropFiles(prev => prev.map(f => f.id === entry.id ? { ...f, status: "error" as const, error: err.message } : f));
            },
          }
        );
      };
      reader.readAsDataURL(entry.file);
    }
  }, [caseId, caseRef, category, classification, description, uploadMut]);

  const handleRemoveDropFile = useCallback((id: string) => {
    setDropFiles(prev => prev.filter(f => f.id !== id));
  }, []);

  return (
    <div className="space-y-3">
      {/* Header with stats */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FolderOpen size={14} className="text-primary" />
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Evidence Locker</span>
          {stats && (
            <span className="text-xs text-muted-foreground">
              {stats.fileCount} file{stats.fileCount !== 1 ? "s" : ""} · {formatBytes(stats.totalSize)}
            </span>
          )}
        </div>
      </div>

      {/* Upload controls */}
      <div className="rounded-lg p-3" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="h-7 text-xs w-36">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={classification} onValueChange={setClassification}>
            <SelectTrigger className="h-7 text-xs w-32">
              <SelectValue placeholder="Classification" />
            </SelectTrigger>
            <SelectContent>
              {["UNCLASSIFIED", "RESTRICTED", "CONFIDENTIAL", "SECRET"].map(c => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <input
            type="text"
            placeholder="Description (optional)"
            value={description}
            onChange={e => setDescription(e.target.value)}
            className="h-7 text-xs px-2 rounded border border-border bg-transparent flex-1 min-w-[120px] focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
        <DropZone
          accept="*/*"
          multiple
          maxFiles={10}
          maxSizeMb={25}
          onFilesSelected={handleFilesSelected}
          files={dropFiles}
          onRemove={handleRemoveDropFile}
          compact
          label="Drop evidence files here or click to browse"
          description="Max 25 MB per file · S3-backed storage"
        />
      </div>

      {/* File list */}
      {isLoading ? (
        <div className="flex items-center justify-center py-4">
          <Loader2 size={16} className="animate-spin text-muted-foreground" />
        </div>
      ) : files.length === 0 ? (
        <div className="text-center py-4 text-xs text-muted-foreground">
          No evidence files yet. Upload documents, screenshots, or recordings.
        </div>
      ) : (
        <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-1">
          {files.map((f: any) => (
            <div key={f.id} className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs group" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
              <FileText size={14} className="text-muted-foreground flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-medium truncate">{f.fileName}</span>
                  <Badge variant="outline" className="text-[10px] px-1 py-0">{CATEGORY_LABELS[f.category] ?? f.category}</Badge>
                  <Badge variant="outline" className={`text-[10px] px-1 py-0 ${CLASS_COLORS[f.classification] ?? ""}`}>
                    <Shield size={8} className="mr-0.5" />{f.classification}
                  </Badge>
                </div>
                <div className="text-muted-foreground mt-0.5">
                  {formatBytes(f.fileSize)} · {f.uploadedByName} · {new Date(f.createdAt).toLocaleDateString()}
                  {f.description && <span className="ml-1">— {f.description}</span>}
                </div>
              </div>
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <a href={f.fileUrl} target="_blank" rel="noopener noreferrer" className="p-1 hover:text-primary">
                  <Eye size={12} />
                </a>
                <a href={f.fileUrl} download={f.fileName} className="p-1 hover:text-primary">
                  <Download size={12} />
                </a>
                <button onClick={() => deleteMut.mutate({ id: f.id })} className="p-1 hover:text-destructive">
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
