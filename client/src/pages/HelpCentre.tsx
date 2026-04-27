import { useState, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  HelpCircle, Search, BookOpen, Keyboard, ChevronDown, ChevronRight,
  Shield, FileText, BarChart2, Users, Zap, Globe, Clock, CheckSquare,
  GraduationCap, Bell, Settings, Activity, Lock, Star,
  Plus, Edit2, Trash2, Eye, EyeOff, ThumbsUp, ThumbsDown,
  ArrowLeft, Tag, RefreshCw, Loader2, X, Save
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import DOMPurify from "dompurify";
import { STALE_STANDARD } from "../lib/queryConfig";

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
const CMS_CATEGORIES = ["Getting Started", "Intelligence", "Compliance", "Administration", "Integrations", "Troubleshooting", "General"];

// ─── Markdown renderer ────────────────────────────────────────────────────────
function renderMarkdown(md: string): string {
  const raw = md
    .replace(/^### (.+)$/gm,"<h3 class='text-base font-semibold mt-4 mb-1'>$1</h3>")
    .replace(/^## (.+)$/gm, "<h2 class='text-lg font-bold mt-5 mb-2'>$1</h2>")
    .replace(/^# (.+)$/gm, "<h1 class='text-xl font-bold mt-6 mb-3'>$1</h1>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`(.+?)`/g, "<code class='bg-card px-1 rounded text-xs font-mono text-primary'>$1</code>")
    .replace(/^---$/gm, "<hr class='my-4 border-border' />")
    .replace(/^- (.+)$/gm, "<li class='ml-4 list-disc text-sm text-muted-foreground'>$1</li>")
    .replace(/^\d+\. (.+)$/gm, "<li class='ml-4 list-decimal text-sm text-muted-foreground'>$1</li>")
    .replace(/(<li[^]*?<\/li>\n?)+/g, (list) => `<ul class='my-2 space-y-1'>${list}</ul>`)
    .replace(/\n\n/g, "<br/><br/>")
    .replace(/\n/g, "<br/>");
  return DOMPurify.sanitize(raw);
}

// ─── CMS Article Editor ───────────────────────────────────────────────────────
function CmsArticleEditor({ article, onClose, onSaved }: {
  article?: any;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(article?.title ?? "");
  const [category, setCategory] = useState(article?.category ?? "General");
  const [content, setContent] = useState(article?.content ?? "");
  const [excerpt, setExcerpt] = useState(article?.excerpt ?? "");
  const [tags, setTags] = useState<string[]>(article?.tags ?? []);
  const [tagInput, setTagInput] = useState("");
  const [isPublished, setIsPublished] = useState(article?.is_published ?? false);
  const [preview, setPreview] = useState(false);

  const createMut = trpc.helpCentre.create.useMutation({ onSuccess: () => { toast.success("Article created"); onSaved(); } });
  const updateMut = trpc.helpCentre.update.useMutation({ onSuccess: () => { toast.success("Article updated"); onSaved(); } });
  const saving = createMut.isPending || updateMut.isPending;

  function addTag() {
    const t = tagInput.trim();
    if (t && !tags.includes(t)) setTags([...tags, t]);
    setTagInput("");
  }

  function save() {
    if (!title.trim()) { toast.error("Title is required"); return; }
    if (!content.trim()) { toast.error("Content is required"); return; }
    if (article?.id) {
      updateMut.mutate({ id: article.id, title, category, content, excerpt, tags, is_published: isPublished });
    } else {
      createMut.mutate({ title, category, content, excerpt, tags, is_published: isPublished });
    }
  }

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-start justify-center pt-8 px-4 overflow-y-auto">
      <div className="bg-background border border-border rounded-lg w-full max-w-4xl mb-8">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 className="font-semibold text-foreground">{article?.id ? "Edit Article" : "New Article"}</h2>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setPreview(!preview)} className="text-muted-foreground">
              {preview ? <Edit2 size={14} className="mr-1" /> : <Eye size={14} className="mr-1" />}
              {preview ? "Edit" : "Preview"}
            </Button>
            <Button variant="ghost" size="sm" onClick={onClose} className="text-muted-foreground"><X size={14} /></Button>
          </div>
        </div>
        <div className="p-4 space-y-4">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Title</label>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Article title..." className="w-full h-9 px-3 rounded-md bg-card border border-border text-foreground text-sm focus:outline-none focus:border-blue-500" />
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Category</label>
              <select value={category} onChange={e => setCategory(e.target.value)} className="w-full h-9 px-3 rounded-md bg-card border border-border text-foreground text-sm focus:outline-none">
                {CMS_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="flex items-end gap-2 pb-0.5">
              <label className="flex items-center gap-2 cursor-pointer text-sm text-foreground">
                <input type="checkbox" checked={isPublished} onChange={e => setIsPublished(e.target.checked)} className="rounded" />
                Published
              </label>
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Excerpt</label>
            <input value={excerpt} onChange={e => setExcerpt(e.target.value)} placeholder="Short description..." className="w-full h-9 px-3 rounded-md bg-card border border-border text-foreground text-sm focus:outline-none focus:border-blue-500" />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Tags</label>
            <div className="flex gap-2 flex-wrap mb-2">
              {tags.map(t => (
                <span key={t} className="text-xs bg-blue-900/30 text-primary border border-blue-800 rounded-full px-2 py-0.5 flex items-center gap-1">
                  {t}<button onClick={() => setTags(tags.filter(x => x !== t))}><X size={10} /></button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input value={tagInput} onChange={e => setTagInput(e.target.value)} onKeyDown={e => e.key === "Enter" && addTag()} placeholder="Add tag..." className="flex-1 h-9 px-3 rounded-md bg-card border border-border text-foreground text-sm focus:outline-none" />
              <Button variant="outline" size="sm" onClick={addTag} className="border-border text-muted-foreground">Add</Button>
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Content (Markdown)</label>
            {preview ? (
              <div className="min-h-[300px] border border-border rounded-md p-4 text-sm text-foreground" dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }} />
            ) : (
              <textarea value={content} onChange={e => setContent(e.target.value)} placeholder="Write article content in Markdown..." className="w-full min-h-[300px] px-3 py-2 rounded-md bg-card border border-border text-foreground text-sm font-mono focus:outline-none focus:border-blue-500 resize-y" />
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose} className="border-border text-muted-foreground">Cancel</Button>
            <Button onClick={save} disabled={saving} className="bg-blue-600 hover:bg-blue-700">
              {saving ? <Loader2 size={14} className="mr-1 animate-spin" /> : <Save size={14} className="mr-1" />}
              {article?.id ? "Save Changes" : "Create Article"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── CMS Article Reader ───────────────────────────────────────────────────────
function CmsArticleReader({ slug, onBack, isAdmin, onEdit }: {
  slug: string;
  onBack: () => void;
  isAdmin: boolean;
  onEdit: (article: any) => void;
}) {
  const { data: article, isLoading, refetch } = trpc.helpCentre.getBySlug.useQuery({ slug });
  const feedbackMut = trpc.helpCentre.submitFeedback.useMutation({
    onSuccess: () => { toast.success("Thank you for your feedback"); refetch(); }
  });

  if (isLoading) return <div className="flex items-center justify-center py-20"><Loader2 size={24} className="animate-spin text-muted-foreground" /></div>;
  if (!article) return <div className="text-center py-20 text-muted-foreground">Article not found.</div>;

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <button onClick={onBack} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft size={14} /> Back to Help Centre
        </button>
        {isAdmin && (
          <Button variant="outline" size="sm" onClick={() => onEdit(article)} className="border-border text-muted-foreground">
            <Edit2 size={14} className="mr-1" /> Edit
          </Button>
        )}
      </div>
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs px-2 py-0.5 rounded-full bg-blue-900/30 text-primary border border-blue-800">{article.category}</span>
          {!article.is_published && <span className="text-xs px-2 py-0.5 rounded-full bg-red-900/30 text-red-400 border border-red-800">Draft</span>}
        </div>
        <h1 className="text-2xl font-bold text-foreground mb-2">{article.title}</h1>
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          {article.author_name && <span>By {article.author_name}</span>}
          {article.published_at && <span>{new Date(article.published_at).toLocaleDateString()}</span>}
          <span>{article.view_count} views</span>
        </div>
        {article.tags?.length > 0 && (
          <div className="flex gap-1 flex-wrap mt-3">
            {article.tags.map((t: string) => (
              <span key={t} className="text-xs bg-card text-muted-foreground border border-border rounded-full px-2 py-0.5">{t}</span>
            ))}
          </div>
        )}
      </div>
      <div className="text-sm text-foreground leading-relaxed mb-8" dangerouslySetInnerHTML={{ __html: renderMarkdown(article.content) }} />
      <div className="border-t border-border pt-6">
        <p className="text-sm font-medium text-foreground mb-3">Was this article helpful?</p>
        <div className="flex items-center gap-3">
          <button onClick={() => feedbackMut.mutate({ article_id: article.id, helpful: true })} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-green-400 transition-colors border border-border rounded-md px-3 py-1.5">
            <ThumbsUp size={14} className="text-green-500" /> Yes ({article.helpful_count ?? 0})
          </button>
          <button onClick={() => feedbackMut.mutate({ article_id: article.id, helpful: false })} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-red-400 transition-colors border border-border rounded-md px-3 py-1.5">
            <ThumbsDown size={14} className="text-red-500" /> No ({article.not_helpful_count ?? 0})
          </button>
        </div>
      </div>
    </div>
  );
}

export default function HelpCentre() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [expandedFAQ, setExpandedFAQ] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"faq" | "guides" | "shortcuts" | "articles">("faq");

  // CMS state
  const [cmsSearch, setCmsSearch] = useState("");
  const [cmsCategory, setCmsCategory] = useState<string | null>(null);
  const [viewingSlug, setViewingSlug] = useState<string | null>(null);
  const [editingArticle, setEditingArticle] = useState<any | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [showAllArticles, setShowAllArticles] = useState(false);

  const { data: cmsArticles = [], isLoading: cmsLoading, refetch: refetchCms } = trpc.helpCentre.list.useQuery({
    category: cmsCategory ?? undefined,
    search: cmsSearch || undefined,
    includeUnpublished: isAdmin && showAllArticles,
  });
  const { data: cmsCategories = [] } = trpc.helpCentre.getCategories.useQuery(undefined, { staleTime: STALE_STANDARD });
  const seedMut = trpc.helpCentre.seedDefaults.useMutation({
    onSuccess: (r: any) => { toast.success(`Seeded ${r.created} default articles`); refetchCms(); }
  });
  const deleteMut = trpc.helpCentre.delete.useMutation({
    onSuccess: () => { toast.success("Article deleted"); refetchCms(); }
  });

  function openEditor(article?: any) { setEditingArticle(article ?? null); setShowEditor(true); }
  function closeEditor() { setShowEditor(false); setEditingArticle(null); refetchCms(); }

  const filteredFAQ = useMemo(() => {
    return FAQ.filter(item => {
      const matchesCategory = activeCategory === "All" || item.category === activeCategory;
      const matchesSearch = !search || item.q.toLowerCase().includes(search.toLowerCase()) || item.a.toLowerCase().includes(search.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [search, activeCategory]);

  // Article reader view
  if (viewingSlug) {
    return (
      <div className="p-4 md:p-6 max-w-5xl mx-auto">
        {showEditor && <CmsArticleEditor article={editingArticle} onClose={closeEditor} onSaved={closeEditor} />}
        <CmsArticleReader slug={viewingSlug} onBack={() => setViewingSlug(null)} isAdmin={isAdmin} onEdit={(a) => openEditor(a)} />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-6">
      {showEditor && <CmsArticleEditor article={editingArticle} onClose={closeEditor} onSaved={closeEditor} />}

      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
          <HelpCircle size={20} className="text-primary" />
          Help Centre
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">Guides, FAQs, and keyboard shortcuts for the TriveraCore platform</p>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search help articles…"
          className="w-full h-10 pl-9 pr-4 rounded-lg bg-card border border-border text-foreground text-sm placeholder-gray-600 focus:outline-none focus:border-blue-500"
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border">
        {(["faq", "guides", "shortcuts", "articles"] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium capitalize transition-colors border-b-2 -mb-px ${
              activeTab === tab
                ? "border-blue-500 text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab === "faq" ? "FAQ" : tab === "guides" ? "How-to Guides" : tab === "shortcuts" ? "Keyboard Shortcuts" : "Knowledge Base"}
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
                    ? "bg-blue-900/30 border-blue-700 text-primary"
                    : "bg-card border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredFAQ.length === 0 && (
            <div className="text-center py-10 text-muted-foreground text-sm">No results for "{search}"</div>
          )}

          <div className="space-y-2">
            {filteredFAQ.map((item) => {
              const key = item.q;
              const isOpen = expandedFAQ === key;
              return (
                <div key={key} className="rounded-lg border border-border bg-background overflow-hidden">
                  <button
                    className="w-full flex items-center justify-between p-4 text-left"
                    onClick={() => setExpandedFAQ(isOpen ? null : key)}
                  >
                    <div className="flex items-start gap-3">
                      <HelpCircle size={14} className="text-primary shrink-0 mt-0.5" />
                      <span className="text-sm text-foreground font-medium">{item.q}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-3">
                      <Badge className="text-[10px] px-2 py-0 bg-card text-muted-foreground border-0 hidden sm:block">
                        {item.category}
                      </Badge>
                      {isOpen ? <ChevronDown size={14} className="text-muted-foreground" /> : <ChevronRight size={14} className="text-muted-foreground" />}
                    </div>
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 border-t border-border pt-3">
                      <p className="text-sm text-muted-foreground leading-relaxed">{item.a}</p>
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
            <div key={guide.title} className="rounded-xl border border-border bg-background p-5">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="text-primary">{guide.icon}</div>
                  <h3 className="text-sm font-semibold text-foreground">{guide.title}</h3>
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
              <p className="text-xs text-muted-foreground mb-4">{guide.description}</p>
              <ol className="space-y-2">
                {guide.steps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="text-[10px] font-bold text-blue-500 bg-blue-900/20 rounded-full w-4 h-4 flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                    <span className="text-xs text-muted-foreground leading-relaxed">{step}</span>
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
          <p className="text-xs text-muted-foreground mb-4">Note: Keyboard shortcuts are planned for a future release. The list below documents the intended shortcut scheme.</p>
          {SHORTCUTS.map((s) => (
            <div key={s.description} className="flex items-center justify-between p-3 rounded-lg bg-background border border-border">
              <span className="text-sm text-foreground">{s.description}</span>
              <div className="flex items-center gap-1">
                {s.keys.map((k, i) => (
                  <span key={i}>
                    <kbd className="text-xs font-mono bg-card border border-border text-foreground px-2 py-0.5 rounded">{k}</kbd>
                    {i < s.keys.length - 1 && <span className="text-muted-foreground text-xs mx-1">then</span>}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Knowledge Base (CMS Articles) Tab */}
      {activeTab === "articles" && (
        <div>
          {/* Admin toolbar */}
          {isAdmin && (
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowAllArticles(!showAllArticles)}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground border border-border rounded-md px-3 py-1.5 transition-colors"
                >
                  {showAllArticles ? <EyeOff size={12} className="mr-0.5" /> : <Eye size={12} className="mr-0.5" />}
                  {showAllArticles ? "Published Only" : "Show Drafts"}
                </button>
                {(cmsArticles as any[]).length === 0 && (
                  <button
                    onClick={() => seedMut.mutate()}
                    disabled={seedMut.isPending}
                    className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground border border-border rounded-md px-3 py-1.5 transition-colors disabled:opacity-50"
                  >
                    {seedMut.isPending ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
                    Seed Defaults
                  </button>
                )}
              </div>
              <button
                onClick={() => openEditor()}
                className="flex items-center gap-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-foreground rounded-md px-3 py-1.5 transition-colors"
              >
                <Plus size={12} /> New Article
              </button>
            </div>
          )}

          {/* CMS Search */}
          <div className="relative mb-4">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={cmsSearch}
              onChange={e => setCmsSearch(e.target.value)}
              placeholder="Search knowledge base..."
              className="w-full h-9 pl-9 pr-4 rounded-lg bg-card border border-border text-foreground text-sm placeholder-gray-600 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex gap-5">
            {/* Category sidebar */}
            <div className="w-44 shrink-0">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Categories</p>
              <button
                onClick={() => setCmsCategory(null)}
                className={`w-full text-left text-xs px-3 py-1.5 rounded-md mb-1 transition-colors ${
                  !cmsCategory ? "bg-blue-900/30 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-card"
                }`}
              >
                All Articles
              </button>
              {(cmsCategories as any[]).map((cat: any) => (
                <button
                  key={cat.category}
                  onClick={() => setCmsCategory(cat.category)}
                  className={`w-full text-left text-xs px-3 py-1.5 rounded-md mb-1 flex items-center justify-between transition-colors ${
                    cmsCategory === cat.category ? "bg-blue-900/30 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-card"
                  }`}
                >
                  <span>{cat.category}</span>
                  <span className="opacity-60">{cat.article_count}</span>
                </button>
              ))}
            </div>

            {/* Article list */}
            <div className="flex-1">
              {cmsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 size={20} className="animate-spin text-muted-foreground" />
                </div>
              ) : (cmsArticles as any[]).length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <BookOpen size={36} className="mx-auto mb-3 opacity-30" />
                  <p className="text-sm font-medium text-muted-foreground">No articles found</p>
                  <p className="text-xs mt-1">{isAdmin ? 'Click "Seed Defaults" to add starter articles or create a new one.' : "No articles have been published yet."}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {(cmsArticles as any[]).map((article: any) => (
                    <div key={article.id} className="border border-border rounded-lg p-4 hover:bg-card transition-colors">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0 cursor-pointer" role="button" tabIndex={0} onClick={() => setViewingSlug(article.slug)}>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-900/20 text-primary border border-blue-900">{article.category}</span>
                            {!article.is_published && <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-900/20 text-red-400 border border-red-900">Draft</span>}
                          </div>
                          <h3 className="font-semibold text-foreground text-sm hover:text-primary transition-colors">{article.title}</h3>
                          {article.excerpt && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{article.excerpt}</p>}
                          <div className="flex items-center gap-3 mt-2">
                            {article.tags?.slice(0, 3).map((t: string) => (
                              <span key={t} className="text-[10px] bg-card text-muted-foreground border border-border rounded-full px-2 py-0.5">{t}</span>
                            ))}
                            <span className="text-[10px] text-muted-foreground">{article.view_count} views</span>
                          </div>
                        </div>
                        {isAdmin && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button onClick={() => openEditor(article)} className="p-1.5 text-muted-foreground hover:text-foreground transition-colors">
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={() => { if (confirm("Delete this article?")) deleteMut.mutate({ id: article.id }); }}
                              className="p-1.5 text-muted-foreground hover:text-red-400 transition-colors"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
