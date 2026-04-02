import { useState, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import {
  HelpCircle, Search, BookOpen, Keyboard, ChevronDown, ChevronRight,
  Shield, FileText, BarChart2, Users, Zap, Globe, Clock, CheckSquare,
  GraduationCap, Bell, Settings, Activity, Lock, Star
} from "lucide-react";

interface FAQItem {
  q: string;
  a: string;
  category: string;
}

interface Guide {
  title: string;
  description: string;
  steps: string[];
  icon: React.ReactNode;
  role: "all" | "manager" | "admin";
}

const FAQ: FAQItem[] = [
  // Case Management
  { category: "Case Management", q: "How do I create a new case?", a: "Navigate to Case Management → click 'New Case' in the top right. Fill in the subject, type, priority, and region. Cases are automatically timestamped and assigned a unique ID." },
  { category: "Case Management", q: "What does SLA breach mean on the Hub?", a: "A case is considered SLA-breaching when it has been open (not closed or archived) for more than 7 days. The Hub metric counts these automatically. To resolve, update the case status to 'closed' or 'archived'." },
  { category: "Case Management", q: "Can I export case data?", a: "Yes — go to Case Management and use the Export button to download a CSV of all cases. For formatted reports, use the Report Builder under Reports Dashboard." },

  // RAZOR Intelligence
  { category: "RAZOR Intelligence", q: "What is RAZOR?", a: "RAZOR is the platform's open-source intelligence (OSINT) module. It ingests threat feeds, monitors watchlisted subjects, and surfaces critical/high-severity alerts for analyst review." },
  { category: "RAZOR Intelligence", q: "How are severity levels determined?", a: "Severity is set by the analyst when creating an OSINT entry, or automatically assigned by the RSS feed processor based on keyword matching rules. Levels: LOW → MEDIUM → HIGH → CRITICAL." },
  { category: "RAZOR Intelligence", q: "What is the watchlist?", a: "The watchlist is a list of subjects (individuals, organisations, locations) that RAZOR actively monitors. Any new OSINT entry matching a watchlist subject triggers an alert." },
  { category: "RAZOR Intelligence", q: "How do I dismiss an alert?", a: "In RAZOR Intelligence, open the entry and click 'Dismiss'. Dismissed entries are hidden from the active feed but remain in the database for audit purposes." },

  // Training Portal
  { category: "Training Portal", q: "How do I complete a training module?", a: "Go to Training Portal → select a track → choose a module → read the content and complete the quiz at the end. Your progress is saved automatically and visible to managers." },
  { category: "Training Portal", q: "What are Practice Assignments?", a: "Practice Assignments are scenario-based exercises assigned by managers. They simulate real operational situations. Submit your response through the Training Portal → Practice tab." },
  { category: "Training Portal", q: "Can managers see my training progress?", a: "Yes. Managers can view all trainee progress, quiz scores, and practice assignment submissions from the Training Portal manager view." },

  // Reports
  { category: "Reports", q: "How do I generate a weekly ops report?", a: "Go to Reports Dashboard → Report Builder → select 'Weekly Ops'. The AI will compile case metrics, RAZOR alerts, and team capacity data into a formatted report. Click 'Generate Report' to create it." },
  { category: "Reports", q: "What is the QBR Pack?", a: "The Quarterly Business Review pack is an executive-level summary of KPIs, trend analysis, and compliance status for the quarter. It is generated automatically from live platform data." },
  { category: "Reports", q: "Can I export reports to Google Slides?", a: "Yes — from the RAZOR module, shift briefs can be exported directly to a formatted Google Slides deck. For other reports, use the PDF export option." },

  // Roles & Access
  { category: "Roles & Access", q: "What can each role access?", a: "Analyst (default): Case Management, RAZOR, Service Requests, Training, Activity Log, SOP Bot, Case Stream, Videos. Manager: everything analysts can access, plus Scorecard, Hours Capacity, Periodic Reviews, Reports, ISO Audit. Admin: full access including Tenant Admin, System Health, and user role management." },
  { category: "Roles & Access", q: "How do I change a user's role?", a: "Go to Tenant Admin (SaaS) → User Management section. Find the user in the table and use the role dropdown to change their role. Changes take effect immediately on their next page load." },
  { category: "Roles & Access", q: "Who can promote users to Admin?", a: "Only existing Admins can grant the Admin role. Managers can promote users to Analyst or Manager, but cannot grant Admin access." },

  // System Health
  { category: "System Health", q: "What is System Health?", a: "System Health is an admin-only page that runs live SQL validation checks against all platform database queries. It shows which checks pass/fail and provides self-diagnosis suggestions for any failures." },
  { category: "System Health", q: "What does 'degraded' status mean?", a: "Degraded means one or more database checks failed. The platform is still running but some features may return errors. Expand the failing check for a self-diagnosis suggestion and fix guidance." },
  { category: "System Health", q: "How often should I run health checks?", a: "After any schema migration, deployment, or if users report errors. Enable auto-refresh (30s) during maintenance windows to monitor recovery in real time." },

  // General
  { category: "General", q: "How do I report a bug or request a feature?", a: "Use the Service Requests module — create a new request with type 'IT Support' or 'Feature Request'. Admins are notified automatically." },
  { category: "General", q: "Is my data backed up?", a: "Yes. The platform uses a managed MySQL/TiDB database with automatic backups. Contact your administrator for data retention policies." },
  { category: "General", q: "What browsers are supported?", a: "Chrome, Edge, and Firefox (standard mode). Safari Private Browsing, Firefox Strict ETP, and Brave Aggressive Shields block session cookies and are not supported." },
];

const GUIDES: Guide[] = [
  {
    title: "Investigating a Case",
    description: "End-to-end workflow for opening, investigating, and closing a security case",
    icon: <Shield size={16} />,
    role: "all",
    steps: [
      "Go to Case Management and click 'New Case'",
      "Set the subject, case type, priority (Low/Medium/High/Critical), and region",
      "Add initial notes in the description field",
      "Link any relevant RAZOR OSINT entries using the 'Link Intelligence' button",
      "Assign the case to yourself or a team member",
      "Update status as the investigation progresses: Open → In Progress → Pending Review → Closed",
      "Add a closure note summarising findings and outcome",
    ],
  },
  {
    title: "Running a RAZOR Shift Brief",
    description: "Generate and distribute an AI-powered shift handover brief",
    icon: <Zap size={16} />,
    role: "all",
    steps: [
      "Navigate to RAZOR Intelligence → Shift Briefs",
      "Click 'Generate Brief' and select the shift type (Day/Night/Weekend)",
      "The AI compiles active alerts, watchlist updates, and escalations from the last 12 hours",
      "Review the generated brief and edit any sections as needed",
      "Click 'Export to Slides' to push the brief to a formatted Google Slides deck",
      "Share the Slides link with the incoming shift team",
    ],
  },
  {
    title: "Managing Team Training",
    description: "Assign, track, and grade training for your team (managers only)",
    icon: <GraduationCap size={16} />,
    role: "manager",
    steps: [
      "Go to Training Portal and switch to the Manager view",
      "Review trainee progress cards — each shows modules completed and quiz scores",
      "Click 'Assign Practice' to create a new scenario-based assignment",
      "Set the deadline, scenario description, and expected outcome",
      "Trainees submit responses through their Practice tab",
      "Review submissions and mark as Pass/Fail with written feedback",
      "Progress is automatically reflected in the Scorecard module",
    ],
  },
  {
    title: "Generating a Weekly Report",
    description: "Create an AI-powered weekly operations report for leadership",
    icon: <FileText size={16} />,
    role: "manager",
    steps: [
      "Go to Reports Dashboard → Report Builder",
      "Select 'Weekly Ops' report type",
      "Choose the reporting week (defaults to current week)",
      "Click 'Generate Report' — the AI pulls live data from cases, RAZOR, and team capacity",
      "Review the generated report sections and edit as needed",
      "Export as PDF or share the in-platform link with stakeholders",
    ],
  },
  {
    title: "Onboarding a New Team Member",
    description: "Set up a new analyst account and assign initial training",
    icon: <Users size={16} />,
    role: "admin",
    steps: [
      "Ask the new team member to log in via the platform URL — their account is created automatically on first login",
      "Go to Tenant Admin (SaaS) → User Management",
      "Find their account in the user list (sorted by last sign-in)",
      "Change their role from 'Analyst (default)' to the appropriate level",
      "Go to Training Portal → assign them to the relevant training track",
      "Add them to the team roster in Case Management → Team Roster with their email and region",
      "They will now appear in the Analyst Portal and capacity planning views",
    ],
  },
  {
    title: "Running a System Health Check",
    description: "Validate all platform database queries and diagnose errors (admins only)",
    icon: <Activity size={16} />,
    role: "admin",
    steps: [
      "Navigate to System Health from the sidebar",
      "Click 'Run Checks' to execute all 8 database validation queries",
      "Green PASS badges indicate healthy queries; red FAIL badges indicate problems",
      "Click any check to expand it and see the query description",
      "For failed checks, the 'Self-Diagnosis Suggestion' box shows the likely cause and a SQL command to investigate",
      "Enable 'Auto-refresh ON (30s)' during maintenance windows to monitor recovery",
      "Once all checks show PASS, the platform is fully operational",
    ],
  },
];

const SHORTCUTS = [
  { keys: ["G", "H"], description: "Go to Hub" },
  { keys: ["G", "C"], description: "Go to Case Management" },
  { keys: ["G", "R"], description: "Go to RAZOR Intelligence" },
  { keys: ["G", "T"], description: "Go to Training Portal" },
  { keys: ["G", "S"], description: "Go to Scorecard Dashboard" },
  { keys: ["/"], description: "Focus global search" },
  { keys: ["Esc"], description: "Close modal / clear search" },
];

const CATEGORIES = ["All", "Case Management", "RAZOR Intelligence", "Training Portal", "Reports", "Roles & Access", "System Health", "General"];

export default function HelpCentre() {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [expandedFAQ, setExpandedFAQ] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"faq" | "guides" | "shortcuts">("faq");

  const filteredFAQ = useMemo(() => {
    return FAQ.filter(item => {
      const matchesCategory = activeCategory === "All" || item.category === activeCategory;
      const matchesSearch = !search || item.q.toLowerCase().includes(search.toLowerCase()) || item.a.toLowerCase().includes(search.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [search, activeCategory]);

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <HelpCircle size={20} className="text-blue-400" />
          Help Centre
        </h1>
        <p className="text-sm text-gray-400 mt-0.5">Guides, FAQs, and keyboard shortcuts for the TriveraCore platform</p>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search help articles…"
          className="w-full h-10 pl-9 pr-4 rounded-lg bg-[#161b22] border border-[#30363d] text-gray-300 text-sm placeholder-gray-600 focus:outline-none focus:border-blue-500"
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-[#21262d]">
        {(["faq", "guides", "shortcuts"] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium capitalize transition-colors border-b-2 -mb-px ${
              activeTab === tab
                ? "border-blue-500 text-blue-400"
                : "border-transparent text-gray-500 hover:text-gray-300"
            }`}
          >
            {tab === "faq" ? "FAQ" : tab === "guides" ? "How-to Guides" : "Keyboard Shortcuts"}
          </button>
        ))}
      </div>

      {/* FAQ Tab */}
      {activeTab === "faq" && (
        <div className="space-y-4">
          {/* Category Filter */}
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map(cat => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`text-xs px-3 py-1 rounded-full border transition-colors ${
                  activeCategory === cat
                    ? "bg-blue-900/30 border-blue-700 text-blue-400"
                    : "bg-[#161b22] border-[#30363d] text-gray-500 hover:text-gray-300"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredFAQ.length === 0 && (
            <div className="text-center py-10 text-gray-600 text-sm">No results for "{search}"</div>
          )}

          <div className="space-y-2">
            {filteredFAQ.map((item) => {
              const key = item.q;
              const isOpen = expandedFAQ === key;
              return (
                <div key={key} className="rounded-lg border border-[#21262d] bg-[#0d1117] overflow-hidden">
                  <button
                    className="w-full flex items-center justify-between p-4 text-left"
                    onClick={() => setExpandedFAQ(isOpen ? null : key)}
                  >
                    <div className="flex items-start gap-3">
                      <HelpCircle size={14} className="text-blue-400 shrink-0 mt-0.5" />
                      <span className="text-sm text-gray-200 font-medium">{item.q}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-3">
                      <Badge className="text-[10px] px-2 py-0 bg-[#161b22] text-gray-500 border-0 hidden sm:block">
                        {item.category}
                      </Badge>
                      {isOpen ? <ChevronDown size={14} className="text-gray-500" /> : <ChevronRight size={14} className="text-gray-500" />}
                    </div>
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 border-t border-[#21262d] pt-3">
                      <p className="text-sm text-gray-400 leading-relaxed">{item.a}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Guides Tab */}
      {activeTab === "guides" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {GUIDES.filter(g => !search || g.title.toLowerCase().includes(search.toLowerCase()) || g.description.toLowerCase().includes(search.toLowerCase())).map((guide) => (
            <div key={guide.title} className="rounded-xl border border-[#21262d] bg-[#0d1117] p-5">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="text-blue-400">{guide.icon}</div>
                  <h3 className="text-sm font-semibold text-white">{guide.title}</h3>
                </div>
                {guide.role !== "all" && (
                  <Badge
                    className="text-[10px] px-2 py-0 shrink-0"
                    style={{
                      background: guide.role === "admin" ? "rgba(255,71,87,0.15)" : "rgba(156,95,255,0.15)",
                      color: guide.role === "admin" ? "#ff4757" : "#9c5fff",
                      border: "none",
                    }}
                  >
                    {guide.role === "admin" ? "Admin only" : "Manager+"}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-gray-500 mb-4">{guide.description}</p>
              <ol className="space-y-2">
                {guide.steps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="text-[10px] font-bold text-blue-500 bg-blue-900/20 rounded-full w-4 h-4 flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                    <span className="text-xs text-gray-400 leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      )}

      {/* Shortcuts Tab */}
      {activeTab === "shortcuts" && (
        <div className="max-w-lg space-y-3">
          <p className="text-xs text-gray-500 mb-4">Note: Keyboard shortcuts are planned for a future release. The list below documents the intended shortcut scheme.</p>
          {SHORTCUTS.map((s) => (
            <div key={s.description} className="flex items-center justify-between p-3 rounded-lg bg-[#0d1117] border border-[#21262d]">
              <span className="text-sm text-gray-300">{s.description}</span>
              <div className="flex items-center gap-1">
                {s.keys.map((k, i) => (
                  <span key={i}>
                    <kbd className="text-xs font-mono bg-[#161b22] border border-[#30363d] text-gray-300 px-2 py-0.5 rounded">{k}</kbd>
                    {i < s.keys.length - 1 && <span className="text-gray-600 text-xs mx-1">then</span>}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
