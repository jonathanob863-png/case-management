import { useState, useRef, useMemo, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Video, Image, Upload, Plus, X, Loader2, ChevronDown, ChevronUp,
  Clock, Camera, MapPin, Copy, ArrowDownToLine, Play, Sparkles,
  User, Eye, RotateCcw, FileText, Download, Table, Pause,
  SkipBack, SkipForward, MessageSquarePlus, Layers, Filter,
  StickyNote, Maximize2, Minimize2, Shield, ShieldCheck, ShieldAlert,
  Link2, CheckCircle2, AlertTriangle, Scale, Scan, UserSearch,
  GitCompare, TrendingUp, AlertCircle, Hash, Lock, Unlock, Archive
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

interface DetectedPerson {
  personIndex: number;
  boundingBox: { x: number; y: number; width: number; height: number };
  confidence: string;
  description: string;
  matchLabel: string | null;
}

interface ComparisonPattern {
  type: string;
  severity: string;
  title: string;
  description: string;
  timelineAEntries: number[];
  timelineBEntries: number[];
}

interface Props {
  onInsertEntries: (entries: { timestamp: string; description: string; source: string }[]) => void;
  caseId?: number;
  caseRef?: string;
}

// ─── Constants ──────────────────────────────────────────────────────────────

const GDPR_REGIONS = [
  { value: "EU_EEA", label: "EU / EEA" },
  { value: "UK", label: "United Kingdom" },
  { value: "US", label: "United States" },
  { value: "APAC", label: "Asia-Pacific" },
  { value: "LATAM", label: "Latin America" },
  { value: "GLOBAL", label: "Global" },
] as const;

const LAWFUL_BASES = [
  { value: "consent", label: "Consent (Art. 6(1)(a))" },
  { value: "contract", label: "Contract (Art. 6(1)(b))" },
  { value: "legal_obligation", label: "Legal Obligation (Art. 6(1)(c))" },
  { value: "vital_interest", label: "Vital Interest (Art. 6(1)(d))" },
  { value: "public_task", label: "Public Task (Art. 6(1)(e))" },
  { value: "legitimate_interest", label: "Legitimate Interest (Art. 6(1)(f))" },
  { value: "substantial_public_interest", label: "Substantial Public Interest (Art. 9(2)(g))" },
] as const;

const CLASSIFICATIONS = [
  { value: "UNCLASSIFIED", label: "Unclassified", color: "text-green-400 border-green-500/30" },
  { value: "RESTRICTED", label: "Restricted", color: "text-yellow-400 border-yellow-500/30" },
  { value: "CONFIDENTIAL", label: "Confidential", color: "text-orange-400 border-orange-500/30" },
  { value: "SECRET", label: "Secret", color: "text-red-400 border-red-500/30" },
] as const;

// ─── Helpers ────────────────────────────────────────────────────────────────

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

const SEVERITY_COLORS: Record<string, string> = {
  high: "text-red-400 border-red-500/30 bg-red-500/10",
  medium: "text-amber-400 border-amber-500/30 bg-amber-500/10",
  low: "text-blue-400 border-blue-500/30 bg-blue-500/10",
};

const PATTERN_ICONS: Record<string, React.ReactNode> = {
  temporal: <Clock className="w-3.5 h-3.5" />,
  behavioral: <TrendingUp className="w-3.5 h-3.5" />,
  subject: <UserSearch className="w-3.5 h-3.5" />,
  location: <MapPin className="w-3.5 h-3.5" />,
  anomaly: <AlertCircle className="w-3.5 h-3.5" />,
};

// ─── Component ──────────────────────────────────────────────────────────────

export default function AiTimelinePanel({ onInsertEntries, caseId, caseRef }: Props) {
  // Panel state
  const [collapsed, setCollapsed] = useState(false);
  const [mode, setMode] = useState<"video" | "image">("video");
  const [activeTab, setActiveTab] = useState<"upload" | "player" | "correlation" | "evidence" | "faces" | "compare">("upload");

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

  // Player state (Feature 1 — existing)
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [activeMarker, setActiveMarker] = useState<number | null>(null);
  const [annotatingIdx, setAnnotatingIdx] = useState<number | null>(null);
  const [annotationText, setAnnotationText] = useState("");
  const [playerFullscreen, setPlayerFullscreen] = useState(false);

  // Multi-camera correlation (Feature 3 — existing)
  const [correlationFilter, setCorrelationFilter] = useState<string>("all");
  const [correlationExpanded, setCorrelationExpanded] = useState<Set<string>>(new Set());

  // ═══════════════════════════════════════════════════════════════════════════
  // NEW: Evidence Chain Linking
  // ═══════════════════════════════════════════════════════════════════════════
  const [showEvidenceDialog, setShowEvidenceDialog] = useState(false);
  const [evidenceClassification, setEvidenceClassification] = useState("RESTRICTED");
  const [evidenceLawfulBasis, setEvidenceLawfulBasis] = useState("legitimate_interest");
  const [evidenceRegion, setEvidenceRegion] = useState("EU_EEA");
  const [evidenceRetention, setEvidenceRetention] = useState(365);
  const [evidenceConsent, setEvidenceConsent] = useState(false);
  const [registering, setRegistering] = useState(false);

  const registerEvidenceMutation = trpc.aiTimeline.registerEvidence.useMutation();
  const verifyEvidenceMutation = trpc.aiTimeline.verifyEvidence.useMutation();
  const evidenceStatsQuery = trpc.aiTimeline.evidenceStats.useQuery(
    { caseId: caseId ?? undefined },
    { enabled: activeTab === "evidence" }
  );
  const evidenceListQuery = trpc.aiTimeline.listEvidence.useQuery(
    { caseId: caseId ?? undefined, limit: 50 },
    { enabled: activeTab === "evidence" }
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // NEW: Facial Recognition (GDPR-compliant)
  // ═══════════════════════════════════════════════════════════════════════════
  const [showConsentDialog, setShowConsentDialog] = useState(false);
  const [consentPurpose, setConsentPurpose] = useState("");
  const [consentLawfulBasis, setConsentLawfulBasis] = useState("substantial_public_interest");
  const [consentRegion, setConsentRegion] = useState("EU_EEA");
  const [dpiaRef, setDpiaRef] = useState("");
  const [detectedPersons, setDetectedPersons] = useState<DetectedPerson[]>([]);
  const [detectingFaces, setDetectingFaces] = useState(false);

  const biometricConsentQuery = trpc.aiTimeline.checkBiometricConsent.useQuery(
    { consentType: "facial_recognition" },
    { enabled: activeTab === "faces" }
  );
  const grantConsentMutation = trpc.aiTimeline.grantBiometricConsent.useMutation();
  const withdrawConsentMutation = trpc.aiTimeline.withdrawBiometricConsent.useMutation();
  const detectFacesMutation = trpc.aiTimeline.detectFaces.useMutation();

  // ═══════════════════════════════════════════════════════════════════════════
  // NEW: Timeline Comparison
  // ═══════════════════════════════════════════════════════════════════════════
  const [showCompareDialog, setShowCompareDialog] = useState(false);
  const [compareTimelineBName, setCompareTimelineBName] = useState("");
  const [compareTimelineBText, setCompareTimelineBText] = useState("");
  const [comparisonPatterns, setComparisonPatterns] = useState<ComparisonPattern[]>([]);
  const [comparisonSummary, setComparisonSummary] = useState("");
  const [comparing, setComparing] = useState(false);
  const [savedComparisons, setSavedComparisons] = useState<any[]>([]);

  const compareTimelinesMutation = trpc.aiTimeline.compareTimelines.useMutation();
  const saveComparisonMutation = trpc.aiTimeline.saveComparison.useMutation();
  const listComparisonsQuery = trpc.aiTimeline.listComparisons.useQuery(
    { limit: 20 },
    { enabled: activeTab === "compare" }
  );

  // tRPC mutations (existing)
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
    if (file.size > 500 * 1024 * 1024) { toast.error("Video file exceeds 500MB limit"); return; }
    const validTypes = ["video/mp4", "video/quicktime", "video/x-msvideo", "video/avi"];
    if (!validTypes.includes(file.type) && !file.name.match(/\.(mp4|mov|avi)$/i)) {
      toast.error("Please upload MP4, MOV, or AVI files only"); return;
    }
    setVideoFile(file);
    setVideoPreviewUrl(URL.createObjectURL(file));
    setVideoEntries([]);
  };

  const handleVideoDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleVideoSelect({ target: { files: [file] } } as any);
  };

  // ─── Image Handling ──────────────────────────────────────────────────────

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 200) { toast.error("Maximum 200 images allowed"); return; }
    const validFiles = files.filter((f) => f.type.startsWith("image/") || f.name.match(/\.(jpg|jpeg|png|webp)$/i));
    setImageFiles(validFiles);
    setImagePreviews(validFiles.map((f) => URL.createObjectURL(f)));
    setImageEntries([]);
  };

  const handleImageDrop = (e: React.DragEvent) => {
    e.preventDefault();
    handleImageSelect({ target: { files: Array.from(e.dataTransfer.files) } } as any);
  };

  // ─── Upload & Analyze ────────────────────────────────────────────────────

  const uploadAndAnalyzeVideo = async () => {
    if (!videoFile) return;
    setUploading(true); setUploadProgress(0);
    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve, reject) => {
        reader.onprogress = (e) => { if (e.lengthComputable) setUploadProgress(Math.round((e.loaded / e.total) * 50)); };
        reader.onload = () => resolve((reader.result as string).split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(videoFile);
      });
      setUploadProgress(50);
      toast.info("Uploading video to cloud storage...");
      const { url } = await uploadMutation.mutateAsync({ fileName: videoFile.name, mimeType: videoFile.type || "video/mp4", base64Data: base64 });
      setVideoUrl(url); setUploadProgress(75); setUploading(false);
      setAnalyzing(true);
      toast.info("AI is analyzing the video — this may take 1-3 minutes...");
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
    } catch (err: any) { toast.error(err.message || "Analysis failed"); }
    finally { setUploading(false); setAnalyzing(false); }
  };

  const uploadAndAnalyzeImages = async () => {
    if (imageFiles.length === 0) return;
    setUploading(true); setUploadProgress(0);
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
        const { url } = await uploadMutation.mutateAsync({ fileName: file.name, mimeType: file.type || "image/jpeg", base64Data: base64 });
        urls.push(url);
        setUploadProgress(Math.round(((i + 1) / imageFiles.length) * 60));
      }
      setImageUrls(urls); setUploading(false); setAnalyzing(true);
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
    } catch (err: any) { toast.error(err.message || "Analysis failed"); }
    finally { setUploading(false); setAnalyzing(false); }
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
          const handler = () => { video.removeEventListener("seeked", handler); resolve(); };
          video.addEventListener("seeked", handler);
        });
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 360;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        results.push({ ...entry, frameDataUrl: canvas.toDataURL("image/jpeg", 0.85) });
      } catch { results.push(entry); }
    }
    return results;
  };

  // ─── Player Controls ────────────────────────────────────────────────────

  const seekToEntry = (entry: VideoTimelineEntry) => {
    if (playerRef.current) { playerRef.current.currentTime = entry.videoSeconds; playerRef.current.play(); setIsPlaying(true); }
  };
  const togglePlay = () => {
    if (!playerRef.current) return;
    isPlaying ? playerRef.current.pause() : playerRef.current.play();
    setIsPlaying(!isPlaying);
  };
  const skipToPrev = () => { const prev = [...videoEntries].sort((a, b) => a.videoSeconds - b.videoSeconds).reverse().find((e) => e.videoSeconds < currentTime - 1); if (prev) seekToEntry(prev); };
  const skipToNext = () => { const next = [...videoEntries].sort((a, b) => a.videoSeconds - b.videoSeconds).find((e) => e.videoSeconds > currentTime + 1); if (next) seekToEntry(next); };
  const handleTimeUpdate = () => { if (playerRef.current) setCurrentTime(playerRef.current.currentTime); };
  const handleLoadedMetadata = () => { if (playerRef.current) setDuration(playerRef.current.duration); };
  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!playerRef.current || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    playerRef.current.currentTime = ((e.clientX - rect.left) / rect.width) * duration;
  };

  // ─── Annotations ────────────────────────────────────────────────────────

  const saveAnnotation = (idx: number) => {
    if (mode === "video") {
      setVideoEntries((prev) => prev.map((e, i) => (i === idx ? { ...e, annotation: annotationText } : e)));
    } else {
      setImageEntries((prev) => prev.map((e, i) => (i === idx ? { ...e, annotation: annotationText } : e)));
    }
    setAnnotatingIdx(null); setAnnotationText(""); toast.success("Annotation saved");
  };

  // ─── Export ─────────────────────────────────────────────────────────────

  const exportToCsv = () => {
    const entries = mode === "video" ? videoEntries : imageEntries;
    if (entries.length === 0) return;
    const isVideo = mode === "video";
    const headers = isVideo
      ? ["#", "Timestamp", "Video Position", "Camera Name", "Location", "Description", "Annotation"]
      : ["#", "Timestamp", "Camera Name", "Description", "Annotation"];
    const rows = entries.map((e, i) => {
      const ve = e as VideoTimelineEntry; const ie = e as ImageTimelineEntry;
      const esc = (s: string) => `"${(s || "").replace(/"/g, '""')}"`;
      return isVideo
        ? [i + 1, esc(ve.timestamp), formatSeconds(ve.videoSeconds), esc(ve.cameraName), esc(ve.location), esc(ve.description), esc(ve.annotation || "")].join(",")
        : [i + 1, esc(ie.timestamp), esc(ie.cameraName), esc(ie.description), esc(ie.annotation || "")].join(",");
    });
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `ai-timeline-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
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
      doc.setFontSize(18); doc.setFont("helvetica", "bold");
      doc.text("AI-Generated Investigation Timeline", margin, y); y += 8;
      doc.setFontSize(9); doc.setFont("helvetica", "normal");
      doc.text(`Generated: ${new Date().toLocaleString()} | Mode: ${mode === "video" ? "Video" : "Image"} | Entries: ${entries.length}`, margin, y); y += 6;
      doc.setDrawColor(200); doc.line(margin, y, pageW - margin, y); y += 6;
      const isVideo = mode === "video";
      const cols = isVideo
        ? [{ label: "#", w: 8 }, { label: "Timestamp", w: 28 }, { label: "Position", w: 18 }, { label: "Camera", w: 55 }, { label: "Location", w: 35 }, { label: "Description", w: 95 }, { label: "Notes", w: 38 }]
        : [{ label: "#", w: 8 }, { label: "Timestamp", w: 28 }, { label: "Camera", w: 65 }, { label: "Description", w: 120 }, { label: "Notes", w: 46 }];
      doc.setFontSize(8); doc.setFont("helvetica", "bold");
      doc.setFillColor(240, 240, 240); doc.rect(margin, y - 3, pageW - 2 * margin, 6, "F");
      let cx = margin;
      for (const col of cols) { doc.text(col.label, cx + 1, y); cx += col.w; }
      y += 6;
      doc.setFont("helvetica", "normal"); doc.setFontSize(7);
      for (let i = 0; i < entries.length; i++) {
        if (y > pageH - 15) { doc.addPage(); y = margin; }
        const e = entries[i]; const ve = e as VideoTimelineEntry; const ie = e as ImageTimelineEntry;
        cx = margin;
        if (i % 2 === 0) { doc.setFillColor(248, 248, 248); doc.rect(margin, y - 3, pageW - 2 * margin, 5, "F"); }
        doc.text(String(i + 1), cx + 1, y); cx += cols[0].w;
        doc.text(e.timestamp || "", cx + 1, y); cx += cols[1].w;
        if (isVideo) {
          doc.text(formatSeconds(ve.videoSeconds), cx + 1, y); cx += cols[2].w;
          doc.text((ve.cameraName || "").slice(0, 40), cx + 1, y); cx += cols[3].w;
          doc.text((ve.location || "").slice(0, 25), cx + 1, y); cx += cols[4].w;
          doc.text(doc.splitTextToSize(ve.description || "", cols[5].w - 2).slice(0, 2), cx + 1, y); cx += cols[5].w;
          doc.text((ve.annotation || "").slice(0, 30), cx + 1, y);
        } else {
          doc.text((ie.cameraName || "").slice(0, 45), cx + 1, y); cx += cols[2].w;
          doc.text(doc.splitTextToSize(ie.description || "", cols[3].w - 2).slice(0, 2), cx + 1, y); cx += cols[3].w;
          doc.text((ie.annotation || "").slice(0, 35), cx + 1, y);
        }
        y += 6;
      }
      const totalPages = doc.getNumberOfPages();
      for (let p = 1; p <= totalPages; p++) {
        doc.setPage(p); doc.setFontSize(7); doc.setTextColor(150);
        doc.text(`Page ${p} of ${totalPages} — CONFIDENTIAL — AI Timeline Export`, margin, pageH - 5);
        doc.setTextColor(0);
      }
      doc.save(`ai-timeline-${new Date().toISOString().slice(0, 10)}.pdf`);
      toast.success("PDF exported");
    } catch (err: any) { toast.error("PDF export failed: " + (err.message || "Unknown error")); }
  };

  // ─── Insert into Report ─────────────────────────────────────────────────

  const insertAllVideoEntries = () => {
    const mapped = videoEntries.map((e) => ({
      timestamp: e.timestamp,
      description: `[${e.cameraName}] ${e.location ? `(${e.location}) ` : ""}${e.description}${e.annotation ? ` [NOTE: ${e.annotation}]` : ""}`,
      source: `CCTV — ${e.cameraName}`,
    }));
    onInsertEntries(mapped); toast.success(`${mapped.length} entries inserted into timeline`);
  };

  const insertAllImageEntries = () => {
    const mapped = imageEntries.map((e) => ({
      timestamp: e.timestamp,
      description: `[${e.cameraName}] ${e.description}${e.annotation ? ` [NOTE: ${e.annotation}]` : ""}`,
      source: `CCTV Screenshot — ${e.cameraName}`,
    }));
    onInsertEntries(mapped); toast.success(`${mapped.length} entries inserted into timeline`);
  };

  const insertSingleEntry = (entry: VideoTimelineEntry | ImageTimelineEntry) => {
    const isVideo = "videoSeconds" in entry;
    onInsertEntries([{
      timestamp: entry.timestamp,
      description: `[${entry.cameraName}] ${isVideo ? `(${(entry as VideoTimelineEntry).location}) ` : ""}${entry.description}${entry.annotation ? ` [NOTE: ${entry.annotation}]` : ""}`,
      source: `CCTV${isVideo ? "" : " Screenshot"} — ${entry.cameraName}`,
    }]);
    toast.success("Entry inserted into timeline");
  };

  const copyEntryToClipboard = (entry: VideoTimelineEntry | ImageTimelineEntry) => {
    navigator.clipboard.writeText(`${entry.timestamp} | ${entry.cameraName} | ${entry.description}${entry.annotation ? ` | NOTE: ${entry.annotation}` : ""}`);
    toast.success("Copied to clipboard");
  };

  const toggleExpanded = (idx: number) => {
    setExpandedEntries((prev) => { const next = new Set(prev); next.has(idx) ? next.delete(idx) : next.add(idx); return next; });
  };

  // ─── Multi-Camera Correlation ───────────────────────────────────────────

  const allEntries = useMemo(() => [...videoEntries, ...imageEntries], [videoEntries, imageEntries]);
  const cameraGroups = useMemo(() => groupByCameraName(allEntries), [allEntries]);
  const cameraNames = useMemo(() => Array.from(cameraGroups.keys()).sort(), [cameraGroups]);
  const filteredCorrelation = useMemo(() => {
    if (correlationFilter === "all") return cameraGroups;
    const filtered = new Map<string, (VideoTimelineEntry | ImageTimelineEntry)[]>();
    if (cameraGroups.has(correlationFilter)) filtered.set(correlationFilter, cameraGroups.get(correlationFilter)!);
    return filtered;
  }, [cameraGroups, correlationFilter]);
  const toggleCorrelationCamera = (cam: string) => {
    setCorrelationExpanded((prev) => { const next = new Set(prev); next.has(cam) ? next.delete(cam) : next.add(cam); return next; });
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // NEW: Evidence Chain Handlers
  // ═══════════════════════════════════════════════════════════════════════════

  const handleRegisterEvidence = async () => {
    const entries = mode === "video" ? videoEntries : imageEntries;
    if (entries.length === 0) { toast.error("No timeline entries to register"); return; }
    setRegistering(true);
    try {
      const mapped = entries.map((e, i) => ({
        sourceType: (mode === "video" ? "video_timeline" : "image_timeline") as "video_timeline" | "image_timeline" | "manual",
        entryIndex: i,
        timestamp: e.timestamp,
        cameraName: e.cameraName,
        location: "videoSeconds" in e ? (e as VideoTimelineEntry).location : undefined,
        description: e.description,
        annotation: e.annotation,
        fileUrl: "videoSeconds" in e ? videoUrl ?? undefined : (e as ImageTimelineEntry).imageUrl,
      }));
      const result = await registerEvidenceMutation.mutateAsync({
        entries: mapped,
        caseId: caseId ?? undefined,
        caseRef: caseRef ?? undefined,
        classification: evidenceClassification as any,
        gdprConsent: evidenceConsent,
        gdprLawfulBasis: evidenceLawfulBasis as any,
        gdprRegion: evidenceRegion as any,
        retentionDays: evidenceRetention,
      });
      toast.success(`${result.count} entries registered in evidence chain`);
      setShowEvidenceDialog(false);
      evidenceStatsQuery.refetch();
      evidenceListQuery.refetch();
    } catch (err: any) { toast.error(err.message || "Failed to register evidence"); }
    finally { setRegistering(false); }
  };

  const handleVerifyEvidence = async (id: number) => {
    try {
      const result = await verifyEvidenceMutation.mutateAsync({ id });
      if (result.verified) toast.success("Evidence integrity verified — hash matches");
      else toast.error("Evidence integrity FAILED — hash mismatch detected");
    } catch (err: any) { toast.error(err.message || "Verification failed"); }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // NEW: Facial Recognition Handlers
  // ═══════════════════════════════════════════════════════════════════════════

  const handleGrantConsent = async () => {
    if (!consentPurpose.trim() || consentPurpose.length < 10) {
      toast.error("Please provide a detailed purpose (min 10 characters)"); return;
    }
    try {
      const result = await grantConsentMutation.mutateAsync({
        consentType: "facial_recognition",
        lawfulBasis: consentLawfulBasis as any,
        region: consentRegion as any,
        purpose: consentPurpose,
        dpiaReference: dpiaRef || undefined,
      });
      if (result.requiresDpia && !dpiaRef) {
        toast.info("Note: A DPIA reference is recommended for EU/UK processing");
      }
      toast.success("Biometric processing consent granted");
      setShowConsentDialog(false);
      biometricConsentQuery.refetch();
    } catch (err: any) { toast.error(err.message || "Failed to grant consent"); }
  };

  const handleWithdrawConsent = async () => {
    try {
      await withdrawConsentMutation.mutateAsync({ consentType: "facial_recognition" });
      toast.success("Biometric consent withdrawn (GDPR Art. 7(3))");
      setDetectedPersons([]);
      biometricConsentQuery.refetch();
    } catch (err: any) { toast.error(err.message || "Failed to withdraw consent"); }
  };

  const handleDetectFaces = async () => {
    const urls = mode === "video"
      ? videoEntries.filter((e) => e.frameDataUrl).map((e) => e.frameDataUrl!).slice(0, 20)
      : imageUrls.slice(0, 20);
    if (urls.length === 0) { toast.error("No images available for face detection"); return; }
    setDetectingFaces(true);
    try {
      const result = await detectFacesMutation.mutateAsync({
        imageUrls: urls,
        persons: persons.filter((p) => p.label.trim() && p.description.trim()),
      });
      setDetectedPersons(result.persons);
      toast.success(`${result.persons.length} persons detected`);
    } catch (err: any) { toast.error(err.message || "Face detection failed"); }
    finally { setDetectingFaces(false); }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // NEW: Timeline Comparison Handlers
  // ═══════════════════════════════════════════════════════════════════════════

  const handleCompareTimelines = async () => {
    const currentEntries = mode === "video" ? videoEntries : imageEntries;
    if (currentEntries.length === 0) { toast.error("Current timeline has no entries"); return; }

    // Parse timeline B from text
    const bLines = compareTimelineBText.trim().split("\n").filter((l) => l.trim());
    if (bLines.length === 0) { toast.error("Please enter Timeline B entries"); return; }

    const bEntries = bLines.map((line) => {
      const parts = line.split("|").map((p) => p.trim());
      return {
        timestamp: parts[0] || "Unknown",
        cameraName: parts[1] || undefined,
        location: parts[2] || undefined,
        description: parts[3] || parts[1] || line,
      };
    });

    setComparing(true);
    try {
      const result = await compareTimelinesMutation.mutateAsync({
        timelineA: {
          name: "Current Analysis",
          entries: currentEntries.map((e) => ({
            timestamp: e.timestamp,
            cameraName: e.cameraName,
            location: "videoSeconds" in e ? (e as VideoTimelineEntry).location : undefined,
            description: e.description,
          })),
        },
        timelineB: {
          name: compareTimelineBName || "Comparison Timeline",
          entries: bEntries,
        },
      });
      setComparisonPatterns(result.patterns);
      setComparisonSummary(result.summary);
      setShowCompareDialog(false);
      toast.success(`${result.patterns.length} patterns identified`);
    } catch (err: any) { toast.error(err.message || "Comparison failed"); }
    finally { setComparing(false); }
  };

  const handleSaveComparison = async () => {
    const currentEntries = mode === "video" ? videoEntries : imageEntries;
    try {
      await saveComparisonMutation.mutateAsync({
        name: `Comparison — ${new Date().toLocaleDateString()}`,
        description: comparisonSummary.slice(0, 500),
        timelineA: JSON.stringify(currentEntries.map((e) => ({ timestamp: e.timestamp, cameraName: e.cameraName, description: e.description }))),
        timelineB: compareTimelineBText,
        patterns: JSON.stringify(comparisonPatterns),
      });
      toast.success("Comparison saved");
      listComparisonsQuery.refetch();
    } catch (err: any) { toast.error(err.message || "Failed to save comparison"); }
  };

  // ─── Render ──────────────────────────────────────────────────────────────

  const entries = mode === "video" ? videoEntries : imageEntries;
  const hasResults = entries.length > 0;

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 cursor-pointer hover:bg-muted/30 transition-colors" role="button" tabIndex={0} onClick={() => setCollapsed(!collapsed)}>
        <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-cyan-400" />
          AI Timeline from Video / Images
          <Badge variant="outline" className="text-[10px] ml-1 border-cyan-500/40 text-cyan-400">AI-Powered</Badge>
        </h2>
        {collapsed ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronUp className="w-4 h-4 text-muted-foreground" />}
      </div>

      {!collapsed && (
        <div className="px-5 pb-5 space-y-4">
          {/* Mode Toggle + Feature Tabs */}
          <div className="flex gap-2 flex-wrap">
            <Button variant={mode === "video" ? "default" : "outline"} size="sm"
              onClick={() => { setMode("video"); setActiveTab(videoEntries.length > 0 ? "player" : "upload"); }}
              className={mode === "video" ? "bg-cyan-600 hover:bg-cyan-700" : ""}>
              <Video className="w-3.5 h-3.5 mr-1.5" /> Video
            </Button>
            <Button variant={mode === "image" ? "default" : "outline"} size="sm"
              onClick={() => { setMode("image"); setActiveTab("upload"); }}
              className={mode === "image" ? "bg-emerald-600 hover:bg-emerald-700" : ""}>
              <Image className="w-3.5 h-3.5 mr-1.5" /> Images
            </Button>

            {hasResults && (
              <>
                <div className="w-px bg-border mx-1" />
                {mode === "video" && (
                  <Button variant={activeTab === "player" ? "default" : "outline"} size="sm" onClick={() => setActiveTab("player")}
                    className={activeTab === "player" ? "bg-purple-600 hover:bg-purple-700" : ""}>
                    <Play className="w-3.5 h-3.5 mr-1.5" /> Player
                  </Button>
                )}
                {cameraNames.length > 1 && (
                  <Button variant={activeTab === "correlation" ? "default" : "outline"} size="sm" onClick={() => setActiveTab("correlation")}
                    className={activeTab === "correlation" ? "bg-amber-600 hover:bg-amber-700" : ""}>
                    <Layers className="w-3.5 h-3.5 mr-1.5" /> Multi-Camera
                  </Button>
                )}
                <Button variant={activeTab === "evidence" ? "default" : "outline"} size="sm" onClick={() => setActiveTab("evidence")}
                  className={activeTab === "evidence" ? "bg-blue-600 hover:bg-blue-700" : ""}>
                  <Link2 className="w-3.5 h-3.5 mr-1.5" /> Evidence Chain
                </Button>
                <Button variant={activeTab === "faces" ? "default" : "outline"} size="sm" onClick={() => setActiveTab("faces")}
                  className={activeTab === "faces" ? "bg-rose-600 hover:bg-rose-700" : ""}>
                  <Scan className="w-3.5 h-3.5 mr-1.5" /> Face Detection
                </Button>
                <Button variant={activeTab === "compare" ? "default" : "outline"} size="sm" onClick={() => setActiveTab("compare")}
                  className={activeTab === "compare" ? "bg-indigo-600 hover:bg-indigo-700" : ""}>
                  <GitCompare className="w-3.5 h-3.5 mr-1.5" /> Compare
                </Button>
              </>
            )}
          </div>

          {/* Description */}
          <div className="text-xs text-muted-foreground bg-muted/40 rounded-lg p-3 border border-border">
            {activeTab === "evidence" ? "Register AI-generated timeline entries as formal evidence with chain-of-custody tracking, SHA-256 integrity hashing, GDPR-compliant retention policies, and full audit trail."
              : activeTab === "faces" ? "GDPR-compliant person detection using AI vision. Requires explicit biometric processing consent (GDPR Art. 9, EU AI Act Art. 26). No biometric templates are stored — analysis is session-only."
              : activeTab === "compare" ? "Compare the current AI timeline against a second timeline from a different incident, date, or camera system. The AI identifies temporal, behavioral, subject, and location patterns."
              : mode === "video" ? "Upload a CCTV video file (MP4/MOV/AVI, up to 500MB). The AI will analyze the entire footage and generate a chronological timeline with timestamps, camera names, locations, and descriptions."
              : "Upload up to 200 CCTV screenshots. The AI will analyze each image and return a timeline entry with the timestamp from the camera overlay, full camera name, and a description."}
          </div>

          {/* Analysis Guidance + Person ID (shown on upload tab) */}
          {activeTab === "upload" && (
            <>
              <div>
                <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5 mb-1.5">
                  <Eye className="w-3.5 h-3.5" /> ANALYSIS GUIDANCE
                </label>
                <Textarea rows={2} placeholder='e.g., "Track the red pencil case throughout the footage"' value={guidance} onChange={(e) => setGuidance(e.target.value)} className="text-sm" />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5"><User className="w-3.5 h-3.5" /> PERSON IDENTIFICATION</label>
                  <Button variant="outline" size="sm" onClick={addPerson} className="text-xs h-7 text-emerald-400 border-emerald-500/30"><Plus className="w-3 h-3 mr-1" /> Add Person</Button>
                </div>
                {persons.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">No persons defined. Add people with labels and physical descriptions so the AI uses consistent identifiers.</p>
                ) : (
                  <div className="space-y-2">
                    {persons.map((p) => (
                      <div key={p.id} className="flex gap-2 items-center">
                        <Input placeholder="Label (e.g., Subject 1)" value={p.label} onChange={(e) => updatePerson(p.id, "label", e.target.value)} className="w-36 text-xs" />
                        <Input placeholder="Physical description" value={p.description} onChange={(e) => updatePerson(p.id, "description", e.target.value)} className="flex-1 text-xs" />
                        <Button variant="ghost" size="sm" onClick={() => removePerson(p.id)} className="text-muted-foreground hover:text-red-400 h-7 w-7 p-0"><X className="w-3.5 h-3.5" /></Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* ════════════════════════════════════════════════════════════════════
              UPLOAD TAB
          ════════════════════════════════════════════════════════════════════ */}
          {activeTab === "upload" && (
            <>
              {mode === "video" ? (
                <div>
                  {!videoFile ? (
                    <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-border rounded-lg p-8 cursor-pointer hover:border-cyan-500/50 hover:bg-muted/20 transition-colors"
                      onDragOver={(e) => e.preventDefault()} onDrop={handleVideoDrop}>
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
                        <Button variant="ghost" size="sm" onClick={() => { setVideoFile(null); setVideoPreviewUrl(null); setVideoEntries([]); }} className="text-muted-foreground hover:text-red-400"><X className="w-4 h-4" /></Button>
                      </div>
                      {videoPreviewUrl && (<><video ref={videoRef} src={videoPreviewUrl} className="hidden" crossOrigin="anonymous" preload="auto" /><canvas ref={canvasRef} className="hidden" /></>)}
                      {(uploading || analyzing) && (
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs text-muted-foreground"><span>{uploading ? "Uploading..." : "Analyzing with AI..."}</span><span>{uploadProgress}%</span></div>
                          <div className="h-2 bg-muted rounded-full overflow-hidden"><div className="h-full bg-cyan-500 rounded-full transition-all duration-300" style={{ width: `${uploadProgress}%` }} /></div>
                        </div>
                      )}
                      {!hasResults && !uploading && !analyzing && (
                        <Button onClick={uploadAndAnalyzeVideo} className="w-full bg-cyan-600 hover:bg-cyan-700"><Sparkles className="w-4 h-4 mr-2" /> Analyze Video with AI</Button>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  {imageFiles.length === 0 ? (
                    <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-border rounded-lg p-8 cursor-pointer hover:border-emerald-500/50 hover:bg-muted/20 transition-colors"
                      onDragOver={(e) => e.preventDefault()} onDrop={handleImageDrop}>
                      <Image className="w-8 h-8 text-muted-foreground opacity-60" />
                      <span className="text-sm text-muted-foreground">Drop CCTV screenshots here or click to browse</span>
                      <span className="text-xs text-muted-foreground/60">JPEG, PNG, WebP — up to 200 images</span>
                      <input type="file" accept="image/*" multiple className="hidden" onChange={handleImageSelect} />
                    </label>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg border border-border">
                        <Image className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                        <div className="flex-1"><p className="text-sm font-medium">{imageFiles.length} images selected</p><p className="text-xs text-muted-foreground">{(imageFiles.reduce((s, f) => s + f.size, 0) / (1024 * 1024)).toFixed(1)} MB total</p></div>
                        <Button variant="ghost" size="sm" onClick={() => { setImageFiles([]); setImagePreviews([]); setImageEntries([]); }} className="text-muted-foreground hover:text-red-400"><X className="w-4 h-4" /></Button>
                      </div>
                      {imagePreviews.length > 0 && (
                        <div className="grid grid-cols-8 gap-1.5 max-h-32 overflow-y-auto">
                          {imagePreviews.slice(0, 24).map((url, i) => (<img key={i} src={url} className="w-full h-12 object-cover rounded border border-border" />))}
                          {imagePreviews.length > 24 && (<div className="w-full h-12 rounded border border-border bg-muted/50 flex items-center justify-center text-xs text-muted-foreground">+{imagePreviews.length - 24}</div>)}
                        </div>
                      )}
                      {(uploading || analyzing) && (
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs text-muted-foreground"><span>{uploading ? "Uploading images..." : "Analyzing with AI..."}</span><span>{uploadProgress}%</span></div>
                          <div className="h-2 bg-muted rounded-full overflow-hidden"><div className="h-full bg-emerald-500 rounded-full transition-all duration-300" style={{ width: `${uploadProgress}%` }} /></div>
                        </div>
                      )}
                      {!hasResults && !uploading && !analyzing && (
                        <Button onClick={uploadAndAnalyzeImages} className="w-full bg-emerald-600 hover:bg-emerald-700"><Sparkles className="w-4 h-4 mr-2" /> Analyze Images with AI</Button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* ════════════════════════════════════════════════════════════════════
              PLAYER TAB
          ════════════════════════════════════════════════════════════════════ */}
          {activeTab === "player" && mode === "video" && videoPreviewUrl && (
            <div className="space-y-3">
              <div className={`relative bg-black rounded-lg overflow-hidden ${playerFullscreen ? "fixed inset-0 z-50" : ""}`}>
                <video ref={playerRef} src={videoPreviewUrl} className="w-full max-h-[400px] object-contain"
                  onTimeUpdate={handleTimeUpdate} onLoadedMetadata={handleLoadedMetadata}
                  onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)} />
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-3">
                  <div className="relative h-3 bg-white/20 rounded-full cursor-pointer mb-2 group" role="button" tabIndex={0} onClick={handleProgressClick}>
                    <div className="absolute top-0 left-0 h-full bg-cyan-500 rounded-full" style={{ width: duration ? `${(currentTime / duration) * 100}%` : "0%" }} />
                    {videoEntries.map((entry, idx) => (
                      <div key={idx} className="absolute top-[-2px] w-2.5 h-[calc(100%+4px)] rounded-sm cursor-pointer hover:scale-y-150 transition-transform"
                        style={{ left: duration ? `${(entry.videoSeconds / duration) * 100}%` : "0%", backgroundColor: activeMarker === idx ? "#f59e0b" : "#ef4444", transform: "translateX(-50%)" }}
                        title={`${entry.timestamp} — ${entry.description.slice(0, 60)}`}
                        onClick={(e) => { e.stopPropagation(); seekToEntry(entry); setActiveMarker(idx); }} />
                    ))}
                    <div className="absolute top-[-3px] w-3.5 h-[calc(100%+6px)] bg-white rounded-full shadow-lg" style={{ left: duration ? `${(currentTime / duration) * 100}%` : "0%", transform: "translateX(-50%)" }} />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="sm" onClick={skipToPrev} className="text-white h-7 w-7 p-0 hover:bg-white/20"><SkipBack className="w-4 h-4" /></Button>
                      <Button variant="ghost" size="sm" onClick={togglePlay} className="text-white h-8 w-8 p-0 hover:bg-white/20">{isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}</Button>
                      <Button variant="ghost" size="sm" onClick={skipToNext} className="text-white h-7 w-7 p-0 hover:bg-white/20"><SkipForward className="w-4 h-4" /></Button>
                      <span className="text-xs text-white/80 ml-2">{formatSeconds(currentTime)} / {formatSeconds(duration)}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Badge variant="outline" className="text-[10px] border-red-500/40 text-red-400">{videoEntries.length} markers</Badge>
                      <Button variant="ghost" size="sm" onClick={() => setPlayerFullscreen(!playerFullscreen)} className="text-white h-7 w-7 p-0 hover:bg-white/20">
                        {playerFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
              {activeMarker !== null && videoEntries[activeMarker] && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                  <div className="flex items-start gap-3">
                    {videoEntries[activeMarker].frameDataUrl && (<img src={videoEntries[activeMarker].frameDataUrl} className="w-24 h-16 object-cover rounded border border-border flex-shrink-0" />)}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-400"><Clock className="w-2.5 h-2.5 mr-0.5" /> {videoEntries[activeMarker].timestamp}</Badge>
                        <Badge variant="outline" className="text-[10px] border-purple-500/30 text-purple-400"><Play className="w-2.5 h-2.5 mr-0.5" /> {formatSeconds(videoEntries[activeMarker].videoSeconds)}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground flex items-center gap-1"><Camera className="w-3 h-3" /> {videoEntries[activeMarker].cameraName}</p>
                      <p className="text-sm text-foreground mt-0.5">{videoEntries[activeMarker].description}</p>
                      {videoEntries[activeMarker].annotation && (<p className="text-xs text-amber-400 mt-1 flex items-center gap-1"><StickyNote className="w-3 h-3" /> {videoEntries[activeMarker].annotation}</p>)}
                    </div>
                    <div className="flex flex-col gap-1 flex-shrink-0">
                      <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => { setAnnotatingIdx(activeMarker); setAnnotationText(videoEntries[activeMarker].annotation || ""); }}>
                        <MessageSquarePlus className="w-3 h-3 mr-1" /> Annotate
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs h-7 text-primary" onClick={() => insertSingleEntry(videoEntries[activeMarker])}>
                        <ArrowDownToLine className="w-3 h-3 mr-1" /> Insert
                      </Button>
                    </div>
                  </div>
                </div>
              )}
              {annotatingIdx !== null && (
                <div className="p-3 bg-muted/30 border border-border rounded-lg space-y-2">
                  <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5"><MessageSquarePlus className="w-3.5 h-3.5" /> Add Annotation to Entry #{annotatingIdx + 1}</label>
                  <Textarea rows={2} placeholder="Add your manual observation or note..." value={annotationText} onChange={(e) => setAnnotationText(e.target.value)} className="text-sm" />
                  <div className="flex gap-2 justify-end">
                    <Button variant="outline" size="sm" onClick={() => { setAnnotatingIdx(null); setAnnotationText(""); }}>Cancel</Button>
                    <Button size="sm" onClick={() => saveAnnotation(annotatingIdx)} className="bg-amber-600 hover:bg-amber-700"><StickyNote className="w-3 h-3 mr-1" /> Save Note</Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════════
              MULTI-CAMERA CORRELATION TAB
          ════════════════════════════════════════════════════════════════════ */}
          {activeTab === "correlation" && allEntries.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2"><Layers className="w-4 h-4 text-amber-400" /> Multi-Camera Correlation ({cameraNames.length} cameras, {allEntries.length} events)</h3>
                <div className="flex items-center gap-2">
                  <Filter className="w-3.5 h-3.5 text-muted-foreground" />
                  <select className="text-xs bg-muted border border-border rounded px-2 py-1 text-foreground" value={correlationFilter} onChange={(e) => setCorrelationFilter(e.target.value)}>
                    <option value="all">All Cameras</option>
                    {cameraNames.map((cam) => (<option key={cam} value={cam}>{cam.length > 40 ? cam.slice(0, 40) + "..." : cam}</option>))}
                  </select>
                </div>
              </div>
              <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
                {Array.from(filteredCorrelation.entries()).map(([camName, camEntries]) => {
                  const isExpanded = correlationExpanded.has(camName);
                  const sorted = [...camEntries].sort((a, b) => "videoSeconds" in a && "videoSeconds" in b ? (a as VideoTimelineEntry).videoSeconds - (b as VideoTimelineEntry).videoSeconds : a.timestamp.localeCompare(b.timestamp));
                  return (
                    <div key={camName} className="border border-border rounded-lg overflow-hidden">
                      <div className="flex items-center justify-between px-3 py-2 bg-muted/30 cursor-pointer hover:bg-muted/50 transition-colors" role="button" tabIndex={0} onClick={() => toggleCorrelationCamera(camName)}>
                        <div className="flex items-center gap-2"><Camera className="w-4 h-4 text-amber-400" /><span className="text-xs font-semibold text-foreground truncate max-w-[400px]">{camName}</span><Badge variant="outline" className="text-[10px]">{camEntries.length} events</Badge></div>
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                      </div>
                      {isExpanded && (
                        <div className="p-2 space-y-1.5">
                          {sorted.map((entry, idx) => {
                            const isVideo = "videoSeconds" in entry;
                            const ve = entry as VideoTimelineEntry;
                            return (
                              <div key={idx} className="flex items-start gap-2 p-2 bg-muted/10 rounded border border-border/50">
                                {isVideo && ve.frameDataUrl ? (<img src={ve.frameDataUrl} className="w-16 h-10 object-cover rounded border border-border flex-shrink-0" />) : !isVideo && (entry as ImageTimelineEntry).imageUrl ? (<img src={(entry as ImageTimelineEntry).imageUrl} className="w-16 h-10 object-cover rounded border border-border flex-shrink-0" />) : (<div className="w-16 h-10 rounded border border-border bg-muted/50 flex items-center justify-center flex-shrink-0"><Camera className="w-3.5 h-3.5 text-muted-foreground/40" /></div>)}
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-1.5 mb-0.5">
                                    <Badge variant="outline" className="text-[9px] border-blue-500/30 text-blue-400">{entry.timestamp}</Badge>
                                    {isVideo && (<Badge variant="outline" className="text-[9px] border-purple-500/30 text-purple-400">{formatSeconds(ve.videoSeconds)}</Badge>)}
                                  </div>
                                  <p className="text-xs text-foreground line-clamp-2">{entry.description}</p>
                                </div>
                                <div className="flex gap-0.5 flex-shrink-0">
                                  {isVideo && (<Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => { setActiveTab("player"); seekToEntry(ve); setActiveMarker(videoEntries.indexOf(ve)); }}><Play className="w-3 h-3" /></Button>)}
                                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-primary" onClick={() => insertSingleEntry(entry)}><ArrowDownToLine className="w-3 h-3" /></Button>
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
              EVIDENCE CHAIN TAB (NEW)
          ════════════════════════════════════════════════════════════════════ */}
          {activeTab === "evidence" && (
            <div className="space-y-4">
              {/* Stats */}
              {evidenceStatsQuery.data && (
                <div className="grid grid-cols-4 gap-3">
                  <div className="p-3 bg-muted/30 rounded-lg border border-border text-center">
                    <p className="text-2xl font-bold text-foreground">{evidenceStatsQuery.data.totalItems}</p>
                    <p className="text-[10px] text-muted-foreground">Total Items</p>
                  </div>
                  <div className="p-3 bg-muted/30 rounded-lg border border-border text-center">
                    <p className="text-2xl font-bold text-foreground">{evidenceStatsQuery.data.bySource?.length ?? 0}</p>
                    <p className="text-[10px] text-muted-foreground">Source Types</p>
                  </div>
                  <div className="p-3 bg-muted/30 rounded-lg border border-border text-center">
                    <p className="text-2xl font-bold text-green-400">{evidenceStatsQuery.data.byStatus?.find((s: any) => s.status === "active")?.cnt ?? 0}</p>
                    <p className="text-[10px] text-muted-foreground">Active</p>
                  </div>
                  <div className="p-3 bg-muted/30 rounded-lg border border-border text-center">
                    <p className={`text-2xl font-bold ${evidenceStatsQuery.data.retentionExpired > 0 ? "text-red-400" : "text-muted-foreground"}`}>{evidenceStatsQuery.data.retentionExpired}</p>
                    <p className="text-[10px] text-muted-foreground">Retention Expired</p>
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-2 flex-wrap">
                <Button size="sm" onClick={() => setShowEvidenceDialog(true)} className="bg-blue-600 hover:bg-blue-700" disabled={!hasResults}>
                  <Link2 className="w-3.5 h-3.5 mr-1.5" /> Register Timeline as Evidence
                </Button>
                <Button variant="outline" size="sm" onClick={() => evidenceListQuery.refetch()}>
                  <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Refresh
                </Button>
              </div>

              {/* Evidence list */}
              {evidenceListQuery.data?.items && evidenceListQuery.data.items.length > 0 && (
                <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                  {evidenceListQuery.data.items.map((item: any) => (
                    <div key={item.id} className="flex items-start gap-3 p-3 bg-muted/20 rounded-lg border border-border">
                      <div className="flex-shrink-0 mt-0.5">
                        {item.status === "active" ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <AlertTriangle className="w-4 h-4 text-amber-400" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <Badge variant="outline" className="text-[10px]"><Hash className="w-2.5 h-2.5 mr-0.5" /> {item.id}</Badge>
                          <Badge variant="outline" className={`text-[10px] ${CLASSIFICATIONS.find((c) => c.value === item.classification)?.color ?? ""}`}>
                            <Lock className="w-2.5 h-2.5 mr-0.5" /> {item.classification}
                          </Badge>
                          <Badge variant="outline" className="text-[10px]">{item.sourceType}</Badge>
                          <Badge variant="outline" className="text-[10px] border-blue-500/30 text-blue-400"><Clock className="w-2.5 h-2.5 mr-0.5" /> {item.timestamp}</Badge>
                        </div>
                        <p className="text-xs text-foreground line-clamp-2">{item.description}</p>
                        <p className="text-[10px] text-muted-foreground mt-1">SHA-256: {item.sha256Hash?.slice(0, 24)}... | Retention: {item.retentionDays}d | By: {item.registeredByName}</p>
                      </div>
                      <Button variant="outline" size="sm" className="text-xs h-7 flex-shrink-0" onClick={() => handleVerifyEvidence(item.id)}>
                        <ShieldCheck className="w-3 h-3 mr-1" /> Verify
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {/* GDPR notice */}
              <div className="p-3 bg-blue-500/5 border border-blue-500/20 rounded-lg">
                <div className="flex items-start gap-2">
                  <Shield className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
                  <div className="text-[11px] text-muted-foreground">
                    <p className="font-semibold text-blue-400 mb-1">GDPR Compliance Notice</p>
                    <p>Evidence chain entries include SHA-256 integrity hashing, chain-of-custody audit trail, configurable retention periods, and soft-delete with purge scheduling. All access is logged per GDPR Art. 30 (Records of Processing Activities). Data subjects may exercise their rights under Art. 15-22 through the GDPR Compliance Dashboard.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════════
              FACE DETECTION TAB (NEW)
          ════════════════════════════════════════════════════════════════════ */}
          {activeTab === "faces" && (
            <div className="space-y-4">
              {/* Consent status */}
              {biometricConsentQuery.data && (
                <div className={`p-4 rounded-lg border ${biometricConsentQuery.data.hasConsent ? "bg-green-500/5 border-green-500/20" : "bg-red-500/5 border-red-500/20"}`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {biometricConsentQuery.data.hasConsent ? <ShieldCheck className="w-5 h-5 text-green-400" /> : <ShieldAlert className="w-5 h-5 text-red-400" />}
                      <div>
                        <p className="text-sm font-semibold text-foreground">{biometricConsentQuery.data.hasConsent ? "Biometric Consent Active" : "Consent Required"}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {biometricConsentQuery.data.hasConsent
                            ? `Lawful basis: ${biometricConsentQuery.data.consent?.lawfulBasis} | Region: ${biometricConsentQuery.data.consent?.region}`
                            : "Facial recognition requires explicit consent under GDPR Art. 9 and EU AI Act Art. 26"}
                        </p>
                      </div>
                    </div>
                    {biometricConsentQuery.data.hasConsent ? (
                      <Button variant="outline" size="sm" className="text-xs text-red-400 border-red-500/30" onClick={handleWithdrawConsent}>
                        <Unlock className="w-3 h-3 mr-1" /> Withdraw Consent
                      </Button>
                    ) : (
                      <Button size="sm" className="bg-green-600 hover:bg-green-700 text-xs" onClick={() => setShowConsentDialog(true)}>
                        <Lock className="w-3 h-3 mr-1" /> Grant Consent
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {/* Detection controls */}
              {biometricConsentQuery.data?.hasConsent && (
                <div className="flex gap-2 flex-wrap">
                  <Button size="sm" onClick={handleDetectFaces} disabled={detectingFaces || !hasResults} className="bg-rose-600 hover:bg-rose-700">
                    {detectingFaces ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Scan className="w-3.5 h-3.5 mr-1.5" />}
                    {detectingFaces ? "Detecting..." : "Run Face Detection"}
                  </Button>
                  <p className="text-[11px] text-muted-foreground self-center">Analyzes up to 20 frames/images. No biometric templates stored.</p>
                </div>
              )}

              {/* Detected persons */}
              {detectedPersons.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2"><UserSearch className="w-4 h-4 text-rose-400" /> Detected Persons ({detectedPersons.length})</h3>
                  <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                    {detectedPersons.map((person, idx) => (
                      <div key={idx} className="p-3 bg-muted/20 rounded-lg border border-border">
                        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                          <Badge variant="outline" className="text-[10px]"><User className="w-2.5 h-2.5 mr-0.5" /> Person {person.personIndex + 1}</Badge>
                          <Badge variant="outline" className={`text-[10px] ${person.confidence === "high" ? "text-green-400 border-green-500/30" : person.confidence === "medium" ? "text-amber-400 border-amber-500/30" : "text-red-400 border-red-500/30"}`}>
                            {person.confidence} confidence
                          </Badge>
                          {person.matchLabel && (<Badge variant="outline" className="text-[10px] text-cyan-400 border-cyan-500/30"><CheckCircle2 className="w-2.5 h-2.5 mr-0.5" /> Matches: {person.matchLabel}</Badge>)}
                        </div>
                        <p className="text-xs text-foreground">{person.description}</p>
                        <p className="text-[10px] text-muted-foreground mt-1">Bounding box: ({person.boundingBox.x.toFixed(0)}%, {person.boundingBox.y.toFixed(0)}%) — {person.boundingBox.width.toFixed(0)}% x {person.boundingBox.height.toFixed(0)}%</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* GDPR compliance info */}
              <div className="p-3 bg-rose-500/5 border border-rose-500/20 rounded-lg">
                <div className="flex items-start gap-2">
                  <Scale className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
                  <div className="text-[11px] text-muted-foreground space-y-1">
                    <p className="font-semibold text-rose-400">Biometric Data Processing — Legal Framework</p>
                    <p><strong>GDPR Art. 9:</strong> Biometric data for identification is "special category" data requiring explicit consent or Art. 9(2) exemption.</p>
                    <p><strong>EU AI Act Art. 26:</strong> Real-time biometric identification in public spaces is prohibited except for targeted search for victims, prevention of threats, and locating suspects.</p>
                    <p><strong>EDPB Guidelines 05/2022:</strong> Facial recognition for law enforcement requires necessity, proportionality, and a Data Protection Impact Assessment (DPIA).</p>
                    <p><strong>UK Data Protection Act 2018 s.35:</strong> Biometric processing for law enforcement requires "strict necessity" and an Appropriate Policy Document.</p>
                    <p><strong>This system:</strong> Uses AI vision for physical description only (clothing, build, accessories). No biometric templates are created, stored, or compared. All processing is session-scoped.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════════
              TIMELINE COMPARISON TAB (NEW)
          ════════════════════════════════════════════════════════════════════ */}
          {activeTab === "compare" && (
            <div className="space-y-4">
              <div className="flex gap-2 flex-wrap">
                <Button size="sm" onClick={() => setShowCompareDialog(true)} disabled={!hasResults} className="bg-indigo-600 hover:bg-indigo-700">
                  <GitCompare className="w-3.5 h-3.5 mr-1.5" /> New Comparison
                </Button>
                {comparisonPatterns.length > 0 && (
                  <Button variant="outline" size="sm" onClick={handleSaveComparison}>
                    <Archive className="w-3.5 h-3.5 mr-1.5" /> Save Comparison
                  </Button>
                )}
              </div>

              {/* Comparison results */}
              {comparisonSummary && (
                <div className="p-3 bg-indigo-500/10 border border-indigo-500/30 rounded-lg">
                  <h4 className="text-xs font-semibold text-indigo-400 mb-1 flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5" /> AI Analysis Summary</h4>
                  <p className="text-sm text-foreground">{comparisonSummary}</p>
                </div>
              )}

              {comparisonPatterns.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2"><TrendingUp className="w-4 h-4 text-indigo-400" /> Identified Patterns ({comparisonPatterns.length})</h3>
                  <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                    {comparisonPatterns.map((pattern, idx) => (
                      <div key={idx} className={`p-3 rounded-lg border ${SEVERITY_COLORS[pattern.severity] || "border-border bg-muted/20"}`}>
                        <div className="flex items-center gap-2 mb-1.5">
                          {PATTERN_ICONS[pattern.type] || <AlertCircle className="w-3.5 h-3.5" />}
                          <span className="text-xs font-semibold">{pattern.title}</span>
                          <Badge variant="outline" className="text-[10px]">{pattern.type}</Badge>
                          <Badge variant="outline" className={`text-[10px] ${SEVERITY_COLORS[pattern.severity]?.split(" ").slice(0, 2).join(" ") || ""}`}>{pattern.severity}</Badge>
                        </div>
                        <p className="text-xs text-foreground">{pattern.description}</p>
                        <div className="flex gap-4 mt-1.5 text-[10px] text-muted-foreground">
                          <span>Timeline A entries: [{pattern.timelineAEntries.join(", ")}]</span>
                          <span>Timeline B entries: [{pattern.timelineBEntries.join(", ")}]</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Saved comparisons */}
              {listComparisonsQuery.data && listComparisonsQuery.data.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-muted-foreground">Saved Comparisons</h3>
                  {listComparisonsQuery.data.map((comp: any) => (
                    <div key={comp.id} className="flex items-center gap-3 p-2 bg-muted/20 rounded border border-border">
                      <GitCompare className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium truncate">{comp.name}</p>
                        <p className="text-[10px] text-muted-foreground">{new Date(comp.createdAt).toLocaleDateString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════════
              RESULTS LIST + EXPORT (shared across upload/player tabs)
          ════════════════════════════════════════════════════════════════════ */}
          {hasResults && (activeTab === "upload" || activeTab === "player") && (
            <div className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2"><FileText className="w-4 h-4 text-primary" /> AI-Generated Timeline ({entries.length} entries)</h3>
                <div className="flex gap-2 flex-wrap">
                  <Button variant="outline" size="sm" onClick={exportToCsv} className="text-xs"><Table className="w-3 h-3 mr-1" /> CSV</Button>
                  <Button variant="outline" size="sm" onClick={exportToPdf} className="text-xs"><Download className="w-3 h-3 mr-1" /> PDF</Button>
                  <div className="w-px bg-border" />
                  <Button variant="outline" size="sm" onClick={() => { if (mode === "video") { setVideoEntries([]); uploadAndAnalyzeVideo(); } else { setImageEntries([]); uploadAndAnalyzeImages(); } }} className="text-xs"><RotateCcw className="w-3 h-3 mr-1" /> Re-analyze</Button>
                  <Button size="sm" onClick={mode === "video" ? insertAllVideoEntries : insertAllImageEntries} className="text-xs bg-primary"><ArrowDownToLine className="w-3 h-3 mr-1" /> Insert All</Button>
                </div>
              </div>
              <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                {entries.map((entry, idx) => {
                  const isVideo = "videoSeconds" in entry;
                  const ve = entry as VideoTimelineEntry; const ie = entry as ImageTimelineEntry;
                  const isExp = expandedEntries.has(idx);
                  return (
                    <div key={idx} className="border border-border rounded-lg overflow-hidden bg-muted/20">
                      <div className="flex items-start gap-3 p-3 cursor-pointer hover:bg-muted/30 transition-colors" role="button" tabIndex={0} onClick={() => toggleExpanded(idx)}>
                        {isVideo && ve.frameDataUrl ? (<img src={ve.frameDataUrl} className="w-20 h-14 object-cover rounded border border-border flex-shrink-0" />) : !isVideo && ie.imageUrl ? (<img src={ie.imageUrl} className="w-20 h-14 object-cover rounded border border-border flex-shrink-0" />) : (<div className="w-20 h-14 rounded border border-border bg-muted/50 flex items-center justify-center flex-shrink-0"><Camera className="w-5 h-5 text-muted-foreground/40" /></div>)}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                            <Badge variant="outline" className="text-[10px] border-blue-500/30 text-blue-400"><Clock className="w-2.5 h-2.5 mr-0.5" /> {entry.timestamp}</Badge>
                            {isVideo && (<Badge variant="outline" className="text-[10px] border-purple-500/30 text-purple-400"><Play className="w-2.5 h-2.5 mr-0.5" /> {formatSeconds(ve.videoSeconds)}</Badge>)}
                            {entry.annotation && (<Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-400"><StickyNote className="w-2.5 h-2.5 mr-0.5" /> Annotated</Badge>)}
                          </div>
                          <p className="text-xs text-muted-foreground truncate flex items-center gap-1"><Camera className="w-3 h-3 flex-shrink-0" /> {entry.cameraName}</p>
                          <p className="text-sm text-foreground line-clamp-2 mt-0.5">{entry.description}</p>
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={(e) => { e.stopPropagation(); setAnnotatingIdx(idx); setAnnotationText(entry.annotation || ""); }}><MessageSquarePlus className="w-3.5 h-3.5" /></Button>
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={(e) => { e.stopPropagation(); copyEntryToClipboard(entry); }}><Copy className="w-3.5 h-3.5" /></Button>
                          {isVideo && (<Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={(e) => { e.stopPropagation(); setActiveTab("player"); seekToEntry(ve); setActiveMarker(idx); }}><Play className="w-3.5 h-3.5" /></Button>)}
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-primary" onClick={(e) => { e.stopPropagation(); insertSingleEntry(entry); }}><ArrowDownToLine className="w-3.5 h-3.5" /></Button>
                          {isExp ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                        </div>
                      </div>
                      {isExp && (
                        <div className="px-3 pb-3 pt-1 border-t border-border bg-muted/10">
                          {isVideo && ve.frameDataUrl && (<img src={ve.frameDataUrl} className="w-full max-h-64 object-contain rounded border border-border mb-2" />)}
                          {!isVideo && ie.imageUrl && (<img src={ie.imageUrl} className="w-full max-h-64 object-contain rounded border border-border mb-2" />)}
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div><span className="text-muted-foreground">Timestamp:</span><span className="ml-1 text-foreground">{entry.timestamp}</span></div>
                            {isVideo && (<div><span className="text-muted-foreground">Video Position:</span><span className="ml-1 text-foreground">{formatSeconds(ve.videoSeconds)}</span></div>)}
                            <div className="col-span-2"><span className="text-muted-foreground">Camera:</span><span className="ml-1 text-foreground">{entry.cameraName}</span></div>
                            {isVideo && ve.location && (<div className="col-span-2"><span className="text-muted-foreground">Location:</span><span className="ml-1 text-foreground">{ve.location}</span></div>)}
                            <div className="col-span-2"><span className="text-muted-foreground">Description:</span><span className="ml-1 text-foreground">{entry.description}</span></div>
                            {entry.annotation && (<div className="col-span-2"><span className="text-muted-foreground">Analyst Note:</span><span className="ml-1 text-amber-400">{entry.annotation}</span></div>)}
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
              <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5"><MessageSquarePlus className="w-3.5 h-3.5" /> Add Annotation to Entry #{annotatingIdx + 1}</label>
              <Textarea rows={2} placeholder="Add your manual observation or note..." value={annotationText} onChange={(e) => setAnnotationText(e.target.value)} className="text-sm" />
              <div className="flex gap-2 justify-end">
                <Button variant="outline" size="sm" onClick={() => { setAnnotatingIdx(null); setAnnotationText(""); }}>Cancel</Button>
                <Button size="sm" onClick={() => saveAnnotation(annotatingIdx)} className="bg-amber-600 hover:bg-amber-700"><StickyNote className="w-3 h-3 mr-1" /> Save Note</Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════
          DIALOGS
      ════════════════════════════════════════════════════════════════════════ */}

      {/* Evidence Registration Dialog */}
      <Dialog open={showEvidenceDialog} onOpenChange={setShowEvidenceDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Link2 className="w-5 h-5 text-blue-400" /> Register Evidence Chain</DialogTitle>
            <DialogDescription>Register {entries.length} AI timeline entries as formal evidence with chain-of-custody metadata.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Classification</label>
                <Select value={evidenceClassification} onValueChange={setEvidenceClassification}>
                  <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{CLASSIFICATIONS.map((c) => (<SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>))}</SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Retention (days)</label>
                <Input type="number" min={1} max={3650} value={evidenceRetention} onChange={(e) => setEvidenceRetention(parseInt(e.target.value) || 365)} className="text-xs" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">GDPR Region</label>
                <Select value={evidenceRegion} onValueChange={setEvidenceRegion}>
                  <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{GDPR_REGIONS.map((r) => (<SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>))}</SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Lawful Basis</label>
                <Select value={evidenceLawfulBasis} onValueChange={setEvidenceLawfulBasis}>
                  <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{LAWFUL_BASES.map((b) => (<SelectItem key={b.value} value={b.value}>{b.label}</SelectItem>))}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" id="gdpr-consent" checked={evidenceConsent} onChange={(e) => setEvidenceConsent(e.target.checked)} className="rounded" />
              <label htmlFor="gdpr-consent" className="text-xs text-muted-foreground">I confirm this evidence registration complies with applicable data protection regulations</label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEvidenceDialog(false)}>Cancel</Button>
            <Button onClick={handleRegisterEvidence} disabled={registering || !evidenceConsent} className="bg-blue-600 hover:bg-blue-700">
              {registering ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Link2 className="w-4 h-4 mr-2" />}
              Register {entries.length} Entries
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Biometric Consent Dialog */}
      <Dialog open={showConsentDialog} onOpenChange={setShowConsentDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-green-400" /> Grant Biometric Processing Consent</DialogTitle>
            <DialogDescription>Required under GDPR Art. 9 for processing special category (biometric) data. You may withdraw consent at any time (Art. 7(3)).</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Region</label>
                <Select value={consentRegion} onValueChange={setConsentRegion}>
                  <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{GDPR_REGIONS.map((r) => (<SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>))}</SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Lawful Basis</label>
                <Select value={consentLawfulBasis} onValueChange={setConsentLawfulBasis}>
                  <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{LAWFUL_BASES.map((b) => (<SelectItem key={b.value} value={b.value}>{b.label}</SelectItem>))}</SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1 block">Purpose of Processing</label>
              <Textarea rows={3} placeholder="Describe the specific, explicit, and legitimate purpose for biometric processing (e.g., 'Identifying suspects in CCTV footage related to case #12345 under police investigation authority')" value={consentPurpose} onChange={(e) => setConsentPurpose(e.target.value)} className="text-xs" />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1 block">DPIA Reference (recommended for EU/UK)</label>
              <Input placeholder="e.g., DPIA-2026-0042" value={dpiaRef} onChange={(e) => setDpiaRef(e.target.value)} className="text-xs" />
              {(consentRegion === "EU_EEA" || consentRegion === "UK") && !dpiaRef && (
                <p className="text-[10px] text-amber-400 mt-1 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> A DPIA is required for biometric processing in EU/EEA and UK (GDPR Art. 35)</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConsentDialog(false)}>Cancel</Button>
            <Button onClick={handleGrantConsent} disabled={!consentPurpose.trim() || consentPurpose.length < 10} className="bg-green-600 hover:bg-green-700">
              <ShieldCheck className="w-4 h-4 mr-2" /> Grant Consent
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Timeline Comparison Dialog */}
      <Dialog open={showCompareDialog} onOpenChange={setShowCompareDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><GitCompare className="w-5 h-5 text-indigo-400" /> Compare Timelines</DialogTitle>
            <DialogDescription>Enter a second timeline to compare against the current AI-generated timeline ({entries.length} entries). The AI will identify patterns, correlations, and anomalies.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1 block">Timeline B Name</label>
              <Input placeholder="e.g., Previous incident — March 15" value={compareTimelineBName} onChange={(e) => setCompareTimelineBName(e.target.value)} className="text-xs" />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1 block">Timeline B Entries (one per line: timestamp | camera | location | description)</label>
              <Textarea rows={8} placeholder={"6:30 PM | Lobby Cam | Main Entrance | Subject enters through revolving door\n6:32 PM | Elevator Cam | Floor 1 | Subject takes elevator to floor 3\n6:35 PM | Corridor Cam | Floor 3 | Subject walks toward office 312"} value={compareTimelineBText} onChange={(e) => setCompareTimelineBText(e.target.value)} className="text-xs font-mono" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCompareDialog(false)}>Cancel</Button>
            <Button onClick={handleCompareTimelines} disabled={comparing || !compareTimelineBText.trim()} className="bg-indigo-600 hover:bg-indigo-700">
              {comparing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <GitCompare className="w-4 h-4 mr-2" />}
              {comparing ? "Analyzing..." : "Compare Timelines"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
