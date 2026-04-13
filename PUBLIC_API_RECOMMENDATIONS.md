# Public API Integration Recommendations for TriveraCore

**Author:** Manus AI
**Date:** April 13, 2026
**Source:** [public-apis/public-apis](https://github.com/public-apis/public-apis) — 1,400+ free APIs across 45 categories

---

## Executive Summary

After reviewing every API in the public-apis repository against TriveraCore's 9 workspaces, 168 pages, and existing integrations, this document identifies **35 high-value APIs** that would materially improve the platform's intelligence, investigation, compliance, and operational capabilities. The recommendations are organised into three tiers based on impact and implementation effort, and each API is mapped to a specific TriveraCore module where it would deliver the most value.

TriveraCore already integrates with 6 threat intelligence APIs (AbuseIPDB, VirusTotal, URLScan, Shodan, AlienVault OTX, GreyNoise), OpenSanctions, Companies House, Frankfurter (currency), and several OSINT search launchers. The APIs recommended below fill gaps in **corporate due diligence**, **financial crime**, **geopolitical risk**, **email/phone validation**, **news intelligence**, and **environmental monitoring** that the platform does not yet cover.

---

## Table of Contents

1. [Current Integration Landscape](#1-current-integration-landscape)
2. [Tier 1 — High Impact, Low Effort](#2-tier-1--high-impact-low-effort)
3. [Tier 2 — High Impact, Moderate Effort](#3-tier-2--high-impact-moderate-effort)
4. [Tier 3 — Nice-to-Have Enhancements](#4-tier-3--nice-to-have-enhancements)
5. [APIs Already Covered or Redundant](#5-apis-already-covered-or-redundant)
6. [Implementation Roadmap](#6-implementation-roadmap)
7. [Environment Variable Reference](#7-environment-variable-reference)
8. [References](#8-references)

---

## 1. Current Integration Landscape

Before recommending new APIs, it is important to understand what TriveraCore already integrates with. The table below maps current external data sources to the workspaces they serve.

| Current Integration | Workspace | Purpose |
|---|---|---|
| AbuseIPDB | Intel Hub — IoC Lookup | IP reputation scoring |
| VirusTotal | Intel Hub — IoC Lookup | File/URL malware analysis |
| URLScan.io | Intel Hub — IoC Lookup | URL scanning and screenshots |
| Shodan | Intel Hub — IoC Lookup | Internet-connected device search |
| AlienVault OTX | Intel Hub — IoC Lookup & Feeds | Threat intelligence pulses |
| GreyNoise | Intel Hub — IoC Lookup | Internet scanner/noise classification |
| OpenSanctions | Financial Intelligence — Sanctions | PEP and sanctions screening |
| Companies House (UK) | Financial Intelligence — Corporate Registry | UK company verification |
| Frankfurter | Pricing — Multi-Currency | Live exchange rates for 20 currencies |
| NVD (NIST) | RAZOR — Detection Engine | CVE vulnerability data |
| Hybrid Analysis | RAZOR — Detection Engine | Malware sandbox analysis |
| DNSDumpster | RAZOR — Cyber Recon | DNS reconnaissance |

The recommendations below are deliberately non-overlapping with these existing integrations.

---

## 2. Tier 1 — High Impact, Low Effort

These APIs are free (or have generous free tiers), require only an API key, and can be wired into existing TriveraCore modules with minimal backend work — typically a single tRPC procedure and a UI button or panel.

### 2.1 Corporate & Business Intelligence

| API | Description | Auth | Target Module | Value Add |
|---|---|---|---|---|
| **OpenCorporates** [1] | 200M+ company records from 140+ jurisdictions | `apiKey` | Financial Intelligence — Corporate Registry | Extends company verification beyond UK Companies House to global coverage. Critical for KYC/AML due diligence on international entities. Already listed in the Unreleased/Planned section. |
| **ORB Intelligence** [2] | Company lookup with firmographic data | `apiKey` | Financial Intelligence — KYC/AML Hub | Enriches corporate profiles with revenue, employee count, industry classification, and parent/subsidiary relationships. |
| **Clearbit Logo** [3] | Company logo lookup by domain | `apiKey` | Entity Register, Executive Protection | Auto-populates entity cards and dossiers with company logos for visual identification. Trivial to implement. |
| **Tomba Email Finder** [4] | Find professional email addresses by domain | `apiKey` | Executive Protection — PII Removal | Discovers publicly exposed corporate email addresses during digital footprint assessments. |

**OpenCorporates** is the single highest-value addition. The platform's Corporate Registry currently only queries Companies House (UK). OpenCorporates would extend coverage to 140+ jurisdictions, which is essential for any team performing international due diligence, anti-money laundering checks, or supply chain risk assessments. The free tier allows 500 requests per month, which is sufficient for most operational teams.

### 2.2 Threat Intelligence & Security

| API | Description | Auth | Target Module | Value Add |
|---|---|---|---|---|
| **HaveIBeenPwned** [5] | Breached credential database | `apiKey` | Executive Protection — Digital Footprint | Checks whether executive email addresses appear in known data breaches. Direct input to PII gap analysis and risk scoring. |
| **Pulsedive** [6] | Threat intelligence enrichment | `apiKey` | Intel Hub — IoC Lookup | Adds a 7th enrichment source with risk scoring, threat feeds, and linked indicators. Complements existing 6-API stack. |
| **PhishStats** [7] | Phishing URL database | Free | Intel Hub — IoC Lookup | Free, no-auth phishing domain lookup. Enhances URL analysis in IoC Lookup without consuming VirusTotal quota. |
| **National Vulnerability Database** [8] | US CVE database | Free | Intel Hub — KQL Library | Already partially integrated via Detection Engine; a direct NVD search in the KQL Library would let analysts cross-reference CVEs against detection rules. |
| **SecurityTrails** [9] | Historical DNS and WHOIS records | `apiKey` | RAZOR — Cyber Recon | Historical DNS data reveals infrastructure changes, domain ownership transfers, and hosting patterns — critical for attribution investigations. |
| **Censys** [10] | Internet-wide device and certificate search | `apiKey` | RAZOR — Cyber Recon | Complements Shodan with certificate transparency logs and TLS configuration analysis. Already listed as an OSINT search launcher but not yet API-integrated. |
| **Intelligence X** [11] | OSINT search engine (darknet, leaks, documents) | `apiKey` | RAZOR — Monitoring Searches | Searches paste sites, darknet markets, and leaked databases. High value for executive protection and breach investigations. |

**HaveIBeenPwned** deserves special attention. The Executive Protection suite already performs digital footprint scanning across 51 platforms, but it does not check breach databases. Adding HIBP would complete the exposure picture — if an executive's credentials appear in a breach, the platform can flag it immediately and trigger a PII removal workflow.

### 2.3 Geolocation & IP Intelligence

| API | Description | Auth | Target Module | Value Add |
|---|---|---|---|---|
| **IP2Proxy** [12] | Detect proxy, VPN, and Tor usage | `apiKey` | Intel Hub — IoC Lookup | Flags whether an IP address is using anonymisation tools. Valuable for fraud investigations and insider threat analysis. |
| **ipapi.co** [13] | IP geolocation with ASN data | Free | Geo Intel Map, Country Risk | Free IP-to-country resolution for enriching log data and plotting threat origins on the choropleth map. |

### 2.4 News & Media Intelligence

| API | Description | Auth | Target Module | Value Add |
|---|---|---|---|---|
| **GNews** [14] | Multi-source news search | `apiKey` | RAZOR — Feed Intelligence | Structured news search API with topic/country/language filters. Supplements the 303 RSS feeds with on-demand keyword search for breaking events. |
| **NewsData** [15] | Live breaking news from 30K+ sources | `apiKey` | RAZOR — Feed Intelligence | Real-time news API with sentiment analysis and category tagging. Enables "news alert" triggers in the Detection Engine. |
| **The Guardian** [16] | Full Guardian content API | `apiKey` | RAZOR — Feed Intelligence | High-quality investigative journalism content searchable by keyword, section, and date. Useful for adverse media screening in KYC/AML. |

The RAZOR workspace already ingests 303 RSS feeds, but these are passive — the platform waits for new articles to appear. Adding **GNews** or **NewsData** would enable active, on-demand news search, which is essential for real-time adverse media screening during due diligence investigations. An analyst could search "Company X fraud" and get results from 30,000+ sources instantly, rather than waiting for an RSS feed to surface the story.

---

## 3. Tier 2 — High Impact, Moderate Effort

These APIs deliver significant value but require more substantial integration work — new database tables, UI components, or background jobs.

### 3.1 Financial Crime & Compliance

| API | Description | Auth | Target Module | Value Add |
|---|---|---|---|---|
| **Etherscan** [17] | Ethereum blockchain explorer | `apiKey` | Financial Intelligence — Crypto Investigation | Transaction tracing, wallet balance checks, and token transfer history. Already listed in Unreleased/Planned. Essential for crypto-related financial crime investigations. |
| **Blockchain.com** [18] | Bitcoin blockchain data | Free | Financial Intelligence — Crypto Investigation | Bitcoin transaction lookup and wallet analysis. Complements Etherscan for multi-chain coverage. Also listed in Unreleased/Planned. |
| **Binlist** [19] | BIN/IIN card lookup | Free | Financial Intelligence — KYC/AML Hub | Identifies the issuing bank, card type, and country from the first 6–8 digits of a payment card. Useful for fraud pattern analysis and transaction monitoring. |
| **SEC EDGAR** [20] | US public company filings | Free | Financial Intelligence — Corporate Registry | Access to 10-K, 10-Q, 8-K filings and beneficial ownership data. Critical for due diligence on US-listed entities. |
| **Fed Treasury** [21] | US federal spending and debt data | Free | Country Risk — United States | Macroeconomic indicators for country risk profiling. |

**Etherscan** and **Blockchain.com** together would transform the Crypto Investigation module from a report template into a live investigation tool. Currently, crypto investigation reports are AI-assisted documents; with these APIs, analysts could input a wallet address and get real transaction data, balance history, and counterparty analysis directly in the platform.

### 3.2 Government & Sanctions

| API | Description | Auth | Target Module | Value Add |
|---|---|---|---|---|
| **FBI Wanted** [22] | FBI Most Wanted list | Free | Financial Intelligence — Sanctions Screening | Cross-reference subjects against the FBI Wanted database during enhanced due diligence. Free, no auth required. |
| **Interpol Red Notices** [23] | Interpol wanted persons | Free | Financial Intelligence — Sanctions Screening | International wanted persons search. Complements OpenSanctions PEP/sanctions data with law enforcement fugitive data. |
| **UK Police** [24] | UK crime data by location | Free | Investigations — Background Checks | Street-level crime data for location-based risk assessments in UK investigations. |
| **Data.gov** [25] | US government open data | `apiKey` | Country Risk — United States | Access to 300,000+ federal datasets covering economics, health, energy, and public safety. |

**Interpol Red Notices** and **FBI Wanted** are both free, require no authentication, and can be added to the existing Sanctions Screening workflow as additional watchlist sources. When an analyst screens a subject, the platform currently checks OpenSanctions; adding these two sources would cover law enforcement fugitives globally, which is a common requirement for enhanced due diligence in financial services.

### 3.3 Email & Phone Validation

| API | Description | Auth | Target Module | Value Add |
|---|---|---|---|---|
| **EmailRep** [26] | Email address reputation and risk | Free | Executive Protection, KYC/AML | Risk scores email addresses based on breach history, domain age, social profiles, and disposable email detection. |
| **Disify** [27] | Disposable email detection | Free | Service Requests, User Registration | Blocks disposable/temporary email addresses at registration and service request intake. |
| **Veriphone** [28] | Phone number validation and carrier lookup | `apiKey` | KYC/AML Hub, Entity Register | Validates phone numbers and identifies carrier, line type (mobile/landline/VoIP), and country. Useful for KYC contact verification. |
| **Numverify** [29] | Global phone number validation | `apiKey` | KYC/AML Hub | Validates international phone numbers with carrier and line type data. Alternative to Veriphone. |

### 3.4 Geopolitical & Environmental Risk

| API | Description | Auth | Target Module | Value Add |
|---|---|---|---|---|
| **REST Countries** [30] | Country data (population, languages, currencies, borders) | Free | Country Risk Register | Enriches country risk profiles with demographic, economic, and geographic data. Free, no auth. |
| **USGS Earthquake Hazards** [31] | Real-time earthquake data | Free | Geo Intel Map, Country Risk | Live seismic event overlay on the Geo Intel Map. Relevant for travel risk assessments and executive protection in earthquake-prone regions. |
| **IQAir** [32] | Air quality data worldwide | `apiKey` | Country Risk, Travel Risk Assessment | Air quality index data for travel risk assessments. Complements existing weather and security risk dimensions. |
| **OpenWeatherMap** [33] | Global weather data and forecasts | `apiKey` | Travel Risk Assessment, Geo Intel Map | Weather conditions and severe weather alerts for travel risk assessments and event security planning. |

---

## 4. Tier 3 — Nice-to-Have Enhancements

These APIs add polish and convenience but are not core to the platform's intelligence mission.

| API | Description | Auth | Target Module | Value Add |
|---|---|---|---|---|
| **Calendarific** [34] | Public holidays for 230+ countries | `apiKey` | PTO Calendar, Country Risk | Auto-populates public holidays by region. Currently the PTO calendar requires manual holiday entry. |
| **LibreTranslate** [35] | Open-source translation | Free | i18n, Feed Intelligence | Self-hostable translation API as a fallback for the LLM-based auto-translate. Could reduce LLM costs for bulk feed translation. |
| **QR Code** | QR code generation | Free | Certificates, Reports | Generate QR codes on completion certificates linking to verification URLs. |
| **LinkPreview** | URL metadata extraction | `apiKey` | RAZOR — Feed Intelligence | Rich link previews (title, description, image) for URLs shared in case notes and feed articles. |
| **Lob.com** | US address verification | `apiKey` | KYC/AML Hub | Validates US postal addresses during customer due diligence. |

---

## 5. APIs Already Covered or Redundant

The following APIs from the public-apis repository are already integrated or would duplicate existing functionality:

| API | Status | Notes |
|---|---|---|
| AbuseIPDB | **Already integrated** | IoC Lookup — 1 of 6 sources |
| VirusTotal | **Already integrated** | IoC Lookup — premium tier supported |
| URLScan.io | **Already integrated** | IoC Lookup |
| Shodan | **Already integrated** | IoC Lookup |
| AlienVault OTX | **Already integrated** | IoC Lookup + Threat Intel Feeds |
| GreyNoise | **Already integrated** | IoC Lookup |
| OpenSanctions | **Already integrated** | Sanctions Screening |
| UK Companies House | **Already integrated** | Corporate Registry |
| Frankfurter | **Already integrated** | Multi-Currency Pricing |
| Google Maps | **Already integrated** | Geo Intel Map |
| Google Safe Browsing | **Redundant** | Covered by VirusTotal + URLScan |
| Web of Trust | **Redundant** | Covered by AbuseIPDB + Pulsedive |
| Censys (search launcher) | **Partially integrated** | Listed as OSINT launcher, not API-integrated |
| DNSDumpster | **Already integrated** | Cyber Recon + Detection Engine |

---

## 6. Implementation Roadmap

The following roadmap sequences API integrations by dependency and value, grouping them into sprints that align with TriveraCore's existing workspace architecture.

### Sprint 1 — Quick Wins (1–2 days each)

These require only a new tRPC procedure, a fetch call, and a UI display component.

1. **Interpol Red Notices** + **FBI Wanted** — Add to Sanctions Screening as additional watchlist sources. Free, no auth.
2. **REST Countries** — Enrich Country Risk Register with population, GDP, languages, and border data. Free, no auth.
3. **PhishStats** — Add to IoC Lookup as a free phishing URL check. Free, no auth.
4. **HaveIBeenPwned** — Add breach check to Digital Footprint Scanner. Requires API key ($3.50/month).
5. **Clearbit Logo** — Auto-populate entity cards with company logos. Free tier available.

### Sprint 2 — Corporate & Financial Intelligence (3–5 days each)

6. **OpenCorporates** — Global company search in Corporate Registry. New search UI + results table.
7. **Etherscan** — Live Ethereum transaction lookup in Crypto Investigation. New wallet analysis panel.
8. **Blockchain.com** — Bitcoin transaction lookup. Pairs with Etherscan for multi-chain coverage.
9. **SEC EDGAR** — US public company filings search. New filings tab in Corporate Registry.
10. **Binlist** — Card BIN lookup in KYC/AML Hub. Simple input + result card.

### Sprint 3 — Threat Intel & OSINT Expansion (3–5 days each)

11. **SecurityTrails** — Historical DNS/WHOIS in Cyber Recon. New timeline visualisation.
12. **Intelligence X** — Darknet/leak search in Monitoring Searches. New search category.
13. **Pulsedive** — 7th IoC enrichment source. Follows existing IoC Lookup pattern.
14. **Censys** (full API) — Certificate and device search. Upgrade from search launcher to API integration.
15. **IP2Proxy** — VPN/proxy detection in IoC Lookup. New badge on IP results.

### Sprint 4 — News & Geopolitical Risk (2–3 days each)

16. **GNews** or **NewsData** — On-demand news search in Feed Intelligence. New search panel.
17. **The Guardian** — Adverse media search for KYC/AML. New "Media Check" tab.
18. **OpenWeatherMap** — Weather overlay on Geo Intel Map. New map layer.
19. **USGS Earthquake** — Seismic event overlay on Geo Intel Map. New map layer.
20. **IQAir** — Air quality data in Travel Risk Assessments. New risk dimension.

### Sprint 5 — Validation & Polish (1–2 days each)

21. **EmailRep** — Email risk scoring in Executive Protection.
22. **Disify** — Disposable email blocking at registration.
23. **Veriphone** — Phone validation in KYC/AML Hub.
24. **Calendarific** — Auto-populate public holidays in PTO Calendar.
25. **LibreTranslate** — Fallback translation for feed articles.

---

## 7. Environment Variable Reference

Each API integration would require one or more environment variables. The table below provides the complete reference.

| Variable | API | Required | Free Tier |
|---|---|---|---|
| `OPENCORPORATES_API_KEY` | OpenCorporates | Yes | 500 req/month |
| `HIBP_API_KEY` | HaveIBeenPwned | Yes | $3.50/month |
| `PULSEDIVE_API_KEY` | Pulsedive | Yes | 30 req/day |
| `SECURITYTRAILS_API_KEY` | SecurityTrails | Yes | 50 req/month |
| `CENSYS_API_ID` / `CENSYS_API_SECRET` | Censys | Yes | 250 req/month |
| `INTELLIGENCE_X_API_KEY` | Intelligence X | Yes | Limited free |
| `ETHERSCAN_API_KEY` | Etherscan | Yes | 5 req/sec |
| `GNEWS_API_KEY` | GNews | Yes | 100 req/day |
| `NEWSDATA_API_KEY` | NewsData | Yes | 200 req/day |
| `GUARDIAN_API_KEY` | The Guardian | Yes | 500 req/day |
| `OPENWEATHERMAP_API_KEY` | OpenWeatherMap | Yes | 60 req/min |
| `IQAIR_API_KEY` | IQAir | Yes | 10K req/month |
| `VERIPHONE_API_KEY` | Veriphone | Yes | 1K req/day |
| `CALENDARIFIC_API_KEY` | Calendarific | Yes | 1K req/month |
| `IP2PROXY_API_KEY` | IP2Proxy | Yes | 1K req/day |
| — | Interpol Red Notices | No | Unlimited |
| — | FBI Wanted | No | Unlimited |
| — | REST Countries | No | Unlimited |
| — | PhishStats | No | Unlimited |
| — | Binlist | No | Unlimited |
| — | SEC EDGAR | No | 10 req/sec |
| — | USGS Earthquake | No | Unlimited |
| — | Blockchain.com | No | Unlimited |
| — | EmailRep | No | 100 req/day |
| — | Disify | No | Unlimited |
| — | ipapi.co | No | 1K req/day |

---

## 8. References

[1]: https://api.opencorporates.com/ "OpenCorporates API — 200M+ company records from 140+ jurisdictions"
[2]: https://orb-intelligence.com/api "ORB Intelligence — Company lookup with firmographic data"
[3]: https://clearbit.com/logo "Clearbit Logo API — Company logo lookup by domain"
[4]: https://tomba.io/ "Tomba Email Finder — Professional email address discovery"
[5]: https://haveibeenpwned.com/API/v3 "HaveIBeenPwned — Breached credential database"
[6]: https://pulsedive.com/api/ "Pulsedive — Threat intelligence enrichment"
[7]: https://phishstats.info/ "PhishStats — Phishing URL database"
[8]: https://nvd.nist.gov/developers "National Vulnerability Database API"
[9]: https://securitytrails.com/corp/api "SecurityTrails — Historical DNS and WHOIS"
[10]: https://search.censys.io/api "Censys — Internet-wide device and certificate search"
[11]: https://intelx.io/integrations "Intelligence X — OSINT search engine"
[12]: https://www.ip2proxy.com/ "IP2Proxy — Proxy, VPN, and Tor detection"
[13]: https://ipapi.co/ "ipapi.co — Free IP geolocation with ASN data"
[14]: https://gnews.io/ "GNews — Multi-source news search API"
[15]: https://newsdata.io/ "NewsData — Live breaking news API"
[16]: https://open-platform.theguardian.com/ "The Guardian Open Platform API"
[17]: https://etherscan.io/apis "Etherscan — Ethereum blockchain explorer API"
[18]: https://www.blockchain.com/api "Blockchain.com — Bitcoin blockchain data API"
[19]: https://binlist.net/ "Binlist — BIN/IIN card lookup"
[20]: https://www.sec.gov/edgar/sec-api-documentation "SEC EDGAR — US public company filings"
[21]: https://fiscaldata.treasury.gov/api-documentation/ "Fed Treasury — US federal spending data"
[22]: https://www.fbi.gov/wanted/api "FBI Wanted API"
[23]: https://interpol.api.bund.dev/ "Interpol Red Notices API"
[24]: https://data.police.uk/docs/ "UK Police API — Street-level crime data"
[25]: https://api.data.gov/ "Data.gov — US government open data"
[26]: https://emailrep.io/ "EmailRep — Email address reputation and risk"
[27]: https://disify.com/ "Disify — Disposable email detection"
[28]: https://veriphone.io/ "Veriphone — Phone number validation"
[29]: https://numverify.com/ "Numverify — Global phone number validation"
[30]: https://restcountries.com/ "REST Countries — Country data API"
[31]: https://earthquake.usgs.gov/fdsnws/event/1/ "USGS Earthquake Hazards Program API"
[32]: https://www.iqair.com/air-pollution-data-api "IQAir — Air quality data API"
[33]: https://openweathermap.org/api "OpenWeatherMap — Global weather data API"
[34]: https://calendarific.com/ "Calendarific — Public holidays API"
[35]: https://libretranslate.com/ "LibreTranslate — Open-source translation API"
