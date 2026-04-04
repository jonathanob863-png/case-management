# OSINT Search Automation — Standard Operating Procedure
**Version:** 1.0  
**Owner:** Security Operations  
**Last Reviewed:** Q2 2026  
**Classification:** Internal Use Only

---

### 1. Purpose
The OSINT Search Automation module provides a structured framework for conducting open-source intelligence research on individuals, entities, domains, and digital identifiers. It integrates search methodologies from Seekr (person database and account discovery), Last30Days (multi-source search with quality scoring), and CAI (cybersecurity reconnaissance). The module enables investigators to create search profiles, use pre-built search templates, run AI-powered deep research, and maintain watchlists for ongoing monitoring.

---

### 2. Scope
This SOP applies to all personnel conducting OSINT research as part of investigations, due diligence, or monitoring activities, including Security Analysts, Investigators, and Compliance Officers.

---

### 3. Roles and Responsibilities
| Role | Responsibility |
| --- | --- |
| **Security Analyst** | - Create search profiles for investigation subjects.<br>- Execute search templates and document findings.<br>- Monitor watchlists for new activity. |
| **Investigator** | - Conduct in-depth OSINT research using AI-powered search.<br>- Validate and cross-reference findings from multiple sources.<br>- Document search results with proper chain-of-custody. |
| **Compliance Officer** | - Ensure OSINT activities comply with data protection regulations.<br>- Review search profiles for GDPR and privacy compliance.<br>- Approve watchlist monitoring configurations. |
| **Admin** | - Create and manage search profiles and watchlists.<br>- Configure search templates and categories.<br>- Run AI-powered OSINT research. |

---

### 4. Working Instructions

#### 4.1 Accessing the Module
1. Log in to the TriveraCore platform.
2. Navigate to the main dashboard.
3. Click on **OSINT Search** in the left-hand navigation menu under the Investigations workspace (URL: `/osint-search`).

#### 4.2 Dashboard Overview
The dashboard displays key metrics:
- **Total Profiles**: Number of search profiles created.
- **Active Searches**: Profiles currently under investigation.
- **Watchlists**: Number of active monitoring watchlists.
- **Templates**: Available pre-built search templates.

#### 4.3 Creating a Search Profile
1. Click the **New Search Profile** button.
2. Enter the subject details:
   - **Subject Name**: Full name or identifier of the subject.
   - **Subject Type**: Select from Individual, Entity, Domain, Crypto Wallet, Phone, Email, or Username.
   - **Notes**: Any known information about the subject.
3. Click **Create**. The system will generate a unique profile reference.

#### 4.4 Using Search Templates
The module includes 6 pre-built search templates:

| Template | Description | Search Categories |
| --- | --- | --- |
| **Person Investigation** | Comprehensive individual background search | Social media, public records, court records, property, employment, education |
| **Entity & Corporate** | Corporate and organisational research | Corporate registry, UBO search, financial filings, sanctions, adverse media, network mapping |
| **Domain & Cyber** | Digital infrastructure investigation | WHOIS lookup, DNS records, SSL certificates, subdomain enumeration, technology stack, IP geolocation |
| **Financial Investigation** | Financial trail and asset research | Bank records, property records, corporate holdings, crypto analysis, tax records, beneficial ownership |
| **Social Media Deep Dive** | Cross-platform social media analysis | Platform-specific searches, archived content, username correlation, geolocation analysis, network mapping |
| **Comprehensive Due Diligence** | Full-spectrum due diligence | All of the above combined into a single workflow |

To use a template:
1. Navigate to the **Templates** tab.
2. Select the appropriate template for your investigation type.
3. Each template lists specific search categories with descriptions.
4. Work through each category systematically, documenting findings.

#### 4.5 AI-Powered OSINT Research
1. Click the **AI Research** button.
2. Enter the subject details:
   - **Subject Name**: The name or identifier to research.
   - **Subject Type**: Select the appropriate type.
   - **Known Information**: Any existing intelligence about the subject.
   - **Search Depth**: Quick (surface-level), Standard (moderate depth), or Deep (comprehensive).
3. Click **Run AI Search**.
4. The AI will generate:
   - A structured search plan with recommended sources and queries.
   - Simulated findings based on publicly available information patterns.
   - Risk assessment with overall risk level and risk factors.
   - Recommended next steps for further investigation.
   - Quality score (0.0 to 1.0) indicating confidence in the findings.
5. **Important**: AI-generated findings are simulated based on patterns — they must be verified through actual OSINT research.

#### 4.6 Watchlist Monitoring
1. Navigate to the **Watchlists** tab.
2. Click **Create Watchlist** to set up ongoing monitoring.
3. Configure:
   - **Subject Name**: Who or what to monitor.
   - **Subject Type**: The type of subject.
   - **Sources**: Which sources to monitor (social media, news, public records, etc.).
   - **Frequency**: How often to check (daily, weekly, monthly).
   - **Alert Threshold**: Minimum relevance score to trigger an alert.
4. The system will automatically monitor the configured sources and generate alerts when new information is found.

---

### 5. Search Quality Scoring
The module uses a quality scoring system (inspired by Last30Days) to rate search results:
- **0.0 – 0.3**: Low relevance — likely not related to the subject.
- **0.3 – 0.6**: Moderate relevance — may be related, requires verification.
- **0.6 – 0.8**: High relevance — likely related to the subject.
- **0.8 – 1.0**: Very high relevance — strong match with high confidence.

---

### 6. Security and Compliance
- All write operations (create profiles, create watchlists, run AI search) require **Admin** role access.
- Read-only access is available to all authenticated users.
- All OSINT activities must comply with applicable data protection laws (GDPR, DPA).
- Search profiles containing personal data must have appropriate retention dates set.
- AI-generated findings must always be verified before being used in formal reports.
- All SQL queries use parameterised inputs to prevent injection attacks.
- Do not use OSINT techniques that violate terms of service of target platforms.

---

### 7. Troubleshooting
| Issue | Resolution |
| --- | --- |
| Search profile not appearing | Check the status filter. Reset filters to "All" to see all profiles. |
| AI research returns empty results | Ensure the subject name is provided. Try a different search depth. The AI service may be temporarily unavailable. |
| Watchlist not generating alerts | Verify the alert threshold is not set too high. Check that the watchlist status is "active". |
| Template searches not loading | Refresh the page. Templates are loaded from the database on page load. |
