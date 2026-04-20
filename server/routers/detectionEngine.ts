/**
 * Automated Detection Engine Router
 * Integrates fraud threat paths (inspired by FLAME framework), AML transaction
 * monitoring patterns (inspired by AML Alert Engine), and automated screening
 * rules into a unified detection engine.
 *
 * Sources:
 *  - FLAME Fraud (elchacal801/flame-fraud) — threat paths, detection rules, framework mappings
 *  - AML Alert Engine (padkinssmith/aml-alert-engine) — transaction monitoring patterns
 *  - Seekr (seekr-osint/seekr) — OSINT search patterns
 *  - CAI (aliasrobotics/cai) — security assessment patterns
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure, adminProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { logger } from "../logger";

// ─── DB Init ─────────────────────────────────────────────────────────────────
export async function ensureDetectionEngineTables() {
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS detection_rules (
      id INT AUTO_INCREMENT PRIMARY KEY,
      ruleId VARCHAR(32) NOT NULL UNIQUE,
      title VARCHAR(512) NOT NULL,
      category ENUM('aml','fraud','cyber','sanctions','insider','compliance') NOT NULL DEFAULT 'fraud',
      severity ENUM('low','medium','high','critical') NOT NULL DEFAULT 'medium',
      description TEXT,
      detectionLogic TEXT,
      dataSource VARCHAR(256),
      framework VARCHAR(256),
      frameworkRef VARCHAR(256),
      mitreTactic VARCHAR(256),
      mitreId VARCHAR(64),
      falsePositiveGuidance TEXT,
      responsePlaybook TEXT,
      enabled TINYINT(1) DEFAULT 1,
      tenantId INT NOT NULL DEFAULT 1,
      createdBy VARCHAR(256),
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL,
      INDEX idx_detection_rules_tenantId (tenantId)
    )
  `);

  await rawExecute(`
    CREATE TABLE IF NOT EXISTS threat_paths (
      id INT AUTO_INCREMENT PRIMARY KEY,
      pathId VARCHAR(32) NOT NULL UNIQUE,
      title VARCHAR(512) NOT NULL,
      category ENUM('bec','synthetic_identity','ato','wire_fraud','insurance','check_fraud','crypto','deepfake','payroll','sim_swap','structuring','layering','shell_company','trade_based','other') NOT NULL DEFAULT 'other',
      sector VARCHAR(256),
      riskLevel ENUM('low','medium','high','critical') NOT NULL DEFAULT 'high',
      description TEXT,
      threatActorProfile TEXT,
      attackVector TEXT,
      indicators JSON,
      detectionRuleIds JSON,
      cfpfMapping VARCHAR(256),
      attackMapping VARCHAR(256),
      regulatoryReqs JSON,
      countermeasures TEXT,
      caseStudy TEXT,
      enabled TINYINT(1) DEFAULT 1,
      tenantId INT NOT NULL DEFAULT 1,
      createdBy VARCHAR(256),
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL,
      INDEX idx_threat_paths_tenantId (tenantId)
    )
  `);

  await rawExecute(`
    CREATE TABLE IF NOT EXISTS detection_alerts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      alertRef VARCHAR(64) NOT NULL,
      ruleId VARCHAR(32),
      threatPathId VARCHAR(32),
      severity ENUM('low','medium','high','critical') NOT NULL DEFAULT 'medium',
      status ENUM('new','investigating','escalated','false_positive','resolved') DEFAULT 'new',
      subjectName VARCHAR(512),
      subjectType ENUM('individual','entity','account','transaction') DEFAULT 'individual',
      summary TEXT,
      evidence JSON,
      riskScore FLOAT DEFAULT 0,
      assignedTo VARCHAR(256),
      resolution TEXT,
      resolvedAt BIGINT,
      resolvedBy VARCHAR(256),
      tenantId INT NOT NULL DEFAULT 1,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL,
      INDEX idx_detection_alerts_tenantId (tenantId)
    )
  `);

  // Seed default detection rules if empty
  const existing = await rawQuery("SELECT COUNT(*) as cnt FROM detection_rules") as any[];
  if (existing[0]?.cnt === 0) {
    await seedDetectionRules();
  }

  const existingPaths = await rawQuery("SELECT COUNT(*) as cnt FROM threat_paths") as any[];
  if (existingPaths[0]?.cnt === 0) {
    await seedThreatPaths();
  }

  logger.info("[DetectionEngine] Tables ready");
}

// ─── Seed Detection Rules (inspired by FLAME + AML Alert Engine) ─────────────
async function seedDetectionRules() {
  const now = Date.now();
  const rules = [
    // AML Transaction Monitoring (from AML Alert Engine patterns)
    { ruleId: "DL-0001", title: "Deposit Spike Detection (Z-Score)", category: "aml", severity: "high",
      description: "Detects when a customer's deposits suddenly spike far above their own 12-month history. Calculates a z-score comparing current month deposits to prior average. Score above 3.0 triggers HIGH alert.",
      detectionLogic: "Calculate z-score: (current_month_deposits - avg_12m_deposits) / stddev_12m_deposits. Alert if z-score > 3.0.",
      dataSource: "Transaction records", framework: "BSA/AML", frameworkRef: "31 CFR 1020.320",
      mitreTactic: "Collection", mitreId: "T1119", falsePositiveGuidance: "Seasonal businesses may show legitimate spikes. Check business type and historical patterns.",
      responsePlaybook: "1. Review 12-month transaction history. 2. Compare to peer group. 3. Check for structuring. 4. Document findings. 5. Escalate if confirmed." },

    { ruleId: "DL-0002", title: "Peer Comparison Anomaly", category: "aml", severity: "high",
      description: "Compares each account's deposit volume to all other accounts of the same business type in the same area. A flower shop is compared to flower shops, not restaurants. Catches accounts that are consistently high, not just accounts that spike.",
      detectionLogic: "Group accounts by business_type + region. Calculate percentile rank. Alert if account > 95th percentile for its peer group.",
      dataSource: "Transaction records + Account metadata", framework: "BSA/AML", frameworkRef: "FinCEN Guidance FIN-2014-A007",
      mitreTactic: "Collection", mitreId: "T1119", falsePositiveGuidance: "Large legitimate businesses may naturally exceed peers. Verify business size and revenue.",
      responsePlaybook: "1. Confirm business type classification. 2. Review transaction patterns. 3. Compare to similar-sized businesses. 4. Check for shell company indicators." },

    { ruleId: "DL-0003", title: "Structuring Detection ($8K-$9.99K Zone)", category: "aml", severity: "critical",
      description: "Detects deposits made just under the $10,000 CTR reporting limit. Counts deposits in the $8,000-$9,999 zone. Three or more in a single month triggers HIGH alert. Also checks rolling 7-day windows for aggressive structuring.",
      detectionLogic: "Count deposits WHERE amount BETWEEN 8000 AND 9999 GROUP BY account, month. Alert if count >= 3. Also: rolling 7-day window with count >= 2.",
      dataSource: "Transaction records", framework: "BSA/AML", frameworkRef: "31 USC 5324",
      mitreTactic: "Defense Evasion", mitreId: "T1070", falsePositiveGuidance: "Some legitimate businesses regularly deposit in this range. Check if amounts are naturally clustered or deliberately split.",
      responsePlaybook: "1. Map all deposits in range over 90 days. 2. Check for round-number patterns. 3. Review deposit methods (cash vs. check). 4. File SAR if pattern confirmed." },

    { ruleId: "DL-0004", title: "Multi-Branch Deposit Pattern", category: "aml", severity: "high",
      description: "Detects when the same account uses different bank branches to make deposits within a single month. Using two or more branches is a documented structuring method.",
      detectionLogic: "Count DISTINCT branch_id WHERE account_id = X GROUP BY month. Alert if distinct_branches >= 2 AND total_deposits > threshold.",
      dataSource: "Transaction records + Branch data", framework: "BSA/AML", frameworkRef: "FinCEN Advisory FIN-2014-A007",
      mitreTactic: "Defense Evasion", mitreId: "T1070", falsePositiveGuidance: "Mobile workers or travelers may legitimately use multiple branches. Check if pattern is consistent.",
      responsePlaybook: "1. Map branch locations used. 2. Check geographic spread. 3. Cross-reference with structuring alerts. 4. Review deposit amounts per branch." },

    { ruleId: "DL-0005", title: "Rapid Cash-In/Cash-Out (Layering)", category: "aml", severity: "critical",
      description: "Detects cash deposited then quickly withdrawn within a few days. Finds any deposit of $5,000+ followed by a withdrawal of at least 50% within 5 business days. This is a classic layering pattern.",
      detectionLogic: "For each deposit >= 5000: scan withdrawals within 5 business days WHERE withdrawal >= deposit * 0.5. Alert on match.",
      dataSource: "Transaction records", framework: "BSA/AML", frameworkRef: "FATF Recommendation 20",
      mitreTactic: "Exfiltration", mitreId: "T1048", falsePositiveGuidance: "Payroll accounts and operating accounts may show legitimate rapid turnover. Check account purpose.",
      responsePlaybook: "1. Map deposit-withdrawal pairs. 2. Check destination of withdrawals. 3. Look for wire transfers or crypto purchases. 4. Trace funds flow." },

    { ruleId: "DL-0006", title: "Dormant Account Reactivation", category: "aml", severity: "high",
      description: "Identifies accounts with no transactions for 90+ days that suddenly receive deposits. Dormant account reactivation is a common money laundering indicator.",
      detectionLogic: "Find accounts WHERE last_transaction_date < NOW() - 90 days AND new_deposit received. Alert on reactivation.",
      dataSource: "Transaction records + Account history", framework: "BSA/AML", frameworkRef: "FATF Recommendation 10",
      mitreTactic: "Initial Access", mitreId: "T1078", falsePositiveGuidance: "Seasonal businesses or estate accounts may have legitimate dormancy periods.",
      responsePlaybook: "1. Review account opening details. 2. Check if account holder is still active. 3. Verify source of new deposits. 4. Check for ownership changes." },

    { ruleId: "DL-0007", title: "High-Risk Country Wire Transfer", category: "aml", severity: "critical",
      description: "Checks all wire transfers against FATF high-risk and monitored jurisdictions list. Flags any transaction involving countries on the grey or black list.",
      detectionLogic: "Match wire_transfer.country_code against FATF_HIGH_RISK_LIST. Alert on any match with recommended action.",
      dataSource: "Wire transfer records", framework: "FATF", frameworkRef: "FATF High-Risk Jurisdictions",
      mitreTactic: "Exfiltration", mitreId: "T1048", falsePositiveGuidance: "Legitimate trade with high-risk countries exists. Check business relationship and transaction purpose.",
      responsePlaybook: "1. Verify beneficiary details. 2. Check against sanctions lists. 3. Review business justification. 4. Apply enhanced due diligence." },

    // Fraud Detection Rules (inspired by FLAME threat paths)
    { ruleId: "DL-0010", title: "BEC — Vendor Impersonation Wire Fraud", category: "fraud", severity: "critical",
      description: "Detects Business Email Compromise patterns where attackers impersonate vendors to redirect wire payments. Monitors for payment instruction changes, new bank details, and urgency indicators.",
      detectionLogic: "Flag when: 1) Vendor bank details change within 30 days of payment. 2) Payment instruction received from new email domain. 3) Urgency language detected in payment request.",
      dataSource: "Email metadata + Payment records", framework: "CFPF", frameworkRef: "TP-0002",
      mitreTactic: "Impact", mitreId: "T1565", falsePositiveGuidance: "Legitimate vendor bank changes do occur. Verify via known phone number (not from the email).",
      responsePlaybook: "1. Freeze payment. 2. Call vendor on known number. 3. Verify bank details independently. 4. Check email headers for spoofing. 5. Report to IC3." },

    { ruleId: "DL-0011", title: "Synthetic Identity — Credit Application Anomaly", category: "fraud", severity: "high",
      description: "Detects synthetic identity patterns in credit applications. Monitors for SSN/NI number mismatches, thin credit files, and rapid credit building patterns.",
      detectionLogic: "Flag when: 1) SSN issued after applicant's stated DOB. 2) Credit file < 3 years old. 3) Multiple applications from same address. 4) No utility/phone history.",
      dataSource: "Credit applications + Bureau data", framework: "CFPF", frameworkRef: "TP-0003",
      mitreTactic: "Resource Development", mitreId: "T1585", falsePositiveGuidance: "Young adults and recent immigrants may have thin credit files legitimately.",
      responsePlaybook: "1. Cross-reference SSN with death master file. 2. Verify address history. 3. Check for authorized user piggybacking. 4. Request additional ID verification." },

    { ruleId: "DL-0012", title: "Deepfake Voice Authorization", category: "fraud", severity: "critical",
      description: "Detects potential deepfake voice authorization attempts for wire transfers. Monitors for unusual call patterns, voice quality anomalies, and high-value transfer requests via phone.",
      detectionLogic: "Flag when: 1) Wire transfer > $50K authorized by phone only. 2) Call from unregistered number. 3) Caller unable to answer security questions. 4) Urgency pressure applied.",
      dataSource: "Call records + Wire transfer requests", framework: "CFPF", frameworkRef: "TP-0007",
      mitreTactic: "Initial Access", mitreId: "T1566", falsePositiveGuidance: "Executives may legitimately authorize transfers by phone. Always use callback verification.",
      responsePlaybook: "1. Implement callback verification to registered number. 2. Require dual authorization for transfers > threshold. 3. Record and analyze call. 4. Report to fraud team." },

    { ruleId: "DL-0013", title: "SIM Swap to Account Takeover", category: "fraud", severity: "critical",
      description: "Detects SIM swap attacks leading to account takeover. Monitors for phone number changes followed by password resets and high-value transactions.",
      detectionLogic: "Flag when: 1) Phone number changed on account. 2) Password reset within 24 hours of phone change. 3) New device login. 4) High-value transaction within 48 hours.",
      dataSource: "Account activity logs + Authentication logs", framework: "CFPF", frameworkRef: "TP-0008",
      mitreTactic: "Credential Access", mitreId: "T1111", falsePositiveGuidance: "Legitimate phone upgrades may trigger. Check if customer initiated the change in-branch.",
      responsePlaybook: "1. Lock account immediately. 2. Contact customer on alternative channel. 3. Verify identity in-person. 4. Review all recent transactions. 5. Report to carrier." },

    { ruleId: "DL-0014", title: "Insurance Premium Diversion", category: "fraud", severity: "high",
      description: "Detects insurance premium diversion schemes where agents redirect premium payments. Monitors for payment routing changes, missing policy records, and agent account anomalies.",
      detectionLogic: "Flag when: 1) Premium payment received but policy not activated. 2) Agent's personal account receives business payments. 3) Multiple policies cancelled within 30 days of creation.",
      dataSource: "Premium records + Agent accounts + Policy data", framework: "CFPF", frameworkRef: "TP-0005",
      mitreTactic: "Impact", mitreId: "T1565", falsePositiveGuidance: "Processing delays may cause temporary mismatches. Check with operations team.",
      responsePlaybook: "1. Audit agent's book of business. 2. Reconcile premiums vs. policies. 3. Interview policyholders. 4. Freeze agent's commission payments." },

    { ruleId: "DL-0015", title: "Check Washing & Fraudulent Mobile Deposit", category: "fraud", severity: "high",
      description: "Detects check washing and duplicate mobile deposit schemes. Monitors for altered check images, duplicate deposits, and rapid check-to-cash patterns.",
      detectionLogic: "Flag when: 1) Same check number deposited at multiple locations. 2) Check image shows signs of alteration. 3) Payee name differs from account holder. 4) Rapid endorsement pattern.",
      dataSource: "Check images + Deposit records", framework: "CFPF", frameworkRef: "TP-0009",
      mitreTactic: "Impact", mitreId: "T1565", falsePositiveGuidance: "Business checks with multiple endorsements may be legitimate. Verify endorsement chain.",
      responsePlaybook: "1. Place hold on deposited funds. 2. Compare check images across deposits. 3. Contact issuing bank. 4. File police report if confirmed." },

    // Cyber/Insider Threat Rules
    { ruleId: "DL-0020", title: "Unusual Data Access Pattern", category: "insider", severity: "high",
      description: "Detects when a user accesses significantly more records than their historical baseline. Monitors for bulk data downloads, after-hours access, and access to unrelated departments.",
      detectionLogic: "Calculate daily_access_count per user. Alert if current_day > 3 * avg_30day_baseline. Also flag after-hours access to sensitive data.",
      dataSource: "Access logs + User activity", framework: "NIST CSF", frameworkRef: "DE.AE-1",
      mitreTactic: "Collection", mitreId: "T1530", falsePositiveGuidance: "Auditors and compliance staff may legitimately access large volumes. Check role and authorization.",
      responsePlaybook: "1. Review access logs in detail. 2. Check if user has legitimate need. 3. Interview user's manager. 4. Check for data exfiltration indicators." },

    { ruleId: "DL-0021", title: "Sanctions List Match — Real-Time Screening", category: "sanctions", severity: "critical",
      description: "Real-time screening against consolidated sanctions lists (OFAC SDN, EU, UN, OFSI). Flags exact and fuzzy name matches with confidence scoring.",
      detectionLogic: "Screen all new customers, counterparties, and beneficiaries against consolidated sanctions list. Use Levenshtein distance for fuzzy matching (threshold: 85% similarity).",
      dataSource: "Customer records + Sanctions lists", framework: "OFAC/OFSI", frameworkRef: "Executive Order 13224",
      mitreTactic: "N/A", mitreId: "N/A", falsePositiveGuidance: "Common names generate many false positives. Use DOB, nationality, and address to disambiguate.",
      responsePlaybook: "1. Freeze transaction immediately. 2. Verify match using all available identifiers. 3. Report confirmed match to OFAC/OFSI within required timeframe. 4. Document decision." },

    // Cyber Vulnerability & Threat Intel Rules (NVD/OTX enriched)
    { ruleId: "DL-0022", title: "Critical CVE Exploitation Attempt", category: "cyber", severity: "critical",
      description: "Detects network traffic or log patterns matching known exploitation of critical CVEs (CVSS >= 9.0) from the NIST NVD database. Cross-references with CISA Known Exploited Vulnerabilities catalog.",
      detectionLogic: "Match inbound/outbound traffic signatures against NVD CVE exploit patterns. Alert on any match with CVSS >= 9.0 or CISA KEV listing. Check Hybrid Analysis sandbox reports for confirmation.",
      dataSource: "Network logs + NVD API + CISA KEV + Hybrid Analysis", framework: "NIST CSF", frameworkRef: "DE.CM-8",
      mitreTactic: "Initial Access", mitreId: "T1190", falsePositiveGuidance: "Vulnerability scanners may trigger this rule. Whitelist known scanner IPs. Verify with Hybrid Analysis sandbox submission.",
      responsePlaybook: "1. Isolate affected system. 2. Query NVD for CVE details and CVSS score. 3. Submit suspicious files to Hybrid Analysis. 4. Apply vendor patch. 5. Scan for lateral movement." },

    { ruleId: "DL-0023", title: "AlienVault OTX IOC Match", category: "cyber", severity: "high",
      description: "Cross-references network indicators (IPs, domains, file hashes) against AlienVault OTX community threat pulses. Flags matches with high-confidence IOCs from verified contributors.",
      detectionLogic: "Continuously match DNS queries, outbound connections, and file hashes against OTX pulse IOCs. Alert on matches with pulse confidence >= 80%. Correlate with VirusTotal and AbuseIPDB.",
      dataSource: "DNS logs + Firewall logs + AlienVault OTX API", framework: "MITRE ATT&CK", frameworkRef: "T1071",
      mitreTactic: "Command and Control", mitreId: "T1071", falsePositiveGuidance: "CDN and shared hosting IPs may appear in OTX pulses. Verify with multiple sources before escalating.",
      responsePlaybook: "1. Block IOC at firewall/DNS level. 2. Search for related IOCs from same OTX pulse. 3. Check affected endpoints for compromise. 4. Report findings to threat intel team." },

    { ruleId: "DL-0024", title: "Malware Sandbox Detection — Hybrid Analysis", category: "cyber", severity: "high",
      description: "Flags files or URLs that return a threat score >= 70/100 from the Hybrid Analysis (Falcon Sandbox) automated analysis. Includes MITRE ATT&CK technique mapping from behavioural analysis.",
      detectionLogic: "Submit suspicious email attachments and downloaded files to Hybrid Analysis API. Alert if threat_score >= 70 or if process tree shows known malicious behaviours (process injection, registry persistence, encrypted C2).",
      dataSource: "Email gateway + Endpoint logs + Hybrid Analysis API", framework: "NIST CSF", frameworkRef: "DE.CM-4",
      mitreTactic: "Execution", mitreId: "T1204", falsePositiveGuidance: "Legitimate software installers may trigger sandbox detections. Check publisher signature and download source.",
      responsePlaybook: "1. Quarantine file on all endpoints. 2. Review Hybrid Analysis report for IOCs. 3. Block extracted C2 domains/IPs. 4. Check for lateral spread. 5. Notify affected users." },

    { ruleId: "DL-0025", title: "Exposed Infrastructure — DNSDumpster Alert", category: "cyber", severity: "medium",
      description: "Monitors for newly discovered subdomains, exposed services, and shadow IT infrastructure using DNSDumpster reconnaissance data. Flags dev/staging environments accessible from the internet.",
      detectionLogic: "Weekly DNSDumpster scan of monitored domains. Alert on new subdomains not in approved inventory. Flag subdomains with exposed admin panels, default credentials, or unpatched services.",
      dataSource: "DNSDumpster API + Asset inventory", framework: "NIST CSF", frameworkRef: "ID.AM-2",
      mitreTactic: "Reconnaissance", mitreId: "T1595", falsePositiveGuidance: "New legitimate subdomains may be created by IT. Cross-reference with change management tickets.",
      responsePlaybook: "1. Verify subdomain ownership with IT. 2. Check for sensitive data exposure. 3. Apply access controls or take offline. 4. Update asset inventory. 5. Review DNS hygiene." },

    // Compliance Rules
    { ruleId: "DL-0030", title: "PEP Transaction Monitoring", category: "compliance", severity: "high",
      description: "Enhanced monitoring for Politically Exposed Persons. Tracks transaction volumes, source of funds changes, and cross-border activity for PEP-flagged accounts.",
      detectionLogic: "For PEP-flagged accounts: 1) Alert on transactions > $25K. 2) Flag new cross-border relationships. 3) Monitor source of funds declarations. 4) Quarterly review trigger.",
      dataSource: "Transaction records + PEP database", framework: "FATF Recommendation 12", frameworkRef: "Wolfsberg PEP Principles",
      mitreTactic: "N/A", mitreId: "N/A", falsePositiveGuidance: "PEPs have legitimate financial activity. Focus on unexplained wealth and unusual patterns.",
      responsePlaybook: "1. Review transaction against declared source of funds. 2. Check for new business relationships. 3. Update risk assessment. 4. Document EDD findings." },
  ];

  for (const rule of rules) {
    await rawExecute(
      `INSERT INTO detection_rules (ruleId, title, category, severity, description, detectionLogic, dataSource, framework, frameworkRef, mitreTactic, mitreId, falsePositiveGuidance, responsePlaybook, enabled, createdBy, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'system', ?, ?)`,
      [rule.ruleId, rule.title, rule.category, rule.severity, rule.description, rule.detectionLogic, rule.dataSource, rule.framework, rule.frameworkRef, rule.mitreTactic, rule.mitreId, rule.falsePositiveGuidance, rule.responsePlaybook, now, now]
    );
  }
}

// ─── Seed Threat Paths (inspired by FLAME framework) ─────────────────────────
async function seedThreatPaths() {
  const now = Date.now();
  const paths = [
    { pathId: "TP-0001", title: "Treasury Management ATO via Malvertising", category: "ato", sector: "Banking",
      riskLevel: "critical", description: "Attacker uses malvertising to deliver credential-stealing malware targeting treasury management portals. Compromised credentials enable unauthorized wire transfers.",
      threatActorProfile: "Organized crime groups with technical capability. Often Eastern European or West African origin.",
      attackVector: "Malvertising → Credential stealer → Treasury portal ATO → Wire fraud",
      indicators: JSON.stringify(["Unusual login location", "New device fingerprint", "After-hours access", "Large wire to new beneficiary"]),
      detectionRuleIds: JSON.stringify(["DL-0005", "DL-0020"]),
      cfpfMapping: "CFPF-ATO-001", attackMapping: "T1566.001 → T1078 → T1565",
      regulatoryReqs: JSON.stringify(["BSA/AML SAR filing", "Customer notification", "FinCEN reporting"]),
      countermeasures: "MFA on treasury portals, behavioral analytics, dual authorization for wires > $10K, IP whitelisting.",
      caseStudy: "2024: $4.2M stolen from mid-size manufacturer via compromised treasury portal. Detected after 3rd wire to previously unknown beneficiary." },

    { pathId: "TP-0002", title: "BEC — Vendor Impersonation Wire Fraud", category: "bec", sector: "Cross-sector",
      riskLevel: "critical", description: "Attacker compromises or spoofs vendor email to send fraudulent payment instructions. Redirects legitimate payments to attacker-controlled accounts.",
      threatActorProfile: "West African cyber fraud groups, increasingly sophisticated with AI-generated content.",
      attackVector: "Email compromise/spoofing → Fake invoice → Payment redirection → Mule account → Cash-out",
      indicators: JSON.stringify(["Changed bank details", "Urgency language", "Slight domain variation", "New payment instructions"]),
      detectionRuleIds: JSON.stringify(["DL-0010"]),
      cfpfMapping: "CFPF-BEC-001", attackMapping: "T1566.001 → T1534 → T1565",
      regulatoryReqs: JSON.stringify(["IC3 reporting", "SAR filing if > $5K", "Customer notification"]),
      countermeasures: "Callback verification on bank detail changes, email authentication (DMARC/DKIM), payment approval workflows.",
      caseStudy: "FBI IC3 2023: BEC losses exceeded $2.9 billion. Average loss per incident: $125,000." },

    { pathId: "TP-0003", title: "Synthetic Identity — Credit Card Bust-Out", category: "synthetic_identity", sector: "Banking/Lending",
      riskLevel: "critical", description: "Attacker creates synthetic identity using combination of real and fabricated information. Builds credit history over 12-24 months, then maxes out all credit lines and disappears.",
      threatActorProfile: "Organized fraud rings with patience for long-term schemes. Often use identity farms.",
      attackVector: "Identity fabrication → Credit piggybacking → Credit building → Bust-out → Disappear",
      indicators: JSON.stringify(["SSN mismatch with DOB", "Thin credit file", "Rapid credit building", "Multiple applications from same address"]),
      detectionRuleIds: JSON.stringify(["DL-0011"]),
      cfpfMapping: "CFPF-SYN-001", attackMapping: "T1585 → T1078 → T1565",
      regulatoryReqs: JSON.stringify(["SAR filing", "Identity theft reporting", "Credit bureau notification"]),
      countermeasures: "SSN verification against SSA records, device fingerprinting, address validation, velocity checks on applications.",
      caseStudy: "Federal Reserve estimates synthetic identity fraud costs US lenders $6 billion annually." },

    { pathId: "TP-0004", title: "Payroll Diversion via HR Portal Compromise", category: "payroll", sector: "Cross-sector",
      riskLevel: "high", description: "Attacker gains access to HR/payroll portal and redirects employee direct deposit to attacker-controlled account.",
      threatActorProfile: "Opportunistic attackers using phished credentials or social engineering of HR staff.",
      attackVector: "Phishing → HR portal access → Direct deposit change → Payroll diversion",
      indicators: JSON.stringify(["Direct deposit change without employee request", "Login from unusual location", "Multiple DD changes in short period"]),
      detectionRuleIds: JSON.stringify(["DL-0020"]),
      cfpfMapping: "CFPF-PAY-001", attackMapping: "T1566 → T1078 → T1565",
      regulatoryReqs: JSON.stringify(["Employee notification", "Law enforcement reporting"]),
      countermeasures: "MFA on HR portals, employee notification on DD changes, waiting period for new bank details, out-of-band verification.",
      caseStudy: "Common in organizations with self-service HR portals. Average loss: $7,500 per incident." },

    { pathId: "TP-0005", title: "Insurance Premium Diversion via Agent Portal ATO", category: "insurance", sector: "Insurance",
      riskLevel: "high", description: "Rogue or compromised insurance agent diverts premium payments to personal accounts. Policies may never be activated or are cancelled after premium collection.",
      threatActorProfile: "Insider threat — licensed agents with access to premium handling systems.",
      attackVector: "Agent access → Premium collection → Diversion to personal account → Policy non-activation",
      indicators: JSON.stringify(["Premium received but policy not activated", "Agent personal account receives business payments", "High cancellation rate"]),
      detectionRuleIds: JSON.stringify(["DL-0014"]),
      cfpfMapping: "CFPF-INS-001", attackMapping: "T1565",
      regulatoryReqs: JSON.stringify(["State insurance department reporting", "Customer notification", "Agent license review"]),
      countermeasures: "Segregation of premium handling, automated reconciliation, random audits of agent books, customer confirmation letters.",
      caseStudy: "State insurance fraud bureaus report premium diversion as top agent fraud type." },

    { pathId: "TP-0006", title: "Real Estate Wire Fraud — Closing Scam", category: "wire_fraud", sector: "Real Estate",
      riskLevel: "critical", description: "Attacker monitors real estate transactions and sends fraudulent wire instructions to buyers at closing, redirecting down payments to attacker accounts.",
      threatActorProfile: "Organized groups monitoring MLS listings and title company communications.",
      attackVector: "Email monitoring → Fake closing instructions → Wire redirection → Rapid cash-out",
      indicators: JSON.stringify(["Wire instructions from free email", "Last-minute bank detail changes", "Pressure to wire immediately"]),
      detectionRuleIds: JSON.stringify(["DL-0010", "DL-0005"]),
      cfpfMapping: "CFPF-RE-001", attackMapping: "T1566 → T1534 → T1565",
      regulatoryReqs: JSON.stringify(["IC3 reporting", "Title company notification", "SAR filing"]),
      countermeasures: "Callback verification, encrypted communication for wire details, title company security training, buyer education.",
      caseStudy: "FBI reports real estate wire fraud losses of $446 million in 2023." },

    { pathId: "TP-0007", title: "Deepfake Voice Authorization for Wire Transfer", category: "deepfake", sector: "Banking",
      riskLevel: "critical", description: "Attacker uses AI-generated deepfake voice to impersonate executive and authorize high-value wire transfers over the phone.",
      threatActorProfile: "Sophisticated attackers with access to voice samples from public speeches, earnings calls, or social media.",
      attackVector: "Voice sample collection → Deepfake generation → Phone call to bank → Wire authorization",
      indicators: JSON.stringify(["Phone-only authorization for large transfer", "Call from unregistered number", "Unable to answer security questions"]),
      detectionRuleIds: JSON.stringify(["DL-0012"]),
      cfpfMapping: "CFPF-DF-001", attackMapping: "T1566 → T1078 → T1565",
      regulatoryReqs: JSON.stringify(["SAR filing", "Law enforcement notification", "Customer notification"]),
      countermeasures: "Dual authorization, callback to registered number, voice biometric verification, code word protocols.",
      caseStudy: "2024: UK energy company lost $243,000 to deepfake voice impersonating CEO." },

    { pathId: "TP-0008", title: "SIM Swap to Cryptocurrency Exchange ATO", category: "sim_swap", sector: "Crypto/Banking",
      riskLevel: "critical", description: "Attacker performs SIM swap to intercept 2FA codes, takes over cryptocurrency exchange account, and transfers assets to attacker wallet.",
      threatActorProfile: "Tech-savvy attackers with social engineering skills to convince carriers. Often target high-net-worth crypto holders.",
      attackVector: "Social engineering carrier → SIM swap → 2FA intercept → Exchange ATO → Crypto transfer",
      indicators: JSON.stringify(["Phone number change", "Password reset within 24h", "New device login", "Large crypto withdrawal"]),
      detectionRuleIds: JSON.stringify(["DL-0013"]),
      cfpfMapping: "CFPF-SIM-001", attackMapping: "T1111 → T1078 → T1565",
      regulatoryReqs: JSON.stringify(["SAR filing", "Law enforcement reporting", "Carrier notification"]),
      countermeasures: "Hardware security keys instead of SMS 2FA, carrier PIN protection, withdrawal delays, behavioral analytics.",
      caseStudy: "FBI reports SIM swap losses exceeded $68 million in 2023." },

    { pathId: "TP-0009", title: "Check Washing and Fraudulent Mobile Deposit", category: "check_fraud", sector: "Banking",
      riskLevel: "high", description: "Attacker steals checks from mailboxes, washes them to change payee/amount, and deposits via mobile banking. May also create duplicate deposits.",
      threatActorProfile: "Street-level criminals with access to mail theft networks. Increasingly organized with chemical washing kits.",
      attackVector: "Mail theft → Check washing → Mobile deposit → Rapid withdrawal",
      indicators: JSON.stringify(["Duplicate check deposits", "Altered check images", "Payee mismatch", "Rapid deposit-withdrawal pattern"]),
      detectionRuleIds: JSON.stringify(["DL-0015", "DL-0005"]),
      cfpfMapping: "CFPF-CHK-001", attackMapping: "T1565",
      regulatoryReqs: JSON.stringify(["SAR filing", "Law enforcement reporting", "Customer notification"]),
      countermeasures: "Positive pay, check image analysis, deposit holds, informed delivery enrollment, gel pens for check writing.",
      caseStudy: "FinCEN reported 680,000+ check fraud SARs in 2023, a 90% increase from 2021." },

    { pathId: "TP-0010", title: "Trade-Based Money Laundering via Over/Under Invoicing", category: "trade_based", sector: "Trade/Import-Export",
      riskLevel: "high", description: "Criminals use international trade transactions to move value across borders by deliberately misrepresenting the price, quantity, or quality of goods.",
      threatActorProfile: "Organized crime networks with established import/export businesses. Often linked to drug trafficking or sanctions evasion.",
      attackVector: "Establish trade relationship → Over/under invoice goods → Transfer value difference → Integrate funds",
      indicators: JSON.stringify(["Price deviation from market norms", "Unusual trade routes", "Mismatched shipping documents", "Circular trade patterns"]),
      detectionRuleIds: JSON.stringify(["DL-0002", "DL-0007"]),
      cfpfMapping: "CFPF-TBML-001", attackMapping: "T1565",
      regulatoryReqs: JSON.stringify(["SAR filing", "Customs reporting", "FATF TBML guidance compliance"]),
      countermeasures: "Trade price benchmarking, shipping document verification, counterparty due diligence, trade finance analytics.",
      caseStudy: "FATF estimates trade-based money laundering represents hundreds of billions annually." },
  ];

  for (const path of paths) {
    await rawExecute(
      `INSERT INTO threat_paths (pathId, title, category, sector, riskLevel, description, threatActorProfile, attackVector, indicators, detectionRuleIds, cfpfMapping, attackMapping, regulatoryReqs, countermeasures, caseStudy, enabled, createdBy, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'system', ?, ?)`,
      [path.pathId, path.title, path.category, path.sector, path.riskLevel, path.description, path.threatActorProfile, path.attackVector, path.indicators, path.detectionRuleIds, path.cfpfMapping, path.attackMapping, path.regulatoryReqs, path.countermeasures, path.caseStudy, now, now]
    );
  }
}

// ─── Router ──────────────────────────────────────────────────────────────────
export const detectionEngineRouter = router({
  // ─── Detection Rules CRUD ──────────────────────────────────────────────────
  listRules: protectedProcedure
    .input(z.object({
      category: z.string().max(64).optional(),
      severity: z.string().max(64).optional(),
      search: z.string().max(500).optional(),
      enabled: z.boolean().optional(),
    }))
    .query(async ({ input, ctx }) => {
          const tid = ctx.user.tenantId ?? 1;
      let sql = "SELECT * FROM detection_rules WHERE 1=1";
      const params: any[] = [];
      if (input.category) { sql += " AND category = ?"; params.push(input.category); }
      if (input.severity) { sql += " AND severity = ?"; params.push(input.severity); }
      if (input.enabled !== undefined) { sql += " AND enabled = ?"; params.push(input.enabled ? 1 : 0); }
      if (input.search) { sql += " AND (title LIKE ? OR ruleId LIKE ? OR description LIKE ?)"; params.push(`%${input.search}%`, `%${input.search}%`, `%${input.search}%`); }
      sql += " ORDER BY ruleId ASC";
      return rawQuery(sql, params);
    }),

  getRule: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
          const tid = ctx.user.tenantId ?? 1;
      const rows = await rawQuery("SELECT * FROM detection_rules WHERE id = ?", [input.id]);
      return (rows as any[])[0] ?? null;
    }),

  toggleRule: adminProcedure
    .input(z.object({ id: z.number(), enabled: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
          const tid = ctx.user.tenantId ?? 1;
      await rawExecuteScoped("UPDATE detection_rules SET enabled = ?, updatedAt = ? WHERE id = ?", [input.enabled ? 1 : 0, Date.now(), input.id], tid);
      return { success: true };
    }),

  createRule: adminProcedure
    .input(z.object({
      title: z.string().min(1).max(512),
      category: z.enum(["aml", "fraud", "cyber", "sanctions", "insider", "compliance"]),
      severity: z.enum(["low", "medium", "high", "critical"]),
      description: z.string().optional(),
      detectionLogic: z.string().optional(),
      dataSource: z.string().optional(),
      framework: z.string().optional(),
      frameworkRef: z.string().optional(),
      mitreTactic: z.string().optional(),
      mitreId: z.string().optional(),
      falsePositiveGuidance: z.string().optional(),
      responsePlaybook: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const now = Date.now();
      const ruleId = `DL-${now.toString(36).toUpperCase().slice(-6)}`;
      await rawExecute(
        `INSERT INTO detection_rules (ruleId, title, category, severity, description, detectionLogic, dataSource, framework, frameworkRef, mitreTactic, mitreId, falsePositiveGuidance, responsePlaybook, enabled, createdBy, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
        [ruleId, input.title, input.category, input.severity, input.description || "", input.detectionLogic || "", input.dataSource || "", input.framework || "", input.frameworkRef || "", input.mitreTactic || "", input.mitreId || "", input.falsePositiveGuidance || "", input.responsePlaybook || "", ctx.user?.name ?? "system", now, now]
      );
      return { ruleId };
    }),

  // ─── Threat Paths CRUD ─────────────────────────────────────────────────────
  listPaths: protectedProcedure
    .input(z.object({
      category: z.string().optional(),
      riskLevel: z.string().optional(),
      search: z.string().optional(),
    }))
    .query(async ({ input, ctx }) => {
      let sql = "SELECT * FROM threat_paths WHERE 1=1";
      const params: any[] = [];
      if (input.category) { sql += " AND category = ?"; params.push(input.category); }
      if (input.riskLevel) { sql += " AND riskLevel = ?"; params.push(input.riskLevel); }
      if (input.search) { sql += " AND (title LIKE ? OR pathId LIKE ? OR description LIKE ?)"; params.push(`%${input.search}%`, `%${input.search}%`, `%${input.search}%`); }
      sql += " ORDER BY pathId ASC";
      return rawQuery(sql, params);
    }),

  getPath: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const rows = await rawQuery("SELECT * FROM threat_paths WHERE id = ?", [input.id]);
      return (rows as any[])[0] ?? null;
    }),

  // ─── Detection Alerts ──────────────────────────────────────────────────────
  listAlerts: protectedProcedure
    .input(z.object({
      status: z.string().max(64).optional(),
      severity: z.string().max(64).optional(),
      search: z.string().max(500).optional(),
      limit: z.number().default(50),
    }))
    .query(async ({ input, ctx }) => {
      let sql = "SELECT * FROM detection_alerts WHERE 1=1";
      const params: any[] = [];
      if (input.status) { sql += " AND status = ?"; params.push(input.status); }
      if (input.severity) { sql += " AND severity = ?"; params.push(input.severity); }
      if (input.search) { sql += " AND (subjectName LIKE ? OR alertRef LIKE ? OR summary LIKE ?)"; params.push(`%${input.search}%`, `%${input.search}%`, `%${input.search}%`); }
      sql += ` ORDER BY createdAt DESC LIMIT ${Math.min(input.limit, 200)}`;
      return rawQuery(sql, params);
    }),

  createAlert: adminProcedure
    .input(z.object({
      ruleId: z.string().optional(),
      threatPathId: z.string().optional(),
      severity: z.enum(["low", "medium", "high", "critical"]),
      subjectName: z.string().min(1).max(512),
      subjectType: z.enum(["individual", "entity", "account", "transaction"]).optional(),
      summary: z.string().min(1),
      evidence: z.record(z.string(), z.unknown()).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const now = Date.now();
      const ref = `ALT-${now.toString(36).toUpperCase()}`;
      await rawExecute(
        `INSERT INTO detection_alerts (alertRef, ruleId, threatPathId, severity, status, subjectName, subjectType, summary, evidence, riskScore, createdAt, updatedAt) VALUES (?, ?, ?, ?, 'new', ?, ?, ?, ?, 0, ?, ?)`,
        [ref, input.ruleId || null, input.threatPathId || null, input.severity, input.subjectName, input.subjectType || "individual", input.summary, input.evidence ? JSON.stringify(input.evidence) : null, now, now]
      );
      return { alertRef: ref };
    }),

  updateAlertStatus: adminProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["new", "investigating", "escalated", "false_positive", "resolved"]),
      resolution: z.string().optional(),
      assignedTo: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const now = Date.now();
      let sql = "UPDATE detection_alerts SET status = ?, updatedAt = ?";
      const params: any[] = [input.status, now];
      if (input.resolution) { sql += ", resolution = ?"; params.push(input.resolution); }
      if (input.assignedTo) { sql += ", assignedTo = ?"; params.push(input.assignedTo); }
      if (input.status === "resolved" || input.status === "false_positive") {
        sql += ", resolvedAt = ?, resolvedBy = ?";
        params.push(now, ctx.user?.name ?? "system");
      }
      sql += " WHERE id = ?";
      params.push(input.id);
      await rawExecute(sql, params);
      return { success: true };
    }),

  // ─── AI-Powered Rule Generation ────────────────────────────────────────────
  generateRule: adminProcedure
    .input(z.object({
      scenario: z.string().min(10).max(5000),
      category: z.enum(["aml", "fraud", "cyber", "sanctions", "insider", "compliance"]),
    }))
    .mutation(async ({ input, ctx }) => {
      const response = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a financial crime detection rule engineer. Given a fraud/crime scenario, generate a structured detection rule. Return JSON only with this schema:
{
  "title": "string - concise rule title",
  "severity": "low|medium|high|critical",
  "description": "string - what the rule detects",
  "detectionLogic": "string - specific conditions and thresholds",
  "dataSource": "string - what data is needed",
  "framework": "string - regulatory framework reference",
  "falsePositiveGuidance": "string - how to handle false positives",
  "responsePlaybook": "string - step-by-step response"
}`
          },
          { role: "user", content: `Category: ${input.category}\nScenario: ${input.scenario}` }
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "detection_rule",
            strict: true,
            schema: {
              type: "object",
              properties: {
                title: { type: "string" },
                severity: { type: "string" },
                description: { type: "string" },
                detectionLogic: { type: "string" },
                dataSource: { type: "string" },
                framework: { type: "string" },
                falsePositiveGuidance: { type: "string" },
                responsePlaybook: { type: "string" },
              },
              required: ["title", "severity", "description", "detectionLogic", "dataSource", "framework", "falsePositiveGuidance", "responsePlaybook"],
              additionalProperties: false,
            },
          },
        },
      });
      const content = response.choices?.[0]?.message?.content;
      if (!content) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "AI generation failed" });
      try {
        return JSON.parse(content as string);
      } catch {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "AI returned invalid JSON. Please try again." });
      }
    }),

  // ─── AI-Powered Threat Analysis ────────────────────────────────────────────
  analyzeThreat: adminProcedure
    .input(z.object({
      description: z.string().min(10).max(10000),
      context: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const response = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a threat intelligence analyst. Analyze the described threat and map it to known fraud/crime patterns. Return JSON with:
{
  "threatAssessment": "string - overall assessment",
  "riskLevel": "low|medium|high|critical",
  "matchedPatterns": ["string - matched threat path names"],
  "indicators": ["string - key indicators identified"],
  "recommendedRules": ["string - detection rules that should be enabled"],
  "immediateActions": ["string - immediate response steps"],
  "frameworkMappings": { "CFPF": "string", "ATT&CK": "string", "regulatory": "string" }
}`
          },
          { role: "user", content: `Threat: ${input.description}\n${input.context ? `Context: ${input.context}` : ""}` }
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "threat_analysis",
            strict: true,
            schema: {
              type: "object",
              properties: {
                threatAssessment: { type: "string" },
                riskLevel: { type: "string" },
                matchedPatterns: { type: "array", items: { type: "string" } },
                indicators: { type: "array", items: { type: "string" } },
                recommendedRules: { type: "array", items: { type: "string" } },
                immediateActions: { type: "array", items: { type: "string" } },
                frameworkMappings: {
                  type: "object",
                  properties: {
                    CFPF: { type: "string" },
                    "ATT&CK": { type: "string" },
                    regulatory: { type: "string" },
                  },
                  required: ["CFPF", "ATT&CK", "regulatory"],
                  additionalProperties: false,
                },
              },
              required: ["threatAssessment", "riskLevel", "matchedPatterns", "indicators", "recommendedRules", "immediateActions", "frameworkMappings"],
              additionalProperties: false,
            },
          },
        },
      });
      const content = response.choices?.[0]?.message?.content;
      if (!content) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "AI analysis failed" });
      try {
        return JSON.parse(content as string);
      } catch {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "AI returned invalid JSON. Please try again." });
      }
    }),

  // ─── Dashboard Stats ───────────────────────────────────────────────────────
  getStats: protectedProcedure.query(async ({ ctx }) => {
        const tid = ctx.user.tenantId ?? 1;
    const [rules] = await rawQueryScoped("SELECT COUNT(*) as total, SUM(enabled=1) as active FROM detection_rules", [], tid) as any[];
    const [paths] = await rawQueryScoped("SELECT COUNT(*) as total FROM threat_paths", [], tid) as any[];
    const [alerts] = await rawQueryScoped("SELECT COUNT(*) as total, SUM(status='new') as newAlerts, SUM(status='investigating') as investigating, SUM(severity='critical') as critical FROM detection_alerts", [], tid) as any[];
    const categoryCounts = await rawQueryScoped("SELECT category, COUNT(*) as cnt FROM detection_rules GROUP BY category ORDER BY cnt DESC", [], tid) as any[];
    return {
      totalRules: rules?.total || 0,
      activeRules: rules?.active || 0,
      totalPaths: paths?.total || 0,
      totalAlerts: alerts?.total || 0,
      newAlerts: alerts?.newAlerts || 0,
      investigating: alerts?.investigating || 0,
      criticalAlerts: alerts?.critical || 0,
      rulesByCategory: categoryCounts,
    };
  }),
});
