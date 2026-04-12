import { useState, useRef, useCallback } from "react";
import { Upload, X, FileText, Image, Film, FileArchive, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface DropZoneFile {
  file: File;
  id: string;
  progress: number;
  status: "pending" | "uploading" | "done" | "error";
  error?: string;
  url?: string;
}

interface DropZoneProps {
  accept?: string;
  multiple?: boolean;
  maxFiles?: number;
  maxSizeMb?: number;
  onFilesSelected: (files: File[]) => void;
  files?: DropZoneFile[];
  onRemove?: (id: string) => void;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
  label?: string;
  description?: string;
}

function fileIcon(type: string) {
  if (type.startsWith("image/")) return <Image size={16} className="text-blue-400" />;
  if (type.startsWith("video/")) return <Film size={16} className="text-purple-400" />;
  if (type.includes("zip") || type.includes("archive") || type.includes("compressed")) return <FileArchive size={16} className="text-amber-400" />;
  return <FileText size={16} className="text-muted-foreground" />;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DropZone({
  accept,
  multiple = true,
  maxFiles = 10,
  maxSizeMb = 25,
  onFilesSelected,
  files = [],
  onRemove,
  disabled = false,
  compact = false,
  className,
  label = "Drop files here or click to browse",
  description,
}: DropZoneProps) {
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setDragOver(true);
  }, [disabled]);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
  }, []);

  const processFiles = useCallback((incoming: FileList | null) => {
    if (!incoming || disabled) return;
    const arr = Array.from(incoming);
    const maxBytes = maxSizeMb * 1024 * 1024;
    const valid = arr.filter(f => f.size <= maxBytes);
    const limited = multiple ? valid.slice(0, maxFiles - files.length) : valid.slice(0, 1);
    if (limited.length > 0) onFilesSelected(limited);
  }, [disabled, maxSizeMb, maxFiles, multiple, files.length, onFilesSelected]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    processFiles(e.dataTransfer.files);
  }, [processFiles]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    processFiles(e.target.files);
    if (inputRef.current) inputRef.current.value = "";
  }, [processFiles]);

  return (
    <div className={cn("space-y-2", className)}>
      {/* Drop area */}
      <div
        onClick={() => !disabled && inputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "relative rounded-lg border-2 border-dashed transition-all cursor-pointer",
          compact ? "p-3" : "p-6",
          dragOver
            ? "border-primary bg-primary/5 scale-[1.01]"
            : "border-border hover:border-primary/50 hover:bg-accent/30",
          disabled && "opacity-50 cursor-not-allowed pointer-events-none"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={handleChange}
          disabled={disabled}
        />
        <div className={cn("flex flex-col items-center gap-1 text-center", compact && "flex-row gap-3 text-left")}>
          <div className={cn(
            "rounded-full flex items-center justify-center",
            compact ? "w-8 h-8 bg-accent/50" : "w-12 h-12 bg-accent/50 mb-1",
            dragOver && "bg-primary/10"
          )}>
            <Upload size={compact ? 14 : 20} className={cn("text-muted-foreground", dragOver && "text-primary")} />
          </div>
          <div>
            <p className={cn("font-medium", compact ? "text-xs" : "text-sm")}>{label}</p>
            <p className={cn("text-muted-foreground", compact ? "text-[10px]" : "text-xs mt-0.5")}>
              {description ?? `Max ${maxSizeMb}MB per file${multiple ? ` · Up to ${maxFiles} files` : ""}`}
            </p>
          </div>
        </div>
      </div>

      {/* File list with progress */}
      {files.length > 0 && (
        <div className="space-y-1.5">
          {files.map(f => (
            <div
              key={f.id}
              className="flex items-center gap-2 rounded-md bg-card border border-border px-3 py-2 text-xs"
            >
              {fileIcon(f.file.type)}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{f.file.name}</span>
                  <span className="text-muted-foreground shrink-0">{formatSize(f.file.size)}</span>
                </div>
                {/* Progress bar */}
                {(f.status === "uploading" || f.status === "pending") && (
                  <div className="mt-1 h-1 rounded-full bg-accent overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{ width: `${f.progress}%` }}
                    />
                  </div>
                )}
                {f.status === "error" && f.error && (
                  <p className="text-destructive mt-0.5 truncate">{f.error}</p>
                )}
              </div>
              {/* Status icon */}
              <div className="shrink-0">
                {f.status === "uploading" && <Loader2 size={14} className="animate-spin text-primary" />}
                {f.status === "done" && <CheckCircle2 size={14} className="text-emerald-500" />}
                {f.status === "error" && <AlertCircle size={14} className="text-destructive" />}
              </div>
              {/* Remove button */}
              {onRemove && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-5 w-5 shrink-0"
                  onClick={(e) => { e.stopPropagation(); onRemove(f.id); }}
                >
                  <X size={12} />
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Helper: create a DropZoneFile entry from a raw File */
export function createDropZoneFile(file: File): DropZoneFile {
  return {
    file,
    id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    progress: 0,
    status: "pending",
  };
}
