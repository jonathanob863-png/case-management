import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Video, Image, Upload, Plus, X, Loader2, ChevronDown, ChevronUp,
  Clock, Camera, MapPin, Copy, ArrowDownToLine, Play, Sparkles,
  User, Eye, RotateCcw, FileText, Download, Table, Pause,
  SkipBack, SkipForward, MessageSquarePlus, Layers, Filter,
  StickyNote, Maximize2, Minimize2
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

interface VideoTimelineEntry {
  timestamp: string;
  videoSeconds: number;
  cameraName: string;
  location: string;
  description: string;
  frameDataUrl?: string;
  annotation?: string;
}

interface ImageTimelineEntry {
  index: number;
  timestamp: string;
  cameraName: string;
  description: string;
  imageUrl?: string;
  annotation?: string;
}

interface Person {
  id: string;
  label: string;
  description: string;
}

interface Props {
  onInsertEntries: (entries: { timestamp: string; description: string; source: string }[]) => void;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatSeconds(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
    : `${m}:${String(sec).padStart(2, "0")}`;
}

function groupByCameraName(entries: (VideoTimelineEntry | ImageTimelineEntry)[]): Map<string, (VideoTimelineEntry | ImageTimelineEntry)[]> {
  const map = new Map<string, (VideoTimelineEntry | ImageTimelineEntry)[]>();
  for (const e of entries) {
    const cam = e.cameraName || "Unknown Camera";
    if (!map.has(cam)) map.set(cam, []);
    map.get(cam)!.push(e);
  }
  return map;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function AiTimelinePanel({ onInsertEntries }: Props) {
  // Panel state
  const [collapsed, setCollapsed] = useState(false);
  const [mode, setMode] = useState<"video" | "image">("video");
  const [activeTab, setActiveTab] = useState<"upload" | "player" | "correlation">("upload");

  // Shared inputs
  const [guidance, setGuidance] = useState("");
  const [persons, setPersons] = useState<Person[]>([]);

  // Video state
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [videoEntries, setVideoEntries] = useState<VideoTimelineEntry[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Image state
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [imageEntries, setImageEntries] = useState<ImageTimelineEntry[]>([]);

  // Upload / analysis state
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [expandedEntries, setExpandedEntries] = useState<Set<number>>(new Set());

  // Player state (Feature 1)
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [activeMarker, setActiveMarker] = useState<number | null>(null);
  const [annotatingIdx, setAnnotatingIdx] = useState<number | null>(null);
  const [annotationText, setAnnotationText] = useState("");
  const [playerFullscreen, setPlayerFullscreen] = useState(false);

  // Multi-camera correlation (Feature 3)
  const [correlationFilter, setCorrelationFilter] = useState<string>("all");
  const [correlationExpanded, setCorrelationExpanded] = useState<Set<string>>(new Set());

  // tRPC mutations
  const uploadMutation = trpc.aiTimeline.uploadMedia.useMutation();
  const analyzeVideoMutation = trpc.aiTimeline.analyzeVideo.useMutation();
  const analyzeImagesMutation = trpc.aiTimeline.analyzeImages.useMutation();

  // ─── Person Management ───────────────────────────────────────────────────

  const addPerson = () => {
    setPersons((prev) => [
      ...prev,
      { id: Date.now().toString(), label: `Subject ${prev.length + 1}`, description: "" },
    ]);
  };

  const updatePerson = (id: string, field: "label" | "description", value: string) => {
    setPersons((prev) => prev.map((p) => (p.id === id ? { ...p, [field]: value } : p)));
  };

  const removePerson = (id: string) => {
    setPersons((prev) => prev.filter((p) => p.id !== id));
  };

  // ─── Video Handling ──────────────────────────────────────────────────────

  const handleVideoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const maxSize = 500 * 1024 * 1024;
    if (file.size > maxSize) {
      toast.error("Video file exceeds 500MB limit");
      return;
    }
    const validTypes = ["video/mp4", "video/quicktime", "video/x-msvideo", "video/avi"];
    if (!validTypes.includes(file.type) && !file.name.match(/\.(mp4|mov|avi)$/i)) {
      toast.error("Please upload MP4, MOV, or AVI files only");
      return;
    }
    setVideoFile(file);
    setVideoPreviewUrl(URL.createObjectURL(file));
    setVideoEntries([]);
  };

  const handleVideoDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) {
      const fakeEvent = { target: { files: [file] } } as any;
      handleVideoSelect(fakeEvent);
    }
  };

  // ─── Image Handling ──────────────────────────────────────────────────────

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 200) {
      toast.error("Maximum 200 images allowed");
      return;
    }
    const validFiles = files.filter(
      (f) => f.type.startsWith("image/") || f.name.match(/\.(jpg|jpeg|png|webp)$/i)
    );
    setImageFiles(validFiles);
    setImagePreviews(validFiles.map((f) => URL.createObjectURL(f)));
    setImageEntries([]);
  };

  const handleImageDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    const fakeEvent = { target: { files } } as any;
    handleImageSelect(fakeEvent);
  };

  // ─── Upload & Analyze ────────────────────────────────────────────────────

  const uploadAndAnalyzeVideo = async () => {
    if (!videoFile) return;
    setUploading(true);
    setUploadProgress(0);

    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve, reject) => {
        reader.onprogress = (e) => {
          if (e.lengthComputable) setUploadProgress(Math.round((e.loaded / e.total) * 50));
        };
        reader.onload = () => {
          const result = reader.result as string;
          resolve(result.split(",")[1]);
        };
        reader.onerror = reject;
        reader.readAsDataURL(videoFile);
      });

      setUploadProgress(50);
      toast.info("Uploading video to cloud storage...");

      const { url } = await uploadMutation.mutateAsync({
        fileName: videoFile.name,
        mimeType: videoFile.type || "video/mp4",
        base64Data: base64,
      });

      setVideoUrl(url);
      setUploadProgress(75);
      setUploading(false);

      setAnalyzing(true);
      toast.info("AI is analyzing the video — this may take 1–3 minutes...");

      const result = await analyzeVideoMutation.mutateAsync({
        videoUrl: url,
        guidance: guidance || undefined,
        persons: persons.filter((p) => p.label.trim() && p.description.trim()),
      });

      setUploadProgress(100);

      const entriesWithFrames = await extractFrames(result.entries);
      setVideoEntries(entriesWithFrames);
      setActiveTab("player");
      toast.success(`Analysis complete — ${result.entries.length} events found`);
    } catch (err: any) {
      toast.error(err.message || "Analysis failed");
    } finally {
      setUploading(false);
      setAnalyzing(false);
    }
  };

  const uploadAndAnalyzeImages = async () => {
    if (imageFiles.length === 0) return;
    setUploading(true);
    setUploadProgress(0);

    try {
      const urls: string[] = [];
      for (let i = 0; i < imageFiles.length; i++) {
        const file = imageFiles[i];
        const reader = new FileReader();
        const base64 = await new Promise<string>((resolve, reject) => {
          reader.onload = () => resolve((reader.result as string).split(",")[1]);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        const { url } = await uploadMutation.mutateAsync({
          fileName: file.name,
          mimeType: file.type || "image/jpeg",
          base64Data: base64,
        });
        urls.push(url);
        setUploadProgress(Math.round(((i + 1) / imageFiles.length) * 60));
      }

      setImageUrls(urls);
      setUploading(false);
      setAnalyzing(true);
      toast.info("AI is analyzing the images...");

      const result = await analyzeImagesMutation.mutateAsync({
        imageUrls: urls,
        guidance: guidance || undefined,
        persons: persons.filter((p) => p.label.trim() && p.description.trim()),
      });

      setUploadProgress(100);
      const entriesWithImages = result.entries.map((entry: any) => ({
        ...entry,
        imageUrl: imagePreviews[entry.index] || urls[entry.index],
      }));
      setImageEntries(entriesWithImages);
      toast.success(`Analysis complete — ${result.entries.length} entries found`);
    } catch (err: any) {
      toast.error(err.message || "Analysis failed");
    } finally {
      setUploading(false);
      setAnalyzing(false);
    }
  };

  // ─── Frame Extraction ────────────────────────────────────────────────────

  const extractFrames = async (entries: VideoTimelineEntry[]): Promise<VideoTimelineEntry[]> => {
    if (!videoRef.current || !canvasRef.current || !videoPreviewUrl) return entries;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return entries;

    const results: VideoTimelineEntry[] = [];

    for (const entry of entries) {
      try {
        video.currentTime = entry.videoSeconds;
        await new Promise<void>((resolve) => {
          const handler = () => {
            video.removeEventListener("seeked", handler);
            resolve();
          };
          video.addEventListener("seeked", handler);
        });

        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 360;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const frameDataUrl = canvas.toDataURL("image/jpeg", 0.85);
        results.push({ ...entry, frameDataUrl });
      } catch {
        results.push(entry);
      }
    }

    return results;
  };

  // ─── Player Controls (Feature 1) ────────────────────────────────────────

  const seekToEntry = (entry: VideoTimelineEntry) => {
    if (playerRef.current) {
      playerRef.current.currentTime = entry.videoSeconds;
      playerRef.current.play();
      setIsPlaying(true);
    }
  };

  const togglePlay = () => {
    if (!playerRef.current) return;
    if (isPlaying) {
      playerRef.current.pause();
    } else {
      playerRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const skipToPrev = () => {
    const sorted = [...videoEntries].sort((a, b) => a.videoSeconds - b.videoSeconds);
    const prev = sorted.reverse().find((e) => e.videoSeconds < currentTime - 1);
    if (prev) seekToEntry(prev);
  };

  const skipToNext = () => {
    const sorted = [...videoEntries].sort((a, b) => a.videoSeconds - b.videoSeconds);
    const next = sorted.find((e) => e.videoSeconds > currentTime + 1);
    if (next) seekToEntry(next);
  };

  const handleTimeUpdate = () => {
    if (playerRef.current) {
      setCurrentTime(playerRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (playerRef.current) {
      setDuration(playerRef.current.duration);
    }
  };

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!playerRef.current || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    playerRef.current.currentTime = pct * duration;
  };

  // ─── Annotations (Feature 1) ────────────────────────────────────────────

  const saveAnnotation = (idx: number) => {
    if (mode === "video") {
      setVideoEntries((prev) =>
        prev.map((e, i) => (i === idx ? { ...e, annotation: annotationText } : e))
      );
    } else {
      setImageEntries((prev) =>
        prev.map((e, i) => (i === idx ? { ...e, annotation: annotationText } : e))
      );
    }
    setAnnotatingIdx(null);
    setAnnotationText("");
    toast.success("Annotation saved");
  };

  // ─── Export (Feature 2) ──────────────────────────────────────────────────

  const exportToCsv = () => {
    const entries = mode === "video" ? videoEntries : imageEntries;
    if (entries.length === 0) return;

    const isVideo = mode === "video";
    const headers = isVideo
      ? ["#", "Timestamp", "Video Position", "Camera Name", "Location", "Description", "Annotation"]
      : ["#", "Timestamp", "Camera Name", "Description", "Annotation"];

    const rows = entries.map((e, i) => {
      const ve = e as VideoTimelineEntry;
      const ie = e as ImageTimelineEntry;
      const escapeCsv = (s: string) => `"${(s || "").replace(/"/g, '""')}"`;
      if (isVideo) {
        return [
          i + 1,
          escapeCsv(ve.timestamp),
          formatSeconds(ve.videoSeconds),
          escapeCsv(ve.cameraName),
          escapeCsv(ve.location),
          escapeCsv(ve.description),
          escapeCsv(ve.annotation || ""),
        ].join(",");
      }
      return [
        i + 1,
        escapeCsv(ie.timestamp),
        escapeCsv(ie.cameraName),
        escapeCsv(ie.description),
        escapeCsv(ie.annotation || ""),
      ].join(",");
    });

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ai-timeline-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exported");
  };

  const exportToPdf = async () => {
    const entries = mode === "video" ? videoEntries : imageEntries;
    if (entries.length === 0) return;

    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const margin = 15;
      let y = margin;

      // Title
      doc.setFontSize(18);
      doc.setFont("helvetica", "bold");
      doc.text("AI-Generated Investigation Timeline", margin, y);
      y += 8;
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text(`Generated: ${new Date().toLocaleString()} | Mode: ${mode === "video" ? "Video Analysis" : "Image Analysis"} | Entries: ${entries.length}`, margin, y);
      y += 4;
      if (guidance) {
        doc.text(`Guidance: ${guidance.slice(0, 120)}${guidance.length > 120 ? "..." : ""}`, margin, y);
        y += 4;
      }
      y += 2;

      // Divider
      doc.setDrawColor(200);
      doc.line(margin, y, pageW - margin, y);
      y += 6;

      // Table header
      const isVideo = mode === "video";
      const cols = isVideo
        ? [{ label: "#", w: 8 }, { label: "Timestamp", w: 28 }, { label: "Position", w: 18 }, { label: "Camera", w: 55 }, { label: "Location", w: 35 }, { label: "Description", w: 95 }, { label: "Notes", w: 38 }]
        : [{ label: "#", w: 8 }, { label: "Timestamp", w: 28 }, { label: "Camera", w: 65 }, { label: "Description", w: 120 }, { label: "Notes", w: 46 }];

      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.setFillColor(240, 240, 240);
      doc.rect(margin, y - 3, pageW - 2 * margin, 6, "F");
      let cx = margin;
      for (const col of cols) {
        doc.text(col.label, cx + 1, y);
        cx += col.w;
      }
      y += 6;

      // Rows
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);

      for (let i = 0; i < entries.length; i++) {
        if (y > pageH - 15) {
          doc.addPage();
          y = margin;
        }

        const e = entries[i];
        const ve = e as VideoTimelineEntry;
        const ie = e as ImageTimelineEntry;
        cx = margin;

        // Alternating row background
        if (i % 2 === 0) {
          doc.setFillColor(248, 248, 248);
          doc.rect(margin, y - 3, pageW - 2 * margin, 5, "F");
        }

        doc.text(String(i + 1), cx + 1, y);
        cx += cols[0].w;
        doc.text(e.timestamp || "", cx + 1, y);
        cx += cols[1].w;

        if (isVideo) {
          doc.text(formatSeconds(ve.videoSeconds), cx + 1, y);
          cx += cols[2].w;
          doc.text((ve.cameraName || "").slice(0, 40), cx + 1, y);
          cx += cols[3].w;
          doc.text((ve.location || "").slice(0, 25), cx + 1, y);
          cx += cols[4].w;
          const descLines = doc.splitTextToSize(ve.description || "", cols[5].w - 2);
          doc.text(descLines.slice(0, 2), cx + 1, y);
          cx += cols[5].w;
          doc.text((ve.annotation || "").slice(0, 30), cx + 1, y);
        } else {
          doc.text((ie.cameraName || "").slice(0, 45), cx + 1, y);
          cx += cols[2].w;
          const descLines = doc.splitTextToSize(ie.description || "", cols[3].w - 2);
          doc.text(descLines.slice(0, 2), cx + 1, y);
          cx += cols[3].w;
          doc.text((ie.annotation || "").slice(0, 35), cx + 1, y);
        }

        y += 6;
      }

      // Footer
      const totalPages = doc.getNumberOfPages();
      for (let p = 1; p <= totalPages; p++) {
        doc.setPage(p);
        doc.setFontSize(7);
        doc.setTextColor(150);
        doc.text(`Page ${p} of ${totalPages} — CONFIDENTIAL — AI Timeline Export`, margin, pageH - 5);
        doc.setTextColor(0);
      }

      doc.save(`ai-timeline-${new Date().toISOString().slice(0, 10)}.pdf`);
      toast.success("PDF exported");
    } catch (err: any) {
      toast.error("PDF export failed: " + (err.message || "Unknown error"));
    }
  };

  // ─── Insert into Report ──────────────────────────────────────────────────

  const insertAllVideoEntries = () => {
    const mapped = videoEntries.map((e) => ({
      timestamp: e.timestamp,
      description: `[${e.cameraName}] ${e.location ? `(${e.location}) ` : ""}${e.description}${e.annotation ? ` [NOTE: ${e.annotation}]` : ""}`,
      source: `CCTV — ${e.cameraName}`,
    }));
    onInsertEntries(mapped);
    toast.success(`${mapped.length} entries inserted into timeline`);
  };

  const insertAllImageEntries = () => {
    const mapped = imageEntries.map((e) => ({
      timestamp: e.timestamp,
      description: `[${e.cameraName}] ${e.description}${e.annotation ? ` [NOTE: ${e.annotation}]` : ""}`,
      source: `CCTV Screenshot — ${e.cameraName}`,
    }));
    onInsertEntries(mapped);
    toast.success(`${mapped.length} entries inserted into timeline`);
  };

  const insertSingleEntry = (entry: VideoTimelineEntry | ImageTimelineEntry) => {
    const isVideo = "videoSeconds" in entry;
    onInsertEntries([
      {
        timestamp: entry.timestamp,
        description: `[${entry.cameraName}] ${isVideo ? `(${(entry as VideoTimelineEntry).location}) ` : ""}${entry.description}${entry.annotation ? ` [NOTE: ${entry.annotation}]` : ""}`,
        source: `CCTV${isVideo ? "" : " Screenshot"} — ${entry.cameraName}`,
      },
    ]);
    toast.success("Entry inserted into timeline");
  };

  const copyEntryToClipboard = (entry: VideoTimelineEntry | ImageTimelineEntry) => {
    const text = `${entry.timestamp} | ${entry.cameraName} | ${entry.description}${entry.annotation ? ` | NOTE: ${entry.annotation}` : ""}`;
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };

  const toggleExpanded = (idx: number) => {
    setExpandedEntries((prev) => {
      const next = new Set(prev);
      next.has(idx) ? next.delete(idx) : next.add(idx);
      return next;
    });
  };

  // ─── Multi-Camera Correlation (Feature 3) ────────────────────────────────

  const allEntries = useMemo(() => {
    const combined: (VideoTimelineEntry | ImageTimelineEntry)[] = [...videoEntries, ...imageEntries];
    return combined;
  }, [videoEntries, imageEntries]);

  const cameraGroups = useMemo(() => groupByCameraName(allEntries), [allEntries]);
  const cameraNames = useMemo(() => Array.from(cameraGroups.keys()).sort(), [cameraGroups]);

  const filteredCorrelation = useMemo(() => {
    if (correlationFilter === "all") return cameraGroups;
    const filtered = new Map<string, (VideoTimelineEntry | ImageTimelineEntry)[]>();
    if (cameraGroups.has(correlationFilter)) {
      filtered.set(correlationFilter, cameraGroups.get(correlationFilter)!);
    }
    return filtered;
  }, [cameraGroups, correlationFilter]);

  const toggleCorrelationCamera = (cam: string) => {
    setCorrelationExpanded((prev) => {
      const next = new Set(prev);
      next.has(cam) ? next.delete(cam) : next.add(cam);
      return next;
    });
  };

  // ─── Render ──────────────────────────────────────────────────────────────

  const entries = mode === "video" ? videoEntries : imageEntries;
  const hasResults = entries.length > 0;

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center justify-between px-5 py-3 cursor-pointer hover:bg-muted/30 transition-colors"
        onClick={() => setCollapsed(!collapsed)}
      >
        <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-cyan-400" />
          AI Timeline from Video / Images
          <Badge variant="outline" className="text-[10px] ml-1 border-cyan-500/40 text-cyan-400">
            AI-Powered
          </Badge>
        </h2>
        {collapsed ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronUp className="w-4 h-4 text-muted-foreground" />}
      </div>

      {!collapsed && (
        <div className="px-5 pb-5 space-y-4">
          {/* Mode Toggle */}
          <div className="flex gap-2 flex-wrap">
            <Button
              variant={mode === "video" ? "default" : "outline"}
              size="sm"
              onClick={() => { setMode("video"); setActiveTab(videoEntries.length > 0 ? "player" : "upload"); }}
              className={mode === "video" ? "bg-cyan-600 hover:bg-cyan-700" : ""}
            >
              <Video className="w-3.5 h-3.5 mr-1.5" /> Video Analysis
            </Button>
            <Button
              variant={mode === "image" ? "default" : "outline"}
              size="sm"
              onClick={() => { setMode("image"); setActiveTab("upload"); }}
              className={mode === "image" ? "bg-emerald-600 hover:bg-emerald-700" : ""}
            >
              <Image className="w-3.5 h-3.5 mr-1.5" /> Image Analysis
            </Button>

            {/* Sub-tabs when results exist */}
            {hasResults && (
              <>
                <div className="w-px bg-border mx-1" />
                {mode === "video" && (
                  <Button
                    variant={activeTab === "player" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setActiveTab("player")}
                    className={activeTab === "player" ? "bg-purple-600 hover:bg-purple-700" : ""}
                  >
                    <Play className="w-3.5 h-3.5 mr-1.5" /> Player
                  </Button>
                )}
                {allEntries.length > 0 && cameraNames.length > 1 && (
                  <Button
                    variant={activeTab === "correlation" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setActiveTab("correlation")}
                    className={activeTab === "correlation" ? "bg-amber-600 hover:bg-amber-700" : ""}
                  >
                    <Layers className="w-3.5 h-3.5 mr-1.5" /> Multi-Camera
                  </Button>
                )}
              </>
            )}
          </div>

          {/* Description */}
          <div className="text-xs text-muted-foreground bg-muted/40 rounded-lg p-3 border border-border">
            {mode === "video"
              ? "Upload a CCTV video file (MP4/MOV/AVI, up to 500MB). The AI will analyze the entire footage and generate a chronological timeline with timestamps, camera names, locations, and descriptions. Frames will be extracted automatically at each event."
              : "Upload up to 200 CCTV screenshots. The AI will analyze each image and return a timeline entry with the timestamp from the camera overlay, full camera name, and a description of what is happening."}
          </div>

          {/* Analysis Guidance */}
          <div>
            <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5 mb-1.5">
              <Eye className="w-3.5 h-3.5" /> ANALYSIS GUIDANCE
            </label>
            <Textarea
              rows={2}
              placeholder='e.g., "Track the red pencil case throughout the footage", "Focus on the person entering from the east door", "Note all interactions at the reception desk"'
              value={guidance}
              onChange={(e) => setGuidance(e.target.value)}
              className="text-sm"
            />
          </div>

          {/* Person Identification */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" /> PERSON IDENTIFICATION
              </label>
              <Button variant="outline" size="sm" onClick={addPerson} className="text-xs h-7 text-emerald-400 border-emerald-500/30">
                <Plus className="w-3 h-3 mr-1" /> Add Person
              </Button>
            </div>
            {persons.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">
                No persons defined. Add people with labels and physical descriptions so the AI uses consistent identifiers.
              </p>
            ) : (
              <div className="space-y-2">
                {persons.map((p) => (
                  <div key={p.id} className="flex gap-2 items-center">
                    <Input
                      placeholder="Label (e.g., Subject 1)"
                      value={p.label}
                      onChange={(e) => updatePerson(p.id, "label", e.target.value)}
                      className="w-36 text-xs"
                    />
                    <Input
                      placeholder="Physical description (e.g., male, 6ft, blue jacket, glasses, carrying black backpack)"
                      value={p.description}
                      onChange={(e) => updatePerson(p.id, "description", e.target.value)}
                      className="flex-1 text-xs"
                    />
                    <Button variant="ghost" size="sm" onClick={() => removePerson(p.id)} className="text-muted-foreground hover:text-red-400 h-7 w-7 p-0">
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ════════════════════════════════════════════════════════════════════
              UPLOAD TAB
          ════════════════════════════════════════════════════════════════════ */}
          {activeTab === "upload" && (
            <>
              {mode === "video" ? (
                <div>
                  {!videoFile ? (
                    <label
                      className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-border rounded-lg p-8 cursor-pointer hover:border-cyan-500/50 hover:bg-muted/20 transition-colors"
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={handleVideoDrop}
                    >
                      <Video className="w-8 h-8 text-muted-foreground opacity-60" />
                      <span className="text-sm text-muted-foreground">Drop video file here or click to browse</span>
                      <span className="text-xs text-muted-foreground/60">MP4, MOV, AVI — up to 500MB</span>
                      <input type="file" accept="video/mp4,video/quicktime,video/x-msvideo,.mp4,.mov,.avi" className="hidden" onChange={handleVideoSelect} />
                    </label>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg border border-border">
                        <Video className="w-5 h-5 text-cyan-400 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{videoFile.name}</p>
                          <p className="text-xs text-muted-foreground">{(videoFile.size / (1024 * 1024)).toFixed(1)} MB</p>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => { setVideoFile(null); setVideoPreviewUrl(null); setVideoEntries([]); }} className="text-muted-foreground hover:text-red-400">
                          <X className="w-4 h-4" />
                        </Button>
                      </div>

                      {videoPreviewUrl && (
                        <>
                          <video ref={videoRef} src={videoPreviewUrl} className="hidden" crossOrigin="anonymous" preload="auto" />
                          <canvas ref={canvasRef} className="hidden" />
                        </>
                      )}

                      {(uploading || analyzing) && (
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs text-muted-foreground">
                            <span>{uploading ? "Uploading..." : "Analyzing with AI..."}</span>
                            <span>{uploadProgress}%</span>
                          </div>
                          <div className="h-2 bg-muted rounded-full overflow-hidden">
                            <div className="h-full bg-cyan-500 rounded-full transition-all duration-300" style={{ width: `${uploadProgress}%` }} />
                          </div>
                        </div>
                      )}

                      {!hasResults && !uploading && !analyzing && (
                        <Button onClick={uploadAndAnalyzeVideo} className="w-full bg-cyan-600 hover:bg-cyan-700">
                          <Sparkles className="w-4 h-4 mr-2" /> Analyze Video with AI
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  {imageFiles.length === 0 ? (
                    <label
                      className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-border rounded-lg p-8 cursor-pointer hover:border-emerald-500/50 hover:bg-muted/20 transition-colors"
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={handleImageDrop}
                    >
                      <Image className="w-8 h-8 text-muted-foreground opacity-60" />
                      <span className="text-sm text-muted-foreground">Drop CCTV screenshots here or click to browse</span>
                      <span className="text-xs text-muted-foreground/60">JPEG, PNG, WebP — up to 200 images</span>
                      <input type="file" accept="image/*" multiple className="hidden" onChange={handleImageSelect} />
                    </label>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg border border-border">
                        <Image className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                        <div className="flex-1">
                          <p className="text-sm font-medium">{imageFiles.length} images selected</p>
                          <p className="text-xs text-muted-foreground">
                            {(imageFiles.reduce((s, f) => s + f.size, 0) / (1024 * 1024)).toFixed(1)} MB total
                          </p>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => { setImageFiles([]); setImagePreviews([]); setImageEntries([]); }} className="text-muted-foreground hover:text-red-400">
                          <X className="w-4 h-4" />
                        </Button>
                      </div>

                      {imagePreviews.length > 0 && (
                        <div className="grid grid-cols-8 gap-1.5 max-h-32 overflow-y-auto">
                          {imagePreviews.slice(0, 24).map((url, i) => (
                            <img key={i} src={url} className="w-full h-12 object-cover rounded border border-border" />
                          ))}
                          {imagePreviews.length > 24 && (
                            <div className="w-full h-12 rounded border border-border bg-muted/50 flex items-center justify-center text-xs text-muted-foreground">
                              +{imagePreviews.length - 24}
                            </div>
                          )}
                        </div>
                      )}

                      {(uploading || analyzing) && (
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs text-muted-foreground">
                            <span>{uploading ? "Uploading images..." : "Analyzing with AI..."}</span>
                            <span>{uploadProgress}%</span>
                          </div>
                          <div className="h-2 bg-muted rounded-full overflow-hidden">
                            <div className="h-full bg-emerald-500 rounded-full transition-all duration-300" style={{ width: `${uploadProgress}%` }} />
                          </div>
                        </div>
                      )}

                      {!hasResults && !uploading && !analyzing && (
                        <Button onClick={uploadAndAnalyzeImages} className="w-full bg-emerald-600 hover:bg-emerald-700">
                          <Sparkles className="w-4 h-4 mr-2" /> Analyze Images with AI
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* ════════════════════════════════════════════════════════════════════
              PLAYER TAB (Feature 1: Timestamp Annotation Overlay)
          ════════════════════════════════════════════════════════════════════ */}
          {activeTab === "player" && mode === "video" && videoPreviewUrl && (
            <div className="space-y-3">
              {/* Video Player */}
              <div className={`relative bg-black rounded-lg overflow-hidden ${playerFullscreen ? "fixed inset-0 z-50" : ""}`}>
                <video
                  ref={playerRef}
                  src={videoPreviewUrl}
                  className="w-full max-h-[400px] object-contain"
                  onTimeUpdate={handleTimeUpdate}
                  onLoadedMetadata={handleLoadedMetadata}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                />

                {/* Controls overlay */}
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-3">
                  {/* Progress bar with markers */}
                  <div
                    className="relative h-3 bg-white/20 rounded-full cursor-pointer mb-2 group"
                    onClick={handleProgressClick}
                  >
                    {/* Played portion */}
                    <div
                      className="absolute top-0 left-0 h-full bg-cyan-500 rounded-full"
                      style={{ width: duration ? `${(currentTime / duration) * 100}%` : "0%" }}
                    />
                    {/* Event markers */}
                    {videoEntries.map((entry, idx) => (
                      <div
                        key={idx}
                        className="absolute top-[-2px] w-2.5 h-[calc(100%+4px)] rounded-sm cursor-pointer hover:scale-y-150 transition-transform"
                        style={{
                          left: duration ? `${(entry.videoSeconds / duration) * 100}%` : "0%",
                          backgroundColor: activeMarker === idx ? "#f59e0b" : "#ef4444",
                          transform: "translateX(-50%)",
                        }}
                        title={`${entry.timestamp} — ${entry.description.slice(0, 60)}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          seekToEntry(entry);
                          setActiveMarker(idx);
                        }}
                      />
                    ))}
                    {/* Playhead */}
                    <div
                      className="absolute top-[-3px] w-3.5 h-[calc(100%+6px)] bg-white rounded-full shadow-lg"
                      style={{ left: duration ? `${(currentTime / duration) * 100}%` : "0%", transform: "translateX(-50%)" }}
                    />
                  </div>

                  {/* Buttons */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="sm" onClick={skipToPrev} className="text-white h-7 w-7 p-0 hover:bg-white/20">
                        <SkipBack className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={togglePlay} className="text-white h-8 w-8 p-0 hover:bg-white/20">
                        {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={skipToNext} className="text-white h-7 w-7 p-0 hover:bg-white/20">
                        <SkipForward className="w-4 h-4" />
                      </Button>
                      <span className="text-xs text-white/80 ml-2">
                        {formatSeconds(currentTime)} / {formatSeconds(duration)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Badge variant="outline" className="text-[10px] border-red-500/40 text-red-400">
                        {videoEntries.length} markers
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setPlayerFullscreen(!playerFullscreen)}
                        className="text-white h-7 w-7 p-0 hover:bg-white/20"
                      >
                        {playerFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Active marker info */}
              {activeMarker !== null && videoEntries[activeMarker] && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                  <div className="flex items-start gap-3">
                    {videoEntries[activeMarker].frameDataUrl && (
                      <img src={videoEntries[activeMarker].frameDataUrl} className="w-24 h-16 object-cover rounded border border-border flex-shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-400">
                          <Clock className="w-2.5 h-2.5 mr-0.5" /> {videoEntries[activeMarker].timestamp}
                        </Badge>
                        <Badge variant="outline" className="text-[10px] border-purple-500/30 text-purple-400">
                          <Play className="w-2.5 h-2.5 mr-0.5" /> {formatSeconds(videoEntries[activeMarker].videoSeconds)}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Camera className="w-3 h-3" /> {videoEntries[activeMarker].cameraName}
                      </p>
                      <p className="text-sm text-foreground mt-0.5">{videoEntries[activeMarker].description}</p>
                      {videoEntries[activeMarker].annotation && (
                        <p className="text-xs text-amber-400 mt-1 flex items-center gap-1">
                          <StickyNote className="w-3 h-3" /> {videoEntries[activeMarker].annotation}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col gap-1 flex-shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs h-7"
                        onClick={() => {
                          setAnnotatingIdx(activeMarker);
                          setAnnotationText(videoEntries[activeMarker].annotation || "");
                        }}
                      >
                        <MessageSquarePlus className="w-3 h-3 mr-1" /> Annotate
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs h-7 text-primary"
                        onClick={() => insertSingleEntry(videoEntries[activeMarker])}
                      >
                        <ArrowDownToLine className="w-3 h-3 mr-1" /> Insert
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* Annotation dialog */}
              {annotatingIdx !== null && (
                <div className="p-3 bg-muted/30 border border-border rounded-lg space-y-2">
                  <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                    <MessageSquarePlus className="w-3.5 h-3.5" /> Add Annotation to Entry #{annotatingIdx + 1}
                  </label>
                  <Textarea
                    rows={2}
                    placeholder="Add your manual observation or note..."
                    value={annotationText}
                    onChange={(e) => setAnnotationText(e.target.value)}
                    className="text-sm"
                  />
                  <div className="flex gap-2 justify-end">
                    <Button variant="outline" size="sm" onClick={() => { setAnnotatingIdx(null); setAnnotationText(""); }}>
                      Cancel
                    </Button>
                    <Button size="sm" onClick={() => saveAnnotation(annotatingIdx)} className="bg-amber-600 hover:bg-amber-700">
                      <StickyNote className="w-3 h-3 mr-1" /> Save Note
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════════
              MULTI-CAMERA CORRELATION TAB (Feature 3)
          ════════════════════════════════════════════════════════════════════ */}
          {activeTab === "correlation" && allEntries.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Layers className="w-4 h-4 text-amber-400" />
                  Multi-Camera Correlation ({cameraNames.length} cameras, {allEntries.length} events)
                </h3>
                <div className="flex items-center gap-2">
                  <Filter className="w-3.5 h-3.5 text-muted-foreground" />
                  <select
                    className="text-xs bg-muted border border-border rounded px-2 py-1 text-foreground"
                    value={correlationFilter}
                    onChange={(e) => setCorrelationFilter(e.target.value)}
                  >
                    <option value="all">All Cameras</option>
                    {cameraNames.map((cam) => (
                      <option key={cam} value={cam}>{cam.length > 40 ? cam.slice(0, 40) + "..." : cam}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="text-xs text-muted-foreground bg-muted/40 rounded-lg p-3 border border-border">
                Side-by-side view of events grouped by camera. Use this to cross-reference subject movements across multiple camera feeds and identify temporal correlations.
              </div>

              {/* Camera lanes */}
              <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
                {Array.from(filteredCorrelation.entries()).map(([camName, camEntries]) => {
                  const isExpanded = correlationExpanded.has(camName);
                  const sortedEntries = [...camEntries].sort((a, b) => {
                    if ("videoSeconds" in a && "videoSeconds" in b) {
                      return (a as VideoTimelineEntry).videoSeconds - (b as VideoTimelineEntry).videoSeconds;
                    }
                    return a.timestamp.localeCompare(b.timestamp);
                  });

                  return (
                    <div key={camName} className="border border-border rounded-lg overflow-hidden">
                      <div
                        className="flex items-center justify-between px-3 py-2 bg-muted/30 cursor-pointer hover:bg-muted/50 transition-colors"
                        onClick={() => toggleCorrelationCamera(camName)}
                      >
                        <div className="flex items-center gap-2">
                          <Camera className="w-4 h-4 text-amber-400" />
                          <span className="text-xs font-semibold text-foreground truncate max-w-[400px]">{camName}</span>
                          <Badge variant="outline" className="text-[10px]">{camEntries.length} events</Badge>
                        </div>
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                      </div>

                      {isExpanded && (
                        <div className="p-2 space-y-1.5">
                          {sortedEntries.map((entry, idx) => {
                            const isVideo = "videoSeconds" in entry;
                            const ve = entry as VideoTimelineEntry;
                            return (
                              <div key={idx} className="flex items-start gap-2 p-2 bg-muted/10 rounded border border-border/50">
                                {/* Thumbnail */}
                                {isVideo && ve.frameDataUrl ? (
                                  <img src={ve.frameDataUrl} className="w-16 h-10 object-cover rounded border border-border flex-shrink-0" />
                                ) : !isVideo && (entry as ImageTimelineEntry).imageUrl ? (
                                  <img src={(entry as ImageTimelineEntry).imageUrl} className="w-16 h-10 object-cover rounded border border-border flex-shrink-0" />
                                ) : (
                                  <div className="w-16 h-10 rounded border border-border bg-muted/50 flex items-center justify-center flex-shrink-0">
                                    <Camera className="w-3.5 h-3.5 text-muted-foreground/40" />
                                  </div>
                                )}

                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-1.5 mb-0.5">
                                    <Badge variant="outline" className="text-[9px] border-blue-500/30 text-blue-400">
                                      {entry.timestamp}
                                    </Badge>
                                    {isVideo && (
                                      <Badge variant="outline" className="text-[9px] border-purple-500/30 text-purple-400">
                                        {formatSeconds(ve.videoSeconds)}
                                      </Badge>
                                    )}
                                    {entry.annotation && (
                                      <Badge variant="outline" className="text-[9px] border-amber-500/30 text-amber-400">
                                        <StickyNote className="w-2 h-2 mr-0.5" /> Note
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-xs text-foreground line-clamp-2">{entry.description}</p>
                                  {entry.annotation && (
                                    <p className="text-[10px] text-amber-400 mt-0.5 italic">{entry.annotation}</p>
                                  )}
                                </div>

                                <div className="flex gap-0.5 flex-shrink-0">
                                  {isVideo && (
                                    <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => { setActiveTab("player"); seekToEntry(ve); setActiveMarker(videoEntries.indexOf(ve)); }}>
                                      <Play className="w-3 h-3" />
                                    </Button>
                                  )}
                                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-primary" onClick={() => insertSingleEntry(entry)}>
                                    <ArrowDownToLine className="w-3 h-3" />
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════════
              RESULTS LIST + EXPORT (shared across upload/player tabs)
          ════════════════════════════════════════════════════════════════════ */}
          {hasResults && activeTab !== "correlation" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary" />
                  AI-Generated Timeline ({entries.length} entries)
                </h3>
                <div className="flex gap-2 flex-wrap">
                  {/* Export buttons (Feature 2) */}
                  <Button variant="outline" size="sm" onClick={exportToCsv} className="text-xs">
                    <Table className="w-3 h-3 mr-1" /> CSV
                  </Button>
                  <Button variant="outline" size="sm" onClick={exportToPdf} className="text-xs">
                    <Download className="w-3 h-3 mr-1" /> PDF
                  </Button>
                  <div className="w-px bg-border" />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (mode === "video") { setVideoEntries([]); uploadAndAnalyzeVideo(); }
                      else { setImageEntries([]); uploadAndAnalyzeImages(); }
                    }}
                    className="text-xs"
                  >
                    <RotateCcw className="w-3 h-3 mr-1" /> Re-analyze
                  </Button>
                  <Button
                    size="sm"
                    onClick={mode === "video" ? insertAllVideoEntries : insertAllImageEntries}
                    className="text-xs bg-primary"
                  >
                    <ArrowDownToLine className="w-3 h-3 mr-1" /> Insert All into Report
                  </Button>
                </div>
              </div>

              <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                {entries.map((entry, idx) => {
                  const isVideo = "videoSeconds" in entry;
                  const videoEntry = entry as VideoTimelineEntry;
                  const imageEntry = entry as ImageTimelineEntry;
                  const isExpanded = expandedEntries.has(idx);

                  return (
                    <div key={idx} className="border border-border rounded-lg overflow-hidden bg-muted/20">
                      <div
                        className="flex items-start gap-3 p-3 cursor-pointer hover:bg-muted/30 transition-colors"
                        onClick={() => toggleExpanded(idx)}
                      >
                        {isVideo && videoEntry.frameDataUrl ? (
                          <img src={videoEntry.frameDataUrl} className="w-20 h-14 object-cover rounded border border-border flex-shrink-0" />
                        ) : !isVideo && imageEntry.imageUrl ? (
                          <img src={imageEntry.imageUrl} className="w-20 h-14 object-cover rounded border border-border flex-shrink-0" />
                        ) : (
                          <div className="w-20 h-14 rounded border border-border bg-muted/50 flex items-center justify-center flex-shrink-0">
                            <Camera className="w-5 h-5 text-muted-foreground/40" />
                          </div>
                        )}

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                            <Badge variant="outline" className="text-[10px] border-blue-500/30 text-blue-400">
                              <Clock className="w-2.5 h-2.5 mr-0.5" /> {entry.timestamp}
                            </Badge>
                            {isVideo && (
                              <Badge variant="outline" className="text-[10px] border-purple-500/30 text-purple-400">
                                <Play className="w-2.5 h-2.5 mr-0.5" /> {formatSeconds(videoEntry.videoSeconds)}
                              </Badge>
                            )}
                            {entry.annotation && (
                              <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-400">
                                <StickyNote className="w-2.5 h-2.5 mr-0.5" /> Annotated
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground truncate flex items-center gap-1">
                            <Camera className="w-3 h-3 flex-shrink-0" /> {entry.cameraName}
                          </p>
                          <p className="text-sm text-foreground line-clamp-2 mt-0.5">{entry.description}</p>
                          {entry.annotation && (
                            <p className="text-xs text-amber-400 mt-0.5 italic flex items-center gap-1">
                              <StickyNote className="w-3 h-3" /> {entry.annotation}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1 flex-shrink-0">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAnnotatingIdx(idx);
                              setAnnotationText(entry.annotation || "");
                            }}
                          >
                            <MessageSquarePlus className="w-3.5 h-3.5" />
                          </Button>
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={(e) => { e.stopPropagation(); copyEntryToClipboard(entry); }}>
                            <Copy className="w-3.5 h-3.5" />
                          </Button>
                          {isVideo && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveTab("player");
                                seekToEntry(videoEntry);
                                setActiveMarker(idx);
                              }}
                            >
                              <Play className="w-3.5 h-3.5" />
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-primary" onClick={(e) => { e.stopPropagation(); insertSingleEntry(entry); }}>
                            <ArrowDownToLine className="w-3.5 h-3.5" />
                          </Button>
                          {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="px-3 pb-3 pt-1 border-t border-border bg-muted/10">
                          {isVideo && videoEntry.frameDataUrl && (
                            <img src={videoEntry.frameDataUrl} className="w-full max-h-64 object-contain rounded border border-border mb-2" />
                          )}
                          {!isVideo && imageEntry.imageUrl && (
                            <img src={imageEntry.imageUrl} className="w-full max-h-64 object-contain rounded border border-border mb-2" />
                          )}
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div>
                              <span className="text-muted-foreground">Timestamp:</span>
                              <span className="ml-1 text-foreground">{entry.timestamp}</span>
                            </div>
                            {isVideo && (
                              <div>
                                <span className="text-muted-foreground">Video Position:</span>
                                <span className="ml-1 text-foreground">{formatSeconds(videoEntry.videoSeconds)}</span>
                              </div>
                            )}
                            <div className="col-span-2">
                              <span className="text-muted-foreground">Camera:</span>
                              <span className="ml-1 text-foreground">{entry.cameraName}</span>
                            </div>
                            {isVideo && videoEntry.location && (
                              <div className="col-span-2">
                                <span className="text-muted-foreground">Location:</span>
                                <span className="ml-1 text-foreground">{videoEntry.location}</span>
                              </div>
                            )}
                            <div className="col-span-2">
                              <span className="text-muted-foreground">Description:</span>
                              <span className="ml-1 text-foreground">{entry.description}</span>
                            </div>
                            {entry.annotation && (
                              <div className="col-span-2">
                                <span className="text-muted-foreground">Analyst Note:</span>
                                <span className="ml-1 text-amber-400">{entry.annotation}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Inline annotation for results list */}
          {annotatingIdx !== null && activeTab !== "player" && (
            <div className="p-3 bg-muted/30 border border-border rounded-lg space-y-2">
              <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <MessageSquarePlus className="w-3.5 h-3.5" /> Add Annotation to Entry #{annotatingIdx + 1}
              </label>
              <Textarea
                rows={2}
                placeholder="Add your manual observation or note..."
                value={annotationText}
                onChange={(e) => setAnnotationText(e.target.value)}
                className="text-sm"
              />
              <div className="flex gap-2 justify-end">
                <Button variant="outline" size="sm" onClick={() => { setAnnotatingIdx(null); setAnnotationText(""); }}>
                  Cancel
                </Button>
                <Button size="sm" onClick={() => saveAnnotation(annotatingIdx)} className="bg-amber-600 hover:bg-amber-700">
                  <StickyNote className="w-3 h-3 mr-1" /> Save Note
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
