import { useState, useRef, useCallback, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Video, Image, Upload, Plus, X, Loader2, ChevronDown, ChevronUp,
  Clock, Camera, MapPin, Copy, ArrowDownToLine, Play, Sparkles,
  User, Eye, RotateCcw, FileText
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

interface VideoTimelineEntry {
  timestamp: string;
  videoSeconds: number;
  cameraName: string;
  location: string;
  description: string;
  frameDataUrl?: string;
}

interface ImageTimelineEntry {
  index: number;
  timestamp: string;
  cameraName: string;
  description: string;
  imageUrl?: string;
}

interface Person {
  id: string;
  label: string;
  description: string;
}

interface Props {
  onInsertEntries: (entries: { timestamp: string; description: string; source: string }[]) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function AiTimelinePanel({ onInsertEntries }: Props) {
  // Panel state
  const [collapsed, setCollapsed] = useState(false);
  const [mode, setMode] = useState<"video" | "image">("video");

  // Shared inputs
  const [guidance, setGuidance] = useState("");
  const [persons, setPersons] = useState<Person[]>([]);

  // Video state
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [videoEntries, setVideoEntries] = useState<VideoTimelineEntry[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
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
      // Read file as base64 in chunks for progress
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

      // Now analyze
      setAnalyzing(true);
      toast.info("AI is analyzing the video — this may take 1–3 minutes...");

      const result = await analyzeVideoMutation.mutateAsync({
        videoUrl: url,
        guidance: guidance || undefined,
        persons: persons.filter((p) => p.label.trim() && p.description.trim()),
      });

      setUploadProgress(100);

      // Extract frames
      const entriesWithFrames = await extractFrames(result.entries);
      setVideoEntries(entriesWithFrames);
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
      // Attach preview URLs to entries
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

  // ─── Insert into Report ──────────────────────────────────────────────────

  const insertAllVideoEntries = () => {
    const mapped = videoEntries.map((e) => ({
      timestamp: e.timestamp,
      description: `[${e.cameraName}] ${e.location ? `(${e.location}) ` : ""}${e.description}`,
      source: `CCTV — ${e.cameraName}`,
    }));
    onInsertEntries(mapped);
    toast.success(`${mapped.length} entries inserted into timeline`);
  };

  const insertAllImageEntries = () => {
    const mapped = imageEntries.map((e) => ({
      timestamp: e.timestamp,
      description: `[${e.cameraName}] ${e.description}`,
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
        description: `[${entry.cameraName}] ${isVideo ? `(${(entry as VideoTimelineEntry).location}) ` : ""}${entry.description}`,
        source: `CCTV${isVideo ? "" : " Screenshot"} — ${entry.cameraName}`,
      },
    ]);
    toast.success("Entry inserted into timeline");
  };

  const copyEntryToClipboard = (entry: VideoTimelineEntry | ImageTimelineEntry) => {
    const text = `${entry.timestamp} | ${entry.cameraName} | ${entry.description}`;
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
          <div className="flex gap-2">
            <Button
              variant={mode === "video" ? "default" : "outline"}
              size="sm"
              onClick={() => setMode("video")}
              className={mode === "video" ? "bg-cyan-600 hover:bg-cyan-700" : ""}
            >
              <Video className="w-3.5 h-3.5 mr-1.5" /> Video Analysis
            </Button>
            <Button
              variant={mode === "image" ? "default" : "outline"}
              size="sm"
              onClick={() => setMode("image")}
              className={mode === "image" ? "bg-emerald-600 hover:bg-emerald-700" : ""}
            >
              <Image className="w-3.5 h-3.5 mr-1.5" /> Image Analysis
            </Button>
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

          {/* Upload Zone */}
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

                  {/* Hidden video + canvas for frame extraction */}
                  {videoPreviewUrl && (
                    <>
                      <video ref={videoRef} src={videoPreviewUrl} className="hidden" crossOrigin="anonymous" preload="auto" />
                      <canvas ref={canvasRef} className="hidden" />
                    </>
                  )}

                  {/* Progress bar */}
                  {(uploading || analyzing) && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>{uploading ? "Uploading..." : "Analyzing with AI..."}</span>
                        <span>{uploadProgress}%</span>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-cyan-500 rounded-full transition-all duration-300"
                          style={{ width: `${uploadProgress}%` }}
                        />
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

                  {/* Thumbnail grid */}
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

                  {/* Progress bar */}
                  {(uploading || analyzing) && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>{uploading ? "Uploading images..." : "Analyzing with AI..."}</span>
                        <span>{uploadProgress}%</span>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                          style={{ width: `${uploadProgress}%` }}
                        />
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

          {/* Results */}
          {hasResults && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary" />
                  AI-Generated Timeline ({entries.length} entries)
                </h3>
                <div className="flex gap-2">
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
                        {/* Frame / Image thumbnail */}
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
                          <div className="flex items-center gap-2 mb-0.5">
                            <Badge variant="outline" className="text-[10px] border-blue-500/30 text-blue-400">
                              <Clock className="w-2.5 h-2.5 mr-0.5" /> {entry.timestamp}
                            </Badge>
                            {isVideo && (
                              <Badge variant="outline" className="text-[10px] border-purple-500/30 text-purple-400">
                                <Play className="w-2.5 h-2.5 mr-0.5" /> {Math.floor(videoEntry.videoSeconds / 60)}:{String(Math.floor(videoEntry.videoSeconds % 60)).padStart(2, "0")}
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground truncate flex items-center gap-1">
                            <Camera className="w-3 h-3 flex-shrink-0" /> {entry.cameraName}
                          </p>
                          <p className="text-sm text-foreground line-clamp-2 mt-0.5">{entry.description}</p>
                        </div>

                        <div className="flex items-center gap-1 flex-shrink-0">
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={(e) => { e.stopPropagation(); copyEntryToClipboard(entry); }}>
                            <Copy className="w-3.5 h-3.5" />
                          </Button>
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
                                <span className="ml-1 text-foreground">{videoEntry.videoSeconds}s</span>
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
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
