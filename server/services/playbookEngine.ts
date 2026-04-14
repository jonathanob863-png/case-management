/**
 * Investigation Playbook Engine
 * 
 * Provides 9 methodology templates adapted from antigravity-awesome-skills,
 * LLM-guided step execution, and auto-enrichment via existing publicApis.
 */

import type { PlaybookStep } from "../../drizzle/schema";

// ── Template Definitions ─────────────────────────────────────────────

export interface PlaybookTemplateDefinition {
  name: string;
  category: string;
  description: string;
  icon: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  estimatedMinutes: number;
  steps: PlaybookStep[];
  apiSources: string[];
  tags: string[];
}

export const PLAYBOOK_TEMPLATES: PlaybookTemplateDefinition[] = [
  // ── 1. STRIDE Threat Modeling ────────────────────────────────────
  {
    name: "STRIDE Threat Model Assessment",
    category: "threat-intel",
    description: "Systematic threat modeling using Microsoft's STRIDE framework. Identifies Spoofing, Tampering, Repudiation, Information Disclosure, Denial of Service, and Elevation of Privilege threats against a target system or organisation.",
    icon: "ShieldAlert",
    difficulty: "advanced",
    estimatedMinutes: 120,
    steps: [
      {
        name: "Define Scope & Assets",
        description: "Identify the target system, its boundaries, data flows, trust boundaries, and critical assets that need protection.",
        objectives: [
          "Document the target system architecture",
          "Identify all data flows and trust boundaries",
          "List critical assets and their sensitivity levels",
          "Define the threat model scope and assumptions",
        ],
        tools: ["Architecture diagrams", "Data flow diagrams", "Asset inventory"],
        apiCalls: ["searchOpenCorporates", "getCompanyLogo"],
        checklistItems: [
          "System architecture documented",
          "All entry/exit points identified",
          "Trust boundaries mapped",
          "Data classification completed",
        ],
        outputFormat: "System scope document with architecture diagram description and asset inventory table",
      },
      {
        name: "Spoofing Analysis",
        description: "Analyse identity spoofing threats — can an attacker pretend to be another user, system, or component?",
        objectives: [
          "Identify all authentication mechanisms",
          "Check for credential theft vectors",
          "Assess session management security",
          "Review API authentication methods",
        ],
        tools: ["Authentication audit", "Session analysis", "Certificate validation"],
        apiCalls: ["checkBreaches", "lookupSecurityTrails"],
        checklistItems: [
          "Multi-factor authentication assessed",
          "Session fixation/hijacking risks reviewed",
          "Certificate pinning evaluated",
          "API key rotation policy checked",
        ],
        outputFormat: "Spoofing threat matrix with risk ratings and recommended mitigations",
      },
      {
        name: "Tampering Analysis",
        description: "Assess data tampering threats — can an attacker modify data in transit or at rest without detection?",
        objectives: [
          "Review data integrity controls",
          "Check for input validation gaps",
          "Assess message authentication",
          "Evaluate database access controls",
        ],
        tools: ["Input validation testing", "Integrity check review", "Access control audit"],
        apiCalls: ["lookupPhishStats", "lookupPulsedive"],
        checklistItems: [
          "Input validation on all entry points",
          "Data integrity checksums in place",
          "Database access controls reviewed",
          "Code signing verified",
        ],
        outputFormat: "Tampering threat assessment with vulnerability details and remediation steps",
      },
      {
        name: "Repudiation Analysis",
        description: "Evaluate repudiation threats — can a user deny performing an action without the system being able to prove otherwise?",
        objectives: [
          "Review audit logging completeness",
          "Check log integrity protection",
          "Assess non-repudiation mechanisms",
          "Evaluate digital signature usage",
        ],
        tools: ["Log analysis", "Audit trail review", "Digital signature verification"],
        apiCalls: [],
        checklistItems: [
          "All critical actions logged",
          "Logs tamper-protected",
          "Timestamps from trusted source",
          "User actions attributable",
        ],
        outputFormat: "Repudiation risk assessment with logging gap analysis",
      },
      {
        name: "Information Disclosure Analysis",
        description: "Identify information leakage threats — can sensitive data be exposed to unauthorised parties?",
        objectives: [
          "Check for data exposure in error messages",
          "Review encryption at rest and in transit",
          "Assess access control granularity",
          "Check for information leakage in metadata",
        ],
        tools: ["Data exposure scanning", "Encryption audit", "Metadata analysis"],
        apiCalls: ["checkBreaches", "searchIntelligenceX", "lookupCensys"],
        checklistItems: [
          "Error messages sanitised",
          "TLS/SSL properly configured",
          "PII encryption verified",
          "Debug endpoints disabled in production",
        ],
        outputFormat: "Information disclosure threat matrix with exposure severity ratings",
      },
      {
        name: "Denial of Service Analysis",
        description: "Assess DoS/DDoS threats — can an attacker make the system unavailable to legitimate users?",
        objectives: [
          "Identify resource exhaustion vectors",
          "Check rate limiting implementation",
          "Assess failover and redundancy",
          "Review DDoS mitigation measures",
        ],
        tools: ["Load testing results", "Rate limit audit", "Infrastructure review"],
        apiCalls: ["getWeather", "getRecentEarthquakes"],
        checklistItems: [
          "Rate limiting on all public endpoints",
          "Resource quotas configured",
          "Failover mechanisms tested",
          "CDN/WAF protection in place",
        ],
        outputFormat: "DoS threat assessment with attack surface map and mitigation recommendations",
      },
      {
        name: "Elevation of Privilege Analysis",
        description: "Evaluate privilege escalation threats — can an attacker gain higher access than authorised?",
        objectives: [
          "Review role-based access controls",
          "Check for privilege escalation paths",
          "Assess least privilege implementation",
          "Review administrative access controls",
        ],
        tools: ["RBAC audit", "Privilege mapping", "Admin access review"],
        apiCalls: [],
        checklistItems: [
          "Least privilege principle enforced",
          "Role hierarchy properly configured",
          "Admin accounts properly secured",
          "Privilege escalation paths eliminated",
        ],
        outputFormat: "Privilege escalation risk report with access control recommendations",
      },
      {
        name: "Risk Prioritisation & Report",
        description: "Consolidate all STRIDE findings, prioritise risks by likelihood and impact, and generate the final threat model report.",
        objectives: [
          "Score all identified threats (likelihood × impact)",
          "Prioritise remediation actions",
          "Create executive summary",
          "Generate actionable remediation roadmap",
        ],
        tools: ["Risk scoring matrix", "Report generator"],
        apiCalls: [],
        checklistItems: [
          "All threats scored and ranked",
          "Top 10 risks identified",
          "Remediation timeline proposed",
          "Report reviewed and finalised",
        ],
        outputFormat: "Complete STRIDE threat model report with executive summary, risk matrix, and remediation roadmap",
      },
    ],
    apiSources: ["searchOpenCorporates", "getCompanyLogo", "checkBreaches", "lookupSecurityTrails", "lookupPhishStats", "lookupPulsedive", "searchIntelligenceX", "lookupCensys", "getWeather", "getRecentEarthquakes"],
    tags: ["threat-modeling", "STRIDE", "security-assessment", "risk-analysis"],
  },

  // ── 2. Penetration Test Lifecycle ────────────────────────────────
  {
    name: "Penetration Test Lifecycle",
    category: "security-testing",
    description: "10-phase ethical hacking methodology covering reconnaissance through reporting. Adapted from PTES and OWASP standards for structured security testing engagements.",
    icon: "Bug",
    difficulty: "advanced",
    estimatedMinutes: 180,
    steps: [
      {
        name: "Pre-Engagement & Scoping",
        description: "Define rules of engagement, scope boundaries, legal authorisation, and communication channels.",
        objectives: ["Document scope and exclusions", "Obtain written authorisation", "Define escalation procedures", "Set testing windows"],
        tools: ["Scope document template", "Legal authorisation form"],
        apiCalls: ["searchOpenCorporates"],
        checklistItems: ["Written authorisation obtained", "Scope clearly defined", "Emergency contacts listed", "Testing windows agreed"],
        outputFormat: "Pre-engagement document with scope, rules, and authorisation",
      },
      {
        name: "Passive Reconnaissance",
        description: "Gather intelligence without directly interacting with the target. Use OSINT sources to map the attack surface.",
        objectives: ["Enumerate domains and subdomains", "Identify email addresses and personnel", "Map technology stack", "Find exposed credentials"],
        tools: ["DNS enumeration", "WHOIS lookup", "Google dorking", "Social media OSINT"],
        apiCalls: ["lookupSecurityTrails", "checkBreaches", "searchIntelligenceX", "lookupEmailRep", "checkDisposableEmail"],
        checklistItems: ["Domain enumeration complete", "Email addresses harvested", "Technology fingerprinting done", "Credential exposure checked"],
        outputFormat: "Passive recon report with discovered assets, emails, and technology inventory",
      },
      {
        name: "Active Reconnaissance",
        description: "Directly probe the target to discover live hosts, open ports, running services, and potential vulnerabilities.",
        objectives: ["Port scan all in-scope targets", "Identify running services and versions", "Map network topology", "Discover web application endpoints"],
        tools: ["Port scanning", "Service enumeration", "Web crawling", "SSL/TLS analysis"],
        apiCalls: ["lookupCensys", "lookupPulsedive", "geolocateIp"],
        checklistItems: ["All live hosts identified", "Open ports documented", "Service versions recorded", "Web endpoints mapped"],
        outputFormat: "Active recon results with host/port/service inventory and network map",
      },
      {
        name: "Vulnerability Analysis",
        description: "Analyse discovered services for known vulnerabilities, misconfigurations, and security weaknesses.",
        objectives: ["Run vulnerability scans", "Check for known CVEs", "Assess configuration security", "Identify default credentials"],
        tools: ["Vulnerability scanner", "CVE database", "Configuration auditor"],
        apiCalls: ["lookupPhishStats", "lookupPulsedive"],
        checklistItems: ["Vulnerability scan completed", "Critical CVEs identified", "Misconfigurations documented", "Default credentials tested"],
        outputFormat: "Vulnerability assessment report with CVE list, severity ratings, and affected systems",
      },
      {
        name: "Exploitation",
        description: "Attempt to exploit identified vulnerabilities to demonstrate real-world impact and gain access.",
        objectives: ["Exploit confirmed vulnerabilities", "Document exploitation steps", "Capture proof of concept", "Assess blast radius"],
        tools: ["Exploitation frameworks", "Custom scripts", "Proof of concept tools"],
        apiCalls: [],
        checklistItems: ["Exploitation attempts documented", "Proof of concept captured", "Impact assessed", "No out-of-scope actions taken"],
        outputFormat: "Exploitation log with step-by-step reproduction, screenshots, and impact assessment",
      },
      {
        name: "Post-Exploitation & Pivoting",
        description: "After gaining access, assess what an attacker could achieve — lateral movement, data access, persistence.",
        objectives: ["Assess lateral movement potential", "Check data access scope", "Test persistence mechanisms", "Evaluate detection capability"],
        tools: ["Privilege escalation tools", "Lateral movement techniques", "Data exfiltration testing"],
        apiCalls: [],
        checklistItems: ["Lateral movement tested", "Sensitive data access documented", "Persistence mechanisms evaluated", "Detection gaps identified"],
        outputFormat: "Post-exploitation findings with lateral movement map and data access assessment",
      },
      {
        name: "Reporting & Remediation",
        description: "Compile all findings into a structured report with executive summary, technical details, and remediation roadmap.",
        objectives: ["Write executive summary", "Document all findings with evidence", "Provide remediation recommendations", "Prioritise by risk severity"],
        tools: ["Report template", "Risk scoring matrix"],
        apiCalls: [],
        checklistItems: ["Executive summary written", "All findings documented", "Evidence attached", "Remediation roadmap created"],
        outputFormat: "Complete penetration test report with executive summary, findings, evidence, and remediation plan",
      },
    ],
    apiSources: ["searchOpenCorporates", "lookupSecurityTrails", "checkBreaches", "searchIntelligenceX", "lookupEmailRep", "checkDisposableEmail", "lookupCensys", "lookupPulsedive", "geolocateIp", "lookupPhishStats"],
    tags: ["pentest", "ethical-hacking", "PTES", "security-testing"],
  },

  // ── 3. OSINT Reconnaissance ──────────────────────────────────────
  {
    name: "OSINT Reconnaissance Playbook",
    category: "osint",
    description: "Systematic open-source intelligence gathering methodology for investigating persons, organisations, or infrastructure. Covers passive collection, correlation, and analysis.",
    icon: "Search",
    difficulty: "intermediate",
    estimatedMinutes: 90,
    steps: [
      {
        name: "Target Profiling",
        description: "Define the investigation target and establish initial intelligence requirements.",
        objectives: ["Define target identifiers (name, email, domain, IP, etc.)", "Set intelligence requirements", "Establish collection priorities", "Document known information"],
        tools: ["Target profile template", "Intelligence requirements matrix"],
        apiCalls: ["searchOpenCorporates", "getCompanyLogo", "getCountryData"],
        checklistItems: ["Target identifiers documented", "Intelligence gaps identified", "Collection plan created", "Legal/ethical boundaries noted"],
        outputFormat: "Target profile document with known identifiers and intelligence requirements",
      },
      {
        name: "Domain & Infrastructure OSINT",
        description: "Enumerate the target's digital infrastructure — domains, subdomains, DNS records, hosting, certificates.",
        objectives: ["Map all associated domains", "Enumerate DNS records and history", "Identify hosting providers", "Check SSL certificates"],
        tools: ["DNS enumeration", "WHOIS history", "Certificate transparency logs"],
        apiCalls: ["lookupSecurityTrails", "lookupCensys", "geolocateIp"],
        checklistItems: ["All domains enumerated", "DNS history reviewed", "Hosting infrastructure mapped", "Certificate details recorded"],
        outputFormat: "Infrastructure map with domain tree, DNS records, and hosting details",
      },
      {
        name: "Email & Identity OSINT",
        description: "Investigate email addresses, usernames, and online identities associated with the target.",
        objectives: ["Validate email addresses", "Check for data breaches", "Identify linked accounts", "Assess email reputation"],
        tools: ["Email validation", "Breach databases", "Username enumeration"],
        apiCalls: ["lookupEmailRep", "checkDisposableEmail", "checkBreaches", "searchIntelligenceX"],
        checklistItems: ["Email addresses validated", "Breach exposure checked", "Linked accounts identified", "Disposable email check done"],
        outputFormat: "Identity report with email validation results, breach exposure, and linked accounts",
      },
      {
        name: "Network & IP OSINT",
        description: "Investigate IP addresses, network ranges, and geolocation data associated with the target.",
        objectives: ["Geolocate IP addresses", "Check proxy/VPN/Tor usage", "Assess IP reputation", "Map network ranges"],
        tools: ["IP geolocation", "Proxy detection", "Threat intelligence feeds"],
        apiCalls: ["geolocateIp", "checkIpProxy", "lookupPulsedive"],
        checklistItems: ["IP addresses geolocated", "Proxy/VPN usage detected", "IP reputation assessed", "Network ranges mapped"],
        outputFormat: "Network intelligence report with geolocation, proxy status, and reputation scores",
      },
      {
        name: "Financial & Corporate OSINT",
        description: "Investigate corporate registrations, financial filings, and business relationships.",
        objectives: ["Search corporate registries", "Review financial filings", "Map business relationships", "Check sanctions lists"],
        tools: ["Corporate registry search", "Financial filings database", "Sanctions screening"],
        apiCalls: ["searchOpenCorporates", "getEdgarFilings", "searchEdgarCompanies", "searchInterpol", "searchFbi", "lookupBin"],
        checklistItems: ["Corporate registration verified", "Financial filings reviewed", "Business relationships mapped", "Sanctions check completed"],
        outputFormat: "Corporate intelligence report with registration details, filings, and sanctions status",
      },
      {
        name: "Correlation & Analysis",
        description: "Cross-reference all collected intelligence to identify patterns, connections, and actionable insights.",
        objectives: ["Correlate findings across sources", "Identify patterns and anomalies", "Assess confidence levels", "Generate intelligence product"],
        tools: ["Link analysis", "Timeline reconstruction", "Confidence scoring"],
        apiCalls: [],
        checklistItems: ["All sources cross-referenced", "Key connections identified", "Confidence levels assigned", "Intelligence gaps documented"],
        outputFormat: "OSINT analysis report with correlation matrix, key findings, and confidence assessments",
      },
    ],
    apiSources: ["searchOpenCorporates", "getCompanyLogo", "getCountryData", "lookupSecurityTrails", "lookupCensys", "geolocateIp", "lookupEmailRep", "checkDisposableEmail", "checkBreaches", "searchIntelligenceX", "checkIpProxy", "lookupPulsedive", "getEdgarFilings", "searchEdgarCompanies", "searchInterpol", "searchFbi", "lookupBin"],
    tags: ["OSINT", "reconnaissance", "intelligence-gathering", "investigation"],
  },

  // ── 4. OWASP Web Security Testing ────────────────────────────────
  {
    name: "OWASP Web Application Security Test",
    category: "security-testing",
    description: "Structured web application security testing based on OWASP Testing Guide v4.2 and OWASP Top 10 2025. Covers authentication, authorisation, injection, and business logic testing.",
    icon: "Globe",
    difficulty: "advanced",
    estimatedMinutes: 150,
    steps: [
      {
        name: "Information Gathering",
        description: "Fingerprint the web application — identify technologies, frameworks, server configuration, and entry points.",
        objectives: ["Identify web server and framework", "Map application endpoints", "Discover hidden content", "Review client-side code"],
        tools: ["Web fingerprinting", "Directory brute-forcing", "JavaScript analysis"],
        apiCalls: ["lookupSecurityTrails", "lookupCensys", "getCompanyLogo"],
        checklistItems: ["Server technology identified", "All endpoints mapped", "Hidden directories checked", "Client-side code reviewed"],
        outputFormat: "Application fingerprint report with technology stack, endpoints, and entry points",
      },
      {
        name: "Authentication Testing",
        description: "Test authentication mechanisms for weaknesses — brute force, credential stuffing, session management, MFA bypass.",
        objectives: ["Test password policies", "Check for credential stuffing vectors", "Assess session management", "Test MFA implementation"],
        tools: ["Authentication testing tools", "Session analysis", "MFA bypass techniques"],
        apiCalls: ["checkBreaches", "lookupEmailRep"],
        checklistItems: ["Password policy tested", "Account lockout verified", "Session tokens analysed", "MFA bypass attempted"],
        outputFormat: "Authentication test results with findings and severity ratings",
      },
      {
        name: "Authorisation Testing",
        description: "Test access controls — IDOR, privilege escalation, forced browsing, and role-based access bypass.",
        objectives: ["Test for IDOR vulnerabilities", "Check horizontal privilege escalation", "Test vertical privilege escalation", "Verify forced browsing protection"],
        tools: ["Authorisation testing", "IDOR detection", "Role manipulation"],
        apiCalls: [],
        checklistItems: ["IDOR tests completed", "Horizontal escalation tested", "Vertical escalation tested", "Forced browsing checked"],
        outputFormat: "Authorisation test report with access control findings",
      },
      {
        name: "Injection Testing",
        description: "Test for injection vulnerabilities — SQL injection, XSS, command injection, LDAP injection, template injection.",
        objectives: ["Test all input fields for SQL injection", "Check for reflected and stored XSS", "Test for command injection", "Check for template injection"],
        tools: ["SQL injection tools", "XSS scanners", "Fuzzing tools"],
        apiCalls: ["lookupPhishStats"],
        checklistItems: ["SQL injection tested on all inputs", "XSS tested (reflected, stored, DOM)", "Command injection tested", "Template injection tested"],
        outputFormat: "Injection test results with proof of concept for each finding",
      },
      {
        name: "Business Logic & API Testing",
        description: "Test business logic flaws, API security, and data validation — race conditions, parameter tampering, API abuse.",
        objectives: ["Test business logic workflows", "Check for race conditions", "Test API rate limiting", "Verify data validation"],
        tools: ["API testing tools", "Race condition testing", "Parameter tampering"],
        apiCalls: [],
        checklistItems: ["Business logic flows tested", "Race conditions checked", "API rate limiting verified", "Data validation complete"],
        outputFormat: "Business logic and API security test report",
      },
      {
        name: "Findings Report & Remediation",
        description: "Compile all findings with CVSS scores, proof of concept, and prioritised remediation recommendations.",
        objectives: ["Score all findings with CVSS", "Provide proof of concept for each", "Write remediation guidance", "Create executive summary"],
        tools: ["CVSS calculator", "Report template"],
        apiCalls: [],
        checklistItems: ["All findings CVSS scored", "PoC documented for each", "Remediation steps provided", "Executive summary written"],
        outputFormat: "Complete OWASP security test report with CVSS scores, PoC, and remediation roadmap",
      },
    ],
    apiSources: ["lookupSecurityTrails", "lookupCensys", "getCompanyLogo", "checkBreaches", "lookupEmailRep", "lookupPhishStats"],
    tags: ["OWASP", "web-security", "application-testing", "Top-10"],
  },

  // ── 5. Compliance Audit (Multi-Framework) ────────────────────────
  {
    name: "Compliance Audit Playbook",
    category: "compliance",
    description: "Multi-framework compliance audit covering GDPR, HIPAA, SOC 2, PCI-DSS, and ISO 27001. Generates audit checklists, evidence requirements, and gap analysis for each framework.",
    icon: "ClipboardCheck",
    difficulty: "intermediate",
    estimatedMinutes: 120,
    steps: [
      {
        name: "Framework Selection & Scoping",
        description: "Select applicable compliance frameworks and define the audit scope based on the organisation's industry, geography, and data types.",
        objectives: ["Identify applicable frameworks", "Define audit scope", "Map data flows to compliance requirements", "Identify key stakeholders"],
        tools: ["Framework selection matrix", "Scope definition template"],
        apiCalls: ["getCountryData", "searchOpenCorporates"],
        checklistItems: ["Applicable frameworks identified", "Audit scope documented", "Data flows mapped", "Stakeholders identified"],
        outputFormat: "Audit scope document with framework applicability matrix",
      },
      {
        name: "GDPR Assessment",
        description: "Assess compliance with EU General Data Protection Regulation — data processing, consent, rights, transfers, and breach notification.",
        objectives: ["Review data processing activities", "Assess consent mechanisms", "Check data subject rights implementation", "Review cross-border transfer safeguards"],
        tools: ["GDPR checklist", "Data processing inventory", "DPIA template"],
        apiCalls: ["getCountryData"],
        checklistItems: ["Processing activities documented (Art. 30)", "Lawful basis established for each", "Consent mechanisms reviewed", "Data subject rights implemented", "Cross-border transfers assessed", "Breach notification process in place"],
        outputFormat: "GDPR compliance assessment with gap analysis and remediation priorities",
      },
      {
        name: "SOC 2 / ISO 27001 Controls Assessment",
        description: "Evaluate security controls against SOC 2 Trust Service Criteria and ISO 27001 Annex A controls.",
        objectives: ["Map existing controls to SOC 2 criteria", "Assess ISO 27001 Annex A controls", "Identify control gaps", "Review evidence documentation"],
        tools: ["Control mapping spreadsheet", "Evidence collection template"],
        apiCalls: [],
        checklistItems: ["Security controls mapped to SOC 2", "ISO 27001 Annex A assessed", "Control gaps identified", "Evidence documentation reviewed"],
        outputFormat: "Controls assessment report with SOC 2/ISO 27001 mapping and gap analysis",
      },
      {
        name: "PCI-DSS / HIPAA Assessment",
        description: "Assess compliance with payment card and healthcare data protection requirements where applicable.",
        objectives: ["Review cardholder data environment (PCI-DSS)", "Assess PHI safeguards (HIPAA)", "Check encryption and access controls", "Review incident response procedures"],
        tools: ["PCI-DSS SAQ", "HIPAA checklist", "Encryption audit"],
        apiCalls: ["lookupBin"],
        checklistItems: ["Cardholder data environment scoped", "PHI safeguards assessed", "Encryption verified", "Access controls reviewed", "Incident response tested"],
        outputFormat: "PCI-DSS/HIPAA compliance assessment with findings and remediation steps",
      },
      {
        name: "Gap Analysis & Remediation Plan",
        description: "Consolidate all framework assessments into a unified gap analysis with prioritised remediation roadmap.",
        objectives: ["Consolidate findings across frameworks", "Prioritise gaps by risk and effort", "Create remediation timeline", "Assign ownership for each action"],
        tools: ["Gap analysis template", "Remediation tracker"],
        apiCalls: [],
        checklistItems: ["All gaps consolidated", "Priorities assigned", "Timeline created", "Ownership assigned", "Budget estimated"],
        outputFormat: "Unified compliance gap analysis with remediation roadmap, timeline, and ownership matrix",
      },
    ],
    apiSources: ["getCountryData", "searchOpenCorporates", "lookupBin"],
    tags: ["compliance", "GDPR", "SOC2", "ISO27001", "PCI-DSS", "HIPAA", "audit"],
  },

  // ── 6. Supply Chain Risk Assessment ──────────────────────────────
  {
    name: "Supply Chain Risk Assessment",
    category: "risk-assessment",
    description: "Vendor and supply chain risk assessment methodology covering third-party due diligence, dependency analysis, and concentration risk evaluation.",
    icon: "Link",
    difficulty: "intermediate",
    estimatedMinutes: 90,
    steps: [
      {
        name: "Vendor Identification & Categorisation",
        description: "Identify all third-party vendors, categorise by criticality, and map dependencies.",
        objectives: ["List all third-party vendors", "Categorise by criticality tier", "Map service dependencies", "Identify single points of failure"],
        tools: ["Vendor inventory template", "Criticality matrix"],
        apiCalls: ["searchOpenCorporates", "getCompanyLogo", "getCountryData"],
        checklistItems: ["All vendors listed", "Criticality tiers assigned", "Dependencies mapped", "SPOFs identified"],
        outputFormat: "Vendor inventory with criticality tiers and dependency map",
      },
      {
        name: "Financial & Reputational Due Diligence",
        description: "Assess vendor financial stability, reputation, and regulatory standing.",
        objectives: ["Check corporate registrations", "Review financial filings", "Screen against sanctions lists", "Search for adverse media"],
        tools: ["Corporate registry search", "Financial analysis", "Sanctions screening", "Media monitoring"],
        apiCalls: ["searchOpenCorporates", "getEdgarFilings", "searchInterpol", "searchFbi", "searchGNews", "searchGuardian"],
        checklistItems: ["Corporate registration verified", "Financial health assessed", "Sanctions screening completed", "Adverse media search done"],
        outputFormat: "Vendor due diligence report with financial, regulatory, and reputational findings",
      },
      {
        name: "Security & Compliance Assessment",
        description: "Evaluate vendor security posture, certifications, and compliance with relevant frameworks.",
        objectives: ["Review security certifications", "Assess data handling practices", "Check breach history", "Evaluate incident response capability"],
        tools: ["Security questionnaire", "Certification verification", "Breach database"],
        apiCalls: ["checkBreaches", "lookupSecurityTrails", "lookupCensys"],
        checklistItems: ["Security certifications verified", "Data handling reviewed", "Breach history checked", "IR capability assessed"],
        outputFormat: "Vendor security assessment with certification status and risk findings",
      },
      {
        name: "Concentration & Geopolitical Risk",
        description: "Assess concentration risk and geopolitical factors affecting the supply chain.",
        objectives: ["Identify geographic concentration", "Assess country risk factors", "Evaluate geopolitical stability", "Check for regulatory changes"],
        tools: ["Geographic mapping", "Country risk database", "Regulatory tracker"],
        apiCalls: ["getCountryData", "getWeather", "getRecentEarthquakes", "getAirQuality", "getFedTreasuryDebt"],
        checklistItems: ["Geographic concentration mapped", "Country risks assessed", "Geopolitical factors evaluated", "Regulatory landscape reviewed"],
        outputFormat: "Concentration risk report with geographic analysis and geopolitical risk factors",
      },
      {
        name: "Risk Register & Mitigation Plan",
        description: "Compile all findings into a supply chain risk register with mitigation strategies and monitoring plan.",
        objectives: ["Create risk register", "Define mitigation strategies", "Establish monitoring cadence", "Set escalation triggers"],
        tools: ["Risk register template", "Mitigation planning"],
        apiCalls: [],
        checklistItems: ["Risk register populated", "Mitigations defined", "Monitoring plan created", "Escalation triggers set"],
        outputFormat: "Supply chain risk register with mitigation strategies and monitoring plan",
      },
    ],
    apiSources: ["searchOpenCorporates", "getCompanyLogo", "getCountryData", "getEdgarFilings", "searchInterpol", "searchFbi", "searchGNews", "searchGuardian", "checkBreaches", "lookupSecurityTrails", "lookupCensys", "getWeather", "getRecentEarthquakes", "getAirQuality", "getFedTreasuryDebt"],
    tags: ["supply-chain", "vendor-risk", "third-party", "due-diligence"],
  },

  // ── 7. Incident Response Playbook ────────────────────────────────
  {
    name: "Incident Response Playbook",
    category: "incident-response",
    description: "Structured incident response following NIST SP 800-61 phases: Preparation, Detection & Analysis, Containment, Eradication, Recovery, and Post-Incident Activity.",
    icon: "Siren",
    difficulty: "advanced",
    estimatedMinutes: 60,
    steps: [
      {
        name: "Detection & Triage",
        description: "Confirm the incident, assess initial severity, and activate the response team.",
        objectives: ["Verify the incident is real (not false positive)", "Classify incident type", "Assess initial severity and scope", "Activate IR team and comms channels"],
        tools: ["SIEM alerts", "Log analysis", "Incident classification matrix"],
        apiCalls: ["lookupPulsedive", "geolocateIp", "checkIpProxy"],
        checklistItems: ["Incident confirmed", "Type classified", "Severity assessed", "IR team activated", "Incident ticket created"],
        outputFormat: "Incident triage report with classification, severity, and initial scope assessment",
      },
      {
        name: "Containment",
        description: "Implement short-term and long-term containment measures to prevent further damage while preserving evidence.",
        objectives: ["Implement short-term containment", "Preserve forensic evidence", "Implement long-term containment", "Communicate status to stakeholders"],
        tools: ["Network isolation", "Account disabling", "Forensic imaging"],
        apiCalls: ["lookupSecurityTrails", "lookupCensys"],
        checklistItems: ["Short-term containment in place", "Evidence preserved", "Long-term containment implemented", "Stakeholders notified"],
        outputFormat: "Containment actions log with timeline and evidence preservation notes",
      },
      {
        name: "Eradication",
        description: "Remove the threat from the environment — malware removal, vulnerability patching, credential rotation.",
        objectives: ["Identify root cause", "Remove malware/backdoors", "Patch exploited vulnerabilities", "Rotate compromised credentials"],
        tools: ["Malware analysis", "Vulnerability patching", "Credential management"],
        apiCalls: ["lookupPhishStats", "searchIntelligenceX"],
        checklistItems: ["Root cause identified", "Malware removed", "Vulnerabilities patched", "Credentials rotated", "Systems hardened"],
        outputFormat: "Eradication report with root cause analysis and remediation actions taken",
      },
      {
        name: "Recovery & Validation",
        description: "Restore systems to normal operations and validate that the threat has been fully eliminated.",
        objectives: ["Restore from clean backups", "Validate system integrity", "Monitor for re-infection", "Gradually restore services"],
        tools: ["Backup restoration", "Integrity checking", "Enhanced monitoring"],
        apiCalls: [],
        checklistItems: ["Systems restored", "Integrity validated", "Enhanced monitoring active", "Services gradually restored", "No re-infection detected"],
        outputFormat: "Recovery log with restoration timeline, validation results, and monitoring status",
      },
      {
        name: "Post-Incident Review",
        description: "Conduct lessons-learned review, update procedures, and generate the final incident report.",
        objectives: ["Conduct lessons-learned meeting", "Document timeline of events", "Identify process improvements", "Update IR procedures"],
        tools: ["Lessons-learned template", "Timeline reconstruction", "Process improvement tracker"],
        apiCalls: [],
        checklistItems: ["Lessons-learned meeting held", "Complete timeline documented", "Improvements identified", "IR procedures updated", "Final report distributed"],
        outputFormat: "Post-incident report with timeline, lessons learned, and procedure updates",
      },
    ],
    apiSources: ["lookupPulsedive", "geolocateIp", "checkIpProxy", "lookupSecurityTrails", "lookupCensys", "lookupPhishStats", "searchIntelligenceX"],
    tags: ["incident-response", "NIST", "IR", "containment", "forensics"],
  },

  // ── 8. Cryptocurrency Investigation ──────────────────────────────
  {
    name: "Cryptocurrency Investigation Playbook",
    category: "financial-crime",
    description: "Structured methodology for tracing cryptocurrency transactions, identifying wallet owners, and building evidence chains for financial crime investigations.",
    icon: "Bitcoin",
    difficulty: "intermediate",
    estimatedMinutes: 90,
    steps: [
      {
        name: "Wallet & Transaction Identification",
        description: "Identify target wallet addresses, initial transactions, and blockchain networks involved.",
        objectives: ["Document known wallet addresses", "Identify blockchain networks", "Record initial transaction hashes", "Map known exchange interactions"],
        tools: ["Blockchain explorer", "Wallet clustering tools"],
        apiCalls: ["getBtcAddress", "getEthBalance", "getEthTransactions"],
        checklistItems: ["All known wallets documented", "Blockchain networks identified", "Initial transactions recorded", "Exchange interactions noted"],
        outputFormat: "Wallet identification report with addresses, networks, and initial transaction details",
      },
      {
        name: "Transaction Tracing",
        description: "Follow the money — trace transaction flows across wallets, identify mixing services, and map fund movements.",
        objectives: ["Trace transaction chains", "Identify intermediate wallets", "Detect mixing/tumbling services", "Map fund flow diagram"],
        tools: ["Transaction tracing", "Flow visualisation", "Mixing detection"],
        apiCalls: ["getBtcAddress", "getEthBalance", "getEthTransactions"],
        checklistItems: ["Transaction chains traced", "Intermediate wallets identified", "Mixing services detected", "Fund flow diagram created"],
        outputFormat: "Transaction tracing report with flow diagram and intermediate wallet analysis",
      },
      {
        name: "Entity Attribution",
        description: "Attempt to link wallet addresses to real-world entities using OSINT, exchange data, and blockchain analytics.",
        objectives: ["Cross-reference with known entity databases", "Check exchange KYC data requests", "Correlate with OSINT findings", "Assess attribution confidence"],
        tools: ["Entity databases", "OSINT correlation", "Exchange data requests"],
        apiCalls: ["searchOpenCorporates", "searchInterpol", "searchFbi", "checkBreaches", "searchIntelligenceX"],
        checklistItems: ["Known entity databases checked", "Exchange data requests filed", "OSINT correlation completed", "Attribution confidence assessed"],
        outputFormat: "Entity attribution report with confidence levels and supporting evidence",
      },
      {
        name: "Sanctions & Compliance Check",
        description: "Screen identified entities and wallets against sanctions lists, PEP databases, and adverse media.",
        objectives: ["Screen against OFAC/UN/EU sanctions", "Check PEP databases", "Search adverse media", "Verify BIN data for fiat off-ramps"],
        tools: ["Sanctions screening", "PEP database", "Media monitoring"],
        apiCalls: ["searchInterpol", "searchFbi", "searchGNews", "searchGuardian", "lookupBin"],
        checklistItems: ["Sanctions screening completed", "PEP check done", "Adverse media searched", "Fiat off-ramp BINs checked"],
        outputFormat: "Compliance screening report with sanctions, PEP, and adverse media results",
      },
      {
        name: "Evidence Package & Report",
        description: "Compile investigation findings into an evidence package suitable for law enforcement or regulatory submission.",
        objectives: ["Create evidence chain documentation", "Generate transaction timeline", "Write investigation narrative", "Package for submission"],
        tools: ["Evidence packaging", "Timeline generator", "Report template"],
        apiCalls: [],
        checklistItems: ["Evidence chain documented", "Transaction timeline created", "Investigation narrative written", "Package reviewed and finalised"],
        outputFormat: "Complete crypto investigation report with evidence package, timeline, and narrative",
      },
    ],
    apiSources: ["getBtcAddress", "getEthBalance", "getEthTransactions", "searchOpenCorporates", "searchInterpol", "searchFbi", "checkBreaches", "searchIntelligenceX", "searchGNews", "searchGuardian", "lookupBin"],
    tags: ["cryptocurrency", "blockchain", "financial-crime", "tracing", "AML"],
  },

  // ── 9. Shodan Infrastructure Reconnaissance ──────────────────────
  {
    name: "Infrastructure Reconnaissance Playbook",
    category: "threat-intel",
    description: "Systematic infrastructure reconnaissance methodology using Censys, SecurityTrails, and IP intelligence to map an organisation's external attack surface.",
    icon: "Server",
    difficulty: "intermediate",
    estimatedMinutes: 75,
    steps: [
      {
        name: "Domain & DNS Enumeration",
        description: "Map the target's domain portfolio, DNS records, and historical changes.",
        objectives: ["Enumerate all domains and subdomains", "Record DNS A, AAAA, MX, TXT records", "Check historical DNS changes", "Identify DNS misconfigurations"],
        tools: ["DNS enumeration", "WHOIS lookup", "Historical DNS"],
        apiCalls: ["lookupSecurityTrails", "getCountryData"],
        checklistItems: ["All domains enumerated", "DNS records documented", "Historical changes reviewed", "Misconfigurations noted"],
        outputFormat: "Domain enumeration report with DNS record inventory and historical changes",
      },
      {
        name: "Certificate & TLS Analysis",
        description: "Analyse SSL/TLS certificates, identify certificate transparency entries, and check for misconfigurations.",
        objectives: ["Search certificate transparency logs", "Identify all certificates", "Check for expired/weak certificates", "Assess TLS configuration"],
        tools: ["Certificate transparency search", "TLS scanner", "Certificate analysis"],
        apiCalls: ["lookupCensys"],
        checklistItems: ["CT logs searched", "All certificates identified", "Expiry/weakness checked", "TLS configuration assessed"],
        outputFormat: "Certificate analysis report with TLS configuration findings",
      },
      {
        name: "Host & Service Discovery",
        description: "Discover internet-facing hosts, open ports, and running services across the target's IP ranges.",
        objectives: ["Identify all internet-facing hosts", "Map open ports and services", "Fingerprint service versions", "Identify shadow IT"],
        tools: ["Host discovery", "Port scanning", "Service fingerprinting"],
        apiCalls: ["lookupCensys", "geolocateIp", "checkIpProxy"],
        checklistItems: ["All hosts discovered", "Open ports mapped", "Services fingerprinted", "Shadow IT identified"],
        outputFormat: "Host and service inventory with port/service details and shadow IT findings",
      },
      {
        name: "Vulnerability & Exposure Assessment",
        description: "Assess discovered services for known vulnerabilities, default configurations, and unnecessary exposure.",
        objectives: ["Check for known CVEs on discovered services", "Identify default configurations", "Assess unnecessary exposure", "Map attack surface"],
        tools: ["CVE database", "Configuration audit", "Attack surface mapping"],
        apiCalls: ["lookupPulsedive", "lookupPhishStats"],
        checklistItems: ["CVE checks completed", "Default configs identified", "Unnecessary exposure flagged", "Attack surface mapped"],
        outputFormat: "Vulnerability assessment with CVE findings, exposure analysis, and attack surface map",
      },
      {
        name: "Attack Surface Report",
        description: "Consolidate all findings into a comprehensive external attack surface report with risk ratings and recommendations.",
        objectives: ["Consolidate all findings", "Rate risks by severity", "Provide remediation recommendations", "Create attack surface visualisation"],
        tools: ["Risk rating matrix", "Report template", "Visualisation tools"],
        apiCalls: [],
        checklistItems: ["All findings consolidated", "Risks rated", "Recommendations provided", "Visualisation created"],
        outputFormat: "External attack surface report with risk ratings, visualisations, and remediation roadmap",
      },
    ],
    apiSources: ["lookupSecurityTrails", "getCountryData", "lookupCensys", "geolocateIp", "checkIpProxy", "lookupPulsedive", "lookupPhishStats"],
    tags: ["infrastructure", "attack-surface", "reconnaissance", "Censys", "SecurityTrails"],
  },
];

// ── LLM Guidance Generation ──────────────────────────────────────────

export function buildStepGuidancePrompt(
  templateName: string,
  step: PlaybookStep,
  stepIndex: number,
  totalSteps: number,
  targetSubject: string,
  previousFindings: Record<string, unknown>,
): string {
  const prevSummary = Object.keys(previousFindings).length > 0
    ? `\n\nPrevious step findings:\n${JSON.stringify(previousFindings, null, 2)}`
    : "";

  return `You are an expert security analyst guiding an investigation using the "${templateName}" playbook.

The analyst is on Step ${stepIndex + 1} of ${totalSteps}: "${step.name}"

Target/Subject: ${targetSubject}
${prevSummary}

Step Description: ${step.description}

Step Objectives:
${step.objectives.map((o, i) => `${i + 1}. ${o}`).join("\n")}

Suggested Tools/Techniques:
${step.tools.map((t) => `- ${t}`).join("\n")}

Checklist Items to Verify:
${step.checklistItems.map((c) => `- [ ] ${c}`).join("\n")}

Expected Output Format: ${step.outputFormat}

Please provide:
1. **Contextual Guidance** — specific, actionable advice for this step given the target subject and any previous findings
2. **Key Questions to Answer** — 3-5 critical questions the analyst should answer during this step
3. **Red Flags to Watch For** — potential indicators of concern specific to this investigation
4. **Recommended Next Actions** — prioritised list of what to do first in this step
5. **Evidence Documentation Tips** — how to properly document findings for this step

Keep your guidance practical, specific to the target, and actionable. Reference previous findings where relevant.`;
}

// ── API Enrichment Mapping ───────────────────────────────────────────

export function getEnrichmentInputForApi(
  apiCall: string,
  targetSubject: string,
  metadata: Record<string, unknown>,
): Record<string, unknown> | null {
  // Map API function names to their required inputs based on available target data
  const subject = targetSubject.trim();
  const domain = metadata.domain as string || "";
  const email = metadata.email as string || "";
  const ip = metadata.ip as string || "";
  const country = metadata.country as string || "";
  const btcAddress = metadata.btcAddress as string || "";
  const ethAddress = metadata.ethAddress as string || "";

  const mapping: Record<string, () => Record<string, unknown> | null> = {
    searchInterpol: () => ({ name: subject }),
    searchFbi: () => ({ query: subject }),
    getCountryData: () => country ? { name: country } : null,
    lookupPhishStats: () => domain ? { indicator: domain } : null,
    lookupBin: () => metadata.bin ? { bin: metadata.bin as string } : null,
    getEdgarFilings: () => ({ cik: subject }),
    searchEdgarCompanies: () => ({ company: subject }),
    getBtcAddress: () => btcAddress ? { address: btcAddress } : null,
    getEthBalance: () => ethAddress ? { address: ethAddress } : null,
    getEthTransactions: () => ethAddress ? { address: ethAddress } : null,
    lookupEmailRep: () => email ? { email } : null,
    checkDisposableEmail: () => email ? { email } : null,
    geolocateIp: () => ip ? { ip } : null,
    searchOpenCorporates: () => ({ query: subject }),
    checkBreaches: () => email ? { email } : null,
    getCompanyLogo: () => domain ? { domain } : null,
    lookupSecurityTrails: () => domain ? { domain } : null,
    lookupPulsedive: () => domain || ip ? { indicator: domain || ip } : null,
    searchIntelligenceX: () => ({ query: subject }),
    lookupCensys: () => domain || ip ? { query: domain || ip } : null,
    checkIpProxy: () => ip ? { ip } : null,
    searchGNews: () => ({ query: subject }),
    searchNewsData: () => ({ query: subject }),
    searchGuardian: () => ({ query: subject }),
    getWeather: () => metadata.lat && metadata.lon ? { lat: Number(metadata.lat), lon: Number(metadata.lon) } : null,
    getAirQuality: () => metadata.lat && metadata.lon ? { lat: Number(metadata.lat), lon: Number(metadata.lon) } : null,
    getRecentEarthquakes: () => ({}),
    getFedTreasuryDebt: () => ({}),
    validatePhone: () => metadata.phone ? { phone: metadata.phone as string } : null,
    validatePhoneNumverify: () => metadata.phone ? { phone: metadata.phone as string } : null,
    getPublicHolidays: () => country ? { country, year: new Date().getFullYear() } : null,
    translateText: () => null, // Not applicable for auto-enrichment
    getUkCrimes: () => metadata.lat && metadata.lon ? { lat: Number(metadata.lat), lng: Number(metadata.lon) } : null,
    getLinkPreview: () => metadata.url ? { url: metadata.url as string } : null,
  };

  const fn = mapping[apiCall];
  return fn ? fn() : null;
}
