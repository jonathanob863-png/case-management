import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Search, Plus, Trash2, ExternalLink, Eye, Shield, User, BookOpen, Activity, ChevronDown, ChevronUp } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const BUILTIN_CATEGORIES = [
  {
    id: "name", label: "Name & Identity", icon: "👤", color: "#4f8ef7",
    searches: [
      { source: "Google", url: (n: string) => `https://www.google.com/search?q=${encodeURIComponent('"' + n + '"')}` },
      { source: "Bing", url: (n: string) => `https://www.bing.com/search?q=${encodeURIComponent('"' + n + '"')}` },
      { source: "DuckDuckGo", url: (n: string) => `https://duckduckgo.com/?q=${encodeURIComponent('"' + n + '"')}` },
      { source: "Pipl", url: (n: string) => `https://pipl.com/search/?q=${encodeURIComponent(n)}` },
      { source: "Spokeo", url: (n: string) => `https://www.spokeo.com/${encodeURIComponent(n.replace(/ /g, "-"))}` },
      { source: "WhitePages", url: (n: string) => `https://www.whitepages.com/name/${encodeURIComponent(n.replace(/ /g, "-"))}` },
      { source: "TruePeopleSearch", url: (n: string) => `https://www.truepeoplesearch.com/results?name=${encodeURIComponent(n)}` },
    ],
  },
  {
    id: "social", label: "Social Media", icon: "📱", color: "#9c5fff",
    searches: [
      { source: "Twitter/X", url: (n: string) => `https://twitter.com/search?q=${encodeURIComponent('"' + n + '"')}&f=live` },
      { source: "Facebook", url: (n: string) => `https://www.facebook.com/search/top?q=${encodeURIComponent(n)}` },
      { source: "Instagram", url: (n: string) => `https://www.instagram.com/explore/tags/${encodeURIComponent(n.replace(/ /g, ""))}` },
      { source: "LinkedIn", url: (n: string) => `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(n)}` },
      { source: "TikTok", url: (n: string) => `https://www.tiktok.com/search?q=${encodeURIComponent(n)}` },
      { source: "Reddit", url: (n: string) => `https://www.reddit.com/search/?q=${encodeURIComponent('"' + n + '"')}` },
      { source: "YouTube", url: (n: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(n)}` },
    ],
  },
  {
    id: "address", label: "Address & Property", icon: "🏠", color: "#2ed573",
    searches: [
      { source: "Google Maps", url: (n: string) => `https://www.google.com/maps/search/${encodeURIComponent(n)}` },
      { source: "Rightmove", url: (n: string) => `https://www.rightmove.co.uk/property-for-sale/search.html?searchLocation=${encodeURIComponent(n)}` },
      { source: "Zoopla", url: (n: string) => `https://www.zoopla.co.uk/for-sale/property/${encodeURIComponent(n.replace(/ /g, "-"))}/` },
      { source: "Land Registry", url: (n: string) => `https://www.gov.uk/search-house-prices?location=${encodeURIComponent(n)}` },
      { source: "192.com", url: (n: string) => `https://www.192.com/people/find/name/?search=${encodeURIComponent(n)}` },
    ],
  },
  {
    id: "affiliations", label: "Affiliations & Legal", icon: "🎓", color: "#ffa502",
    searches: [
      { source: "Companies House", url: (n: string) => `https://find-and-update.company-information.service.gov.uk/search?q=${encodeURIComponent(n)}` },
      { source: "OpenCorporates", url: (n: string) => `https://opencorporates.com/search?q=${encodeURIComponent(n)}&type=officers` },
      { source: "PACER (US Courts)", url: () => `https://pacer.uscourts.gov/` },
      { source: "UK Judgments", url: (n: string) => `https://www.bailii.org/cgi-bin/markup.cgi?query=${encodeURIComponent(n)}` },
      { source: "Charity Commission", url: (n: string) => `https://register-of-charities.charitycommission.gov.uk/charity-search?q=${encodeURIComponent(n)}` },
      { source: "Academic Search", url: (n: string) => `https://scholar.google.com/scholar?q=${encodeURIComponent('"' + n + '"')}` },
    ],
  },
  {
    id: "international", label: "International", icon: "🌍", color: "#1e90ff",
    searches: [
      { source: "Interpol Notices", url: () => `https://www.interpol.int/How-we-work/Notices/View-Red-Notices` },
      { source: "Europol", url: (n: string) => `https://www.europol.europa.eu/search?q=${encodeURIComponent(n)}` },
      { source: "OFAC Sanctions", url: () => `https://sanctionssearch.ofac.treas.gov/` },
      { source: "UN Sanctions", url: () => `https://www.un.org/securitycouncil/content/un-sc-consolidated-list` },
      { source: "Yandex", url: (n: string) => `https://yandex.com/search/?text=${encodeURIComponent('"' + n + '"')}` },
    ],
  },
  {
    id: "phone", label: "Phone & Contact", icon: "📞", color: "#ff4757",
    searches: [
      { source: "TrueCaller", url: (n: string) => `https://www.truecaller.com/search/us/${encodeURIComponent(n)}` },
      { source: "WhitePages Phone", url: (n: string) => `https://www.whitepages.com/phone/${encodeURIComponent(n.replace(/[\s\-()]/g, ""))}` },
      { source: "NumLookup", url: (n: string) => `https://www.numlookup.com/phone-number-lookup/${encodeURIComponent(n)}` },
    ],
  },
  {
    id: "negative", label: "Negative / Threat", icon: "⚠️", color: "#ff6b35",
    searches: [
      { source: "Google News", url: (n: string) => `https://news.google.com/search?q=${encodeURIComponent('"' + n + '" arrest OR fraud OR threat OR violence')}` },
      { source: "Court Records", url: (n: string) => `https://www.courtlistener.com/?q=${encodeURIComponent(n)}&type=r` },
      { source: "HaveIBeenPwned", url: (n: string) => `https://haveibeenpwned.com/account/${encodeURIComponent(n)}` },
      { source: "IntelligenceX", url: (n: string) => `https://intelx.io/?s=${encodeURIComponent(n)}` },
    ],
  },
];

const ADVANCED_TOOLS = [
  { label: "Companies House", icon: "🏢", url: "https://find-and-update.company-information.service.gov.uk/", category: "Corporate" },
  { label: "OpenCorporates", icon: "🌐", url: "https://opencorporates.com/", category: "Corporate" },
  { label: "PACER (US Courts)", icon: "⚖️", url: "https://pacer.uscourts.gov/", category: "Legal" },
  { label: "UK Judgments (BAILII)", icon: "📜", url: "https://www.bailii.org/", category: "Legal" },
  { label: "Blockchain Explorer", icon: "🔗", url: "https://www.blockchain.com/explorer", category: "Crypto" },
  { label: "Etherscan", icon: "💎", url: "https://etherscan.io/", category: "Crypto" },
  { label: "IntelligenceX", icon: "🕵️", url: "https://intelx.io/", category: "Dark Web / OSINT" },
  { label: "Shodan", icon: "🖥️", url: "https://www.shodan.io/", category: "Cyber / Threat Intel" },
  { label: "VirusTotal", icon: "🛡️", url: "https://www.virustotal.com/", category: "Cyber / Threat Intel" },
  { label: "AbuseIPDB", icon: "🚨", url: "https://www.abuseipdb.com/", category: "Cyber / Threat Intel" },
  { label: "WHOIS Lookup", icon: "🔍", url: "https://who.is/", category: "Cyber / Threat Intel" },
  { label: "HaveIBeenPwned", icon: "🔓", url: "https://haveibeenpwned.com/", category: "Cyber / Threat Intel" },
  { label: "Dehashed", icon: "🗄️", url: "https://dehashed.com/", category: "Cyber / Threat Intel" },
  { label: "OFAC Sanctions", icon: "🚫", url: "https://sanctionssearch.ofac.treas.gov/", category: "Sanctions" },
  { label: "UN Sanctions List", icon: "🌍", url: "https://www.un.org/securitycouncil/content/un-sc-consolidated-list", category: "Sanctions" },
  { label: "PimEyes (Facial)", icon: "👤", url: "https://pimeyes.com/", category: "Image Search" },
  { label: "Google Images", icon: "🖼️", url: "https://images.google.com/", category: "Image Search" },
  { label: "TinEye", icon: "👁️", url: "https://tineye.com/", category: "Image Search" },
  { label: "Yandex Images", icon: "🔎", url: "https://yandex.com/images/", category: "Image Search" },
];

const TABS = [
  { id: "launcher", label: "Search Launcher", icon: Search },
  { id: "poi", label: "POI Dossier", icon: User },
  { id: "watchlist", label: "Watchlist", icon: Eye },
  { id: "advanced", label: "Advanced Tools", icon: Shield },
  { id: "saved", label: "Saved Searches", icon: BookOpen },
  { id: "audit", label: "Audit Log", icon: Activity },
];

const POI_FIELDS = [
  { label: "Subject Name *", key: "subjectName" },
  { label: "Case Reference", key: "caseRef" },
  { label: "Employer", key: "employer" },
  { label: "Job Title", key: "jobTitle" },
  { label: "Email", key: "email" },
  { label: "Phone", key: "phone" },
  { label: "Address", key: "address" },
  { label: "Twitter Handle", key: "twitterHandle" },
  { label: "Instagram Handle", key: "instagramHandle" },
  { label: "LinkedIn Profile URL", key: "linkedInProfile" },
  { label: "TikTok Handle", key: "tiktokHandle" },
  { label: "Keywords", key: "keywords" },
  { label: "Exclude Terms", key: "excludeTerms" },
  { label: "Organizations", key: "organizations" },
  { label: "Associates", key: "associates" },
];

const EMPTY_POI = { subjectName: "", caseRef: "", employer: "", jobTitle: "", email: "", phone: "", address: "", twitterHandle: "", instagramHandle: "", linkedInProfile: "", tiktokHandle: "", keywords: "", excludeTerms: "", organizations: "", associates: "", notes: "" };

export default function MonitoringSearches() {
  useAuth();
  const [activeTab, setActiveTab] = useState("launcher");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedItems, setSelectedItems] = useState<Record<string, boolean>>({});
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({});
  const [delay, setDelay] = useState(3000);

  const [showPoiForm, setShowPoiForm] = useState(false);
  const [poiForm, setPoiForm] = useState(EMPTY_POI);

  const [showWatchForm, setShowWatchForm] = useState(false);
  const [watchForm, setWatchForm] = useState({ name: "", company: "", reason: "" });

  const [showSaveForm, setShowSaveForm] = useState(false);
  const [saveForm, setSaveForm] = useState({ name: "", query: "", category: "", description: "" });

  const savedSearches = trpc.monitoringSearch.list.useQuery({ category: undefined });
  const poiList = trpc.poi.list.useQuery();
  const watchlistData = trpc.watchlistRouter.list.useQuery();
  const auditData = trpc.auditLog.list.useQuery();

  const createSearch = trpc.monitoringSearch.create.useMutation({ onSuccess: () => { savedSearches.refetch(); setShowSaveForm(false); setSaveForm({ name: "", query: "", category: "", description: "" }); toast.success("Search saved"); } });
  const deleteSearch = trpc.monitoringSearch.delete.useMutation({ onSuccess: () => savedSearches.refetch() });
  const createPoi = trpc.poi.create.useMutation({ onSuccess: () => { poiList.refetch(); setShowPoiForm(false); setPoiForm(EMPTY_POI); toast.success("POI profile created"); } });
  const deletePoi = trpc.poi.delete.useMutation({ onSuccess: () => poiList.refetch() });
  const createWatch = trpc.watchlistRouter.create.useMutation({ onSuccess: () => { watchlistData.refetch(); setShowWatchForm(false); setWatchForm({ name: "", company: "", reason: "" }); toast.success("Added to watchlist"); } });
  const updateSentiment = trpc.watchlistRouter.updateSentiment.useMutation({ onSuccess: () => watchlistData.refetch() });
  const deleteWatch = trpc.watchlistRouter.delete.useMutation({ onSuccess: () => watchlistData.refetch() });

  const stats = useMemo(() => ({
    totalPoi: poiList.data?.length ?? 0,
    watchlistCount: watchlistData.data?.length ?? 0,
    savedCount: savedSearches.data?.length ?? 0,
  }), [poiList.data, watchlistData.data, savedSearches.data]);

  const launchCategory = (catId: string) => {
    if (!searchQuery.trim()) { toast.error("Enter a search query first"); return; }
    const cat = BUILTIN_CATEGORIES.find(c => c.id === catId);
    if (!cat) return;
    const selected = cat.searches.filter(s => selectedItems[`${catId}-${s.source}`]);
    const toRun = selected.length > 0 ? selected : cat.searches;
    toRun.forEach((s, i) => setTimeout(() => window.open(s.url(searchQuery), "_blank"), i * delay));
    toast.success(`Launching ${toRun.length} searches…`);
  };

  const launchAll = () => {
    if (!searchQuery.trim()) { toast.error("Enter a search query first"); return; }
    let count = 0;
    BUILTIN_CATEGORIES.forEach((cat, ci) => {
      cat.searches.forEach((s, si) => {
        setTimeout(() => window.open(s.url(searchQuery), "_blank"), (ci * 10 + si) * delay);
        count++;
      });
    });
    toast.success(`Launching all ${count} searches for "${searchQuery}"…`);
  };

  const toggleItem = (catId: string, source: string) => setSelectedItems(prev => ({ ...prev, [`${catId}-${source}`]: !prev[`${catId}-${source}`] }));
  const toggleAll = (catId: string) => {
    const cat = BUILTIN_CATEGORIES.find(c => c.id === catId)!;
    const allSel = cat.searches.every(s => selectedItems[`${catId}-${s.source}`]);
    const next = { ...selectedItems };
    cat.searches.forEach(s => { next[`${catId}-${s.source}`] = !allSel; });
    setSelectedItems(next);
  };

  const advancedGroups = useMemo(() => {
    const g: Record<string, typeof ADVANCED_TOOLS> = {};
    ADVANCED_TOOLS.forEach(t => { if (!g[t.category]) g[t.category] = []; g[t.category]!.push(t); });
    return g;
  }, []);

  const S = { bg: "#0d1117", card: "#161b22", border: "#30363d", text: "#e6edf3", muted: "#8b949e" };

  return (
    <div style={{ background: S.bg, minHeight: "100vh", color: S.text, fontFamily: "'Inter', sans-serif", margin: "-24px" }}>
      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #1a237e, #0d47a1)", padding: "16px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Search size={24} color="#fff" />
          <div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#fff" }}>Monitoring Searches</div>
            <div style={{ fontSize: 11, opacity: 0.85, color: "#fff" }}>Intelligence & Investigations — OSINT Search Platform</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {[`${stats.totalPoi} Profiles`, `${stats.watchlistCount} Watchlist`, `${stats.savedCount} Saved`].map((label, i) => (
            <span key={i} style={{ background: "rgba(255,255,255,0.15)", color: "#fff", padding: "4px 12px", borderRadius: 12, fontSize: 12, fontWeight: 500 }}>{label}</span>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", background: S.card, borderBottom: `1px solid ${S.border}`, padding: "0 24px", overflowX: "auto" }}>
        {TABS.map(tab => {
          const Icon = tab.icon;
          return (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              style={{ padding: "14px 18px", fontSize: 13, fontWeight: 500, color: activeTab === tab.id ? "#4f8ef7" : S.muted, background: "none", border: "none", borderBottom: activeTab === tab.id ? "2px solid #4f8ef7" : "2px solid transparent", cursor: "pointer", display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }}>
              <Icon size={14} />{tab.label}
            </button>
          );
        })}
      </div>

      <div style={{ padding: "24px", maxWidth: 1200, margin: "0 auto" }}>

        {/* ═══ SEARCH LAUNCHER ═══ */}
        {activeTab === "launcher" && (
          <div>
            <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20, marginBottom: 20 }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 12, flexWrap: "wrap" }}>
                <Input value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Enter name, username, email, phone, address…"
                  style={{ background: S.bg, border: `1px solid ${S.border}`, color: S.text, flex: 1, minWidth: 200, fontSize: 15 }}
                  onKeyDown={e => e.key === "Enter" && launchAll()} />
                <Select value={String(delay)} onValueChange={v => setDelay(Number(v))}>
                  <SelectTrigger style={{ background: S.bg, border: `1px solid ${S.border}`, color: S.text, width: 140 }}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1500">1.5s delay</SelectItem>
                    <SelectItem value="2000">2s delay</SelectItem>
                    <SelectItem value="3000">3s delay</SelectItem>
                    <SelectItem value="5000">5s delay</SelectItem>
                  </SelectContent>
                </Select>
                <Button onClick={launchAll} style={{ background: "#4f8ef7", color: "#fff", fontWeight: 600 }}>
                  ⚡ Run All Searches
                </Button>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {BUILTIN_CATEGORIES.map(cat => (
                  <button key={cat.id} onClick={() => launchCategory(cat.id)}
                    style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${cat.color}40`, color: cat.color, padding: "6px 14px", borderRadius: 8, fontSize: 12, cursor: "pointer", fontWeight: 500 }}>
                    {cat.icon} {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 16 }}>
              {BUILTIN_CATEGORIES.map(cat => {
                const isExpanded = expandedCats[cat.id];
                const selectedCount = cat.searches.filter(s => selectedItems[`${cat.id}-${s.source}`]).length;
                return (
                  <div key={cat.id} style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, overflow: "hidden" }}>
                    <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ fontSize: 20 }}>{cat.icon}</span>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14, color: cat.color }}>{cat.label}</div>
                          <div style={{ fontSize: 11, color: S.muted }}>{cat.searches.length} sources{selectedCount > 0 ? ` · ${selectedCount} selected` : ""}</div>
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button onClick={() => launchCategory(cat.id)}
                          style={{ background: cat.color, color: "#fff", border: "none", borderRadius: 6, padding: "6px 12px", fontSize: 12, cursor: "pointer", fontWeight: 600 }}>
                          Launch
                        </button>
                        <button onClick={() => setExpandedCats(prev => ({ ...prev, [cat.id]: !prev[cat.id] }))}
                          style={{ background: "transparent", border: `1px solid ${S.border}`, color: S.muted, borderRadius: 6, padding: "6px 8px", cursor: "pointer", display: "flex", alignItems: "center" }}>
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>
                      </div>
                    </div>
                    {isExpanded && (
                      <div style={{ padding: "12px 16px", borderTop: `1px solid ${S.border}` }}>
                        <button onClick={() => toggleAll(cat.id)} style={{ background: "transparent", border: "none", color: "#4f8ef7", fontSize: 12, cursor: "pointer", marginBottom: 8 }}>
                          {cat.searches.every(s => selectedItems[`${cat.id}-${s.source}`]) ? "Deselect All" : "Select All"}
                        </button>
                        {cat.searches.map(src => (
                          <div key={src.source} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 0", borderBottom: `1px solid ${S.border}30` }}>
                            <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13 }}>
                              <input type="checkbox" checked={!!selectedItems[`${cat.id}-${src.source}`]} onChange={() => toggleItem(cat.id, src.source)} />
                              {src.source}
                            </label>
                            <button onClick={() => { if (searchQuery.trim()) window.open(src.url(searchQuery), "_blank"); else toast.error("Enter a query first"); }}
                              style={{ background: "transparent", border: "none", color: S.muted, cursor: "pointer", display: "flex", alignItems: "center" }}>
                              <ExternalLink size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ═══ POI DOSSIER ═══ */}
        {activeTab === "poi" && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 700 }}>POI Dossier Builder</div>
                <div style={{ fontSize: 13, color: S.muted }}>Create and manage Person of Interest profiles</div>
              </div>
              <Button onClick={() => setShowPoiForm(!showPoiForm)} style={{ background: "#4f8ef7", color: "#fff" }}>
                <Plus size={16} style={{ marginRight: 6 }} /> New Profile
              </Button>
            </div>

            {showPoiForm && (
              <div style={{ background: S.card, border: `1px solid #4f8ef7`, borderRadius: 12, padding: 20, marginBottom: 20 }}>
                <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 16, color: "#4f8ef7" }}>New POI Profile</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  {POI_FIELDS.map(field => (
                    <div key={field.key}>
                      <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>{field.label}</label>
                      <Input value={(poiForm as Record<string, string>)[field.key]} onChange={e => setPoiForm(prev => ({ ...prev, [field.key]: e.target.value }))}
                        style={{ background: S.bg, border: `1px solid ${S.border}`, color: S.text, fontSize: 13 }} />
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 12 }}>
                  <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Notes</label>
                  <textarea value={poiForm.notes} onChange={e => setPoiForm(prev => ({ ...prev, notes: e.target.value }))} rows={3}
                    style={{ width: "100%", background: S.bg, border: `1px solid ${S.border}`, color: S.text, borderRadius: 6, padding: "8px 12px", fontSize: 13, resize: "vertical", boxSizing: "border-box" }} />
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
                  <Button onClick={() => createPoi.mutate(poiForm as Parameters<typeof createPoi.mutate>[0])} disabled={!poiForm.subjectName.trim() || createPoi.isPending}
                    style={{ background: "#4f8ef7", color: "#fff" }}>
                    {createPoi.isPending ? "Creating…" : "Create Profile"}
                  </Button>
                  <Button variant="outline" onClick={() => setShowPoiForm(false)} style={{ borderColor: S.border, color: S.text }}>Cancel</Button>
                </div>
              </div>
            )}

            <div style={{ display: "grid", gap: 12 }}>
              {(poiList.data?.length ?? 0) === 0 && (
                <div style={{ textAlign: "center", padding: 40, color: S.muted }}>No POI profiles yet. Create one to get started.</div>
              )}
              {poiList.data?.map(poi => (
                <div key={poi.id} style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 10, padding: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 16 }}>{poi.subjectName}</div>
                      <div style={{ fontSize: 12, color: S.muted, marginTop: 2 }}>
                        {poi.caseRef && <span style={{ marginRight: 12 }}>Ref: {poi.caseRef}</span>}
                        {poi.employer && <span style={{ marginRight: 12 }}>{poi.jobTitle ? `${poi.jobTitle} @ ` : ""}{poi.employer}</span>}
                        {poi.analystName && <span>Analyst: {poi.analystName}</span>}
                      </div>
                      <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                        {poi.email && <span style={{ fontSize: 11, background: "rgba(79,142,247,0.15)", color: "#4f8ef7", padding: "2px 8px", borderRadius: 6 }}>{poi.email}</span>}
                        {poi.phone && <span style={{ fontSize: 11, background: "rgba(46,213,115,0.15)", color: "#2ed573", padding: "2px 8px", borderRadius: 6 }}>{poi.phone}</span>}
                        {poi.twitterHandle && <span style={{ fontSize: 11, background: "rgba(29,161,242,0.15)", color: "#1da1f2", padding: "2px 8px", borderRadius: 6 }}>@{poi.twitterHandle}</span>}
                        {poi.keywords && <span style={{ fontSize: 11, background: "rgba(255,165,2,0.15)", color: "#ffa502", padding: "2px 8px", borderRadius: 6 }}>Keywords: {poi.keywords}</span>}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <Button size="sm" onClick={() => { setSearchQuery(poi.subjectName); setActiveTab("launcher"); }}
                        style={{ background: "rgba(79,142,247,0.15)", color: "#4f8ef7", border: "1px solid rgba(79,142,247,0.3)", fontSize: 12 }}>
                        <Search size={12} style={{ marginRight: 4 }} /> Search
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => deletePoi.mutate({ id: poi.id })}
                        style={{ color: "#ff4757" }}>
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                  {poi.notes && <div style={{ marginTop: 10, fontSize: 13, color: S.muted, borderTop: `1px solid ${S.border}`, paddingTop: 10 }}>{poi.notes}</div>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ═══ WATCHLIST ═══ */}
        {activeTab === "watchlist" && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 700 }}>Watchlist</div>
                <div style={{ fontSize: 13, color: S.muted }}>Track individuals and entities of ongoing interest</div>
              </div>
              <Button onClick={() => setShowWatchForm(!showWatchForm)} style={{ background: "#ff4757", color: "#fff" }}>
                <Plus size={16} style={{ marginRight: 6 }} /> Add to Watchlist
              </Button>
            </div>

            {showWatchForm && (
              <div style={{ background: S.card, border: `1px solid #ff4757`, borderRadius: 12, padding: 20, marginBottom: 20 }}>
                <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 16, color: "#ff4757" }}>Add to Watchlist</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  {[{ label: "Name *", key: "name" }, { label: "Company / Organisation", key: "company" }].map(f => (
                    <div key={f.key}>
                      <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>{f.label}</label>
                      <Input value={(watchForm as Record<string, string>)[f.key]} onChange={e => setWatchForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                        style={{ background: S.bg, border: `1px solid ${S.border}`, color: S.text, fontSize: 13 }} />
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 12 }}>
                  <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>Reason for monitoring</label>
                  <textarea value={watchForm.reason} onChange={e => setWatchForm(prev => ({ ...prev, reason: e.target.value }))} rows={2}
                    style={{ width: "100%", background: S.bg, border: `1px solid ${S.border}`, color: S.text, borderRadius: 6, padding: "8px 12px", fontSize: 13, resize: "vertical", boxSizing: "border-box" }} />
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
                  <Button onClick={() => createWatch.mutate(watchForm)} disabled={!watchForm.name.trim() || createWatch.isPending}
                    style={{ background: "#ff4757", color: "#fff" }}>
                    {createWatch.isPending ? "Adding…" : "Add to Watchlist"}
                  </Button>
                  <Button variant="outline" onClick={() => setShowWatchForm(false)} style={{ borderColor: S.border, color: S.text }}>Cancel</Button>
                </div>
              </div>
            )}

            <div style={{ display: "grid", gap: 10 }}>
              {(watchlistData.data?.length ?? 0) === 0 && (
                <div style={{ textAlign: "center", padding: 40, color: S.muted }}>No watchlist entries yet.</div>
              )}
              {watchlistData.data?.map(entry => (
                <div key={entry.id} style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 10, padding: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{entry.name}</div>
                    <div style={{ fontSize: 12, color: S.muted }}>{entry.company && `${entry.company} · `}Added by {entry.addedBy}</div>
                    {entry.reason && <div style={{ fontSize: 12, color: S.muted, marginTop: 4 }}>{entry.reason}</div>}
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <Select value={entry.sentiment ?? "neutral"} onValueChange={v => updateSentiment.mutate({ id: entry.id, sentiment: v as "positive" | "negative" | "neutral" })}>
                      <SelectTrigger style={{ background: S.bg, border: `1px solid ${S.border}`, color: S.text, width: 110, fontSize: 12 }}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="positive">🟢 Positive</SelectItem>
                        <SelectItem value="neutral">🟡 Neutral</SelectItem>
                        <SelectItem value="negative">🔴 Negative</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button size="sm" onClick={() => { setSearchQuery(entry.name); setActiveTab("launcher"); }}
                      style={{ background: "rgba(79,142,247,0.15)", color: "#4f8ef7", border: "1px solid rgba(79,142,247,0.3)", fontSize: 12 }}>
                      <Search size={12} />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => deleteWatch.mutate({ id: entry.id })} style={{ color: "#ff4757" }}>
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ═══ ADVANCED TOOLS ═══ */}
        {activeTab === "advanced" && (
          <div>
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 18, fontWeight: 700 }}>Advanced Tools</div>
              <div style={{ fontSize: 13, color: S.muted }}>Specialist OSINT, legal, corporate, and cyber intelligence resources</div>
            </div>
            {Object.entries(advancedGroups).map(([group, tools]) => (
              <div key={group} style={{ marginBottom: 24 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: S.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>{group}</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10 }}>
                  {tools.map(tool => (
                    <a key={tool.label} href={tool.url} target="_blank" rel="noopener noreferrer"
                      style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 10, padding: "14px 16px", textDecoration: "none", color: S.text, display: "flex", alignItems: "center", gap: 10, transition: "border-color 0.2s" }}>
                      <span style={{ fontSize: 22 }}>{tool.icon}</span>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{tool.label}</div>
                        <div style={{ fontSize: 11, color: S.muted, display: "flex", alignItems: "center", gap: 4, marginTop: 2 }}>
                          <ExternalLink size={10} /> Open
                        </div>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ═══ SAVED SEARCHES ═══ */}
        {activeTab === "saved" && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 700 }}>Saved Searches</div>
                <div style={{ fontSize: 13, color: S.muted }}>Reusable search templates for recurring monitoring</div>
              </div>
              <Button onClick={() => setShowSaveForm(!showSaveForm)} style={{ background: "#2ed573", color: "#000", fontWeight: 600 }}>
                <Plus size={16} style={{ marginRight: 6 }} /> Save Search
              </Button>
            </div>

            {showSaveForm && (
              <div style={{ background: S.card, border: `1px solid #2ed573`, borderRadius: 12, padding: 20, marginBottom: 20 }}>
                <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 16, color: "#2ed573" }}>Save New Search</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  {[{ label: "Name *", key: "name" }, { label: "Query *", key: "query" }, { label: "Category", key: "category" }, { label: "Description", key: "description" }].map(f => (
                    <div key={f.key}>
                      <label style={{ fontSize: 12, color: S.muted, display: "block", marginBottom: 4 }}>{f.label}</label>
                      <Input value={(saveForm as Record<string, string>)[f.key]} onChange={e => setSaveForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                        style={{ background: S.bg, border: `1px solid ${S.border}`, color: S.text, fontSize: 13 }} />
                    </div>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
                  <Button onClick={() => createSearch.mutate(saveForm)} disabled={!saveForm.name.trim() || !saveForm.query.trim() || createSearch.isPending}
                    style={{ background: "#2ed573", color: "#000", fontWeight: 600 }}>
                    {createSearch.isPending ? "Saving…" : "Save Search"}
                  </Button>
                  <Button variant="outline" onClick={() => setShowSaveForm(false)} style={{ borderColor: S.border, color: S.text }}>Cancel</Button>
                </div>
              </div>
            )}

            <div style={{ display: "grid", gap: 10 }}>
              {(savedSearches.data?.length ?? 0) === 0 && (
                <div style={{ textAlign: "center", padding: 40, color: S.muted }}>No saved searches yet.</div>
              )}
              {savedSearches.data?.map(s => (
                <div key={s.id} style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 10, padding: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{s.name}</div>
                    <code style={{ fontSize: 12, color: "#2ed573" }}>{s.query}</code>
                    {s.description && <div style={{ fontSize: 12, color: S.muted, marginTop: 4 }}>{s.description}</div>}
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <Button size="sm" onClick={() => { setSearchQuery(s.query); setActiveTab("launcher"); toast.success("Query loaded — switch to Search Launcher"); }}
                      style={{ background: "rgba(46,213,115,0.15)", color: "#2ed573", border: "1px solid rgba(46,213,115,0.3)", fontSize: 12 }}>
                      Load
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => deleteSearch.mutate({ id: s.id })} style={{ color: "#ff4757" }}>
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ═══ AUDIT LOG ═══ */}
        {activeTab === "audit" && (
          <div>
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 18, fontWeight: 700 }}>Audit Log</div>
              <div style={{ fontSize: 13, color: S.muted }}>GDPR-compliant record of all search and profile activity</div>
            </div>
            <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: `1px solid ${S.border}` }}>
                    {["Timestamp", "User", "Action", "Detail"].map(h => (
                      <th key={h} style={{ padding: "12px 16px", textAlign: "left", color: S.muted, fontWeight: 600, fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(auditData.data?.length ?? 0) === 0 && (
                    <tr><td colSpan={4} style={{ padding: 40, textAlign: "center", color: S.muted }}>No audit log entries yet.</td></tr>
                  )}
                  {auditData.data?.map(entry => (
                    <tr key={entry.id} style={{ borderBottom: `1px solid ${S.border}20` }}>
                      <td style={{ padding: "10px 16px", color: S.muted, fontSize: 12 }}>{new Date(entry.createdAt).toLocaleString()}</td>
                      <td style={{ padding: "10px 16px" }}>{entry.userName || entry.userEmail}</td>
                      <td style={{ padding: "10px 16px" }}>
                        <span style={{ background: "rgba(79,142,247,0.15)", color: "#4f8ef7", padding: "2px 8px", borderRadius: 6, fontSize: 11, fontWeight: 600 }}>{entry.action}</span>
                      </td>
                      <td style={{ padding: "10px 16px", color: S.muted }}>{entry.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
