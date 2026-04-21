/**
 * osintToolRegistry.ts
 *
 * Unified OSINT Tool Registry — curated from:
 *  - Awesome-OSINT-For-Everything (Astrosp)
 *  - OSINT-Cheat-sheet (Jieyab89)
 *  - People-Search-OSINT (The-Osint-Toolbox)
 *  - Recordly (webadderall) — screen recording for evidence capture
 *
 * Provides a searchable, categorised catalogue of OSINT tools
 * surfaced in the Search Builder and SOP Bot.
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import { logger } from "../logger";

// ─── DB Init ─────────────────────────────────────────────────────────────────
export async function ensureOsintToolRegistryTables() {
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS osint_tool_favourites (
      id INT AUTO_INCREMENT PRIMARY KEY,
      userId VARCHAR(256) NOT NULL,
      toolId INT NOT NULL,
      createdAt BIGINT NOT NULL,
      UNIQUE KEY uq_user_tool (userId, toolId)
    )
  `);
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS osint_tool_launches (
      id INT AUTO_INCREMENT PRIMARY KEY,
      userId VARCHAR(256) NOT NULL,
      toolId INT NOT NULL,
      toolSlug VARCHAR(256) NOT NULL,
      launchedAt BIGINT NOT NULL,
      INDEX idx_tool (toolId),
      INDEX idx_user (userId),
      INDEX idx_time (launchedAt)
    )
  `);
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS osint_tool_registry (
      id INT AUTO_INCREMENT PRIMARY KEY,
      slug VARCHAR(256) NOT NULL UNIQUE,
      name VARCHAR(512) NOT NULL,
      description TEXT,
      url VARCHAR(2048),
      category VARCHAR(128) NOT NULL,
      subcategory VARCHAR(128),
      tags JSON,
      accessType ENUM('free','freemium','paid','open_source','api') NOT NULL DEFAULT 'free',
      platform ENUM('web','cli','desktop','browser_extension','api','mobile') NOT NULL DEFAULT 'web',
      sourceRepo VARCHAR(512),
      featured TINYINT(1) DEFAULT 0,
      enabled TINYINT(1) DEFAULT 1,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )
  `);
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS osint_tool_requests (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(512) NOT NULL,
      url VARCHAR(2048),
      category VARCHAR(128) NOT NULL,
      description TEXT,
      reason TEXT,
      requestedBy VARCHAR(256) NOT NULL,
      requestedByName VARCHAR(256),
      status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
      reviewedBy VARCHAR(256),
      reviewNotes TEXT,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )
  `);
  // Add health check columns if not present
  try {
    await rawExecute(`ALTER TABLE osint_tool_registry ADD COLUMN lastCheckedAt BIGINT DEFAULT NULL`);
  } catch { /* column already exists */ }
  try {
    await rawExecute(`ALTER TABLE osint_tool_registry ADD COLUMN healthStatus ENUM('healthy','degraded','unreachable','unknown') DEFAULT 'unknown'`);
  } catch { /* column already exists */ }
  try {
    await rawExecute(`ALTER TABLE osint_tool_registry ADD COLUMN healthResponseMs INT DEFAULT NULL`);
  } catch { /* column already exists */ }
  try {
    await rawExecute(`ALTER TABLE osint_tool_registry ADD COLUMN healthLastError VARCHAR(512) DEFAULT NULL`);
  } catch (_) {}
  try {
    await rawExecute(`ALTER TABLE osint_tool_registry ADD COLUMN consecutiveFailCount INT DEFAULT 0`);
  } catch { /* column already exists */ }
  // Health check history for 7-day sparklines
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS osint_health_history (
      id INT AUTO_INCREMENT PRIMARY KEY,
      toolId INT NOT NULL,
      checkedAt BIGINT NOT NULL,
      status ENUM('healthy','degraded','unreachable') NOT NULL,
      responseMs INT DEFAULT NULL,
      error VARCHAR(512) DEFAULT NULL,
      INDEX idx_tool_time (toolId, checkedAt),
      INDEX idx_time (checkedAt)
    )
  `);
  // Auto-discovery suggestions table
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS osint_tool_discoveries (
      id INT AUTO_INCREMENT PRIMARY KEY,
      source ENUM('github','curated_list','manual') NOT NULL DEFAULT 'github',
      sourceUrl VARCHAR(2048),
      name VARCHAR(512) NOT NULL,
      slug VARCHAR(256) NOT NULL,
      description TEXT,
      url VARCHAR(2048),
      category VARCHAR(128),
      subcategory VARCHAR(128),
      tags TEXT,
      accessType VARCHAR(64) DEFAULT 'free',
      platform VARCHAR(64) DEFAULT 'web',
      githubStars INT DEFAULT 0,
      githubLanguage VARCHAR(64),
      githubLastUpdated BIGINT,
      status ENUM('pending','approved','rejected','duplicate') NOT NULL DEFAULT 'pending',
      reviewedBy VARCHAR(256),
      reviewNotes TEXT,
      discoveredAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL,
      UNIQUE KEY uq_slug (slug),
      INDEX idx_status (status),
      INDEX idx_source (source)
    )
  `);
  logger.info("[OsintToolRegistry] Tables ready");
}

// ─── Curated Tool Seed ───────────────────────────────────────────────────────
interface ToolEntry {
  slug: string;
  name: string;
  description: string;
  url: string;
  category: string;
  subcategory: string;
  tags: string[];
  accessType: "free" | "freemium" | "paid" | "open_source" | "api";
  platform: "web" | "cli" | "desktop" | "browser_extension" | "api" | "mobile";
  sourceRepo: string;
  featured: boolean;
}

const CURATED_TOOLS: ToolEntry[] = [
  // ── People Search (from People-Search-OSINT) ──────────────────────────────
  { slug: "pipl", name: "Pipl", description: "Deep people search engine aggregating identity data from public records, social media, and contact information.", url: "https://pipl.com", category: "People Search", subcategory: "Identity Resolution", tags: ["people","identity","email","phone"], accessType: "paid", platform: "web", sourceRepo: "The-Osint-Toolbox/People-Search-OSINT", featured: true },
  { slug: "spokeo", name: "Spokeo", description: "People search aggregator covering social media profiles, public records, and contact details.", url: "https://www.spokeo.com", category: "People Search", subcategory: "Aggregator", tags: ["people","social","records"], accessType: "freemium", platform: "web", sourceRepo: "The-Osint-Toolbox/People-Search-OSINT", featured: false },
  { slug: "thatsthem", name: "ThatsThem", description: "Free people search engine providing name, address, phone, email, and IP lookups.", url: "https://thatsthem.com", category: "People Search", subcategory: "Free Lookup", tags: ["people","address","phone","email","ip"], accessType: "free", platform: "web", sourceRepo: "The-Osint-Toolbox/People-Search-OSINT", featured: true },
  { slug: "whitepages", name: "Whitepages", description: "US-focused people and business directory with reverse phone and address lookup.", url: "https://www.whitepages.com", category: "People Search", subcategory: "Directory", tags: ["people","phone","address","us"], accessType: "freemium", platform: "web", sourceRepo: "The-Osint-Toolbox/People-Search-OSINT", featured: false },
  { slug: "fastpeoplesearch", name: "FastPeopleSearch", description: "Free US people search with name, phone, address, and email lookups.", url: "https://www.fastpeoplesearch.com", category: "People Search", subcategory: "Free Lookup", tags: ["people","free","us"], accessType: "free", platform: "web", sourceRepo: "The-Osint-Toolbox/People-Search-OSINT", featured: false },

  // ── Username & Social Media (from OSINT-Cheat-sheet + Awesome-OSINT) ──────
  { slug: "sherlock", name: "Sherlock", description: "Hunt down social media accounts by username across 400+ social networks.", url: "https://github.com/sherlock-project/sherlock", category: "Username & Social", subcategory: "Username Enumeration", tags: ["username","social","enumeration"], accessType: "open_source", platform: "cli", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: true },
  { slug: "maigret", name: "Maigret", description: "Collect a dossier on a person by username from 2500+ sites. Fork of Sherlock with extended coverage.", url: "https://github.com/soxoj/maigret", category: "Username & Social", subcategory: "Username Enumeration", tags: ["username","dossier","social"], accessType: "open_source", platform: "cli", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: true },
  { slug: "whatsmyname", name: "WhatsMyName", description: "Username enumeration tool checking 600+ websites for account existence.", url: "https://whatsmyname.app", category: "Username & Social", subcategory: "Username Enumeration", tags: ["username","enumeration"], accessType: "free", platform: "web", sourceRepo: "Astrosp/Awesome-OSINT-For-Everything", featured: false },
  { slug: "social-analyzer", name: "Social Analyzer", description: "API, CLI, and web app for analysing and finding a person's profile across 1000+ social media sites.", url: "https://github.com/qeeqbox/social-analyzer", category: "Username & Social", subcategory: "Profile Analysis", tags: ["social","analysis","api"], accessType: "open_source", platform: "cli", sourceRepo: "Astrosp/Awesome-OSINT-For-Everything", featured: false },
  { slug: "osint-framework", name: "OSINT Framework", description: "Interactive tree of OSINT tools organised by category — the canonical starting point for any investigation.", url: "https://osintframework.com", category: "Username & Social", subcategory: "Framework", tags: ["framework","directory","reference"], accessType: "free", platform: "web", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: true },

  // ── Email & Phone (from OSINT-Cheat-sheet + Awesome-OSINT) ────────────────
  { slug: "hunter-io", name: "Hunter.io", description: "Find and verify professional email addresses. Domain search reveals all emails associated with a company.", url: "https://hunter.io", category: "Email & Phone", subcategory: "Email Discovery", tags: ["email","domain","verification"], accessType: "freemium", platform: "web", sourceRepo: "Astrosp/Awesome-OSINT-For-Everything", featured: true },
  { slug: "phonebook-cz", name: "Phonebook.cz", description: "IntelX-powered search for emails, domains, and URLs associated with a target.", url: "https://phonebook.cz", category: "Email & Phone", subcategory: "Email Discovery", tags: ["email","domain","intelx"], accessType: "free", platform: "web", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: false },
  { slug: "epieos", name: "Epieos", description: "Retrieve information linked to an email address — social accounts, breaches, and Google ID.", url: "https://epieos.com", category: "Email & Phone", subcategory: "Email OSINT", tags: ["email","social","breach"], accessType: "freemium", platform: "web", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: true },
  { slug: "holehe", name: "Holehe", description: "Check if an email is attached to an account on 120+ sites using password recovery mechanisms.", url: "https://github.com/megadose/holehe", category: "Email & Phone", subcategory: "Email Enumeration", tags: ["email","enumeration","accounts"], accessType: "open_source", platform: "cli", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: false },
  { slug: "callerid", name: "CallerID Test", description: "Reverse phone lookup providing carrier, location, and caller ID information.", url: "https://calleridtest.com", category: "Email & Phone", subcategory: "Phone Lookup", tags: ["phone","carrier","reverse"], accessType: "free", platform: "web", sourceRepo: "The-Osint-Toolbox/People-Search-OSINT", featured: false },

  // ── Domain & Infrastructure (from OSINT-Cheat-sheet + Awesome-OSINT) ──────
  { slug: "shodan", name: "Shodan", description: "Search engine for internet-connected devices. Find exposed servers, IoT devices, and infrastructure.", url: "https://www.shodan.io", category: "Domain & Infrastructure", subcategory: "Device Search", tags: ["infrastructure","iot","servers","ports"], accessType: "freemium", platform: "web", sourceRepo: "Astrosp/Awesome-OSINT-For-Everything", featured: true },
  { slug: "censys", name: "Censys", description: "Internet-wide scanning platform providing visibility into hosts, certificates, and services.", url: "https://search.censys.io", category: "Domain & Infrastructure", subcategory: "Internet Scanning", tags: ["infrastructure","certificates","scanning"], accessType: "freemium", platform: "web", sourceRepo: "Astrosp/Awesome-OSINT-For-Everything", featured: true },
  { slug: "securitytrails", name: "SecurityTrails", description: "Historical DNS data, WHOIS records, and subdomain discovery for domain intelligence.", url: "https://securitytrails.com", category: "Domain & Infrastructure", subcategory: "DNS Intelligence", tags: ["dns","whois","subdomain","history"], accessType: "freemium", platform: "web", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: false },
  { slug: "crt-sh", name: "crt.sh", description: "Certificate Transparency log search — find all SSL certificates issued for a domain.", url: "https://crt.sh", category: "Domain & Infrastructure", subcategory: "Certificate Transparency", tags: ["ssl","certificates","domain"], accessType: "free", platform: "web", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: true },
  { slug: "dnsdumpster", name: "DNSdumpster", description: "Free domain research tool mapping DNS records, subdomains, and host information.", url: "https://dnsdumpster.com", category: "Domain & Infrastructure", subcategory: "DNS Mapping", tags: ["dns","subdomain","mapping"], accessType: "free", platform: "web", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: false },
  { slug: "urlscan", name: "urlscan.io", description: "Scan and analyse websites — screenshot, DOM, HTTP transactions, and threat indicators.", url: "https://urlscan.io", category: "Domain & Infrastructure", subcategory: "URL Analysis", tags: ["url","scan","phishing","analysis"], accessType: "free", platform: "web", sourceRepo: "Astrosp/Awesome-OSINT-For-Everything", featured: false },

  // ── Geolocation & Imagery (from Awesome-OSINT-For-Everything) ─────────────
  { slug: "google-earth-pro", name: "Google Earth Pro", description: "Satellite imagery with historical timeline, measurement tools, and 3D terrain for geolocation analysis.", url: "https://earth.google.com", category: "Geolocation & Imagery", subcategory: "Satellite Imagery", tags: ["geolocation","satellite","imagery","maps"], accessType: "free", platform: "desktop", sourceRepo: "Astrosp/Awesome-OSINT-For-Everything", featured: true },
  { slug: "overpass-turbo", name: "Overpass Turbo", description: "Query OpenStreetMap data with custom filters — find specific features, buildings, and infrastructure.", url: "https://overpass-turbo.eu", category: "Geolocation & Imagery", subcategory: "Map Data", tags: ["openstreetmap","query","geolocation"], accessType: "free", platform: "web", sourceRepo: "Astrosp/Awesome-OSINT-For-Everything", featured: false },
  { slug: "suncalc", name: "SunCalc", description: "Calculate sun position, sunlight phases, and shadow length for a given location and time — useful for image verification.", url: "https://www.suncalc.org", category: "Geolocation & Imagery", subcategory: "Verification", tags: ["sun","shadow","verification","geolocation"], accessType: "free", platform: "web", sourceRepo: "Astrosp/Awesome-OSINT-For-Everything", featured: false },
  { slug: "flightradar24", name: "Flightradar24", description: "Real-time flight tracking with historical data. Useful for tracking aircraft movements and verifying travel claims.", url: "https://www.flightradar24.com", category: "Geolocation & Imagery", subcategory: "Transport Tracking", tags: ["flight","tracking","aviation","transport"], accessType: "freemium", platform: "web", sourceRepo: "Astrosp/Awesome-OSINT-For-Everything", featured: true },
  { slug: "marinetraffic", name: "MarineTraffic", description: "Global ship tracking using AIS data. Monitor vessel movements, port calls, and maritime routes.", url: "https://www.marinetraffic.com", category: "Geolocation & Imagery", subcategory: "Transport Tracking", tags: ["maritime","shipping","vessel","ais"], accessType: "freemium", platform: "web", sourceRepo: "Astrosp/Awesome-OSINT-For-Everything", featured: true },

  // ── Threat Intelligence (from OSINT-Cheat-sheet) ──────────────────────────
  { slug: "virustotal", name: "VirusTotal", description: "Analyse suspicious files, URLs, domains, and IPs with 70+ antivirus engines and URL/domain blocklisting services.", url: "https://www.virustotal.com", category: "Threat Intelligence", subcategory: "Malware Analysis", tags: ["malware","ioc","hash","url","domain"], accessType: "freemium", platform: "web", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: true },
  { slug: "abuseipdb", name: "AbuseIPDB", description: "IP address abuse reporting and checking database. Verify if an IP has been reported for malicious activity.", url: "https://www.abuseipdb.com", category: "Threat Intelligence", subcategory: "IP Reputation", tags: ["ip","abuse","reputation","blocklist"], accessType: "freemium", platform: "web", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: true },
  { slug: "otx-alienvault", name: "AlienVault OTX", description: "Open Threat Exchange — community-driven threat intelligence platform with IOC sharing and pulse subscriptions.", url: "https://otx.alienvault.com", category: "Threat Intelligence", subcategory: "Threat Feeds", tags: ["threat","ioc","community","feed"], accessType: "free", platform: "web", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: false },
  { slug: "greynoise", name: "GreyNoise", description: "Identify internet scanners and background noise. Determine if an IP is mass-scanning or targeted.", url: "https://www.greynoise.io", category: "Threat Intelligence", subcategory: "IP Context", tags: ["ip","scanner","noise","context"], accessType: "freemium", platform: "web", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: false },
  { slug: "pulsedive", name: "Pulsedive", description: "Free threat intelligence platform with IOC enrichment, risk scoring, and feed aggregation.", url: "https://pulsedive.com", category: "Threat Intelligence", subcategory: "IOC Enrichment", tags: ["ioc","enrichment","risk","feed"], accessType: "freemium", platform: "web", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: false },

  // ── Corporate & Financial (from Awesome-OSINT + People-Search) ────────────
  { slug: "opencorporates", name: "OpenCorporates", description: "The largest open database of companies in the world — 200M+ company records across 140+ jurisdictions.", url: "https://opencorporates.com", category: "Corporate & Financial", subcategory: "Company Registry", tags: ["company","registry","ubo","corporate"], accessType: "freemium", platform: "web", sourceRepo: "Astrosp/Awesome-OSINT-For-Everything", featured: true },
  { slug: "companies-house", name: "Companies House", description: "UK company register — free access to company filings, directors, accounts, and significant persons.", url: "https://find-and-update.company-information.service.gov.uk", category: "Corporate & Financial", subcategory: "Company Registry", tags: ["uk","company","directors","filings"], accessType: "free", platform: "web", sourceRepo: "Astrosp/Awesome-OSINT-For-Everything", featured: true },
  { slug: "ofac-sdn", name: "OFAC SDN List", description: "US Treasury sanctions list — Specially Designated Nationals and Blocked Persons.", url: "https://sanctionssearch.ofac.treas.gov", category: "Corporate & Financial", subcategory: "Sanctions", tags: ["sanctions","ofac","sdn","us"], accessType: "free", platform: "web", sourceRepo: "Astrosp/Awesome-OSINT-For-Everything", featured: true },
  { slug: "icij-offshore", name: "ICIJ Offshore Leaks", description: "Searchable database from Panama Papers, Paradise Papers, and Pandora Papers investigations.", url: "https://offshoreleaks.icij.org", category: "Corporate & Financial", subcategory: "Leaks & Investigations", tags: ["offshore","panama","paradise","pandora","leaks"], accessType: "free", platform: "web", sourceRepo: "Astrosp/Awesome-OSINT-For-Everything", featured: true },

  // ── Evidence Capture (from Recordly) ──────────────────────────────────────
  { slug: "recordly", name: "Recordly", description: "Open-source screen recording tool for capturing OSINT investigation evidence with timestamps and metadata.", url: "https://github.com/webadderall/Recordly", category: "Evidence Capture", subcategory: "Screen Recording", tags: ["recording","evidence","capture","screenshot"], accessType: "open_source", platform: "desktop", sourceRepo: "webadderall/Recordly", featured: true },
  { slug: "hunchly", name: "Hunchly", description: "Web capture tool designed for online investigations — automatically saves and organises visited pages.", url: "https://hunch.ly", category: "Evidence Capture", subcategory: "Web Capture", tags: ["capture","evidence","investigation","browser"], accessType: "paid", platform: "browser_extension", sourceRepo: "Astrosp/Awesome-OSINT-For-Everything", featured: true },
  { slug: "wayback-machine", name: "Wayback Machine", description: "Internet Archive's web archive — access historical snapshots of websites for evidence and verification.", url: "https://web.archive.org", category: "Evidence Capture", subcategory: "Web Archive", tags: ["archive","history","wayback","evidence"], accessType: "free", platform: "web", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: true },

  // ── Dark Web & Breach (from OSINT-Cheat-sheet) ────────────────────────────
  { slug: "haveibeenpwned", name: "Have I Been Pwned", description: "Check if an email or phone number has been compromised in a data breach.", url: "https://haveibeenpwned.com", category: "Dark Web & Breach", subcategory: "Breach Check", tags: ["breach","email","password","leak"], accessType: "free", platform: "web", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: true },
  { slug: "dehashed", name: "DeHashed", description: "Search engine for leaked/breached data — emails, usernames, IPs, names, addresses, and passwords.", url: "https://dehashed.com", category: "Dark Web & Breach", subcategory: "Breach Search", tags: ["breach","leak","search","credentials"], accessType: "paid", platform: "web", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: false },
  { slug: "intelx", name: "Intelligence X", description: "Search engine and data archive for OSINT — includes darknet, leaks, and historical data.", url: "https://intelx.io", category: "Dark Web & Breach", subcategory: "Data Archive", tags: ["darknet","leaks","archive","search"], accessType: "freemium", platform: "web", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: true },

  // ── Image & Video Analysis (from Awesome-OSINT) ───────────────────────────
  { slug: "tineye", name: "TinEye", description: "Reverse image search engine — find where an image appears online and track its usage.", url: "https://tineye.com", category: "Image & Video", subcategory: "Reverse Image", tags: ["image","reverse","search","verification"], accessType: "freemium", platform: "web", sourceRepo: "Astrosp/Awesome-OSINT-For-Everything", featured: true },
  { slug: "fotoforensics", name: "FotoForensics", description: "Image forensics tool using Error Level Analysis (ELA) to detect image manipulation.", url: "https://fotoforensics.com", category: "Image & Video", subcategory: "Forensics", tags: ["image","forensics","ela","manipulation"], accessType: "free", platform: "web", sourceRepo: "Astrosp/Awesome-OSINT-For-Everything", featured: false },
  { slug: "exiftool", name: "ExifTool", description: "Read, write, and edit metadata in image, audio, and video files — extract GPS, camera, and timestamp data.", url: "https://exiftool.org", category: "Image & Video", subcategory: "Metadata", tags: ["exif","metadata","gps","image"], accessType: "open_source", platform: "cli", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: true },

  // ── Crypto & Blockchain (from OSINT-Cheat-sheet) ──────────────────────────
  { slug: "blockchain-explorer", name: "Blockchain.com Explorer", description: "Bitcoin and Ethereum blockchain explorer — search transactions, addresses, and blocks.", url: "https://www.blockchain.com/explorer", category: "Crypto & Blockchain", subcategory: "Explorer", tags: ["bitcoin","ethereum","blockchain","transaction"], accessType: "free", platform: "web", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: true },
  { slug: "etherscan", name: "Etherscan", description: "Ethereum blockchain explorer with smart contract verification, token tracking, and analytics.", url: "https://etherscan.io", category: "Crypto & Blockchain", subcategory: "Explorer", tags: ["ethereum","smart-contract","token","defi"], accessType: "free", platform: "web", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: false },
  { slug: "chainalysis", name: "Chainalysis Reactor", description: "Enterprise blockchain analytics platform for tracing cryptocurrency transactions and identifying illicit activity.", url: "https://www.chainalysis.com", category: "Crypto & Blockchain", subcategory: "Analytics", tags: ["crypto","tracing","aml","analytics"], accessType: "paid", platform: "web", sourceRepo: "Jieyab89/OSINT-Cheat-sheet", featured: true },
  // ── UK/EU People Search & Compliance ──────────────────────────────────────
  { slug: "192-com", name: "192.com", description: "UK people finder using Open Electoral Register, company director records, and address data. The largest UK-specific people search database.", url: "https://www.192.com", category: "People Search", subcategory: "UK Electoral Roll", tags: ["uk","electoral-roll","people","address","director"], accessType: "freemium", platform: "web", sourceRepo: "The-Osint-Toolbox/People-Search-OSINT", featured: true },
  { slug: "uk-osint-people", name: "UK-OSINT People Search", description: "Curated directory of UK-specific people search sites including electoral roll, court records, and public registers. Maintained by the UK OSINT community.", url: "https://www.uk-osint.net/peoplesearch.html", category: "People Search", subcategory: "UK Directory", tags: ["uk","directory","people","osint","registers"], accessType: "free", platform: "web", sourceRepo: "uk-osint.net", featured: true },
  { slug: "data-europa-eu", name: "data.europa.eu", description: "Official EU open data portal \u2014 access datasets from EU institutions, agencies, and member states. Useful for corporate, regulatory, and demographic research.", url: "https://data.europa.eu", category: "Data Aggregator", subcategory: "EU Open Data", tags: ["eu","europe","open-data","government","regulatory"], accessType: "free", platform: "web", sourceRepo: "data.europa.eu", featured: false },
  { slug: "trace-anyone-uk", name: "Trace Anyone UK", description: "Professional UK people tracing service for locating individuals using electoral roll, credit reference, and public record data.", url: "https://traceanyone.co.uk", category: "People Search", subcategory: "UK Tracing", tags: ["uk","tracing","people","electoral-roll","address"], accessType: "paid", platform: "web", sourceRepo: "The-Osint-Toolbox/People-Search-OSINT", featured: false },
  { slug: "eu-sanctions-map", name: "EU Sanctions Map", description: "Interactive map of EU restrictive measures (sanctions) by country. Official European Commission tool for compliance and due diligence.", url: "https://www.sanctionsmap.eu", category: "Corporate & Financial", subcategory: "EU Sanctions", tags: ["eu","sanctions","compliance","aml","due-diligence"], accessType: "free", platform: "web", sourceRepo: "European Commission", featured: true },

  // ── Social Media Viewers / SOCMINT (from LinkedIn — Aleksandra B.) ────────
  { slug: "invidious", name: "Invidious", description: "Privacy-preserving YouTube frontend — watch and research videos without an account or tracking. Multiple public instances available.", url: "https://invidious.io", category: "Social Media Viewers", subcategory: "YouTube", tags: ["youtube","privacy","socmint","video","viewer"], accessType: "free", platform: "web", sourceRepo: "LinkedIn/Aleksandra-B-OSINT", featured: true },
  { slug: "yewtu-be", name: "Yewtu.be", description: "Popular Invidious instance for YouTube — lightweight, no-login video viewing with RSS feed support for channel monitoring.", url: "https://yewtu.be", category: "Social Media Viewers", subcategory: "YouTube", tags: ["youtube","invidious","privacy","socmint","rss"], accessType: "free", platform: "web", sourceRepo: "LinkedIn/Aleksandra-B-OSINT", featured: false },
  { slug: "xcancel-nitter", name: "XCancel (Nitter)", description: "Privacy-preserving Twitter/X frontend — view tweets, threads, and profiles without login or JavaScript. Based on Nitter.", url: "https://xcancel.com", category: "Social Media Viewers", subcategory: "Twitter/X", tags: ["twitter","x","nitter","privacy","socmint","viewer"], accessType: "free", platform: "web", sourceRepo: "LinkedIn/Aleksandra-B-OSINT", featured: true },
  { slug: "redlib", name: "Redlib", description: "Privacy-preserving Reddit frontend — browse subreddits, posts, and comments without login or tracking. Alternative to old.reddit.", url: "https://redlib.matthew.science", category: "Social Media Viewers", subcategory: "Reddit", tags: ["reddit","privacy","socmint","viewer","forum"], accessType: "free", platform: "web", sourceRepo: "LinkedIn/Aleksandra-B-OSINT", featured: true },
  { slug: "imginn", name: "Imginn", description: "Instagram content viewer — browse profiles, stories, and posts without an account. Useful for quick SOCMINT checks.", url: "https://imginn.com", category: "Social Media Viewers", subcategory: "Instagram", tags: ["instagram","viewer","socmint","stories","profiles"], accessType: "free", platform: "web", sourceRepo: "LinkedIn/Aleksandra-B-OSINT", featured: true },
  { slug: "dolphinradar", name: "DolphinRadar", description: "Instagram analytics and monitoring tool — track follower changes, engagement metrics, and posting patterns for OSINT research.", url: "https://dolphinradar.com", category: "Social Media Viewers", subcategory: "Instagram", tags: ["instagram","analytics","socmint","monitoring","engagement"], accessType: "freemium", platform: "web", sourceRepo: "LinkedIn/Aleksandra-B-OSINT", featured: false },
  { slug: "inflact", name: "Inflact", description: "Instagram viewer and downloader — browse profiles, stories, reels, and hashtags without login. Also provides analytics.", url: "https://inflact.com", category: "Social Media Viewers", subcategory: "Instagram", tags: ["instagram","viewer","downloader","socmint","hashtag"], accessType: "freemium", platform: "web", sourceRepo: "LinkedIn/Aleksandra-B-OSINT", featured: false },
  { slug: "bluesky-viewer", name: "Bluesky Viewer", description: "View Bluesky Social posts and profiles without creating an account — useful for monitoring the decentralised social network.", url: "https://bsky.app", category: "Social Media Viewers", subcategory: "Bluesky", tags: ["bluesky","decentralised","socmint","viewer","social"], accessType: "free", platform: "web", sourceRepo: "LinkedIn/Aleksandra-B-OSINT", featured: false },
  { slug: "phice", name: "Phice", description: "Facebook content viewer — access public Facebook posts and profiles without login for OSINT and SOCMINT research.", url: "https://phice.net", category: "Social Media Viewers", subcategory: "Facebook", tags: ["facebook","viewer","socmint","privacy","social"], accessType: "free", platform: "web", sourceRepo: "LinkedIn/Aleksandra-B-OSINT", featured: true },
];

export async function seedOsintToolRegistry() {
  const existing = await rawQuery("SELECT COUNT(*) as cnt FROM osint_tool_registry") as any[];
  if (existing[0]?.cnt > 0) {
    logger.info(`[OsintToolRegistry] Already seeded (${existing[0].cnt} tools), skipping.`);
    return;
  }

  const now = Date.now();
  logger.info(`[OsintToolRegistry] Seeding ${CURATED_TOOLS.length} tools...`);

  for (const t of CURATED_TOOLS) {
    await rawExecute(
      `INSERT IGNORE INTO osint_tool_registry (slug, name, description, url, category, subcategory, tags, accessType, platform, sourceRepo, featured, enabled, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [t.slug, t.name, t.description, t.url, t.category, t.subcategory, JSON.stringify(t.tags), t.accessType, t.platform, t.sourceRepo, t.featured ? 1 : 0, now, now]
    );
  }

  logger.info(`[OsintToolRegistry] Seeded ${CURATED_TOOLS.length} tools.`);
}

// ─── Health Check Helper ───────────────────────────────────────────────────────────
async function checkSingleToolHealth(url: string): Promise<{ status: "healthy" | "degraded" | "unreachable"; responseMs: number; error?: string }> {
  if (!url) return { status: "unreachable", responseMs: 0, error: "No URL configured" };
  const start = Date.now();
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(url, {
      method: "HEAD",
      signal: controller.signal,
      headers: { "User-Agent": "TriveraCore-HealthChecker/1.0" },
      redirect: "follow",
    });
    clearTimeout(timeout);
    const responseMs = Date.now() - start;
    if (res.ok || res.status === 301 || res.status === 302 || res.status === 308) {
      return responseMs > 5000
        ? { status: "degraded", responseMs, error: `Slow response (${responseMs}ms)` }
        : { status: "healthy", responseMs };
    }
    // Some sites block HEAD, try GET
    if (res.status === 405 || res.status === 403) {
      const controller2 = new AbortController();
      const timeout2 = setTimeout(() => controller2.abort(), 15000);
      const res2 = await fetch(url, {
        method: "GET",
        signal: controller2.signal,
        headers: { "User-Agent": "TriveraCore-HealthChecker/1.0" },
        redirect: "follow",
      });
      clearTimeout(timeout2);
      const responseMs2 = Date.now() - start;
      if (res2.ok) {
        return responseMs2 > 5000
          ? { status: "degraded", responseMs: responseMs2, error: `Slow response (${responseMs2}ms)` }
          : { status: "healthy", responseMs: responseMs2 };
      }
      return { status: "degraded", responseMs: responseMs2, error: `HTTP ${res2.status}` };
    }
    return { status: "degraded", responseMs, error: `HTTP ${res.status}` };
  } catch (err: any) {
    const responseMs = Date.now() - start;
    const msg = err?.name === "AbortError" ? "Timeout (15s)" : (err?.message ?? "Unknown error");
    return { status: "unreachable", responseMs, error: msg.slice(0, 500) };
  }
}

// ─── Background Health Check Job ──────────────────────────────────────────────────
let _healthCheckHandle: ReturnType<typeof setInterval> | null = null;

export function startOsintHealthChecker(intervalMs = 6 * 60 * 60 * 1000) {
  // Run every 6 hours by default
  logger.info(`[OsintHealthChecker] Starting — interval ${intervalMs / 60000}min`);
  // Initial run after 2 minutes to let server stabilise
  setTimeout(() => runOsintHealthCheck(), 120_000);
  _healthCheckHandle = setInterval(() => runOsintHealthCheck(), intervalMs);
}

export function stopOsintHealthChecker() {
  if (_healthCheckHandle) {
    clearInterval(_healthCheckHandle);
    _healthCheckHandle = null;
    logger.info("[OsintHealthChecker] Stopped");
  }
}

// Track which tools we've already alerted on to avoid spam (reset when they recover)
const _alertedToolSlugs = new Set<string>();
const CONSECUTIVE_FAIL_THRESHOLD = 2;

async function runOsintHealthCheck() {
  try {
    const tools = await rawQuery(
      `SELECT id, slug, name, url, consecutiveFailCount FROM osint_tool_registry WHERE enabled = 1 ORDER BY lastCheckedAt ASC LIMIT 20`
    ) as any[];
    logger.info(`[OsintHealthChecker] Checking ${tools.length} tools...`);
    let healthy = 0, degraded = 0, unreachable = 0;
    const newlyUnreachable: string[] = [];
    const recovered: string[] = [];

    for (const tool of tools) {
      const result = await checkSingleToolHealth(tool.url);
      const prevFailCount = tool.consecutiveFailCount ?? 0;

      if (result.status === "unreachable") {
        const newFailCount = prevFailCount + 1;
        await rawExecute(
          `UPDATE osint_tool_registry SET healthStatus = ?, healthResponseMs = ?, lastCheckedAt = ?, healthLastError = ?, consecutiveFailCount = ? WHERE id = ?`,
          [result.status, result.responseMs, Date.now(), result.error ?? null, newFailCount, tool.id]
        );
        unreachable++;
        // Alert when crossing the threshold and not already alerted
        if (newFailCount >= CONSECUTIVE_FAIL_THRESHOLD && !_alertedToolSlugs.has(tool.slug)) {
          newlyUnreachable.push(`${tool.name} (${tool.slug}) — ${newFailCount} consecutive failures`);
          _alertedToolSlugs.add(tool.slug);
        }
      } else {
        // Tool is healthy or degraded — reset fail counter
        await rawExecute(
          `UPDATE osint_tool_registry SET healthStatus = ?, healthResponseMs = ?, lastCheckedAt = ?, healthLastError = ?, consecutiveFailCount = 0 WHERE id = ?`,
          [result.status, result.responseMs, Date.now(), result.error ?? null, tool.id]
        );
        if (result.status === "healthy") healthy++;
        else degraded++;
        // If it was previously alerted, note recovery
        if (_alertedToolSlugs.has(tool.slug)) {
          recovered.push(tool.name);
          _alertedToolSlugs.delete(tool.slug);
        }
      }
      // Log to health history for sparklines
      try {
        await rawExecute(
          `INSERT INTO osint_health_history (toolId, checkedAt, status, responseMs, error) VALUES (?, ?, ?, ?, ?)`,
          [tool.id, Date.now(), result.status, result.responseMs, result.error ?? null]
        );
      } catch { /* ignore history insert errors */ }
      // Small delay between checks to avoid hammering
      await new Promise(r => setTimeout(r, 2000));
    }

    logger.info(`[OsintHealthChecker] Done — healthy: ${healthy}, degraded: ${degraded}, unreachable: ${unreachable}`);

    // Send owner notification for newly unreachable tools
    if (newlyUnreachable.length > 0) {
      try {
        const { notifyOwner } = await import("../_core/notification");
        await notifyOwner({
          title: `OSINT Registry Alert: ${newlyUnreachable.length} tool(s) unreachable`,
          content: `The following OSINT tools have been unreachable for ${CONSECUTIVE_FAIL_THRESHOLD}+ consecutive health checks:\n\n${newlyUnreachable.join("\n")}\n\nReview the OSINT Tool Registry Health tab for details.`,
        });
        logger.info(`[OsintHealthChecker] Alert sent for ${newlyUnreachable.length} unreachable tool(s)`);
      } catch (notifyErr: any) {
        logger.warn({ err: notifyErr }, "[OsintHealthChecker] Failed to send alert notification");
      }
    }

    // Log recoveries
    if (recovered.length > 0) {
      logger.info(`[OsintHealthChecker] Recovered: ${recovered.join(", ")}`);
    }
  } catch (err: any) {
    logger.error({ err }, "[OsintHealthChecker] Error during health check run");
  }
}

// ─── Router ────────────────────────────────────────────────────────────────────────
export const osintToolRegistryRouter = router({ /** List tools with search, category filter, and pagination */
  list: protectedProcedure
    .input(z.object({
      search: z.string().max(256).optional(),
      category: z.string().max(128).optional(),
      accessType: z.enum(["free", "freemium", "paid", "open_source", "api"]).optional(),
      platform: z.enum(["web", "cli", "desktop", "browser_extension", "api", "mobile"]).optional(),
      featuredOnly: z.boolean().optional(),
      limit: z.number().min(1).max(100).default(50),
      offset: z.number().min(0).default(0),
    }))
    .query(async ({ input }) => {
      const conditions: string[] = ["enabled = 1"];
      const params: any[] = [];

      if (input.search) {
        conditions.push("(name LIKE ? OR description LIKE ? OR tags LIKE ?)");
        const s = `%${input.search}%`;
        params.push(s, s, s);
      }
      if (input.category) {
        conditions.push("category = ?");
        params.push(input.category);
      }
      if (input.accessType) {
        conditions.push("accessType = ?");
        params.push(input.accessType);
      }
      if (input.platform) {
        conditions.push("platform = ?");
        params.push(input.platform);
      }
      if (input.featuredOnly) {
        conditions.push("featured = 1");
      }

      const where = `WHERE ${conditions.join(" AND ")}`;
      const countRows = await rawQuery(`SELECT COUNT(*) as total FROM osint_tool_registry ${where}`, params) as any[];
      const total = countRows[0]?.total ?? 0;

      const rows = await rawQuery(
        `SELECT * FROM osint_tool_registry ${where} ORDER BY featured DESC, name ASC LIMIT ? OFFSET ?`,
        [...params, input.limit, input.offset]
      );

      return { total, tools: rows as any[] };
    }),

  /** Get all categories with counts */
  categories: protectedProcedure.query(async () => {
    const rows = await rawQuery(
      `SELECT category, COUNT(*) as count FROM osint_tool_registry WHERE enabled = 1 GROUP BY category ORDER BY count DESC`
    ) as any[];
    return rows;
  }),

  /** Get a single tool by slug */
  getBySlug: protectedProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ input }) => {
      const rows = await rawQuery(`SELECT * FROM osint_tool_registry WHERE slug = ?`, [input.slug]) as any[];
      return rows[0] ?? null;
    }),

  /** Toggle favourite for a tool */
  toggleFavourite: protectedProcedure
    .input(z.object({ toolId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.user.openId;
      const existing = await rawQuery(
        `SELECT id FROM osint_tool_favourites WHERE userId = ? AND toolId = ?`,
        [userId, input.toolId]
      ) as any[];
      if (existing.length > 0) {
        await rawExecute(`DELETE FROM osint_tool_favourites WHERE userId = ? AND toolId = ?`, [userId, input.toolId]);
        return { favourited: false };
      } else {
        await rawExecute(
          `INSERT INTO osint_tool_favourites (userId, toolId, createdAt) VALUES (?, ?, ?)`,
          [userId, input.toolId, Date.now()]
        );
        return { favourited: true };
      }
    }),

  /** Get user's favourite tool IDs */
  myFavourites: protectedProcedure.query(async ({ ctx }) => {
    const rows = await rawQuery(
      `SELECT toolId FROM osint_tool_favourites WHERE userId = ?`,
      [ctx.user.openId]
    ) as any[];
    return rows.map((r: any) => r.toolId as number);
  }),

  /** List tools by category (for Search Builder suggestions) */
  suggestForCategory: protectedProcedure
    .input(z.object({ searchCategory: z.string().max(256) }))
    .query(async ({ input }) => {
      // Map search categories to tool categories
      const CATEGORY_MAP: Record<string, string[]> = {
        "person": ["People Search", "Username & Social"],
        "people": ["People Search", "Username & Social"],
        "social": ["Username & Social", "Social Media Viewers"],
        "username": ["Username & Social"],
        "domain": ["Domain & Infrastructure"],
        "infrastructure": ["Domain & Infrastructure"],
        "ip": ["Domain & Infrastructure"],
        "email": ["Email & Phone", "People Search"],
        "phone": ["Email & Phone", "People Search"],
        "company": ["Corporate & Financial"],
        "corporate": ["Corporate & Financial"],
        "financial": ["Corporate & Financial"],
        "crypto": ["Crypto & Blockchain"],
        "blockchain": ["Crypto & Blockchain"],
        "threat": ["Threat Intelligence", "Dark Web & Breach"],
        "breach": ["Dark Web & Breach"],
        "darkweb": ["Dark Web & Breach"],
        "image": ["Image & Video"],
        "video": ["Image & Video"],
        "geolocation": ["Geolocation & Maps"],
        "map": ["Geolocation & Maps"],
        "data": ["Data Aggregator"],
        "socmint": ["Social Media Viewers"],
        "youtube": ["Social Media Viewers"],
        "twitter": ["Social Media Viewers", "Username & Social"],
        "instagram": ["Social Media Viewers"],
        "facebook": ["Social Media Viewers"],
        "reddit": ["Social Media Viewers"],
        "bluesky": ["Social Media Viewers"],
        "viewer": ["Social Media Viewers"],
      };
      const key = input.searchCategory.toLowerCase();
      const matchedCategories = CATEGORY_MAP[key] ?? [];
      if (matchedCategories.length === 0) {
        // Fallback: return featured tools
        const rows = await rawQuery(
          `SELECT id, slug, name, description, url, category, accessType, platform, featured FROM osint_tool_registry WHERE enabled = 1 AND featured = 1 ORDER BY name ASC LIMIT 6`
        );
        return rows as any[];
      }
      const placeholders = matchedCategories.map(() => "?").join(",");
      const rows = await rawQuery(
        `SELECT id, slug, name, description, url, category, accessType, platform, featured FROM osint_tool_registry WHERE enabled = 1 AND category IN (${placeholders}) ORDER BY featured DESC, name ASC LIMIT 10`,
        matchedCategories
      );
      return rows as any[];
    }),

  /** Track a tool launch */
  trackLaunch: protectedProcedure
    .input(z.object({ toolId: z.number(), toolSlug: z.string().max(256) }))
    .mutation(async ({ ctx, input }) => {
      await rawExecute(
        `INSERT INTO osint_tool_launches (userId, toolId, toolSlug, launchedAt) VALUES (?, ?, ?, ?)`,
        [ctx.user.openId, input.toolId, input.toolSlug, Date.now()]
      );
      return { tracked: true };
    }),

  /** Get launch counts per tool (popular tools) */
  popularTools: protectedProcedure
    .input(z.object({
      days: z.number().min(1).max(365).default(30),
      limit: z.number().min(1).max(50).default(10),
    }))
    .query(async ({ input }) => {
      const since = Date.now() - input.days * 86400000;
      const rows = await rawQuery(
        `SELECT t.id, t.slug, t.name, t.category, t.url, t.accessType, t.platform, t.featured,
                COUNT(l.id) as launchCount,
                COUNT(DISTINCT l.userId) as uniqueUsers
         FROM osint_tool_launches l
         JOIN osint_tool_registry t ON t.id = l.toolId
         WHERE l.launchedAt >= ?
         GROUP BY t.id
         ORDER BY launchCount DESC
         LIMIT ?`,
        [since, input.limit]
      );
      return rows as any[];
    }),

  /** Get my recent launches */
  myRecentLaunches: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(50).default(10) }))
    .query(async ({ ctx, input }) => {
      const rows = await rawQuery(
        `SELECT l.toolId, l.toolSlug, l.launchedAt, t.name, t.category, t.url, t.accessType, t.platform
         FROM osint_tool_launches l
         JOIN osint_tool_registry t ON t.id = l.toolId
         WHERE l.userId = ?
         ORDER BY l.launchedAt DESC
         LIMIT ?`,
        [ctx.user.openId, input.limit]
      );
      return rows as any[];
    }),

  /** Get launch analytics (admin) — total launches, by category, by day */
  launchAnalytics: protectedProcedure
    .input(z.object({ days: z.number().min(1).max(365).default(30) }))
    .query(async ({ input }) => {
      const since = Date.now() - input.days * 86400000;
      const total = await rawQuery(
        `SELECT COUNT(*) as cnt FROM osint_tool_launches WHERE launchedAt >= ?`, [since]
      ) as any[];
      const byCategory = await rawQuery(
        `SELECT t.category, COUNT(l.id) as cnt
         FROM osint_tool_launches l
         JOIN osint_tool_registry t ON t.id = l.toolId
         WHERE l.launchedAt >= ?
         GROUP BY t.category ORDER BY cnt DESC`,
        [since]
      ) as any[];
      const uniqueUsers = await rawQuery(
        `SELECT COUNT(DISTINCT userId) as cnt FROM osint_tool_launches WHERE launchedAt >= ?`, [since]
      ) as any[];
      return {
        totalLaunches: total[0]?.cnt ?? 0,
        uniqueAnalysts: uniqueUsers[0]?.cnt ?? 0,
        byCategory,
      };
    }),

  // ─── Tool Request Form ───────────────────────────────────────────────────────────
  /** Submit a tool request */
  submitRequest: protectedProcedure
    .input(z.object({
      name: z.string().min(2).max(512),
      url: z.string().max(2048).optional(),
      category: z.string().min(2).max(128),
      description: z.string().max(2048).optional(),
      reason: z.string().max(2048).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const now = Date.now();
      await rawExecute(
        `INSERT INTO osint_tool_requests (name, url, category, description, reason, requestedBy, requestedByName, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
        [input.name, input.url ?? null, input.category, input.description ?? null, input.reason ?? null, ctx.user.openId, ctx.user.name ?? "Unknown", now, now]
      );
      return { success: true };
    }),
  /** List tool requests (admin: all; user: own) */
  listRequests: protectedProcedure
    .input(z.object({
      status: z.enum(["pending", "approved", "rejected", "all"]).default("all"),
      limit: z.number().min(1).max(100).default(50),
      offset: z.number().min(0).default(0),
    }))
    .query(async ({ input, ctx }) => {
      const conditions: string[] = [];
      const params: any[] = [];
      if (input.status !== "all") {
        conditions.push("status = ?");
        params.push(input.status);
      }
      if (ctx.user.role !== "admin") {
        conditions.push("requestedBy = ?");
        params.push(ctx.user.openId);
      }
      const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      const countRows = await rawQuery(`SELECT COUNT(*) as total FROM osint_tool_requests ${where}`, params) as any[];
      const rows = await rawQuery(
        `SELECT * FROM osint_tool_requests ${where} ORDER BY createdAt DESC LIMIT ? OFFSET ?`,
        [...params, input.limit, input.offset]
      ) as any[];
      return { total: countRows[0]?.total ?? 0, requests: rows };
    }),
  /** Admin: approve or reject a request */
  reviewRequest: protectedProcedure
    .input(z.object({
      requestId: z.number(),
      status: z.enum(["approved", "rejected"]),
      reviewNotes: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      if (ctx.user.role !== "admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Only admins can review tool requests" });
      }
      await rawExecute(
        `UPDATE osint_tool_requests SET status = ?, reviewedBy = ?, reviewNotes = ?, updatedAt = ? WHERE id = ?`,
        [input.status, ctx.user.id, input.reviewNotes ?? null, Date.now(), input.requestId]
      );
      if (input.status === "approved") {
        const req = (await rawQuery(`SELECT * FROM osint_tool_requests WHERE id = ?`, [input.requestId]) as any[])[0];
        if (req) {
          const slug = req.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
          const now = Date.now();
          await rawExecute(
            `INSERT IGNORE INTO osint_tool_registry (slug, name, description, url, category, subcategory, tags, accessType, platform, featured, enabled, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, '[]', 'free', 'web', 0, 1, ?, ?)`,
            [slug, req.name, req.description ?? "", req.url ?? "", req.category, "community-submitted", now, now]
          );
        }
      }
      return { success: true };
    }),
  /** Health check status for all tools */
  healthStatus: protectedProcedure.query(async () => {
    const rows = await rawQuery(
      `SELECT id, slug, name, url, category, healthStatus, healthResponseMs, lastCheckedAt, healthLastError
       FROM osint_tool_registry WHERE enabled = 1 ORDER BY healthStatus ASC, name ASC`
    );
    const summary = await rawQuery(
      `SELECT healthStatus, COUNT(*) as cnt FROM osint_tool_registry WHERE enabled = 1 GROUP BY healthStatus`
    ) as any[];
    return {
      tools: rows as any[],
      summary: Object.fromEntries(summary.map((r: any) => [r.healthStatus, r.cnt])),
    };
  }),

  /** Trigger manual health check for a single tool (admin) */
  checkToolHealth: protectedProcedure
    .input(z.object({ toolId: z.number() }))
    .mutation(async ({ input }) => {
      const rows = await rawQuery(
        `SELECT id, slug, url FROM osint_tool_registry WHERE id = ?`, [input.toolId]
      ) as any[];
      if (!rows.length) throw new TRPCError({ code: "NOT_FOUND", message: "Tool not found" });
      const tool = rows[0];
      const result = await checkSingleToolHealth(tool.url);
      await rawExecute(
        `UPDATE osint_tool_registry SET healthStatus = ?, healthResponseMs = ?, lastCheckedAt = ?, healthLastError = ? WHERE id = ?`,
        [result.status, result.responseMs, Date.now(), result.error ?? null, input.toolId]
      );
      return { slug: tool.slug, ...result };
    }),

  /** Health check history for 7-day sparklines */
  getHealthHistory: protectedProcedure
    .input(z.object({ days: z.number().min(1).max(30).default(7) }))
    .query(async ({ input }) => {
      const cutoff = Date.now() - input.days * 24 * 60 * 60 * 1000;
      const rows = await rawQuery(
        `SELECT h.toolId, t.slug, t.name, h.checkedAt, h.status, h.responseMs
         FROM osint_health_history h
         JOIN osint_tool_registry t ON t.id = h.toolId
         WHERE h.checkedAt >= ?
         ORDER BY h.toolId, h.checkedAt ASC`,
        [cutoff]
      ) as any[];
      // Group by tool
      const byTool: Record<number, { slug: string; name: string; checks: Array<{ at: number; status: string; ms: number | null }> }> = {};
      for (const r of rows) {
        if (!byTool[r.toolId]) byTool[r.toolId] = { slug: r.slug, name: r.name, checks: [] };
        byTool[r.toolId].checks.push({ at: r.checkedAt, status: r.status, ms: r.responseMs });
      }
      // Compute uptime percentage per tool
      return Object.entries(byTool).map(([toolId, data]) => {
        const total = data.checks.length;
        const healthy = data.checks.filter(c => c.status === "healthy").length;
        const degraded = data.checks.filter(c => c.status === "degraded").length;
        const uptime = total > 0 ? Math.round(((healthy + degraded * 0.5) / total) * 1000) / 10 : 0;
        return {
          toolId: Number(toolId),
          slug: data.slug,
          name: data.name,
          uptime,
          totalChecks: total,
          healthyCount: healthy,
          degradedCount: degraded,
          unreachableCount: total - healthy - degraded,
          checks: data.checks,
        };
      }).sort((a, b) => a.uptime - b.uptime); // worst uptime first
    }),

  // ── Auto-Discovery ──────────────────────────────────────────────────────

  /** Trigger a GitHub search for OSINT tools */
  runGithubDiscovery: protectedProcedure
    .input(z.object({
      queries: z.array(z.string()).optional(),
      minStars: z.number().optional(),
      dryRun: z.boolean().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const isDryRun = input.dryRun === true;
      const queries = input.queries ?? [
        "osint tool", "osint framework", "open source intelligence",
        "social media intelligence", "threat intelligence tool",
        "cyber threat intelligence", "digital forensics tool",
        "recon tool security", "SOCMINT tool", "geoint tool",
      ];
      const minStars = input.minStars ?? 50;
      const now = Date.now();
      let discovered = 0;
      let duplicates = 0;
      const previewResults: Array<{ name: string; slug: string; url: string; stars: number; category: string; language: string; description: string; status: 'new' | 'duplicate_registry' | 'duplicate_discovery' }> = [];

      // Get existing slugs to deduplicate
      const existingTools = await rawQuery(`SELECT slug FROM osint_tool_registry`) as any[];
      const existingDiscoveries = await rawQuery(`SELECT slug FROM osint_tool_discoveries`) as any[];
      const existingSlugs = new Set([
        ...existingTools.map((t: any) => t.slug),
        ...existingDiscoveries.map((t: any) => t.slug),
      ]);

      for (const query of queries) {
        try {
          const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=30`;
          const resp = await fetch(url, {
            headers: {
              "Accept": "application/vnd.github.v3+json",
              "User-Agent": "TriveraCore-OSINT-Discovery",
            },
          });
          if (!resp.ok) {
            logger.warn({ status: resp.status, query }, "[Discovery] GitHub API error");
            continue;
          }
          const data = await resp.json() as any;
          const items = data.items ?? [];

          for (const repo of items) {
            if ((repo.stargazers_count ?? 0) < minStars) continue;

            const slug = repo.full_name.replace(/\//g, "-").toLowerCase();
            if (existingSlugs.has(slug)) {
              duplicates++;
              if (isDryRun) {
                // In preview mode, show duplicates too so admin sees the full picture
                const inRegistry = existingTools.some((t: any) => t.slug === slug);
                previewResults.push({
                  name: repo.full_name,
                  slug,
                  url: repo.html_url,
                  stars: repo.stargazers_count ?? 0,
                  category: 'duplicate',
                  language: repo.language ?? '',
                  description: (repo.description ?? '').slice(0, 200),
                  status: inRegistry ? 'duplicate_registry' : 'duplicate_discovery',
                });
              }
              continue;
            }

            // Infer category from topics/description
            const topics: string[] = repo.topics ?? [];
            const desc = (repo.description ?? "").toLowerCase();
            let category = "General";
            if (topics.some((t: string) => ["osint","recon","reconnaissance"].includes(t)) || desc.includes("osint")) category = "OSINT Frameworks";
            if (topics.some((t: string) => ["socmint","social-media","twitter","instagram"].includes(t)) || desc.includes("social media")) category = "Social Media Viewers";
            if (topics.some((t: string) => ["geoint","geolocation","maps"].includes(t)) || desc.includes("geolocation")) category = "Geolocation";
            if (topics.some((t: string) => ["forensics","digital-forensics"].includes(t)) || desc.includes("forensic")) category = "Digital Forensics";
            if (topics.some((t: string) => ["threat-intelligence","cti","ioc"].includes(t)) || desc.includes("threat intel")) category = "Threat Intelligence";
            if (topics.some((t: string) => ["email","phishing"].includes(t)) || desc.includes("email")) category = "Email & Identity";
            if (topics.some((t: string) => ["domain","dns","subdomain"].includes(t)) || desc.includes("domain")) category = "Domain & Infrastructure";
            if (topics.some((t: string) => ["blockchain","crypto","ethereum","bitcoin"].includes(t)) || desc.includes("blockchain")) category = "Blockchain & Crypto";
            if (topics.some((t: string) => ["darkweb","dark-web","tor"].includes(t)) || desc.includes("dark web")) category = "Dark Web";
            if (topics.some((t: string) => ["vulnerability","scanner","pentest"].includes(t)) || desc.includes("vulnerability")) category = "Vulnerability Scanning";

            // Determine platform
            const lang = (repo.language ?? "").toLowerCase();
            let platform = "cli";
            if (["javascript","typescript","html"].includes(lang)) platform = "web";
            if (topics.some((t: string) => ["browser-extension","chrome-extension"].includes(t))) platform = "browser_extension";
            if (topics.some((t: string) => ["api","rest-api"].includes(t))) platform = "api";

            if (isDryRun) {
              // Preview mode — collect results without inserting
              previewResults.push({
                name: repo.full_name,
                slug,
                url: repo.html_url,
                stars: repo.stargazers_count ?? 0,
                category,
                language: repo.language ?? '',
                description: (repo.description ?? '').slice(0, 200),
                status: 'new',
              });
              existingSlugs.add(slug);
              discovered++;
            } else {
              try {
                await rawExecute(
                  `INSERT IGNORE INTO osint_tool_discoveries (source, sourceUrl, name, slug, description, url, category, subcategory, tags, accessType, platform, githubStars, githubLanguage, githubLastUpdated, status, discoveredAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
                  [
                    "github", repo.html_url, repo.full_name, slug,
                    repo.description ?? "", repo.html_url, category, "",
                    JSON.stringify(topics), repo.license?.spdx_id ? "open_source" : "free",
                    platform, repo.stargazers_count ?? 0, repo.language ?? "",
                    repo.pushed_at ? new Date(repo.pushed_at).getTime() : null,
                    now, now,
                  ]
                );
                existingSlugs.add(slug);
                discovered++;
              } catch { duplicates++; }
            }
          }

          // Rate limit: 200ms between queries
          await new Promise(r => setTimeout(r, 200));
        } catch (err) {
          logger.error({ err, query }, "[Discovery] GitHub search failed");
        }
      }

      logger.info({ discovered, duplicates, queries: queries.length, dryRun: isDryRun }, "[Discovery] GitHub scan complete");
      return { discovered, duplicates, totalQueries: queries.length, dryRun: isDryRun, preview: isDryRun ? previewResults : undefined };
    }),

  /** List discovered tools with filtering */
  listDiscoveries: protectedProcedure
    .input(z.object({
      status: z.enum(["pending", "approved", "rejected", "duplicate", "all"]).optional(),
      source: z.enum(["github", "curated_list", "manual", "all"]).optional(),
      limit: z.number().min(1).max(200).optional(),
      offset: z.number().min(0).optional(),
    }).optional())
    .query(async ({ input }) => {
      const status = input?.status ?? "pending";
      const source = input?.source ?? "all";
      const limit = input?.limit ?? 50;
      const offset = input?.offset ?? 0;

      const conditions: string[] = [];
      const params: any[] = [];
      if (status !== "all") { conditions.push("status = ?"); params.push(status); }
      if (source !== "all") { conditions.push("source = ?"); params.push(source); }
      const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

      const countRows = await rawQuery(`SELECT COUNT(*) as total FROM osint_tool_discoveries ${where}`, params) as any[];
      const rows = await rawQuery(
        `SELECT * FROM osint_tool_discoveries ${where} ORDER BY githubStars DESC, discoveredAt DESC LIMIT ? OFFSET ?`,
        [...params, limit, offset]
      ) as any[];

      return {
        total: countRows[0]?.total ?? 0,
        items: rows.map((r: any) => ({
          ...r,
          tags: r.tags ? JSON.parse(r.tags) : [],
        })),
      };
    }),

  /** Approve a discovery — move it into the main registry */
  approveDiscovery: protectedProcedure
    .input(z.object({
      id: z.number(),
      category: z.string().optional(),
      subcategory: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const rows = await rawQuery(`SELECT * FROM osint_tool_discoveries WHERE id = ?`, [input.id]) as any[];
      if (!rows.length) throw new TRPCError({ code: "NOT_FOUND", message: "Discovery not found" });
      const disc = rows[0];
      const now = Date.now();

      // Insert into main registry
      await rawExecute(
        `INSERT IGNORE INTO osint_tool_registry (slug, name, description, url, category, subcategory, tags, accessType, platform, featured, enabled, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?)`,
        [
          disc.slug, disc.name, disc.description, disc.url,
          input.category ?? disc.category ?? "General",
          input.subcategory ?? disc.subcategory ?? "",
          disc.tags ?? "[]", disc.accessType ?? "free",
          disc.platform ?? "web", now, now,
        ]
      );

      // Mark as approved
      await rawExecute(
        `UPDATE osint_tool_discoveries SET status = 'approved', reviewedBy = ?, updatedAt = ? WHERE id = ?`,
        [String(ctx.user.id), now, input.id]
      );

      return { success: true, slug: disc.slug };
    }),

  /** Reject a discovery */
  rejectDiscovery: protectedProcedure
    .input(z.object({ id: z.number(), notes: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      const now = Date.now();
      await rawExecute(
        `UPDATE osint_tool_discoveries SET status = 'rejected', reviewedBy = ?, reviewNotes = ?, updatedAt = ? WHERE id = ?`,
        [String(ctx.user.id), input.notes ?? "", now, input.id]
      );
      return { success: true };
    }),

  /** Discovery stats */
  discoveryStats: protectedProcedure.query(async () => {
    const byStatus = await rawQuery(`SELECT status, COUNT(*) as cnt FROM osint_tool_discoveries GROUP BY status`) as any[];
    const bySource = await rawQuery(`SELECT source, COUNT(*) as cnt FROM osint_tool_discoveries GROUP BY source`) as any[];
    const lastRun = await rawQuery(`SELECT MAX(discoveredAt) as lastRun FROM osint_tool_discoveries`) as any[];
    return {
      byStatus: Object.fromEntries(byStatus.map((r: any) => [r.status, r.cnt])),
      bySource: Object.fromEntries(bySource.map((r: any) => [r.source, r.cnt])),
      lastRun: lastRun[0]?.lastRun ?? null,
    };
  }),

  /** Stats summary */
  stats: protectedProcedure.query(async () => {
    const total = await rawQuery(`SELECT COUNT(*) as cnt FROM osint_tool_registry WHERE enabled = 1`) as any[];
    const byCategory = await rawQuery(`SELECT category, COUNT(*) as cnt FROM osint_tool_registry WHERE enabled = 1 GROUP BY category ORDER BY cnt DESC`) as any[];
    const byAccess = await rawQuery(`SELECT accessType, COUNT(*) as cnt FROM osint_tool_registry WHERE enabled = 1 GROUP BY accessType ORDER BY cnt DESC`) as any[];
    const featured = await rawQuery(`SELECT COUNT(*) as cnt FROM osint_tool_registry WHERE enabled = 1 AND featured = 1`) as any[];
    const pendingRequests = await rawQuery(`SELECT COUNT(*) as cnt FROM osint_tool_requests WHERE status = 'pending'`) as any[];
    return {
      totalTools: total[0]?.cnt ?? 0,
      byCategory,
      byAccessType: byAccess,
      featuredCount: featured[0]?.cnt ?? 0,
      pendingRequests: pendingRequests[0]?.cnt ?? 0,
    };
  }),

  // ── Discovery Scan Config ─────────────────────────────────────────────────
  getDiscoveryConfig: protectedProcedure.query(async () => {
    await rawExecute(`CREATE TABLE IF NOT EXISTS osint_discovery_config (
      id INT AUTO_INCREMENT PRIMARY KEY,
      enabled TINYINT DEFAULT 1,
      frequency VARCHAR(20) DEFAULT 'weekly',
      min_stars INT DEFAULT 50,
      updated_at BIGINT DEFAULT 0
    )` as any);
    const rows = await rawQuery(`SELECT * FROM osint_discovery_config ORDER BY id DESC LIMIT 1`) as any[];
    if (rows.length === 0) {
      return { enabled: true, frequency: 'weekly' as string, minStars: 50 };
    }
    const r = rows[0];
    return {
      enabled: !!r.enabled,
      frequency: r.frequency ?? 'weekly',
      minStars: r.min_stars ?? 50,
    };
  }),

  saveDiscoveryConfig: protectedProcedure
    .input(z.object({
      enabled: z.boolean(),
      frequency: z.enum(['off', 'daily', 'weekly', 'biweekly', 'monthly']),
      minStars: z.number().min(0).max(10000).optional(),
    }))
    .mutation(async ({ input }) => {
      await rawExecute(`CREATE TABLE IF NOT EXISTS osint_discovery_config (
        id INT AUTO_INCREMENT PRIMARY KEY,
        enabled TINYINT DEFAULT 1,
        frequency VARCHAR(20) DEFAULT 'weekly',
        min_stars INT DEFAULT 50,
        updated_at BIGINT DEFAULT 0
      )` as any);
      await rawExecute(`DELETE FROM osint_discovery_config` as any);
      await rawExecute(
        `INSERT INTO osint_discovery_config (enabled, frequency, min_stars, updated_at) VALUES (?, ?, ?, ?)`,
        [input.enabled ? 1 : 0, input.frequency, input.minStars ?? 50, Date.now()]
      );
      return { success: true };
    }),
});
