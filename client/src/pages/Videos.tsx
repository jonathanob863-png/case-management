import { useState } from "react";
import { Play, ExternalLink } from "lucide-react";

const OVERVIEW_VIDEO = {
  url: "https://files.manuscdn.com/user_upload_by_module/session_file/310519663363847833/FzSxvuJHIWhxyEdg.mp4",
  title: "Full Portal Overview",
  description:
    "A complete walkthrough of the Operations Portal — navigating through all 10 dashboards including Case Management, RAZOR Intelligence, T&D, Reports, Scorecard, and more.",
  duration: "~88 sec",
};

const DASHBOARD_VIDEOS = [
  {
    id: "hub",
    title: "Operations Hub",
    description: "Central command — all tools, status indicators, and quick-access cards in one place.",
    url: "https://files.manuscdn.com/user_upload_by_module/session_file/310519663363847833/OHLkoqRvnWyRscBn.mp4",
    duration: "~25 sec",
    tag: "CORE",
    tagColor: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  },
  {
    id: "cms",
    title: "Case Management",
    description: "Full case lifecycle — create, assign, track, and close cases with kanban board and analyst workload views.",
    url: "https://files.manuscdn.com/user_upload_by_module/session_file/310519663363847833/XatRyNUMBcBbZSCF.mp4",
    duration: "~18 sec",
    tag: "CORE",
    tagColor: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  },
  {
    id: "schedule",
    title: "Team Schedule",
    description: "Monthly shift calendar with region filters, analyst assignments, and PTO/LOA tracking.",
    url: "https://files.manuscdn.com/user_upload_by_module/session_file/310519663363847833/dZYbXtHXyiAbRuoP.mp4",
    duration: "~25 sec",
    tag: "CORE",
    tagColor: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  },
  {
    id: "razor",
    title: "RAZOR Intelligence",
    description: "Live open source intelligence feed — monitors, escalations, watchlist, shift brief, and AI-powered Sentinel chat.",
    url: "https://files.manuscdn.com/user_upload_by_module/session_file/310519663363847833/nvAbyyvYwKokDygC.mp4",
    duration: "~18 sec",
    tag: "AI POWERED",
    tagColor: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  },
  {
    id: "td",
    title: "T&D Task Dashboard",
    description: "Track coordinator tasks, workload distribution, and generate AI-powered weekly recap reports.",
    url: "https://files.manuscdn.com/user_upload_by_module/session_file/310519663363847833/AtivNSIeMaTNvOIW.mp4",
    duration: "~18 sec",
    tag: "ANALYTICS",
    tagColor: "bg-green-500/20 text-green-400 border-green-500/30",
  },
  {
    id: "reports",
    title: "Reports Dashboard",
    description: "Build and export Investigation Reports, DDRS, Online Risk Profiles, and Risk Assessments to Google Docs.",
    url: "https://files.manuscdn.com/user_upload_by_module/session_file/310519663363847833/XVypYzZBSxOUtUIe.mp4",
    duration: "~18 sec",
    tag: "EXPORT",
    tagColor: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  },
  {
    id: "scorecard",
    title: "Scorecard Dashboard",
    description: "Regional KPI scorecards with trend charts, target tracking, analyst drill-down, and weekly summary emails.",
    url: "https://files.manuscdn.com/user_upload_by_module/session_file/310519663363847833/zkqNccHsivULwRxJ.mp4",
    duration: "~18 sec",
    tag: "ANALYTICS",
    tagColor: "bg-green-500/20 text-green-400 border-green-500/30",
  },
  {
    id: "monitoring",
    title: "Monitoring Searches",
    description: "One-click OSINT search launcher across 25+ sources — Google, LinkedIn, dark web, and 6 browser options.",
    url: "https://files.manuscdn.com/user_upload_by_module/session_file/310519663363847833/mKrOGNJYYrSHxhGZ.mp4",
    duration: "~18 sec",
    tag: "OSINT",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  },
  {
    id: "orp",
    title: "Online Risk Profile",
    description: "Structured report builder for online risk assessments with Google Docs export.",
    url: "https://files.manuscdn.com/user_upload_by_module/session_file/310519663363847833/AFEtcBSNHmWDvhRc.mp4",
    duration: "~18 sec",
    tag: "REPORTS",
    tagColor: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  },
  {
    id: "sop",
    title: "SOP Knowledge Bot",
    description: "AI-powered Q&A across all SOPs, Work Instructions, and Procedures — voice input, fuzzy search, and source citations.",
    url: "https://files.manuscdn.com/user_upload_by_module/session_file/310519663363847833/MJbfqLZOOavwLSuV.mp4",
    duration: "~18 sec",
    tag: "AI POWERED",
    tagColor: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  },
];

function VideoCard({
  video,
  featured = false,
}: {
  video: (typeof DASHBOARD_VIDEOS)[0];
  featured?: boolean;
}) {
  const [playing, setPlaying] = useState(false);

  return (
    <div
      className={`rounded-xl overflow-hidden border border-white/10 bg-[#111827] flex flex-col ${
        featured ? "col-span-full" : ""
      }`}
    >
      {/* Video player */}
      <div
        className={`relative bg-black ${featured ? "aspect-video" : "aspect-video"}`}
      >
        {playing ? (
          <video
            className="w-full h-full object-contain"
            src={video.url}
            autoPlay
            controls
            onEnded={() => setPlaying(false)}
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center cursor-pointer group relative"
            onClick={() => setPlaying(true)}
          >
            {/* Thumbnail placeholder */}
            <div className="absolute inset-0 bg-gradient-to-br from-[#0f172a] to-[#1e293b]" />
            <div className="relative z-10 flex flex-col items-center gap-3">
              <div className="w-16 h-16 rounded-full bg-white/10 border border-white/20 flex items-center justify-center group-hover:bg-white/20 transition-all">
                <Play className="w-7 h-7 text-white ml-1" fill="white" />
              </div>
              <span className="text-white/60 text-sm">{video.duration}</span>
            </div>
            {/* Title overlay */}
            <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
              <p className="text-white font-semibold text-sm">{video.title}</p>
            </div>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-4 flex flex-col gap-2 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className={`font-semibold text-white ${featured ? "text-xl" : "text-base"}`}>
            {video.title}
          </h3>
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
              (video as any).tagColor ?? "bg-blue-500/20 text-blue-400 border-blue-500/30"
            }`}
          >
            {(video as any).tag}
          </span>
        </div>
        <p className={`text-white/60 ${featured ? "text-sm" : "text-xs"} leading-relaxed`}>
          {video.description}
        </p>
        <a
          href={video.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto pt-2 text-xs text-white/40 hover:text-white/70 flex items-center gap-1 transition-colors w-fit"
        >
          <ExternalLink className="w-3 h-3" />
          Open in new tab
        </a>
      </div>
    </div>
  );
}

export default function Videos() {
  const [overviewPlaying, setOverviewPlaying] = useState(false);

  return (
    <div className="min-h-screen bg-[#0a0f1e] text-white">
      <div className="max-w-7xl mx-auto px-6 py-10">
        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center gap-2 text-xs text-white/40 uppercase tracking-widest mb-3">
            <span className="w-4 h-px bg-white/20" />
            Operations Portal
          </div>
          <h1 className="text-4xl font-bold text-white mb-3">Dashboard Videos</h1>
          <p className="text-white/50 text-base max-w-2xl">
            Short walkthroughs of every dashboard in the Operations Portal — from case management
            and intelligence monitoring to reporting and analytics.
          </p>
        </div>

        {/* Overview video — full width hero */}
        <div className="mb-12">
          <div className="flex items-center gap-3 mb-4">
            <span className="text-xs font-bold px-2 py-0.5 rounded-full border bg-yellow-500/20 text-yellow-400 border-yellow-500/30">
              FULL TOUR
            </span>
            <h2 className="text-lg font-semibold text-white">Portal Overview</h2>
            <span className="text-white/40 text-sm">{OVERVIEW_VIDEO.duration}</span>
          </div>
          <div className="rounded-xl overflow-hidden border border-white/10 bg-[#111827]">
            <div className="relative aspect-video bg-black">
              {overviewPlaying ? (
                <video
                  className="w-full h-full object-contain"
                  src={OVERVIEW_VIDEO.url}
                  autoPlay
                  controls
                  onEnded={() => setOverviewPlaying(false)}
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center cursor-pointer group"
                  onClick={() => setOverviewPlaying(true)}
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-[#0f172a] to-[#1a2744]" />
                  <div className="relative z-10 flex flex-col items-center gap-4">
                    <div className="w-20 h-20 rounded-full bg-white/10 border border-white/20 flex items-center justify-center group-hover:bg-white/20 transition-all">
                      <Play className="w-9 h-9 text-white ml-1" fill="white" />
                    </div>
                    <div className="text-center">
                      <p className="text-white font-semibold text-lg">{OVERVIEW_VIDEO.title}</p>
                      <p className="text-white/50 text-sm mt-1">{OVERVIEW_VIDEO.duration} · All 10 dashboards</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="p-5">
              <p className="text-white/60 text-sm leading-relaxed">{OVERVIEW_VIDEO.description}</p>
              <a
                href={OVERVIEW_VIDEO.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 text-xs text-white/40 hover:text-white/70 flex items-center gap-1 transition-colors w-fit"
              >
                <ExternalLink className="w-3 h-3" />
                Open in new tab
              </a>
            </div>
          </div>
        </div>

        {/* Individual clips grid */}
        <div>
          <h2 className="text-lg font-semibold text-white mb-4">Individual Dashboard Clips</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {DASHBOARD_VIDEOS.map((v) => (
              <VideoCard key={v.id} video={v} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
