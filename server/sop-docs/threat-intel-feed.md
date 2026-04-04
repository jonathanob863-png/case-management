# Threat Intelligence Feed — Standard Operating Procedure
**Version:** 1.0  
**Owner:** Security Operations  
**Last Reviewed:** Q2 2026  
**Classification:** Internal Use Only

---

### 1. Purpose
The Threat Intelligence Feed module aggregates and analyses threat intelligence from multiple sources, including regulatory bodies, cybersecurity organisations, and financial crime frameworks. It provides real-time alerts on emerging threats, maps them to regulatory frameworks (FLAME, MITRE ATT&CK, NIST CSF, PCI DSS, SOX, GDPR, ISO 27001), and enables AI-powered threat analysis. The module integrates patterns from the FLAME Fraud Framework and Onyx RAG research methodology to deliver actionable intelligence for security operations teams.

---

### 2. Scope
This SOP applies to all personnel responsible for monitoring threat intelligence, including Security Analysts, Threat Intelligence Analysts, and Compliance Officers.

---

### 3. Roles and Responsibilities
| Role | Responsibility |
| --- | --- |
| **Security Analyst** | - Monitor the threat intelligence dashboard for new alerts.<br>- Triage alerts and update status (acknowledged, investigating, mitigated, dismissed).<br>- Document actions taken in response to alerts. |
| **Threat Intelligence Analyst** | - Analyse emerging threats using AI-powered analysis tools.<br>- Map threats to regulatory frameworks and detection rules.<br>- Produce threat intelligence briefings for management. |
| **Compliance Officer** | - Review framework cross-mappings for regulatory impact.<br>- Ensure threat responses align with compliance requirements.<br>- Update risk registers based on new threat intelligence. |
| **Admin** | - Configure and manage intelligence feeds.<br>- Enable/disable feeds based on organisational needs.<br>- Run AI threat analysis on incoming alerts. |

---

### 4. Working Instructions

#### 4.1 Accessing the Module
1. Log in to the TriveraCore platform.
2. Navigate to the main dashboard.
3. Click on **Threat Intel Feed** in the left-hand navigation menu under the Investigations workspace (URL: `/threat-intel`).

#### 4.2 Dashboard Overview
The dashboard displays key metrics:
- **Total Alerts**: Total number of threat intelligence alerts received.
- **New Alerts**: Alerts requiring triage.
- **Active Feeds**: Number of enabled intelligence feeds.
- **Frameworks**: Number of regulatory frameworks being tracked.

#### 4.3 Managing Intelligence Feeds
1. Navigate to the **Feeds** tab.
2. The system includes pre-configured feeds from:
   - **FinCEN** (Financial Crimes Enforcement Network) — AML advisories and enforcement actions
   - **CISA** (Cybersecurity and Infrastructure Security Agency) — Cyber threat alerts and advisories
   - **FCA** (Financial Conduct Authority) — UK regulatory updates and enforcement
   - **OFAC** (Office of Foreign Assets Control) — Sanctions updates and designations
   - **FLAME Framework** — Fraud threat taxonomy and detection intelligence
   - **NIST NVD** (National Vulnerability Database) — Software vulnerability disclosures
3. Each feed shows:
   - Feed name and source URL
   - Category (regulatory, cyber, financial_crime, sanctions, fraud, vulnerability)
   - Current status (active/paused)
   - Last poll timestamp and article count
4. Use the **Enable/Disable** toggle to activate or pause a feed.

#### 4.4 Alert Triage
1. Navigate to the **Alerts** tab.
2. Filter alerts by severity (critical, high, medium, low) or status (new, acknowledged, investigating, mitigated, dismissed).
3. Click on an alert to view details:
   - Title and summary
   - Source feed and publication date
   - Severity level
   - Source URL for the original article
4. Update the alert status:
   - **Acknowledged**: Alert has been reviewed.
   - **Investigating**: Active investigation is underway.
   - **Mitigated**: Appropriate countermeasures have been implemented.
   - **Dismissed**: Alert is not relevant to the organisation.

#### 4.5 AI Threat Analysis
1. Click the **AI Analysis** button on any alert.
2. The AI will analyse the threat and provide:
   - **Impact Assessment**: How the threat affects a financial services/investigations firm.
   - **Affected Frameworks**: Which regulatory frameworks and specific controls are impacted.
   - **Recommendations**: Immediate, short-term, and long-term actions.
   - **Cross-Mapping**: Related threats and detection rules.
   - **Risk Rating**: 1-10 scale with justification.
3. Use the analysis to inform response decisions and update detection rules.

#### 4.6 Framework Cross-Mapping
1. Navigate to the **Frameworks** tab.
2. View all tracked regulatory and security frameworks:
   - FLAME Fraud Threat Taxonomy
   - MITRE ATT&CK
   - NIST Cybersecurity Framework
   - PCI DSS
   - SOX (Sarbanes-Oxley)
   - GDPR
   - ISO 27001
3. Each framework shows:
   - Description and version
   - Key control areas
   - Number of mapped detection rules
4. Use framework mappings to demonstrate regulatory compliance during audits.

---

### 5. Feed Categories
| Category | Description | Example Sources |
| --- | --- | --- |
| **Regulatory** | Government and regulatory body updates | FinCEN, FCA, SEC, APRA |
| **Cyber** | Cybersecurity threat intelligence | CISA, US-CERT, NCSC |
| **Financial Crime** | Financial crime trends and advisories | FATF, Europol, NCA |
| **Sanctions** | Sanctions list updates and designations | OFAC, EU Sanctions, UN Security Council |
| **Fraud** | Fraud detection intelligence | FLAME Framework, ACFE |
| **Vulnerability** | Software and infrastructure vulnerabilities | NIST NVD, CVE, vendor advisories |

---

### 6. RSS Feed Polling
The system automatically polls RSS feeds on a configurable schedule:
- **Default interval**: Every 30 minutes for active feeds.
- **Initial poll**: Processes up to 110 articles on first run.
- **Deduplication**: Articles are deduplicated by title and source URL.
- **Severity classification**: Articles are automatically classified by severity based on content analysis.

---

### 7. Security and Compliance
- All write operations (update alert status, toggle feeds, run AI analysis) require **Admin** role access.
- Read-only access is available to all authenticated users.
- External feed URLs are opened in new tabs with `noopener noreferrer` for security.
- AI-generated analysis must be reviewed by a qualified analyst before acting on recommendations.
- All SQL queries use parameterised inputs to prevent injection attacks.
- Feed polling logs are maintained for audit purposes.

---

### 8. Troubleshooting
| Issue | Resolution |
| --- | --- |
| No alerts appearing | Check that at least one feed is enabled and active. Verify the feed URL is accessible. |
| Feed showing 0 articles | The feed may not have been polled yet. Wait for the next polling cycle or restart the server. |
| AI analysis returns error | Ensure the alert has a title and summary. The AI service may be temporarily unavailable — try again. |
| Framework mappings not loading | Refresh the page. Frameworks are seeded on server startup. |
| RSS feed URL not working | Verify the URL is a valid RSS/Atom feed. Some sources may require authentication or have rate limits. |
