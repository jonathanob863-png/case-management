import { useState } from "react";
import { Play, ExternalLink } from "lucide-react";

const CDN = "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo";

const OVERVIEW_VIDEO = {
  url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/overview_portal_304ca72b.mp4",
  thumbnail: `${CDN}/overview_portal_thumb_461ab62f.jpg`,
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
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/01_hub_c4f80488.mp4",
    thumbnail: `${CDN}/01_hub_thumb_ffd27fce.jpg`,
    duration: "~25 sec",
    tag: "CORE",
    tagColor: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  },
  {
    id: "cms",
    title: "Case Management",
    description: "Full case lifecycle — create, assign, track, and close cases with kanban board and analyst workload views.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/02_cms_2a703106.mp4",
    thumbnail: `${CDN}/02_cms_thumb_2b78f130.jpg`,
    duration: "~18 sec",
    tag: "CORE",
    tagColor: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  },
  {
    id: "schedule",
    title: "Team Schedule",
    description: "Monthly shift calendar with region filters, analyst assignments, and PTO/LOA tracking.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/03_schedule_13dccb05.mp4",
    thumbnail: `${CDN}/03_schedule_thumb_164810a4.jpg`,
    duration: "~25 sec",
    tag: "CORE",
    tagColor: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  },
  {
    id: "razor",
    title: "RAZOR Intelligence",
    description: "Live open source intelligence feed — monitors, escalations, watchlist, shift brief, and AI-powered Sentinel chat.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/04_razor_3227696c.mp4",
    thumbnail: `${CDN}/04_razor_thumb_063ac3fe.jpg`,
    duration: "~18 sec",
    tag: "AI POWERED",
    tagColor: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  },
  {
    id: "td",
    title: "T&D Task Dashboard",
    description: "Track coordinator tasks, workload distribution, and generate AI-powered weekly recap reports.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/05_td_d53a2b5b.mp4",
    thumbnail: `${CDN}/05_td_thumb_f3a0521c.jpg`,
    duration: "~18 sec",
    tag: "ANALYTICS",
    tagColor: "bg-green-500/20 text-green-400 border-green-500/30",
  },
  {
    id: "reports",
    title: "Reports Dashboard",
    description: "Build and export Investigation Reports, DDRS, Online Risk Profiles, and Risk Assessments to Google Docs.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/06_reports_ed4554b0.mp4",
    thumbnail: `${CDN}/06_reports_thumb_858137b5.jpg`,
    duration: "~18 sec",
    tag: "EXPORT",
    tagColor: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  },
  {
    id: "scorecard",
    title: "Scorecard Dashboard",
    description: "Regional KPI scorecards with trend charts, target tracking, analyst drill-down, and weekly summary emails.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/07_scorecard_51b461ef.mp4",
    thumbnail: `${CDN}/07_scorecard_thumb_165ae6f2.jpg`,
    duration: "~18 sec",
    tag: "ANALYTICS",
    tagColor: "bg-green-500/20 text-green-400 border-green-500/30",
  },
  {
    id: "monitoring",
    title: "Monitoring Searches",
    description: "One-click OSINT search launcher across 25+ sources — Google, LinkedIn, dark web, and 6 browser options.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/08_monitoring_3ece01df.mp4",
    thumbnail: `${CDN}/08_monitoring_thumb_ee5f85db.jpg`,
    duration: "~18 sec",
    tag: "OSINT",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  },
  {
    id: "orp",
    title: "Online Risk Profile",
    description: "Structured report builder for online risk assessments with Google Docs export.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/09_orp_b7daa458.mp4",
    thumbnail: `${CDN}/09_orp_thumb_b7d761d3.jpg`,
    duration: "~18 sec",
    tag: "REPORTS",
    tagColor: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  },
  {
    id: "sop",
    title: "SOP Knowledge Bot",
    description: "AI-powered Q&A across all SOPs, Work Instructions, and Procedures — voice input, fuzzy search, and source citations.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/10_sop_a2987465.mp4",
    thumbnail: `${CDN}/10_sop_thumb_a41cdcdb.jpg`,
    duration: "~18 sec",
    tag: "AI POWERED",
    tagColor: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  },
];

function VideoCard({
  video,
  featured = false,
}: {
  video: (typeof DASHBOARD_VIDEOS)[0] & { thumbnail?: string };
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
      <div className={`relative bg-black ${featured ? "aspect-video" : "aspect-video"}`}>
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
            className="w-full h-full flex items-center justify-center cursor-pointer group relative overflow-hidden"
            onClick={() => setPlaying(true)}
          >
            {/* Real thumbnail */}
            {video.thumbnail ? (
              <img
                src={video.thumbnail}
                alt={video.title}
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[#0f172a] to-[#1e293b]" />
            )}
            {/* Dark overlay on hover */}
            <div className="absolute inset-0 bg-black/30 group-hover:bg-black/50 transition-colors" />
            {/* Play button */}
            <div className="relative z-10 flex flex-col items-center gap-3">
              <div className="w-16 h-16 rounded-full bg-white/20 border border-white/40 flex items-center justify-center group-hover:bg-white/30 group-hover:scale-110 transition-all duration-200 backdrop-blur-sm">
                <Play className="w-7 h-7 text-white ml-1" fill="white" />
              </div>
              <span className="text-white/80 text-sm font-medium bg-black/40 px-2 py-0.5 rounded-full backdrop-blur-sm">{video.duration}</span>
            </div>
            {/* Title overlay */}
            <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/90 via-black/40 to-transparent">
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

        {/* Overview hero */}
        <div className="mb-12 rounded-2xl overflow-hidden border border-white/10 bg-[#111827]">
          <div className="relative aspect-video bg-black cursor-pointer group" onClick={() => setOverviewPlaying(v => !v)}>
            {overviewPlaying ? (
              <video
                className="w-full h-full object-contain"
                src={OVERVIEW_VIDEO.url}
                autoPlay
                controls
                onEnded={() => setOverviewPlaying(false)}
              />
            ) : (
              <>
                <img
                  src={OVERVIEW_VIDEO.thumbnail}
                  alt="Full Portal Overview"
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-black/40 group-hover:bg-black/55 transition-colors" />
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
                  <div className="w-20 h-20 rounded-full bg-white/20 border-2 border-white/50 flex items-center justify-center group-hover:bg-white/30 group-hover:scale-110 transition-all duration-200 backdrop-blur-sm">
                    <Play className="w-9 h-9 text-white ml-1" fill="white" />
                  </div>
                  <div className="text-center">
                    <p className="text-white font-bold text-xl">{OVERVIEW_VIDEO.title}</p>
                    <p className="text-white/60 text-sm mt-1">{OVERVIEW_VIDEO.duration}</p>
                  </div>
                </div>
                <div className="absolute top-4 left-4">
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-white/10 border border-white/20 text-white/80 backdrop-blur-sm">
                    FULL WALKTHROUGH
                  </span>
                </div>
              </>
            )}
          </div>
          <div className="p-6">
            <h2 className="text-xl font-bold text-white mb-2">{OVERVIEW_VIDEO.title}</h2>
            <p className="text-white/55 text-sm leading-relaxed">{OVERVIEW_VIDEO.description}</p>
          </div>
        </div>

        {/* Individual clips */}
        <div className="mb-6">
          <h2 className="text-xl font-bold text-white mb-1">Individual Dashboards</h2>
          <p className="text-white/40 text-sm">Click any card to play the walkthrough.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {DASHBOARD_VIDEOS.map(video => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>
      </div>
    </div>
  );
}
