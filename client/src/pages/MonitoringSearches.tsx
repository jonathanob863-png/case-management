import SopDownloadButton from "@/components/SopDownloadButton";
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Search, Plus, Trash2, ExternalLink, Eye, Shield, User, BookOpen, Activity, ChevronDown, ChevronUp, Wrench, Briefcase, Lock, Users, BarChart2, Copy, RefreshCw, Sparkles, Radar, AlertTriangle, CheckCircle } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { STALE_STANDARD } from "../lib/queryConfig";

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
    id: "international", label: "International", icon: "🌍", color: "var(--primary)",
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
  { label: "EU Sanctions Map", icon: "🇪🇺", url: "https://www.sanctionsmap.eu/", category: "Sanctions" },
  { label: "OpenSanctions", icon: "📋", url: "https://www.opensanctions.org/", category: "Sanctions" },
  { label: "ICIJ Offshore Leaks", icon: "🏝️", url: "https://offshoreleaks.icij.org/", category: "Sanctions" },
  { label: "MarineTraffic", icon: "🚢", url: "https://www.marinetraffic.com/", category: "Vessel & Aircraft" },
  { label: "FlightRadar24", icon: "✈️", url: "https://www.flightradar24.com/", category: "Vessel & Aircraft" },
  { label: "ADS-B Exchange", icon: "📡", url: "https://globe.adsbexchange.com/", category: "Vessel & Aircraft" },
  { label: "VesselFinder", icon: "⚓", url: "https://www.vesselfinder.com/", category: "Vessel & Aircraft" },
  { label: "GDELT Project", icon: "📰", url: "https://gdeltproject.org/", category: "News & Media" },
  { label: "Reuters", icon: "📡", url: "https://www.reuters.com/", category: "News & Media" },
  { label: "AP News", icon: "📰", url: "https://apnews.com/", category: "News & Media" },
  { label: "Censys", icon: "🔭", url: "https://search.censys.io/", category: "Cyber / Threat Intel" },
  { label: "GreyNoise", icon: "🌫️", url: "https://viz.greynoise.io/", category: "Cyber / Threat Intel" },
  { label: "URLScan.io", icon: "🔗", url: "https://urlscan.io/", category: "Cyber / Threat Intel" },
  { label: "ThreatFox", icon: "🦊", url: "https://threatfox.abuse.ch/", category: "Cyber / Threat Intel" },
  { label: "Sentinel Hub (SAR)", icon: "🛰️", url: "https://apps.sentinel-hub.com/eo-browser/", category: "Geospatial" },
  { label: "Wayback Machine", icon: "🕰️", url: "https://web.archive.org/", category: "Archives" },
  { label: "SEC EDGAR", icon: "📊", url: "https://efts.sec.gov/LATEST/search-index", category: "Corporate" },
  { label: "PimEyes (Facial)", icon: "👤", url: "https://pimeyes.com/", category: "Image Search" },
  { label: "Google Images", icon: "🖼️", url: "https://images.google.com/", category: "Image Search" },
  { label: "TinEye", icon: "👁️", url: "https://tineye.com/", category: "Image Search" },
  { label: "Yandex Images", icon: "🔎", url: "https://yandex.com/images/", category: "Image Search" },
  { label: "DNSDumpster", icon: "🗺️", url: "https://dnsdumpster.com/", category: "Cyber / Threat Intel" },
  { label: "MXToolbox", icon: "📧", url: "https://mxtoolbox.com/", category: "Cyber / Threat Intel" },
  { label: "FOFA", icon: "🔭", url: "https://en.fofa.info/", category: "Cyber / Threat Intel" },
  { label: "CentralOps", icon: "🛠️", url: "https://centralops.net/", category: "Cyber / Threat Intel" },
  { label: "Lookyloo (CIRCL)", icon: "🧅", url: "https://lookyloo.circl.lu/", category: "Cyber / Threat Intel" },
  { label: "Hybrid Analysis", icon: "🧬", url: "https://hybrid-analysis.com/", category: "Cyber / Threat Intel" },
  { label: "NVD (NIST)", icon: "🛡️", url: "https://nvd.nist.gov/", category: "Cyber / Threat Intel" },
  { label: "PullPush (Reddit)", icon: "📜", url: "https://search.pullpush.io/", category: "Dark Web / OSINT" },
  { label: "SpiderFoot", icon: "🕷️", url: "https://github.com/smicallef/spiderfoot", category: "Advanced Recon" },
  { label: "theHarvester", icon: "🌾", url: "https://github.com/laramies/theHarvester", category: "Advanced Recon" },
  { label: "Recon-ng", icon: "🔧", url: "https://github.com/lanmaster53/recon-ng", category: "Advanced Recon" },
  { label: "RSSHub", icon: "📡", url: "https://docs.rsshub.app/", category: "Feed Intelligence" },
  { label: "Awesome RSS Feeds", icon: "📰", url: "https://github.com/plenaryapp/awesome-rss-feeds", category: "Feed Intelligence" },
  { label: "FreshRSS", icon: "🔄", url: "https://github.com/FreshRSS/FreshRSS", category: "Feed Intelligence" },
  { label: "Selfoss", icon: "📖", url: "https://github.com/fossar/selfoss", category: "Feed Intelligence" },
  { label: "RSS Monster", icon: "👾", url: "https://github.com/pietheinstrengholt/rssmonster", category: "Feed Intelligence" },
  { label: "PROXY-List", icon: "🔀", url: "https://github.com/TheSpeedX/PROXY-List", category: "Scraping Infrastructure" },
  { label: "US News Outlets (8.5k)", icon: "🗞️", url: "https://github.com/CHOUAKIsalim/US_News_Outlets_Dataset", category: "News & Media" },
];

const REVERSE_LOOKUP_SOURCES: Record<string, Array<{ name: string; icon: string; desc: string; url: (q: string) => string }>> = {
  email: [
    { name: "Have I Been Pwned", icon: "🔓", desc: "Check if email appears in data breaches", url: (q) => `https://haveibeenpwned.com/unifiedsearch/${encodeURIComponent(q)}` },
    { name: "Hunter.io", icon: "📧", desc: "Email verification & company lookup", url: (q) => `https://hunter.io/email-verifier/${encodeURIComponent(q)}` },
    { name: "EmailRep", icon: "📊", desc: "Email reputation scoring", url: (q) => `https://emailrep.io/${encodeURIComponent(q)}` },
    { name: "Google", icon: "🔍", desc: "Search for email across the web", url: (q) => `https://www.google.com/search?q="${encodeURIComponent(q)}"` },
    { name: "IntelligenceX", icon: "🕵️", desc: "Deep web & dark web email search", url: (q) => `https://intelx.io/?s=${encodeURIComponent(q)}` },
    { name: "Epieos", icon: "🧑", desc: "Find accounts linked to email", url: (q) => `https://epieos.com/?q=${encodeURIComponent(q)}&t=email` },
  ],
  phone: [
    { name: "NumLookup", icon: "📞", desc: "Reverse phone number lookup", url: (q) => `https://www.numlookup.com/phone-number-lookup/${encodeURIComponent(q)}` },
    { name: "TrueCaller", icon: "📱", desc: "Caller ID & spam detection", url: (q) => `https://www.truecaller.com/search/${encodeURIComponent(q)}` },
    { name: "Google", icon: "🔍", desc: "Search for phone number", url: (q) => `https://www.google.com/search?q="${encodeURIComponent(q)}"` },
    { name: "Sync.me", icon: "📲", desc: "Phone number identity lookup", url: (q) => `https://sync.me/search/?number=${encodeURIComponent(q)}` },
  ],
  username: [
    { name: "Namechk", icon: "🌐", desc: "Check username across 100+ sites", url: (q) => `https://namechk.com/` },
    { name: "WhatsMyName", icon: "🔍", desc: "Username enumeration tool", url: (q) => `https://whatsmyname.app/?q=${encodeURIComponent(q)}` },
    { name: "Google", icon: "🔍", desc: "Search for username", url: (q) => `https://www.google.com/search?q="${encodeURIComponent(q)}"` },
    { name: "Twitter", icon: "🐦", desc: "Check Twitter/X profile", url: (q) => `https://twitter.com/${encodeURIComponent(q)}` },
    { name: "GitHub", icon: "🐱", desc: "Check GitHub profile", url: (q) => `https://github.com/${encodeURIComponent(q)}` },
    { name: "Reddit", icon: "🤖", desc: "Check Reddit profile", url: (q) => `https://www.reddit.com/user/${encodeURIComponent(q)}` },
    { name: "PullPush", icon: "📜", desc: "Reddit archive search (deleted posts)", url: (q) => `https://search.pullpush.io/?author=${encodeURIComponent(q)}` },
  ],
  ip: [
    { name: "Shodan", icon: "🖥️", desc: "IP & device intelligence", url: (q) => `https://www.shodan.io/host/${encodeURIComponent(q)}` },
    { name: "AbuseIPDB", icon: "⚠️", desc: "IP abuse & threat reports", url: (q) => `https://www.abuseipdb.com/check/${encodeURIComponent(q)}` },
    { name: "VirusTotal", icon: "🔒", desc: "IP reputation & malware check", url: (q) => `https://www.virustotal.com/gui/ip-address/${encodeURIComponent(q)}` },
    { name: "IPinfo", icon: "📍", desc: "IP geolocation & ASN info", url: (q) => `https://ipinfo.io/${encodeURIComponent(q)}` },
    { name: "Censys", icon: "🔍", desc: "Internet-wide scanning data", url: (q) => `https://search.censys.io/hosts/${encodeURIComponent(q)}` },
    { name: "Hybrid Analysis", icon: "🧬", desc: "Malware sandbox & IOC analysis", url: (q) => `https://hybrid-analysis.com/search?query=${encodeURIComponent(q)}` },
  ],
  domain: [
    { name: "WHOIS", icon: "🌐", desc: "Domain registration lookup", url: (q) => `https://who.is/whois/${encodeURIComponent(q)}` },
    { name: "SecurityTrails", icon: "🔒", desc: "DNS & domain intelligence", url: (q) => `https://securitytrails.com/domain/${encodeURIComponent(q)}` },
    { name: "VirusTotal", icon: "🔒", desc: "Domain reputation check", url: (q) => `https://www.virustotal.com/gui/domain/${encodeURIComponent(q)}` },
    { name: "URLScan", icon: "🔗", desc: "Website scanning & analysis", url: (q) => `https://urlscan.io/search/#${encodeURIComponent(q)}` },
    { name: "crt.sh", icon: "📜", desc: "Certificate transparency logs", url: (q) => `https://crt.sh/?q=${encodeURIComponent(q)}` },
    { name: "DNSDumpster", icon: "🗺️", desc: "DNS reconnaissance & domain mapping", url: (q) => `https://dnsdumpster.com/?domain=${encodeURIComponent(q)}` },
    { name: "MXToolbox", icon: "📧", desc: "MX, DNS, blacklist & email diagnostics", url: (q) => `https://mxtoolbox.com/SuperTool.aspx?action=mx:${encodeURIComponent(q)}` },
    { name: "FOFA", icon: "🔭", desc: "Cyberspace search engine (APAC coverage)", url: (q) => `https://en.fofa.info/result?qbase64=${btoa(q)}` },
    { name: "CentralOps", icon: "🛠️", desc: "WHOIS, DNS, traceroute & NsLookup", url: (q) => `https://centralops.net/co/DomainDossier.aspx?addr=${encodeURIComponent(q)}` },
    { name: "Lookyloo", icon: "🧅", desc: "CIRCL website connection tree analysis", url: (q) => `https://lookyloo.circl.lu/` },
  ],
};

const TABS = [
  { id: "builder", label: "🔧 Search Builder", icon: Search },
  { id: "launcher", label: "Search Launcher", icon: Search },
  { id: "poi", label: "POI Dossier", icon: User },
  { id: "watchlist", label: "Watchlist", icon: Eye },
  { id: "advanced", label: "Advanced Tools", icon: Shield },
  { id: "saved", label: "Saved Searches", icon: BookOpen },
  { id: "audit", label: "Audit Log", icon: Activity },
  { id: "tools", label: "🔍 Investigation Tools", icon: Wrench },
  { id: "business", label: "🏢 Business Intel", icon: Briefcase },
  { id: "security", label: "🔐 Security", icon: Lock },
  { id: "collab", label: "🤝 Collaboration", icon: Users },
  { id: "analytics", label: "📊 Analytics", icon: BarChart2 },
  { id: "ai_suggest", label: "✨ AI Suggest", icon: Sparkles },
  { id: "reverse_lookup", label: "🔍 Reverse Lookup", icon: Radar },
  { id: "watchlist_scanner", label: "⚠️ Watchlist Scanner", icon: AlertTriangle },
  { id: "news_validator", label: "📰 News Validator", icon: CheckCircle },
];

const PLATFORMS = [
  { id: "google", label: "Google", url: (q: string, _l: string, time: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}&tbs=${time === "hour" ? "qdr:h" : time === "day" ? "qdr:d" : time === "week" ? "qdr:w" : time === "month" ? "qdr:m" : ""}` },
  { id: "bing", label: "Bing", url: (q: string) => `https://www.bing.com/search?q=${encodeURIComponent(q)}` },
  { id: "duckduckgo", label: "DuckDuckGo", url: (q: string) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}` },
  { id: "twitter", label: "X / Twitter", url: (q: string) => `https://twitter.com/search?q=${encodeURIComponent(q)}&f=live` },
  { id: "reddit", label: "Reddit", url: (q: string) => `https://www.reddit.com/search/?q=${encodeURIComponent(q)}&sort=new` },
  { id: "youtube", label: "YouTube", url: (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}` },
  { id: "telegram", label: "Telegram", url: (q: string) => `https://t.me/s/${encodeURIComponent(q)}` },
  { id: "tiktok", label: "TikTok", url: (q: string) => `https://www.tiktok.com/search?q=${encodeURIComponent(q)}` },
  { id: "news", label: "Google News", url: (q: string) => `https://news.google.com/search?q=${encodeURIComponent(q)}` },
  // Social & Messaging
  { id: "linkedin", label: "LinkedIn", url: (q: string) => `https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(q)}` },
  { id: "facebook", label: "Facebook", url: (q: string) => `https://www.facebook.com/search/top?q=${encodeURIComponent(q)}` },
  { id: "instagram", label: "Instagram", url: (q: string) => `https://www.instagram.com/explore/tags/${encodeURIComponent(q.replace(/\s+/g, ''))}` },
  { id: "vkontakte", label: "VKontakte", url: (q: string) => `https://vk.com/search?c%5Bq%5D=${encodeURIComponent(q)}&c%5Bsection%5D=auto` },
  { id: "weibo", label: "Weibo", url: (q: string) => `https://s.weibo.com/weibo?q=${encodeURIComponent(q)}` },
  // Sanctions & Watchlists
  { id: "ofac", label: "OFAC SDN List", url: (q: string) => `https://sanctionssearch.ofac.treas.gov/Results.aspx?sType=1&txt=${encodeURIComponent(q)}` },
  { id: "un_sanctions", label: "UN Sanctions", url: (q: string) => `https://scsanctions.un.org/search/?q=${encodeURIComponent(q)}` },
  { id: "eu_sanctions", label: "EU Sanctions Map", url: (_q: string) => `https://www.sanctionsmap.eu/#/main` },
  { id: "open_sanctions", label: "OpenSanctions", url: (q: string) => `https://www.opensanctions.org/search/?q=${encodeURIComponent(q)}` },
  // Public Records & Corporate
  { id: "companies_house", label: "Companies House (UK)", url: (q: string) => `https://find-and-update.company-information.service.gov.uk/search?q=${encodeURIComponent(q)}` },
  { id: "opencorporates", label: "OpenCorporates", url: (q: string) => `https://opencorporates.com/companies?q=${encodeURIComponent(q)}` },
  { id: "sec_edgar", label: "SEC EDGAR", url: (q: string) => `https://efts.sec.gov/LATEST/search-index?q=${encodeURIComponent(q)}` },
  { id: "icij_offshoreleaks", label: "ICIJ Offshore Leaks", url: (q: string) => `https://offshoreleaks.icij.org/search?q=${encodeURIComponent(q)}` },
  // Vessel & Aircraft Tracking
  { id: "marinetraffic", label: "MarineTraffic", url: (q: string) => `https://www.marinetraffic.com/en/ais/index/search/all/keyword:${encodeURIComponent(q)}` },
  { id: "flightradar24", label: "FlightRadar24", url: (q: string) => `https://www.flightradar24.com/${encodeURIComponent(q)}` },
  { id: "adsbexchange", label: "ADS-B Exchange", url: (q: string) => `https://globe.adsbexchange.com/?icao=${encodeURIComponent(q)}` },
  { id: "vessel_finder", label: "VesselFinder", url: (q: string) => `https://www.vesselfinder.com/?name=${encodeURIComponent(q)}` },
  // News & Media
  { id: "gdelt", label: "GDELT Project", url: (q: string) => `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(q)}&mode=artlist&maxrecords=25&format=html` },
  { id: "bbc", label: "BBC News", url: (q: string) => `https://www.bbc.co.uk/search?q=${encodeURIComponent(q)}&filter=news` },
  { id: "reuters", label: "Reuters", url: (q: string) => `https://www.reuters.com/search/news?blob=${encodeURIComponent(q)}` },
  { id: "ap_news", label: "AP News", url: (q: string) => `https://apnews.com/search?q=${encodeURIComponent(q)}` },
  // Cyber & Technical
  { id: "shodan", label: "Shodan", url: (q: string) => `https://www.shodan.io/search?query=${encodeURIComponent(q)}` },
  { id: "virustotal", label: "VirusTotal", url: (q: string) => `https://www.virustotal.com/gui/search/${encodeURIComponent(q)}` },
  { id: "censys", label: "Censys", url: (q: string) => `https://search.censys.io/search?resource=hosts&q=${encodeURIComponent(q)}` },
  { id: "greynoise", label: "GreyNoise", url: (q: string) => `https://viz.greynoise.io/query/?gnql=${encodeURIComponent(q)}` },
  { id: "urlscan", label: "URLScan.io", url: (q: string) => `https://urlscan.io/search/#${encodeURIComponent(q)}` },
  { id: "threatfox", label: "ThreatFox", url: (q: string) => `https://threatfox.abuse.ch/browse.php?search=${encodeURIComponent(q)}` },
  // People Search
  { id: "pipl", label: "Pipl", url: (q: string) => `https://pipl.com/search/?q=${encodeURIComponent(q)}` },
  { id: "spokeo", label: "Spokeo", url: (q: string) => `https://www.spokeo.com/${encodeURIComponent(q.replace(/\s+/g, '-'))}` },
  // Archives
  { id: "wayback", label: "Wayback Machine", url: (q: string) => `https://web.archive.org/web/*/${encodeURIComponent(q)}` },
  // Code & Leaks
  { id: "github", label: "GitHub Code", url: (q: string) => `https://github.com/search?q=${encodeURIComponent(q)}&type=code` },
  { id: "pastebin", label: "Pastebin", url: (q: string) => `https://pastebin.com/search?q=${encodeURIComponent(q)}` },
  // Geospatial
  { id: "google_maps", label: "Google Maps", url: (q: string) => `https://www.google.com/maps/search/${encodeURIComponent(q)}` },
  { id: "sentinel_hub", label: "Sentinel Hub (SAR)", url: (_q: string) => `https://apps.sentinel-hub.com/eo-browser/` },
  // DNS & Infrastructure (new)
  { id: "dnsdumpster", label: "DNSDumpster", url: (q: string) => `https://dnsdumpster.com/?domain=${encodeURIComponent(q)}` },
  { id: "mxtoolbox", label: "MXToolbox", url: (q: string) => `https://mxtoolbox.com/SuperTool.aspx?action=mx:${encodeURIComponent(q)}` },
  { id: "fofa", label: "FOFA", url: (q: string) => `https://en.fofa.info/result?qbase64=${btoa(q)}` },
  { id: "centralops", label: "CentralOps", url: (q: string) => `https://centralops.net/co/DomainDossier.aspx?addr=${encodeURIComponent(q)}` },
  { id: "lookyloo", label: "Lookyloo (CIRCL)", url: (_q: string) => `https://lookyloo.circl.lu/` },
  // Malware & Vulnerability (new)
  { id: "hybrid_analysis", label: "Hybrid Analysis", url: (q: string) => `https://hybrid-analysis.com/search?query=${encodeURIComponent(q)}` },
  { id: "nvd_nist", label: "NVD (NIST)", url: (q: string) => `https://nvd.nist.gov/vuln/search/results?query=${encodeURIComponent(q)}` },
  // Reddit Archive (new)
  { id: "pullpush", label: "PullPush (Reddit)", url: (q: string) => `https://search.pullpush.io/?q=${encodeURIComponent(q)}` },
];

const DARKWEB_LINKS = {
  search: [
    { icon: "🔍", name: "Ahmia", desc: "Clearnet .onion search", url: "https://ahmia.fi/" },
    { icon: "📊", name: "Intelligence X", desc: "Dark web data search", url: "https://intelx.io/" },
    { icon: "🧅", name: "OnionLand", desc: "Dark web search", url: "https://onionlandsearchengine.net/" },
  ],
  paste: [
    { icon: "📋", name: "Pastebin Dump", desc: "Leaked paste monitoring", url: "https://psbdmp.ws/" },
    { icon: "🔓", name: "Snusbase", desc: "Leaked database search", url: "https://snusbase.com/" },
  ],
  forums: [
    { icon: "💬", name: "Hackforums", desc: "Hacking community", url: "https://hackforums.net/" },
  ],
  leaks: [
    { icon: "🔑", name: "DeHashed", desc: "Leaked credential search", url: "https://dehashed.com/" },
    { icon: "🗃️", name: "LeakCheck", desc: "Data breach search", url: "https://leakcheck.io/" },
    { icon: "🔐", name: "BreachDirectory", desc: "Breach database", url: "https://breachdirectory.org/" },
  ],
};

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
  const [selectedBrowser, setSelectedBrowser] = useState("default");

  const [showPoiForm, setShowPoiForm] = useState(false);
  const [poiForm, setPoiForm] = useState(EMPTY_POI);

  const [showWatchForm, setShowWatchForm] = useState(false);
  const [watchForm, setWatchForm] = useState({ name: "", company: "", reason: "" });

  const [showSaveForm, setShowSaveForm] = useState(false);
  const [saveForm, setSaveForm] = useState({ name: "", query: "", category: "", description: "" });

  // Search Builder state
  const [topic, setTopic] = useState("");
  const [andTerms, setAndTerms] = useState("");
  const [orTerms, setOrTerms] = useState("");
  const [notTerms, setNotTerms] = useState("");
  const [region, setRegion] = useState("");
  const [timeFilter, setTimeFilter] = useState("day");
  const [siteFilter, setSiteFilter] = useState("");
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(["google", "twitter", "reddit", "news"]);
  const [generatedSearches, setGeneratedSearches] = useState<{ platform: string; url: string; label: string }[]>([]);
  const [showBuilderPreview, setShowBuilderPreview] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");

  // Investigation Tools state
  const [usernameQuery, setUsernameQuery] = useState("");
  const [ipQuery, setIpQuery] = useState("");
  const [phoneQuery, setPhoneQuery] = useState("");
  const [timelineEvents, setTimelineEvents] = useState<{ date: string; title: string; desc: string }[]>([]);
  const [newEventDate, setNewEventDate] = useState("");
  const [newEventTitle, setNewEventTitle] = useState("");
  const [newEventDesc, setNewEventDesc] = useState("");
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [graphNodes, setGraphNodes] = useState<{ id: string; type: string; label: string; x: number; y: number }[]>([]);
  const [riskFactors, setRiskFactors] = useState({ criminal: "Low", financial: "Medium", media: "Low", sanctions: "None", network: "Medium" });

  // Business Intel state
  const [companyQuery, setCompanyQuery] = useState("");
  const [walletAddress, setWalletAddress] = useState("");

  // Security state
  const [iocInput, setIocInput] = useState("");
  const [extractedIocs, setExtractedIocs] = useState<{ type: string; value: string }[]>([]);
  const [darkwebCategory, setDarkwebCategory] = useState<"search" | "paste" | "forums" | "leaks">("search");

  // Collaboration state
  const [evidenceItems, setEvidenceItems] = useState<{ name: string; hash: string; added: string }[]>([
    { name: "Example_Document.pdf", hash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", added: "2024-01-15 14:32" }
  ]);

  // Analytics state
  const [searchHistory, setSearchHistory] = useState<{ platform: string; query: string; ts: number }[]>([]);

  const savedSearches = trpc.monitoringSearch.list.useQuery({ category: undefined });
  const poiList = trpc.poi.list.useQuery(undefined, { staleTime: STALE_STANDARD });
  const watchlistData = trpc.watchlistRouter.list.useQuery(undefined, { staleTime: STALE_STANDARD });
  const auditData = trpc.auditLog.list.useQuery(undefined, { staleTime: STALE_STANDARD });

  const createSearch = trpc.monitoringSearch.create.useMutation({ onSuccess: () => { savedSearches.refetch(); setShowSaveForm(false); setSaveForm({ name: "", query: "", category: "", description: "" }); toast.success("Search saved"); } });
  const deleteSearch = trpc.monitoringSearch.delete.useMutation({ onSuccess: () => savedSearches.refetch() });
  const createPoi = trpc.poi.create.useMutation({ onSuccess: () => { poiList.refetch(); setShowPoiForm(false); setPoiForm(EMPTY_POI); toast.success("POI profile created"); } });
  const deletePoi = trpc.poi.delete.useMutation({ onSuccess: () => { poiList.refetch(); toast.success('Profile moved to Recycle Bin'); } });
  const [showPoiRecycleBin, setShowPoiRecycleBin] = useState(false);
  const poiUtils = trpc.useUtils();
  const { data: deletedPois = [] } = trpc.poi.listDeleted.useQuery(undefined, { staleTime: STALE_STANDARD, enabled: showPoiRecycleBin });
  const restorePoiMut = trpc.poi.restore.useMutation({ onSuccess: () => { poiList.refetch(); poiUtils.poi.listDeleted.invalidate(); toast.success('POI profile restored'); } });
  const createWatch = trpc.watchlistRouter.create.useMutation({ onSuccess: () => { watchlistData.refetch(); setShowWatchForm(false); setWatchForm({ name: "", company: "", reason: "" }); toast.success("Added to watchlist"); } });
  const updateSentiment = trpc.watchlistRouter.updateSentiment.useMutation({ onSuccess: () => watchlistData.refetch() });
  const deleteWatch = trpc.watchlistRouter.delete.useMutation({ onSuccess: () => watchlistData.refetch() });
  const aiSuggestMut = trpc.monitoringSearch.aiSuggestSearchTerms.useMutation();
  const [aiTopic, setAiTopic] = useState("");
  const [aiRegion, setAiRegion] = useState("");
  const [aiThreatType, setAiThreatType] = useState("");
  const [aiSuggestions, setAiSuggestions] = useState<any>(null);
  const [aiSuggestLoading, setAiSuggestLoading] = useState(false);

  // Reverse Lookup state
  const [reverseLookupQuery, setReverseLookupQuery] = useState("");
  const [reverseLookupType, setReverseLookupType] = useState("email");
  const [reverseLookupResults, setReverseLookupResults] = useState<any[]>([]);

  // News Source Validator state
  const [validatorDomain, setValidatorDomain] = useState("");
  const [validatorTrigger, setValidatorTrigger] = useState(0);
  const [validatorSearch, setValidatorSearch] = useState("");
  const [validatorSearchTrigger, setValidatorSearchTrigger] = useState(0);
  const validatorQuery = trpc.razor.checkNewsOutlet.useQuery(
    { domain: validatorDomain }, { staleTime: STALE_STANDARD, enabled: validatorTrigger > 0 && validatorDomain.length >= 2 });
  const validatorResult = validatorQuery.data ?? null;
  const searchNewsQuery = trpc.razor.searchNewsOutlets.useQuery(
    { query: validatorSearch, limit: 25 }, { staleTime: STALE_STANDARD, enabled: validatorSearchTrigger > 0 && validatorSearch.length >= 2 });
  const searchResults = searchNewsQuery.data ?? null;

  // Watchlist Scanner state
  const scanOsint = trpc.watchlistScanner.scanOsintEntries.useMutation({ onSuccess: (d) => { scanResults.refetch(); toast.success(`Scanned ${d.scanned} entries, found ${d.matches} matches`); } });
  const scanCases = trpc.watchlistScanner.scanCaseNotes.useMutation({ onSuccess: (d) => { scanResults.refetch(); toast.success(`Scanned ${d.scanned} notes, found ${d.matches} matches`); } });
  const scanResults = trpc.watchlistScanner.listResults.useQuery(undefined, { staleTime: STALE_STANDARD });
  const updateScanStatus = trpc.watchlistScanner.updateResultStatus.useMutation({ onSuccess: () => scanResults.refetch() });
  const handleAiSuggest = async () => {
    if (!aiTopic) { toast.error("Enter a topic first"); return; }
    setAiSuggestLoading(true);
    try {
      const existing = savedSearches.data?.map((s: any) => s.query) ?? [];
      const res = await aiSuggestMut.mutateAsync({ topic: aiTopic, region: aiRegion || undefined, threatType: aiThreatType || undefined, existingSearches: existing });
      setAiSuggestions(res);
      toast.success("AI search suggestions generated");
    } catch { toast.error("AI suggestion failed"); }
    finally { setAiSuggestLoading(false); }
  };

  const stats = useMemo(() => ({
    totalPoi: poiList.data?.length ?? 0,
    watchlistCount: watchlistData.data?.length ?? 0,
    savedCount: savedSearches.data?.length ?? 0,
  }), [poiList.data, watchlistData.data, savedSearches.data]);

  const openUrlsWithBrowser = (urls: string[], label: string) => {
    if (selectedBrowser === "default") {
      urls.forEach((url, i) => setTimeout(() => window.open(url, "_blank"), i * delay));
      toast.success(`Launching ${urls.length} searches in default browser…`);
    } else {
      const browserCmds: Record<string, string> = {
        firefox: "start firefox",
        chrome: "start chrome",
        edge: "start msedge",
        brave: 'start "" "%LOCALAPPDATA%\\BraveSoftware\\Brave-Browser\\Application\\brave.exe"',
        opera: 'start "" "%LOCALAPPDATA%\\Programs\\Opera\\opera.exe"',
        tor: 'start "" "%USERPROFILE%\\Desktop\\Tor Browser\\Browser\\firefox.exe" -no-remote',
      };
      const browserNames: Record<string, string> = { firefox: "Firefox", chrome: "Chrome", edge: "Edge", brave: "Brave", opera: "Opera", tor: "Tor Browser" };
      const cmd = browserCmds[selectedBrowser] || "start";
      const name = browserNames[selectedBrowser] || selectedBrowser;
      // For Tor, add SOCKS5 proxy note and open one URL at a time (no parallel tabs)
      const isTor = selectedBrowser === "tor";
      let bat = `@echo off\r\nREM Monitoring Searches — ${label}\r\nREM Generated: ${new Date().toISOString()}\r\nREM Browser: ${name}\r\n`;
      if (isTor) bat += `REM NOTE: Tor Browser must already be running and connected to the Tor network.\r\nREM Each URL opens with a 3-second delay to avoid circuit overload.\r\n`;
      bat += `\r\n`;
      const delaySeconds = isTor ? 3 : 1;
      urls.forEach(url => { bat += `${cmd} "${url}"\r\ntimeout /t ${delaySeconds} /nobreak >nul\r\n`; });
      bat += `\r\necho.\r\necho Opened ${urls.length} searches in ${name}\r\npause\r\n`;
      const blob = new Blob([bat], { type: "application/octet-stream" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `MonitoringSearches_${name}_${Date.now()}.bat`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      toast.success(`Downloaded .bat file for ${name} (${urls.length} searches)`);
    }
  };
  const launchCategory = (catId: string) => {
    if (!searchQuery.trim()) { toast.error("Enter a search query first"); return; }
    const cat = BUILTIN_CATEGORIES.find(c => c.id === catId);
    if (!cat) return;
    const selected = cat.searches.filter(s => selectedItems[`${catId}-${s.source}`]);
    const toRun = selected.length > 0 ? selected : cat.searches;
    openUrlsWithBrowser(toRun.map(s => s.url(searchQuery)), cat.label);
  };
  const launchAll = () => {
    if (!searchQuery.trim()) { toast.error("Enter a search query first"); return; }
    const urls: string[] = [];
    BUILTIN_CATEGORIES.forEach(cat => cat.searches.forEach(s => urls.push(s.url(searchQuery))));
    openUrlsWithBrowser(urls, "All Categories");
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
            <SopDownloadButton sopKey="monitoring-searches" label="SOP & Working Instructions" variant="compact" />
            <div style={{ fontSize: 11, opacity: 0.85, color: "#fff" }}>OSINT Search Platform</div>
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
                <Select value={selectedBrowser} onValueChange={setSelectedBrowser}>
                  <SelectTrigger style={{ background: S.bg, border: `1px solid ${S.border}`, color: S.text, width: 160 }}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">🌐 Default Browser</SelectItem>
                    <SelectItem value="chrome">🟡 Chrome (.bat)</SelectItem>
                    <SelectItem value="firefox">🦊 Firefox (.bat)</SelectItem>
                    <SelectItem value="edge">🔵 Edge (.bat)</SelectItem>
                    <SelectItem value="brave">🦁 Brave (.bat)</SelectItem>
                    <SelectItem value="opera">🔴 Opera (.bat)</SelectItem>
                    <SelectItem value="tor">🧅 Tor Browser (.bat)</SelectItem>
                  </SelectContent>
                </Select>
                <Button onClick={launchAll} style={{ background: "#4f8ef7", color: "#fff", fontWeight: 600 }}>
                  ⚡ Run All
                </Button>
                <Button onClick={() => {
                  if (!searchQuery.trim()) { toast.error("Enter a search query first"); return; }
                  const urls: string[] = [];
                  BUILTIN_CATEGORIES.forEach(cat => cat.searches.filter(s => selectedItems[`${cat.id}-${s.source}`]).forEach(s => urls.push(s.url(searchQuery))));
                  if (urls.length === 0) { toast.error("No items selected — check boxes in each category first"); return; }
                  openUrlsWithBrowser(urls, "Selected");
                }} style={{ background: "#2ed573", color: "#fff", fontWeight: 600 }}>
                  ✅ Run Selected
                </Button>
                <Button onClick={() => {
                  if (!searchQuery.trim()) { toast.error("Enter a search query first"); return; }
                  const urls = BUILTIN_CATEGORIES.flatMap(cat => cat.searches.map(s => s.url(searchQuery)));
                  navigator.clipboard.writeText(urls.join("\n")).then(() => toast.success(`Copied ${urls.length} URLs to clipboard`));
                }} style={{ background: "rgba(255,255,255,0.08)", color: S.text, border: `1px solid ${S.border}`, fontWeight: 600 }}>
                  📋 Copy URLs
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
              <div style={{ display: 'flex', gap: 8 }}>
                <Button variant="outline" onClick={() => setShowPoiRecycleBin(v => !v)}
                  style={{ borderColor: showPoiRecycleBin ? '#f97316' : undefined, color: showPoiRecycleBin ? '#f97316' : undefined, background: showPoiRecycleBin ? 'rgba(249,115,22,0.1)' : undefined, fontSize: 13 }}>
                  🗑️ Recycle Bin {deletedPois.length > 0 && `(${deletedPois.length})`}
                </Button>
                <Button onClick={() => setShowPoiForm(!showPoiForm)} style={{ background: "#4f8ef7", color: "#fff" }}>
                  <Plus size={16} style={{ marginRight: 6 }} /> New Profile
                </Button>
              </div>
            </div>

            {showPoiForm && (
              <div style={{ background: S.card, border: `1px solid #4f8ef7`, borderRadius: 12, padding: 20, marginBottom: 20 }}>
                <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 16, color: "#4f8ef7" }}>New POI Profile</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12 }}>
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
            {/* POI Recycle Bin */}
            {showPoiRecycleBin && (
              <div style={{ marginTop: 20, borderRadius: 12, border: '1px solid rgba(249,115,22,0.3)', background: 'rgba(249,115,22,0.05)', padding: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, color: '#f97316' }}>🗑️ POI Recycle Bin ({deletedPois.length})</div>
                  <span style={{ fontSize: 12, color: S.muted }}>Profiles permanently deleted after 90 days</span>
                </div>
                {deletedPois.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 24, color: S.muted, fontSize: 13 }}>Recycle Bin is empty</div>
                ) : (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {(deletedPois as any[]).map((p: any) => (
                      <div key={p.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: S.card, border: `1px solid ${S.border}`, borderRadius: 8, padding: '10px 14px' }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{p.subjectName}</div>
                          <div style={{ fontSize: 12, color: S.muted }}>{p.caseRef && `Ref: ${p.caseRef} · `}Deleted {p.deletedAt ? new Date(p.deletedAt).toLocaleDateString() : ''}</div>
                        </div>
                        <Button size="sm" variant="outline" onClick={() => restorePoiMut.mutate({ id: p.id })} disabled={restorePoiMut.isPending}
                          style={{ borderColor: '#22c55e', color: '#22c55e', background: 'transparent', fontSize: 12 }}>
                          ↩ Restore
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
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
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12 }}>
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
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12 }}>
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

        {/* ─── SEARCH BUILDER TAB ─────────────────────────────────────────── */}
        {activeTab === "builder" && (
          <div style={{ padding: 24 }}>
            <div style={{ marginBottom: 20 }}>
              <h2 style={{ color: S.text, fontSize: 18, fontWeight: 700, marginBottom: 4 }}>🔧 Search Builder</h2>
              <p style={{ color: S.muted, fontSize: 13 }}>Construct precise Boolean search queries and launch across multiple platforms simultaneously.</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 20 }}>
              <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20 }}>
                <h3 style={{ color: S.text, fontSize: 14, fontWeight: 600, marginBottom: 16 }}>Query Constructor</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div>
                    <label style={{ color: S.muted, fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>MAIN TOPIC / SUBJECT</label>
                    <input value={topic} onChange={e => setTopic(e.target.value)} placeholder='e.g. "John Smith" OR protest' style={{ width: "100%", background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, padding: "10px 12px", color: S.text, fontSize: 13, boxSizing: "border-box" }} />
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12 }}>
                    <div>
                      <label style={{ color: S.muted, fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>AND TERMS (all required)</label>
                      <input value={andTerms} onChange={e => setAndTerms(e.target.value)} placeholder='threat security' style={{ width: "100%", background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, padding: "10px 12px", color: S.text, fontSize: 13, boxSizing: "border-box" }} />
                    </div>
                    <div>
                      <label style={{ color: S.muted, fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>OR TERMS (any of these)</label>
                      <input value={orTerms} onChange={e => setOrTerms(e.target.value)} placeholder='attack incident' style={{ width: "100%", background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, padding: "10px 12px", color: S.text, fontSize: 13, boxSizing: "border-box" }} />
                    </div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12 }}>
                    <div>
                      <label style={{ color: S.muted, fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>NOT TERMS (exclude)</label>
                      <input value={notTerms} onChange={e => setNotTerms(e.target.value)} placeholder='spam unrelated' style={{ width: "100%", background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, padding: "10px 12px", color: S.text, fontSize: 13, boxSizing: "border-box" }} />
                    </div>
                    <div>
                      <label style={{ color: S.muted, fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>SITE FILTER (optional)</label>
                      <input value={siteFilter} onChange={e => setSiteFilter(e.target.value)} placeholder='site:twitter.com' style={{ width: "100%", background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, padding: "10px 12px", color: S.text, fontSize: 13, boxSizing: "border-box" }} />
                    </div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12 }}>
                    <div>
                      <label style={{ color: S.muted, fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>REGION / LANGUAGE</label>
                      <input value={region} onChange={e => setRegion(e.target.value)} placeholder='e.g. Ireland, Dublin' style={{ width: "100%", background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, padding: "10px 12px", color: S.text, fontSize: 13, boxSizing: "border-box" }} />
                    </div>
                    <div>
                      <label style={{ color: S.muted, fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>TIME FILTER</label>
                      <select value={timeFilter} onChange={e => setTimeFilter(e.target.value)} style={{ width: "100%", background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, padding: "10px 12px", color: S.text, fontSize: 13 }}>
                        <option value="">Any time</option>
                        <option value="hour">Past hour</option>
                        <option value="day">Past 24 hours</option>
                        <option value="week">Past week</option>
                        <option value="month">Past month</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div style={{ marginTop: 16 }}>
                  <label style={{ color: S.muted, fontSize: 12, fontWeight: 600, display: "block", marginBottom: 8 }}>PLATFORMS</label>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {PLATFORMS.map(p => (
                      <button key={p.id} onClick={() => setSelectedPlatforms(prev => prev.includes(p.id) ? prev.filter(x => x !== p.id) : [...prev, p.id])}
                        style={{ padding: "6px 12px", borderRadius: 20, fontSize: 12, fontWeight: 500, border: `1px solid ${selectedPlatforms.includes(p.id) ? "#4f8ef7" : S.border}`, background: selectedPlatforms.includes(p.id) ? "rgba(79,142,247,0.15)" : "transparent", color: selectedPlatforms.includes(p.id) ? "#4f8ef7" : S.muted, cursor: "pointer" }}>
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
                <button onClick={() => {
                  const parts: string[] = [];
                  if (topic) parts.push(topic);
                  if (andTerms) andTerms.split(" ").forEach(t => parts.push(`+${t}`));
                  if (orTerms) parts.push(`(${orTerms.split(" ").join(" OR ")})`);
                  if (notTerms) notTerms.split(" ").forEach(t => parts.push(`-${t}`));
                  if (siteFilter) parts.push(siteFilter);
                  if (region) parts.push(region);
                  const q = parts.join(" ");
                  const searches = PLATFORMS.filter(p => selectedPlatforms.includes(p.id)).map(p => ({ platform: p.label, url: p.url(q, region, timeFilter), label: p.label }));
                  setGeneratedSearches(searches);
                  setShowBuilderPreview(true);
                  setSearchHistory(prev => [...prev, ...searches.map(s => ({ platform: s.platform, query: q, ts: Date.now() }))]);
                }} style={{ marginTop: 16, width: "100%", padding: "12px", background: "#4f8ef7", color: "#fff", border: "none", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
                  🚀 Generate & Launch Searches
                </button>
              </div>
              <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20 }}>
                <h3 style={{ color: S.text, fontSize: 14, fontWeight: 600, marginBottom: 16 }}>Generated Search Links</h3>
                {!showBuilderPreview ? (
                  <div style={{ textAlign: "center", padding: 40, color: S.muted }}>
                    <div style={{ fontSize: 40, marginBottom: 12 }}>🔍</div>
                    <p>Fill in the query constructor and click Generate to build your search links.</p>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {generatedSearches.map((s, i) => (
                      <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, padding: "10px 14px" }}>
                        <span style={{ color: S.text, fontSize: 13, fontWeight: 500 }}>{s.platform}</span>
                        <div style={{ display: "flex", gap: 8 }}>
                          <button onClick={() => { navigator.clipboard.writeText(s.url); toast.success(`${s.platform} URL copied!`); }} style={{ padding: "4px 10px", background: "rgba(79,142,247,0.1)", color: "#4f8ef7", border: "none", borderRadius: 6, fontSize: 12, cursor: "pointer" }}>Copy</button>
                          <a href={s.url} target="_blank" rel="noopener noreferrer" style={{ padding: "4px 10px", background: "#4f8ef7", color: "#fff", borderRadius: 6, fontSize: 12, textDecoration: "none", fontWeight: 600 }}>Open</a>
                        </div>
                      </div>
                    ))}
                    <button onClick={() => { generatedSearches.forEach(s => window.open(s.url, "_blank")); }} style={{ marginTop: 8, padding: "12px", background: "#2ed573", color: "#fff", border: "none", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
                      🚀 Open All ({generatedSearches.length}) in New Tabs
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ─── INVESTIGATION TOOLS TAB ─────────────────────────────────────── */}
        {activeTab === "tools" && (
          <div style={{ padding: 24 }}>
            <div style={{ marginBottom: 20 }}>
              <h2 style={{ color: S.text, fontSize: 18, fontWeight: 700, marginBottom: 4 }}>🔍 Investigation Tools</h2>
              <p style={{ color: S.muted, fontSize: 13 }}>OSINT lookup tools, timeline builder, link analysis, and risk scoring.</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 20 }}>
              {/* Username Lookup */}
              <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20 }}>
                <h3 style={{ color: S.text, fontSize: 14, fontWeight: 600, marginBottom: 12 }}>👤 Username Lookup</h3>
                <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                  <input value={usernameQuery} onChange={e => setUsernameQuery(e.target.value)} placeholder="Enter username..." style={{ flex: 1, background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, padding: "10px 12px", color: S.text, fontSize: 13 }} />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 8 }}>
                  {[
                    { name: "Sherlock", url: `https://sherlock-project.github.io/?username=${usernameQuery}` },
                    { name: "WhatsMyName", url: `https://whatsmyname.app/?q=${usernameQuery}` },
                    { name: "Namechk", url: `https://namechk.com/${usernameQuery}` },
                    { name: "Twitter", url: `https://twitter.com/${usernameQuery}` },
                    { name: "Instagram", url: `https://instagram.com/${usernameQuery}` },
                    { name: "LinkedIn", url: `https://linkedin.com/in/${usernameQuery}` },
                    { name: "TikTok", url: `https://tiktok.com/@${usernameQuery}` },
                    { name: "GitHub", url: `https://github.com/${usernameQuery}` },
                  ].map(t => (
                    <a key={t.name} href={t.url} target="_blank" rel="noopener noreferrer" style={{ padding: "8px 12px", background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, color: "#4f8ef7", fontSize: 12, textDecoration: "none", textAlign: "center", fontWeight: 500 }}>{t.name}</a>
                  ))}
                </div>
              </div>
              {/* IP & Phone Lookup */}
              <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20 }}>
                <h3 style={{ color: S.text, fontSize: 14, fontWeight: 600, marginBottom: 12 }}>🌐 IP & Phone Lookup</h3>
                <div style={{ marginBottom: 12 }}>
                  <label style={{ color: S.muted, fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>IP ADDRESS</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input value={ipQuery} onChange={e => setIpQuery(e.target.value)} placeholder="e.g. 8.8.8.8" style={{ flex: 1, background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, padding: "10px 12px", color: S.text, fontSize: 13 }} />
                  </div>
                  <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                    {["IPInfo", "Shodan", "VirusTotal", "AbuseIPDB"].map(t => (
                      <a key={t} href={t === "IPInfo" ? `https://ipinfo.io/${ipQuery}` : t === "Shodan" ? `https://www.shodan.io/host/${ipQuery}` : t === "VirusTotal" ? `https://www.virustotal.com/gui/ip-address/${ipQuery}` : `https://www.abuseipdb.com/check/${ipQuery}`} target="_blank" rel="noopener noreferrer" style={{ padding: "6px 12px", background: "rgba(79,142,247,0.1)", border: `1px solid rgba(79,142,247,0.3)`, borderRadius: 6, color: "#4f8ef7", fontSize: 12, textDecoration: "none" }}>{t}</a>
                    ))}
                  </div>
                </div>
                <div>
                  <label style={{ color: S.muted, fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>PHONE NUMBER</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input value={phoneQuery} onChange={e => setPhoneQuery(e.target.value)} placeholder="e.g. +353 1 234 5678" style={{ flex: 1, background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, padding: "10px 12px", color: S.text, fontSize: 13 }} />
                  </div>
                  <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                    {["Truecaller", "NumLookup", "Google"].map(t => (
                      <a key={t} href={t === "Truecaller" ? `https://www.truecaller.com/search/ie/${encodeURIComponent(phoneQuery)}` : t === "NumLookup" ? `https://www.numlookup.com/?number=${encodeURIComponent(phoneQuery)}` : `https://www.google.com/search?q=${encodeURIComponent(phoneQuery)}`} target="_blank" rel="noopener noreferrer" style={{ padding: "6px 12px", background: "rgba(79,142,247,0.1)", border: `1px solid rgba(79,142,247,0.3)`, borderRadius: 6, color: "#4f8ef7", fontSize: 12, textDecoration: "none" }}>{t}</a>
                    ))}
                  </div>
                </div>
              </div>
              {/* Risk Scoring */}
              <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20 }}>
                <h3 style={{ color: S.text, fontSize: 14, fontWeight: 600, marginBottom: 12 }}>⚠️ Risk Scoring Matrix</h3>
                {Object.entries(riskFactors).map(([key, val]) => (
                  <div key={key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                    <span style={{ color: S.text, fontSize: 13, textTransform: "capitalize", width: 120 }}>{key} Risk</span>
                    <select value={val} onChange={e => setRiskFactors(prev => ({ ...prev, [key]: e.target.value }))} style={{ background: S.bg, border: `1px solid ${S.border}`, borderRadius: 6, padding: "4px 8px", color: val === "High" ? "#ff4757" : val === "Medium" ? "#ffa502" : val === "Critical" ? "#ff0000" : "#2ed573", fontSize: 12 }}>
                      {["None", "Low", "Medium", "High", "Critical"].map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                ))}
                <div style={{ marginTop: 12, padding: 12, background: S.bg, borderRadius: 8, textAlign: "center" }}>
                  <span style={{ color: S.muted, fontSize: 12 }}>Overall Risk: </span>
                  <span style={{ color: Object.values(riskFactors).includes("Critical") ? "#ff0000" : Object.values(riskFactors).includes("High") ? "#ff4757" : Object.values(riskFactors).filter(v => v === "Medium").length > 1 ? "#ffa502" : "#2ed573", fontWeight: 700, fontSize: 16 }}>
                    {Object.values(riskFactors).includes("Critical") ? "CRITICAL" : Object.values(riskFactors).includes("High") ? "HIGH" : Object.values(riskFactors).filter(v => v === "Medium").length > 1 ? "MEDIUM" : "LOW"}
                  </span>
                </div>
              </div>
              {/* Timeline Builder */}
              <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20 }}>
                <h3 style={{ color: S.text, fontSize: 14, fontWeight: 600, marginBottom: 12 }}>📅 Timeline Builder</h3>
                <button onClick={() => setShowAddEvent(!showAddEvent)} style={{ marginBottom: 12, padding: "8px 16px", background: "rgba(79,142,247,0.15)", color: "#4f8ef7", border: "1px solid rgba(79,142,247,0.3)", borderRadius: 8, fontSize: 13, cursor: "pointer", fontWeight: 500 }}>+ Add Event</button>
                {showAddEvent && (
                  <div style={{ background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, padding: 12, marginBottom: 12 }}>
                    <input value={newEventDate} onChange={e => setNewEventDate(e.target.value)} type="date" style={{ width: "100%", background: S.card, border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px", color: S.text, fontSize: 12, marginBottom: 8, boxSizing: "border-box" }} />
                    <input value={newEventTitle} onChange={e => setNewEventTitle(e.target.value)} placeholder="Event title" style={{ width: "100%", background: S.card, border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px", color: S.text, fontSize: 12, marginBottom: 8, boxSizing: "border-box" }} />
                    <textarea value={newEventDesc} onChange={e => setNewEventDesc(e.target.value)} placeholder="Description" rows={2} style={{ width: "100%", background: S.card, border: `1px solid ${S.border}`, borderRadius: 6, padding: "8px", color: S.text, fontSize: 12, marginBottom: 8, resize: "none", boxSizing: "border-box" }} />
                    <button onClick={() => { if (newEventDate && newEventTitle) { setTimelineEvents(prev => [...prev, { date: newEventDate, title: newEventTitle, desc: newEventDesc }].sort((a, b) => a.date.localeCompare(b.date))); setNewEventDate(""); setNewEventTitle(""); setNewEventDesc(""); setShowAddEvent(false); } }} style={{ padding: "6px 16px", background: "#4f8ef7", color: "#fff", border: "none", borderRadius: 6, fontSize: 12, cursor: "pointer" }}>Add</button>
                  </div>
                )}
                {timelineEvents.length === 0 ? (
                  <p style={{ color: S.muted, fontSize: 13, textAlign: "center", padding: 20 }}>No events yet. Add events to build a timeline.</p>
                ) : (
                  <div style={{ position: "relative", paddingLeft: 20 }}>
                    {timelineEvents.map((ev, i) => (
                      <div key={i} style={{ position: "relative", marginBottom: 16, paddingLeft: 20, borderLeft: `2px solid #4f8ef7` }}>
                        <div style={{ position: "absolute", left: -7, top: 4, width: 12, height: 12, borderRadius: "50%", background: "#4f8ef7" }} />
                        <div style={{ fontSize: 11, color: S.muted, marginBottom: 2 }}>{ev.date}</div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: S.text }}>{ev.title}</div>
                        {ev.desc && <div style={{ fontSize: 12, color: S.muted, marginTop: 2 }}>{ev.desc}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ─── BUSINESS INTEL TAB ─────────────────────────────────────────── */}
        {activeTab === "business" && (
          <div style={{ padding: 24 }}>
            <div style={{ marginBottom: 20 }}>
              <h2 style={{ color: S.text, fontSize: 18, fontWeight: 700, marginBottom: 4 }}>🏢 Business Intelligence</h2>
              <p style={{ color: S.muted, fontSize: 13 }}>Company research, corporate registry lookups, financial intelligence, and crypto tracing.</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 20 }}>
              <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20 }}>
                <h3 style={{ color: S.text, fontSize: 14, fontWeight: 600, marginBottom: 12 }}>🏛️ Company Research</h3>
                <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                  <input value={companyQuery} onChange={e => setCompanyQuery(e.target.value)} placeholder="Company name or registration number..." style={{ flex: 1, background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, padding: "10px 12px", color: S.text, fontSize: 13 }} />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 8 }}>
                  {[
                    { name: "Companies House (UK)", url: `https://find-and-update.company-information.service.gov.uk/search?q=${encodeURIComponent(companyQuery)}` },
                    { name: "CRO Ireland", url: `https://core.cro.ie/search?q=${encodeURIComponent(companyQuery)}` },
                    { name: "OpenCorporates", url: `https://opencorporates.com/companies?q=${encodeURIComponent(companyQuery)}` },
                    { name: "LinkedIn Company", url: `https://www.linkedin.com/search/results/companies/?keywords=${encodeURIComponent(companyQuery)}` },
                    { name: "Crunchbase", url: `https://www.crunchbase.com/textsearch?q=${encodeURIComponent(companyQuery)}` },
                    { name: "EDGAR (SEC)", url: `https://efts.sec.gov/LATEST/search-index?q=${encodeURIComponent(companyQuery)}&dateRange=custom` },
                    { name: "Dun & Bradstreet", url: `https://www.dnb.com/business-directory/company-search.html?term=${encodeURIComponent(companyQuery)}` },
                    { name: "Google Finance", url: `https://www.google.com/finance/search?q=${encodeURIComponent(companyQuery)}` },
                  ].map(t => (
                    <a key={t.name} href={t.url} target="_blank" rel="noopener noreferrer" style={{ padding: "8px 12px", background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, color: "#4f8ef7", fontSize: 12, textDecoration: "none", textAlign: "center", fontWeight: 500 }}>{t.name}</a>
                  ))}
                </div>
              </div>
              <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20 }}>
                <h3 style={{ color: S.text, fontSize: 14, fontWeight: 600, marginBottom: 12 }}>₿ Crypto & Financial</h3>
                <div style={{ marginBottom: 12 }}>
                  <label style={{ color: S.muted, fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>WALLET / TX HASH</label>
                  <input value={walletAddress} onChange={e => setWalletAddress(e.target.value)} placeholder="BTC/ETH address or tx hash..." style={{ width: "100%", background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, padding: "10px 12px", color: S.text, fontSize: 13, boxSizing: "border-box" }} />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 8 }}>
                  {[
                    { name: "Blockchain.com", url: `https://www.blockchain.com/explorer/search?search=${walletAddress}` },
                    { name: "Etherscan", url: `https://etherscan.io/search?f=1&q=${walletAddress}` },
                    { name: "Chainalysis", url: "https://www.chainalysis.com/" },
                    { name: "Elliptic", url: "https://www.elliptic.co/" },
                  ].map(t => (
                    <a key={t.name} href={t.url} target="_blank" rel="noopener noreferrer" style={{ padding: "8px 12px", background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, color: "#4f8ef7", fontSize: 12, textDecoration: "none", textAlign: "center", fontWeight: 500 }}>{t.name}</a>
                  ))}
                </div>
                <div style={{ marginTop: 16 }}>
                  <h4 style={{ color: S.text, fontSize: 13, fontWeight: 600, marginBottom: 10 }}>📰 Financial News</h4>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 8 }}>
                    {[
                      { name: "Bloomberg", url: `https://www.bloomberg.com/search?query=${encodeURIComponent(companyQuery)}` },
                      { name: "Reuters", url: `https://www.reuters.com/search/news?blob=${encodeURIComponent(companyQuery)}` },
                      { name: "Financial Times", url: `https://www.ft.com/search?q=${encodeURIComponent(companyQuery)}` },
                      { name: "WSJ", url: `https://www.wsj.com/search?query=${encodeURIComponent(companyQuery)}` },
                    ].map(t => (
                      <a key={t.name} href={t.url} target="_blank" rel="noopener noreferrer" style={{ padding: "8px 12px", background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, color: "#4f8ef7", fontSize: 12, textDecoration: "none", textAlign: "center", fontWeight: 500 }}>{t.name}</a>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ─── SECURITY TAB ─────────────────────────────────────────────────── */}
        {activeTab === "security" && (
          <div style={{ padding: 24 }}>
            <div style={{ marginBottom: 20 }}>
              <h2 style={{ color: S.text, fontSize: 18, fontWeight: 700, marginBottom: 4 }}>🔐 Security & Dark Web</h2>
              <p style={{ color: S.muted, fontSize: 13 }}>IOC extraction, dark web search portals, threat intelligence, and breach monitoring.</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 20 }}>
              <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20 }}>
                <h3 style={{ color: S.text, fontSize: 14, fontWeight: 600, marginBottom: 12 }}>🔎 IOC Extractor</h3>
                <textarea value={iocInput} onChange={e => setIocInput(e.target.value)} placeholder="Paste text, emails, IPs, URLs, hashes..." rows={6} style={{ width: "100%", background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, padding: "10px 12px", color: S.text, fontSize: 13, resize: "none", boxSizing: "border-box" }} />
                <button onClick={() => {
                  const iocs: { type: string; value: string }[] = [];
                  const ipRx = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
                  const emailRx = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
                  const urlRx = /https?:\/\/[^\s]+/g;
                  const hashRx = /\b[a-fA-F0-9]{32,64}\b/g;
                  (iocInput.match(ipRx) || []).forEach(v => iocs.push({ type: "IP", value: v }));
                  (iocInput.match(emailRx) || []).forEach(v => iocs.push({ type: "Email", value: v }));
                  (iocInput.match(urlRx) || []).forEach(v => iocs.push({ type: "URL", value: v }));
                  (iocInput.match(hashRx) || []).forEach(v => iocs.push({ type: "Hash", value: v }));
                  setExtractedIocs(iocs);
                }} style={{ marginTop: 12, width: "100%", padding: "10px", background: "#4f8ef7", color: "#fff", border: "none", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>Extract IOCs</button>
                {extractedIocs.length > 0 && (
                  <div style={{ marginTop: 12 }}>
                    {extractedIocs.map((ioc, i) => (
                      <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", background: S.bg, borderRadius: 6, marginBottom: 6 }}>
                        <span style={{ background: "rgba(79,142,247,0.15)", color: "#4f8ef7", padding: "2px 8px", borderRadius: 4, fontSize: 11, fontWeight: 600 }}>{ioc.type}</span>
                        <span style={{ color: S.text, fontSize: 12, flex: 1, fontFamily: "monospace" }}>{ioc.value}</span>
                        <a href={ioc.type === "IP" ? `https://www.virustotal.com/gui/ip-address/${ioc.value}` : ioc.type === "Hash" ? `https://www.virustotal.com/gui/file/${ioc.value}` : `https://www.virustotal.com/gui/url/${encodeURIComponent(ioc.value)}`} target="_blank" rel="noopener noreferrer" style={{ color: "#4f8ef7", fontSize: 11, textDecoration: "none" }}>VT</a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20 }}>
                <h3 style={{ color: S.text, fontSize: 14, fontWeight: 600, marginBottom: 12 }}>🌑 Dark Web Portals</h3>
                <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                  {(["search", "paste", "forums", "leaks"] as const).map(cat => (
                    <button key={cat} onClick={() => setDarkwebCategory(cat)} style={{ padding: "6px 14px", borderRadius: 20, fontSize: 12, fontWeight: 500, border: `1px solid ${darkwebCategory === cat ? "#4f8ef7" : S.border}`, background: darkwebCategory === cat ? "rgba(79,142,247,0.15)" : "transparent", color: darkwebCategory === cat ? "#4f8ef7" : S.muted, cursor: "pointer", textTransform: "capitalize" }}>{cat}</button>
                  ))}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {DARKWEB_LINKS[darkwebCategory].map((link, i) => (
                    <a key={i} href={link.url} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", background: S.bg, border: `1px solid ${S.border}`, borderRadius: 10, textDecoration: "none" }}>
                      <span style={{ fontSize: 20 }}>{link.icon}</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ color: S.text, fontSize: 13, fontWeight: 600 }}>{link.name}</div>
                        <div style={{ color: S.muted, fontSize: 11 }}>{link.desc}</div>
                      </div>
                      <span style={{ color: "#4f8ef7", fontSize: 12 }}>→</span>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ─── COLLABORATION TAB ─────────────────────────────────────────────── */}
        {activeTab === "collab" && (
          <div style={{ padding: 24 }}>
            <div style={{ marginBottom: 20 }}>
              <h2 style={{ color: S.text, fontSize: 18, fontWeight: 700, marginBottom: 4 }}>🤝 Collaboration</h2>
              <p style={{ color: S.muted, fontSize: 13 }}>Evidence chain of custody, shared investigation notes, and team coordination tools.</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 20 }}>
              <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20 }}>
                <h3 style={{ color: S.text, fontSize: 14, fontWeight: 600, marginBottom: 12 }}>🔗 Evidence Chain of Custody</h3>
                <div style={{ marginBottom: 12 }}>
                  <p style={{ color: S.muted, fontSize: 12, marginBottom: 12 }}>Track evidence items with SHA-256 hash verification for chain of custody documentation.</p>
                  {evidenceItems.map((item, i) => (
                    <div key={i} style={{ background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, padding: "10px 14px", marginBottom: 8 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                        <span style={{ color: S.text, fontSize: 13, fontWeight: 500 }}>📄 {item.name}</span>
                        <span style={{ color: S.muted, fontSize: 11 }}>{item.added}</span>
                      </div>
                      <div style={{ color: S.muted, fontSize: 11, fontFamily: "monospace", wordBreak: "break-all" }}>SHA-256: {item.hash}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20 }}>
                <h3 style={{ color: S.text, fontSize: 14, fontWeight: 600, marginBottom: 12 }}>📋 Quick Reference Tools</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {[
                    { icon: "📖", name: "OSINT Framework", desc: "Comprehensive OSINT tool directory", url: "https://osintframework.com/" },
                    { icon: "🔍", name: "Bellingcat Toolkit", desc: "Open source investigation tools", url: "https://www.bellingcat.com/resources/how-tos/" },
                    { icon: "🌍", name: "ACLED Data", desc: "Armed conflict location & event data", url: "https://acleddata.com/" },
                    { icon: "📡", name: "GDELT Project", desc: "Global event database", url: "https://www.gdeltproject.org/" },
                    { icon: "🗺️", name: "Sentinel Hub", desc: "Satellite imagery analysis", url: "https://www.sentinel-hub.com/" },
                    { icon: "✈️", name: "FlightAware", desc: "Live flight tracking", url: "https://flightaware.com/" },
                    { icon: "🚢", name: "MarineTraffic", desc: "Live vessel tracking", url: "https://www.marinetraffic.com/" },
                    { icon: "📰", name: "GDELT News", desc: "Global news event monitoring", url: "https://gdeltproject.org/" },
                  ].map((tool, i) => (
                    <a key={i} href={tool.url} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", background: S.bg, border: `1px solid ${S.border}`, borderRadius: 8, textDecoration: "none" }}>
                      <span style={{ fontSize: 18 }}>{tool.icon}</span>
                      <div>
                        <div style={{ color: S.text, fontSize: 13, fontWeight: 500 }}>{tool.name}</div>
                        <div style={{ color: S.muted, fontSize: 11 }}>{tool.desc}</div>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ─── ANALYTICS TAB ─────────────────────────────────────────────────── */}
        {activeTab === "analytics" && (
          <div style={{ padding: 24 }}>
            <div style={{ marginBottom: 20 }}>
              <h2 style={{ color: S.text, fontSize: 18, fontWeight: 700, marginBottom: 4 }}>📊 Search Analytics</h2>
              <p style={{ color: S.muted, fontSize: 13 }}>Session statistics, platform usage breakdown, and search history from this session.</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 16, marginBottom: 24 }}>
              {[
                { label: "Total Searches", value: searchHistory.length, icon: "🔍", color: "#4f8ef7" },
                { label: "Platforms Used", value: Array.from(new Set(searchHistory.map(s => s.platform))).length, icon: "🌐", color: "#9c5fff" },
                { label: "POI Profiles", value: poiList.data?.length ?? 0, icon: "👤", color: "#2ed573" },
                { label: "Watchlist Items", value: watchlistData.data?.length ?? 0, icon: "👁️", color: "#ffa502" },
              ].map((stat, i) => (
                <div key={i} style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20, textAlign: "center" }}>
                  <div style={{ fontSize: 28, marginBottom: 8 }}>{stat.icon}</div>
                  <div style={{ fontSize: 28, fontWeight: 700, color: stat.color, marginBottom: 4 }}>{stat.value}</div>
                  <div style={{ color: S.muted, fontSize: 12 }}>{stat.label}</div>
                </div>
              ))}
            </div>
            <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 12, padding: 20 }}>
              <h3 style={{ color: S.text, fontSize: 14, fontWeight: 600, marginBottom: 16 }}>Recent Search History (This Session)</h3>
              {searchHistory.length === 0 ? (
                <div style={{ textAlign: "center", padding: 40, color: S.muted }}>
                  <div style={{ fontSize: 40, marginBottom: 12 }}>📊</div>
                  <p>No searches yet. Use the Search Builder or Search Launcher to start tracking activity.</p>
                </div>
              ) : (
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ borderBottom: `1px solid ${S.border}` }}>
                      {["Time", "Platform", "Query"].map(h => (
                        <th key={h} style={{ padding: "10px 14px", textAlign: "left", color: S.muted, fontSize: 12, fontWeight: 600, textTransform: "uppercase" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[...searchHistory].reverse().map((s, i) => (
                      <tr key={i} style={{ borderBottom: `1px solid ${S.border}20` }}>
                        <td style={{ padding: "10px 14px", color: S.muted, fontSize: 12 }}>{new Date(s.ts).toLocaleTimeString()}</td>
                        <td style={{ padding: "10px 14px" }}><span style={{ background: "rgba(79,142,247,0.15)", color: "#4f8ef7", padding: "2px 8px", borderRadius: 6, fontSize: 11, fontWeight: 600 }}>{s.platform}</span></td>
                        <td style={{ padding: "10px 14px", color: S.text, fontSize: 13 }}>{s.query}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
        {activeTab === "reverse_lookup" && (
          <div style={{ padding: "20px 0" }}>
            <div style={{ background: "rgba(6,182,212,0.1)", border: "1px solid rgba(6,182,212,0.3)", borderRadius: 12, padding: 20, marginBottom: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
                <span style={{ fontSize: 18 }}>🔍</span>
                <span style={{ fontWeight: 700, fontSize: 15 }}>OSINT Reverse Lookup</span>
              </div>
              <p style={{ fontSize: 13, color: "var(--muted-foreground)", marginBottom: 16 }}>
                Search across multiple OSINT databases simultaneously. Enter an email, phone number, username, or IP address to find associated records.
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 200px 120px", gap: 12, marginBottom: 16 }}>
                <div>
                  <label style={{ fontSize: 11, color: "var(--muted-foreground)", display: "block", marginBottom: 4 }}>Search Value *</label>
                  <input value={reverseLookupQuery} onChange={e => setReverseLookupQuery(e.target.value)} placeholder="e.g. john@example.com, +44 7700 900000, @username" style={{ width: "100%", background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "8px 12px", color: "var(--foreground)", fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: "var(--muted-foreground)", display: "block", marginBottom: 4 }}>Type</label>
                  <select value={reverseLookupType} onChange={e => setReverseLookupType(e.target.value)} style={{ width: "100%", background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "8px 12px", color: "var(--foreground)", fontSize: 13 }}>
                    <option value="email">Email</option>
                    <option value="phone">Phone</option>
                    <option value="username">Username</option>
                    <option value="ip">IP Address</option>
                    <option value="domain">Domain</option>
                  </select>
                </div>
                <div style={{ display: "flex", alignItems: "flex-end" }}>
                  <button onClick={() => { if (!reverseLookupQuery) return; setReverseLookupResults(REVERSE_LOOKUP_SOURCES[reverseLookupType]?.map((s: any) => ({ ...s, url: s.url(reverseLookupQuery) })) || []); toast.success(`Opening ${reverseLookupType} lookup sources`); }} style={{ background: "rgba(6,182,212,0.3)", border: "1px solid rgba(6,182,212,0.5)", borderRadius: 8, padding: "8px 16px", color: "#22d3ee", fontWeight: 600, fontSize: 13, cursor: "pointer", width: "100%" }}>
                    Search
                  </button>
                </div>
              </div>
            </div>
            {reverseLookupResults.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                {reverseLookupResults.map((r: any, i: number) => (
                  <a key={i} href={r.url} target="_blank" rel="noopener noreferrer" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10, padding: 16, textDecoration: "none", color: "inherit", display: "block" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <span style={{ fontSize: 20 }}>{r.icon}</span>
                      <span style={{ fontWeight: 600, fontSize: 14, color: "var(--foreground)" }}>{r.name}</span>
                    </div>
                    <div style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{r.desc}</div>
                    <div style={{ marginTop: 8, fontSize: 11, color: "#22d3ee" }}>Open →</div>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "watchlist_scanner" && (
          <div style={{ padding: "20px 0" }}>
            <div style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 12, padding: 20, marginBottom: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
                <span style={{ fontSize: 18 }}>⚠️</span>
                <span style={{ fontWeight: 700, fontSize: 15 }}>Watchlist Scanner</span>
              </div>
              <p style={{ fontSize: 13, color: "var(--muted-foreground)", marginBottom: 16 }}>
                Automatically scan OSINT feed entries and case notes against your watchlist. Matches are flagged as alerts for review.
              </p>
              <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
                <button onClick={() => { scanOsint.mutate({}); }} disabled={scanOsint.isPending} style={{ background: "rgba(239,68,68,0.3)", border: "1px solid rgba(239,68,68,0.5)", borderRadius: 8, padding: "8px 20px", color: "#f87171", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>
                  {scanOsint.isPending ? "Scanning OSINT..." : "📡 Scan OSINT Feeds"}
                </button>
                <button onClick={() => { scanCases.mutate({}); }} disabled={scanCases.isPending} style={{ background: "rgba(245,158,11,0.3)", border: "1px solid rgba(245,158,11,0.5)", borderRadius: 8, padding: "8px 20px", color: "#fbbf24", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>
                  {scanCases.isPending ? "Scanning Cases..." : "📝 Scan Case Notes"}
                </button>
              </div>
              {(scanOsint.data || scanCases.data) && (
                <div style={{ background: "rgba(0,0,0,0.2)", borderRadius: 8, padding: 12, marginBottom: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Last Scan Results</div>
                  {scanOsint.data && <div style={{ fontSize: 12, color: "var(--muted-foreground)" }}>📡 OSINT: Scanned {scanOsint.data.scanned} entries, found {scanOsint.data.matches} matches</div>}
                  {scanCases.data && <div style={{ fontSize: 12, color: "var(--muted-foreground)" }}>📝 Cases: Scanned {scanCases.data.scanned} notes, found {scanCases.data.matches} matches</div>}
                </div>
              )}
            </div>
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12 }}>Scan Results ({scanResults.data ? (scanResults.data as any[]).length : 0})</div>
            {scanResults.isLoading && <div style={{ color: "var(--muted-foreground)", fontSize: 13 }}>Loading scan results...</div>}
            {scanResults.data && (scanResults.data as any[]).length === 0 && <div style={{ color: "var(--muted-foreground)", fontSize: 13, textAlign: "center", padding: 40 }}>No scan results yet. Run a scan above.</div>}
            {scanResults.data && (scanResults.data as any[]).length > 0 && (
              <div style={{ display: "grid", gap: 10 }}>
                {(scanResults.data as any[]).map((r: any) => (
                  <div key={r.id} style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10, padding: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                        <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 4, background: r.status === 'new' ? 'rgba(239,68,68,0.2)' : r.status === 'escalated' ? 'rgba(245,158,11,0.2)' : 'rgba(34,197,94,0.2)', color: r.status === 'new' ? '#f87171' : r.status === 'escalated' ? '#fbbf24' : '#22c55e', fontWeight: 600 }}>{r.status.toUpperCase()}</span>
                        <span style={{ fontSize: 13, fontWeight: 600, color: "var(--foreground)" }}>Matched: {r.matched_name}</span>
                        <span style={{ fontSize: 11, color: "var(--muted-foreground)" }}>({r.scan_type === 'osint_scan' ? '📡 OSINT' : '📝 Case Note'})</span>
                      </div>
                      <div style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{r.source_title}</div>
                      <div style={{ fontSize: 11, color: "#6b7280", marginTop: 4 }}>{r.match_context}</div>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button onClick={() => { updateScanStatus.mutate({ id: r.id, status: 'reviewed' }); }} style={{ background: "rgba(34,197,94,0.2)", border: "none", borderRadius: 6, padding: "4px 10px", color: "#22c55e", fontSize: 11, cursor: "pointer" }}>✓ Review</button>
                      <button onClick={() => { updateScanStatus.mutate({ id: r.id, status: 'escalated' }); }} style={{ background: "rgba(245,158,11,0.2)", border: "none", borderRadius: 6, padding: "4px 10px", color: "#fbbf24", fontSize: 11, cursor: "pointer" }}>⚠ Escalate</button>
                      <button onClick={() => { updateScanStatus.mutate({ id: r.id, status: 'dismissed' }); }} style={{ background: "rgba(107,114,128,0.2)", border: "none", borderRadius: 6, padding: "4px 10px", color: "#9ca3af", fontSize: 11, cursor: "pointer" }}>× Dismiss</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "news_validator" && (
          <div style={{ padding: "20px 0" }}>
            <div style={{ background: "rgba(46,213,115,0.08)", border: "1px solid rgba(46,213,115,0.25)", borderRadius: 12, padding: 20, marginBottom: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <span style={{ fontSize: 18 }}>📰</span>
                <span style={{ fontWeight: 700, fontSize: 15 }}>US News Source Validator</span>
                <span style={{ fontSize: 11, color: "var(--muted-foreground)", marginLeft: "auto" }}>Dataset: 6,583 verified US news domains</span>
              </div>
              <p style={{ fontSize: 13, color: "var(--muted-foreground)", marginBottom: 16 }}>
                Paste a domain to instantly verify if it is a known US news outlet. Green = verified, Amber = unknown source.
              </p>
              <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
                <input
                  value={validatorDomain}
                  onChange={e => setValidatorDomain(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter" && validatorDomain.length >= 2) setValidatorTrigger(t => t + 1); }}
                  placeholder="e.g. nytimes.com, foxnews.com, unknownsite.xyz"
                  style={{ flex: 1, background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "10px 14px", color: "var(--foreground)", fontSize: 13 }}
                />
                <Button onClick={() => setValidatorTrigger(t => t + 1)} disabled={validatorDomain.length < 2}
                  style={{ background: "rgba(46,213,115,0.3)", color: "#2ed573", border: "1px solid rgba(46,213,115,0.5)" }}>
                  <CheckCircle size={14} style={{ marginRight: 6 }} /> Validate
                </Button>
              </div>
              {validatorResult && (
                <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 18px", borderRadius: 10,
                  background: validatorResult.isNewsOutlet ? "rgba(46,213,115,0.12)" : "rgba(255,165,2,0.12)",
                  border: `1px solid ${validatorResult.isNewsOutlet ? "rgba(46,213,115,0.4)" : "rgba(255,165,2,0.4)"}` }}>
                  <div style={{ width: 40, height: 40, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
                    background: validatorResult.isNewsOutlet ? "rgba(46,213,115,0.25)" : "rgba(255,165,2,0.25)",
                    fontSize: 20 }}>
                    {validatorResult.isNewsOutlet ? "✅" : "⚠️"}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 14, color: validatorResult.isNewsOutlet ? "#2ed573" : "#ffa502" }}>
                      {validatorResult.isNewsOutlet ? "Verified US News Outlet" : "Unknown / Unverified Source"}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--muted-foreground)", marginTop: 2 }}>
                      Domain: <code style={{ color: "#79c0ff" }}>{validatorResult.domain}</code>
                      {validatorResult.matchedDomain && validatorResult.matchedDomain !== validatorResult.domain && (
                        <span> — matched parent: <code style={{ color: "#79c0ff" }}>{validatorResult.matchedDomain}</code></span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Domain Search */}
            <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: 20 }}>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12 }}>🔍 Search News Outlet Database</div>
              <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
                <input
                  value={validatorSearch}
                  onChange={e => setValidatorSearch(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter" && validatorSearch.length >= 2) setValidatorSearchTrigger(t => t + 1); }}
                  placeholder="Search by keyword e.g. 'fox', 'cnn', 'tribune'"
                  style={{ flex: 1, background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "10px 14px", color: "var(--foreground)", fontSize: 13 }}
                />
                <Button onClick={() => setValidatorSearchTrigger(t => t + 1)} disabled={validatorSearch.length < 2}
                  style={{ background: "rgba(79,142,247,0.2)", color: "#4f8ef7", border: "1px solid rgba(79,142,247,0.4)" }}>
                  <Search size={14} style={{ marginRight: 6 }} /> Search
                </Button>
              </div>
              {searchResults && searchResults.matches.length > 0 && (
                <div>
                  <div style={{ fontSize: 12, color: "var(--muted-foreground)", marginBottom: 8 }}>
                    Found {searchResults.total} matches for "{searchResults.query}" (showing up to 25)
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 8 }}>
                    {searchResults.matches.map((d: string) => (
                      <div key={d} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", background: "rgba(46,213,115,0.08)", border: "1px solid rgba(46,213,115,0.2)", borderRadius: 8 }}>
                        <span style={{ color: "#2ed573", fontSize: 14 }}>✅</span>
                        <code style={{ fontSize: 12, color: "#79c0ff" }}>{d}</code>
                        <a href={`https://${d}`} target="_blank" rel="noopener noreferrer" style={{ marginLeft: "auto", color: "var(--muted-foreground)" }}>
                          <ExternalLink size={12} />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {searchResults && searchResults.matches.length === 0 && (
                <div style={{ textAlign: "center", padding: 20, color: "var(--muted-foreground)", fontSize: 13 }}>
                  No matches found for "{searchResults.query}"
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "ai_suggest" && (
          <div style={{ padding: "20px 0" }}>
            <div style={{ background: "rgba(88,28,135,0.1)", border: "1px solid rgba(88,28,135,0.3)", borderRadius: 12, padding: 20, marginBottom: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
                <span style={{ fontSize: 18 }}>✨</span>
                <span style={{ fontWeight: 700, fontSize: 15 }}>AI Search Term Suggester</span>
              </div>
              <p style={{ fontSize: 13, color: "var(--muted-foreground)", marginBottom: 16 }}>
                Describe a topic, threat type, or entity and the AI will generate effective OSINT search queries.
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 16 }}>
                <div>
                  <label style={{ fontSize: 11, color: "var(--muted-foreground)", display: "block", marginBottom: 4 }}>Topic / Entity *</label>
                  <input value={aiTopic} onChange={e => setAiTopic(e.target.value)} placeholder="e.g. ransomware group, executive name" style={{ width: "100%", background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "8px 12px", color: "var(--foreground)", fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: "var(--muted-foreground)", display: "block", marginBottom: 4 }}>Region (optional)</label>
                  <input value={aiRegion} onChange={e => setAiRegion(e.target.value)} placeholder="e.g. APAC, EMEA" style={{ width: "100%", background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "8px 12px", color: "var(--foreground)", fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: "var(--muted-foreground)", display: "block", marginBottom: 4 }}>Threat Type (optional)</label>
                  <input value={aiThreatType} onChange={e => setAiThreatType(e.target.value)} placeholder="e.g. fraud, insider threat" style={{ width: "100%", background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "8px 12px", color: "var(--foreground)", fontSize: 13 }} />
                </div>
              </div>
              <button onClick={handleAiSuggest} disabled={aiSuggestLoading || !aiTopic} style={{ display: "flex", alignItems: "center", gap: 8, background: "rgba(88,28,135,0.4)", border: "1px solid rgba(88,28,135,0.6)", borderRadius: 8, padding: "8px 20px", color: "#c084fc", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>
                {aiSuggestLoading ? "Generating…" : "✨ Generate Search Terms"}
              </button>
            </div>
            {aiSuggestions && (
              <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: 20 }}>
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12 }}>AI-Generated Search Queries</div>
                <div style={{ display: "grid", gap: 10 }}>
                  {aiSuggestions.queries?.map((q: any, i: number) => (
                    <div key={i} style={{ background: "rgba(0,0,0,0.25)", borderRadius: 8, padding: "10px 14px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                        <code style={{ fontSize: 12, color: "#79c0ff", wordBreak: "break-all", flex: 1 }}>{q.query}</code>
                        <button onClick={() => { navigator.clipboard.writeText(q.query); toast.success("Copied"); }} style={{ background: "rgba(79,142,247,0.15)", border: "none", borderRadius: 6, padding: "3px 8px", color: "#4f8ef7", fontSize: 11, cursor: "pointer", flexShrink: 0 }}>Copy</button>
                      </div>
                      {q.platform && <div style={{ fontSize: 11, color: "var(--muted-foreground)", marginTop: 4 }}>Platform: {q.platform}</div>}
                      {q.rationale && <div style={{ fontSize: 11, color: "var(--muted-foreground)", marginTop: 2 }}>{q.rationale}</div>}
                    </div>
                  ))}
                </div>
                {aiSuggestions.notes && <div style={{ marginTop: 12, padding: "10px 14px", background: "rgba(88,28,135,0.1)", borderRadius: 8, fontSize: 12, color: "#c084fc" }}>💡 {aiSuggestions.notes}</div>}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
