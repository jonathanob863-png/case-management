/**
 * Security Investigator Router
 * Integrates concepts from SCStelz/security-investigator into TriveraCore:
 *  1. KQL Query Library — searchable browser of verified KQL queries
 *  2. MITRE ATT&CK Coverage Matrix — tactic/technique heatmap with detection mapping
 *  3. IoC Lookup Tool — unified indicator-of-compromise checker with AI enrichment
 *  4. Investigation Playbooks — codified investigation workflows as step-by-step playbooks
 *
 * Source: https://github.com/SCStelz/security-investigator
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure, adminProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { lookupPhishStats, lookupPulsedive, lookupIp2Proxy, lookupIpGeo, lookupEmailRep, checkDisposableEmail } from "../services/publicApis";

// ─── DB Init ─────────────────────────────────────────────────────────────────
export async function ensureSecurityInvestigatorTables() {
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS kql_queries (
      id INT AUTO_INCREMENT PRIMARY KEY,
      queryId VARCHAR(64) NOT NULL UNIQUE,
      title VARCHAR(512) NOT NULL,
      domain ENUM('cloud','email','endpoint','identity','network','custom') NOT NULL DEFAULT 'custom',
      platform VARCHAR(128) DEFAULT 'Microsoft Sentinel',
      description TEXT,
      kqlCode TEXT NOT NULL,
      tables_ TEXT,
      keywords TEXT,
      mitreIds TEXT,
      timeframe VARCHAR(128),
      severity ENUM('info','low','medium','high','critical') DEFAULT 'medium',
      author VARCHAR(256) DEFAULT 'SCStelz/security-investigator',
      sourceUrl VARCHAR(1024),
      verified TINYINT(1) DEFAULT 1,
      tenantId INT NOT NULL DEFAULT 1,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL,
      INDEX idx_kql_domain (domain),
      INDEX idx_kql_tenant (tenantId)
    )
  `);

  await rawExecute(`
    CREATE TABLE IF NOT EXISTS mitre_coverage (
      id INT AUTO_INCREMENT PRIMARY KEY,
      tacticKey VARCHAR(64) NOT NULL,
      tacticName VARCHAR(128) NOT NULL,
      techniqueId VARCHAR(32) NOT NULL,
      techniqueName VARCHAR(256) NOT NULL,
      subTechniqueCount INT DEFAULT 0,
      coverageStatus ENUM('none','partial','full') DEFAULT 'none',
      detectionRuleIds TEXT,
      kqlQueryIds TEXT,
      notes TEXT,
      tenantId INT NOT NULL DEFAULT 1,
      updatedAt BIGINT NOT NULL,
      UNIQUE KEY uq_mitre_tactic_tech (tacticKey, techniqueId, tenantId),
      INDEX idx_mitre_tenant (tenantId)
    )
  `);

  await rawExecute(`
    CREATE TABLE IF NOT EXISTS ioc_lookups (
      id INT AUTO_INCREMENT PRIMARY KEY,
      indicator VARCHAR(1024) NOT NULL,
      indicatorType ENUM('ip','domain','url','hash','email') NOT NULL,
      verdict ENUM('clean','suspicious','malicious','unknown') DEFAULT 'unknown',
      confidenceScore INT DEFAULT 0,
      enrichmentData JSON,
      aiAnalysis TEXT,
      lookupBy INT,
      tenantId INT NOT NULL DEFAULT 1,
      createdAt BIGINT NOT NULL,
      INDEX idx_ioc_type (indicatorType),
      INDEX idx_ioc_tenant (tenantId)
    )
  `);

  await rawExecute(`
    CREATE TABLE IF NOT EXISTS investigation_playbooks (
      id INT AUTO_INCREMENT PRIMARY KEY,
      playbookId VARCHAR(64) NOT NULL UNIQUE,
      title VARCHAR(512) NOT NULL,
      category ENUM('incident','user','device','ioc','identity','email','exposure','authentication','scope_drift','honeypot','custom') NOT NULL DEFAULT 'custom',
      description TEXT,
      triggerKeywords TEXT,
      steps JSON NOT NULL,
      kqlTemplates JSON,
      mitreMapping TEXT,
      severity ENUM('info','low','medium','high','critical') DEFAULT 'medium',
      estimatedMinutes INT DEFAULT 30,
      sourceSkill VARCHAR(256),
      enabled TINYINT(1) DEFAULT 1,
      tenantId INT NOT NULL DEFAULT 1,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL,
      INDEX idx_playbook_category (category),
      INDEX idx_playbook_tenant (tenantId)
    )
  `);
}

// ─── Seed data helpers ───────────────────────────────────────────────────────

/** Seed the MITRE ATT&CK matrix from the static reference data */
const MITRE_TACTICS: Array<{ key: string; name: string; techniques: Array<{ id: string; name: string; subTechniques: number }> }> = [
  { key: "Reconnaissance", name: "Reconnaissance", techniques: [
    { id: "T1589", name: "Gather Victim Identity Information", subTechniques: 3 },
    { id: "T1590", name: "Gather Victim Network Information", subTechniques: 6 },
    { id: "T1591", name: "Gather Victim Org Information", subTechniques: 4 },
    { id: "T1592", name: "Gather Victim Host Information", subTechniques: 4 },
    { id: "T1593", name: "Search Open Websites/Domains", subTechniques: 3 },
    { id: "T1594", name: "Search Victim-Owned Websites", subTechniques: 0 },
    { id: "T1595", name: "Active Scanning", subTechniques: 3 },
    { id: "T1596", name: "Search Open Technical Databases", subTechniques: 5 },
    { id: "T1597", name: "Search Closed Sources", subTechniques: 2 },
    { id: "T1598", name: "Phishing for Information", subTechniques: 4 },
    { id: "T1597", name: "Search Closed Sources", subTechniques: 2 },
  ]},
  { key: "InitialAccess", name: "Initial Access", techniques: [
    { id: "T1189", name: "Drive-by Compromise", subTechniques: 0 },
    { id: "T1190", name: "Exploit Public-Facing Application", subTechniques: 0 },
    { id: "T1133", name: "External Remote Services", subTechniques: 0 },
    { id: "T1200", name: "Hardware Additions", subTechniques: 0 },
    { id: "T1566", name: "Phishing", subTechniques: 4 },
    { id: "T1091", name: "Replication Through Removable Media", subTechniques: 0 },
    { id: "T1195", name: "Supply Chain Compromise", subTechniques: 3 },
    { id: "T1199", name: "Trusted Relationship", subTechniques: 0 },
    { id: "T1078", name: "Valid Accounts", subTechniques: 4 },
    { id: "T1659", name: "Content Injection", subTechniques: 0 },
    { id: "T1491", name: "Defacement", subTechniques: 2 },
  ]},
  { key: "Execution", name: "Execution", techniques: [
    { id: "T1059", name: "Command and Scripting Interpreter", subTechniques: 9 },
    { id: "T1203", name: "Exploitation for Client Execution", subTechniques: 0 },
    { id: "T1559", name: "Inter-Process Communication", subTechniques: 3 },
    { id: "T1106", name: "Native API", subTechniques: 0 },
    { id: "T1053", name: "Scheduled Task/Job", subTechniques: 5 },
    { id: "T1129", name: "Shared Modules", subTechniques: 0 },
    { id: "T1072", name: "Software Deployment Tools", subTechniques: 0 },
    { id: "T1569", name: "System Services", subTechniques: 2 },
    { id: "T1204", name: "User Execution", subTechniques: 3 },
    { id: "T1047", name: "Windows Management Instrumentation", subTechniques: 0 },
  ]},
  { key: "Persistence", name: "Persistence", techniques: [
    { id: "T1098", name: "Account Manipulation", subTechniques: 6 },
    { id: "T1197", name: "BITS Jobs", subTechniques: 0 },
    { id: "T1547", name: "Boot or Logon Autostart Execution", subTechniques: 15 },
    { id: "T1037", name: "Boot or Logon Initialization Scripts", subTechniques: 5 },
    { id: "T1136", name: "Create Account", subTechniques: 3 },
    { id: "T1543", name: "Create or Modify System Process", subTechniques: 4 },
    { id: "T1546", name: "Event Triggered Execution", subTechniques: 16 },
    { id: "T1574", name: "Hijack Execution Flow", subTechniques: 13 },
    { id: "T1556", name: "Modify Authentication Process", subTechniques: 9 },
    { id: "T1137", name: "Office Application Startup", subTechniques: 6 },
    { id: "T1542", name: "Pre-OS Boot", subTechniques: 5 },
    { id: "T1053", name: "Scheduled Task/Job", subTechniques: 5 },
    { id: "T1505", name: "Server Software Component", subTechniques: 5 },
    { id: "T1205", name: "Traffic Signaling", subTechniques: 2 },
  ]},
  { key: "PrivilegeEscalation", name: "Privilege Escalation", techniques: [
    { id: "T1548", name: "Abuse Elevation Control Mechanism", subTechniques: 5 },
    { id: "T1134", name: "Access Token Manipulation", subTechniques: 5 },
    { id: "T1098", name: "Account Manipulation", subTechniques: 6 },
    { id: "T1547", name: "Boot or Logon Autostart Execution", subTechniques: 15 },
    { id: "T1037", name: "Boot or Logon Initialization Scripts", subTechniques: 5 },
    { id: "T1543", name: "Create or Modify System Process", subTechniques: 4 },
    { id: "T1484", name: "Domain or Tenant Policy Modification", subTechniques: 2 },
    { id: "T1546", name: "Event Triggered Execution", subTechniques: 16 },
    { id: "T1068", name: "Exploitation for Privilege Escalation", subTechniques: 0 },
    { id: "T1574", name: "Hijack Execution Flow", subTechniques: 13 },
    { id: "T1055", name: "Process Injection", subTechniques: 14 },
    { id: "T1053", name: "Scheduled Task/Job", subTechniques: 5 },
  ]},
  { key: "DefenseEvasion", name: "Defense Evasion", techniques: [
    { id: "T1548", name: "Abuse Elevation Control Mechanism", subTechniques: 5 },
    { id: "T1134", name: "Access Token Manipulation", subTechniques: 5 },
    { id: "T1197", name: "BITS Jobs", subTechniques: 0 },
    { id: "T1140", name: "Deobfuscate/Decode Files or Information", subTechniques: 0 },
    { id: "T1006", name: "Direct Volume Access", subTechniques: 0 },
    { id: "T1484", name: "Domain or Tenant Policy Modification", subTechniques: 2 },
    { id: "T1480", name: "Execution Guardrails", subTechniques: 2 },
    { id: "T1211", name: "Exploitation for Defense Evasion", subTechniques: 0 },
    { id: "T1222", name: "File and Directory Permissions Modification", subTechniques: 2 },
    { id: "T1564", name: "Hide Artifacts", subTechniques: 11 },
    { id: "T1574", name: "Hijack Execution Flow", subTechniques: 13 },
    { id: "T1562", name: "Impair Defenses", subTechniques: 12 },
    { id: "T1070", name: "Indicator Removal", subTechniques: 9 },
    { id: "T1202", name: "Indirect Command Execution", subTechniques: 0 },
    { id: "T1036", name: "Masquerading", subTechniques: 9 },
    { id: "T1556", name: "Modify Authentication Process", subTechniques: 9 },
    { id: "T1578", name: "Modify Cloud Compute Infrastructure", subTechniques: 5 },
    { id: "T1112", name: "Modify Registry", subTechniques: 0 },
    { id: "T1601", name: "Modify System Image", subTechniques: 2 },
    { id: "T1599", name: "Network Boundary Bridging", subTechniques: 1 },
    { id: "T1027", name: "Obfuscated Files or Information", subTechniques: 13 },
    { id: "T1647", name: "Plist File Modification", subTechniques: 0 },
    { id: "T1542", name: "Pre-OS Boot", subTechniques: 5 },
    { id: "T1055", name: "Process Injection", subTechniques: 14 },
    { id: "T1620", name: "Reflective Code Loading", subTechniques: 0 },
    { id: "T1207", name: "Rogue Domain Controller", subTechniques: 0 },
    { id: "T1014", name: "Rootkit", subTechniques: 0 },
    { id: "T1218", name: "System Binary Proxy Execution", subTechniques: 15 },
    { id: "T1216", name: "System Script Proxy Execution", subTechniques: 2 },
    { id: "T1221", name: "Template Injection", subTechniques: 0 },
    { id: "T1205", name: "Traffic Signaling", subTechniques: 2 },
    { id: "T1127", name: "Trusted Developer Utilities Proxy Execution", subTechniques: 1 },
    { id: "T1535", name: "Unused/Unsupported Cloud Regions", subTechniques: 0 },
    { id: "T1550", name: "Use Alternate Authentication Material", subTechniques: 4 },
    { id: "T1078", name: "Valid Accounts", subTechniques: 4 },
    { id: "T1497", name: "Virtualization/Sandbox Evasion", subTechniques: 3 },
    { id: "T1600", name: "Weaken Encryption", subTechniques: 2 },
    { id: "T1220", name: "XSL Script Processing", subTechniques: 0 },
  ]},
  { key: "CredentialAccess", name: "Credential Access", techniques: [
    { id: "T1557", name: "Adversary-in-the-Middle", subTechniques: 3 },
    { id: "T1110", name: "Brute Force", subTechniques: 4 },
    { id: "T1555", name: "Credentials from Password Stores", subTechniques: 6 },
    { id: "T1212", name: "Exploitation for Credential Access", subTechniques: 0 },
    { id: "T1187", name: "Forced Authentication", subTechniques: 0 },
    { id: "T1606", name: "Forge Web Credentials", subTechniques: 2 },
    { id: "T1056", name: "Input Capture", subTechniques: 4 },
    { id: "T1556", name: "Modify Authentication Process", subTechniques: 9 },
    { id: "T1040", name: "Network Sniffing", subTechniques: 0 },
    { id: "T1003", name: "OS Credential Dumping", subTechniques: 8 },
    { id: "T1528", name: "Steal Application Access Token", subTechniques: 0 },
    { id: "T1649", name: "Steal or Forge Authentication Certificates", subTechniques: 0 },
    { id: "T1539", name: "Steal Web Session Cookie", subTechniques: 0 },
    { id: "T1111", name: "Multi-Factor Authentication Interception", subTechniques: 0 },
    { id: "T1621", name: "Multi-Factor Authentication Request Generation", subTechniques: 0 },
  ]},
  { key: "Discovery", name: "Discovery", techniques: [
    { id: "T1087", name: "Account Discovery", subTechniques: 4 },
    { id: "T1010", name: "Application Window Discovery", subTechniques: 0 },
    { id: "T1217", name: "Browser Information Discovery", subTechniques: 0 },
    { id: "T1580", name: "Cloud Infrastructure Discovery", subTechniques: 0 },
    { id: "T1538", name: "Cloud Service Dashboard", subTechniques: 0 },
    { id: "T1526", name: "Cloud Service Discovery", subTechniques: 0 },
    { id: "T1613", name: "Container and Resource Discovery", subTechniques: 0 },
    { id: "T1622", name: "Debugger Evasion", subTechniques: 0 },
    { id: "T1482", name: "Domain Trust Discovery", subTechniques: 0 },
    { id: "T1083", name: "File and Directory Discovery", subTechniques: 0 },
    { id: "T1615", name: "Group Policy Discovery", subTechniques: 0 },
    { id: "T1654", name: "Log Enumeration", subTechniques: 0 },
    { id: "T1046", name: "Network Service Discovery", subTechniques: 0 },
    { id: "T1135", name: "Network Share Discovery", subTechniques: 0 },
    { id: "T1040", name: "Network Sniffing", subTechniques: 0 },
    { id: "T1201", name: "Password Policy Discovery", subTechniques: 0 },
    { id: "T1120", name: "Peripheral Device Discovery", subTechniques: 0 },
    { id: "T1069", name: "Permission Groups Discovery", subTechniques: 3 },
    { id: "T1057", name: "Process Discovery", subTechniques: 0 },
    { id: "T1012", name: "Query Registry", subTechniques: 0 },
    { id: "T1018", name: "Remote System Discovery", subTechniques: 0 },
    { id: "T1518", name: "Software Discovery", subTechniques: 1 },
    { id: "T1082", name: "System Information Discovery", subTechniques: 0 },
    { id: "T1614", name: "System Location Discovery", subTechniques: 1 },
    { id: "T1016", name: "System Network Configuration Discovery", subTechniques: 2 },
    { id: "T1049", name: "System Network Connections Discovery", subTechniques: 0 },
    { id: "T1033", name: "System Owner/User Discovery", subTechniques: 0 },
    { id: "T1007", name: "System Service Discovery", subTechniques: 0 },
    { id: "T1124", name: "System Time Discovery", subTechniques: 0 },
    { id: "T1497", name: "Virtualization/Sandbox Evasion", subTechniques: 3 },
  ]},
  { key: "LateralMovement", name: "Lateral Movement", techniques: [
    { id: "T1210", name: "Exploitation of Remote Services", subTechniques: 0 },
    { id: "T1534", name: "Internal Spearphishing", subTechniques: 0 },
    { id: "T1570", name: "Lateral Tool Transfer", subTechniques: 0 },
    { id: "T1021", name: "Remote Services", subTechniques: 7 },
    { id: "T1091", name: "Replication Through Removable Media", subTechniques: 0 },
    { id: "T1072", name: "Software Deployment Tools", subTechniques: 0 },
    { id: "T1080", name: "Taint Shared Content", subTechniques: 0 },
    { id: "T1550", name: "Use Alternate Authentication Material", subTechniques: 4 },
  ]},
  { key: "Collection", name: "Collection", techniques: [
    { id: "T1557", name: "Adversary-in-the-Middle", subTechniques: 3 },
    { id: "T1560", name: "Archive Collected Data", subTechniques: 3 },
    { id: "T1123", name: "Audio Capture", subTechniques: 0 },
    { id: "T1119", name: "Automated Collection", subTechniques: 0 },
    { id: "T1185", name: "Browser Session Hijacking", subTechniques: 0 },
    { id: "T1115", name: "Clipboard Data", subTechniques: 0 },
    { id: "T1530", name: "Data from Cloud Storage", subTechniques: 0 },
    { id: "T1602", name: "Data from Configuration Repository", subTechniques: 2 },
    { id: "T1213", name: "Data from Information Repositories", subTechniques: 3 },
    { id: "T1005", name: "Data from Local System", subTechniques: 0 },
    { id: "T1039", name: "Data from Network Shared Drive", subTechniques: 0 },
    { id: "T1025", name: "Data from Removable Media", subTechniques: 0 },
    { id: "T1074", name: "Data Staged", subTechniques: 2 },
    { id: "T1114", name: "Email Collection", subTechniques: 3 },
    { id: "T1056", name: "Input Capture", subTechniques: 4 },
    { id: "T1113", name: "Screen Capture", subTechniques: 0 },
    { id: "T1125", name: "Video Capture", subTechniques: 0 },
  ]},
  { key: "CommandAndControl", name: "Command and Control", techniques: [
    { id: "T1071", name: "Application Layer Protocol", subTechniques: 4 },
    { id: "T1092", name: "Communication Through Removable Media", subTechniques: 0 },
    { id: "T1132", name: "Data Encoding", subTechniques: 2 },
    { id: "T1001", name: "Data Obfuscation", subTechniques: 3 },
    { id: "T1568", name: "Dynamic Resolution", subTechniques: 3 },
    { id: "T1573", name: "Encrypted Channel", subTechniques: 2 },
    { id: "T1008", name: "Fallback Channels", subTechniques: 0 },
    { id: "T1105", name: "Ingress Tool Transfer", subTechniques: 0 },
    { id: "T1104", name: "Multi-Stage Channels", subTechniques: 0 },
    { id: "T1095", name: "Non-Application Layer Protocol", subTechniques: 0 },
    { id: "T1571", name: "Non-Standard Port", subTechniques: 0 },
    { id: "T1572", name: "Protocol Tunneling", subTechniques: 0 },
    { id: "T1090", name: "Proxy", subTechniques: 4 },
    { id: "T1219", name: "Remote Access Software", subTechniques: 0 },
    { id: "T1205", name: "Traffic Signaling", subTechniques: 2 },
    { id: "T1102", name: "Web Service", subTechniques: 3 },
  ]},
  { key: "Exfiltration", name: "Exfiltration", techniques: [
    { id: "T1020", name: "Automated Exfiltration", subTechniques: 2 },
    { id: "T1030", name: "Data Transfer Size Limits", subTechniques: 0 },
    { id: "T1048", name: "Exfiltration Over Alternative Protocol", subTechniques: 3 },
    { id: "T1041", name: "Exfiltration Over C2 Channel", subTechniques: 0 },
    { id: "T1011", name: "Exfiltration Over Other Network Medium", subTechniques: 1 },
    { id: "T1052", name: "Exfiltration Over Physical Medium", subTechniques: 1 },
    { id: "T1567", name: "Exfiltration Over Web Service", subTechniques: 4 },
    { id: "T1029", name: "Scheduled Transfer", subTechniques: 0 },
    { id: "T1537", name: "Transfer Data to Cloud Account", subTechniques: 0 },
  ]},
  { key: "Impact", name: "Impact", techniques: [
    { id: "T1531", name: "Account Access Removal", subTechniques: 0 },
    { id: "T1485", name: "Data Destruction", subTechniques: 0 },
    { id: "T1486", name: "Data Encrypted for Impact", subTechniques: 0 },
    { id: "T1565", name: "Data Manipulation", subTechniques: 3 },
    { id: "T1491", name: "Defacement", subTechniques: 2 },
    { id: "T1561", name: "Disk Wipe", subTechniques: 2 },
    { id: "T1499", name: "Endpoint Denial of Service", subTechniques: 4 },
    { id: "T1657", name: "Financial Theft", subTechniques: 0 },
    { id: "T1495", name: "Firmware Corruption", subTechniques: 0 },
    { id: "T1490", name: "Inhibit System Recovery", subTechniques: 0 },
    { id: "T1498", name: "Network Denial of Service", subTechniques: 2 },
    { id: "T1496", name: "Resource Hijacking", subTechniques: 2 },
    { id: "T1489", name: "Service Stop", subTechniques: 0 },
    { id: "T1529", name: "System Shutdown/Reboot", subTechniques: 0 },
  ]},
];

/** Seed KQL queries from the security-investigator repo's query library */
const SEED_KQL_QUERIES = [
  { queryId: "cloud-blob-storage-defense", title: "Azure Blob Storage Defense Program", domain: "cloud" as const, description: "Detect anomalous blob storage access patterns, unauthorized container enumeration, and data exfiltration via storage accounts.", tables: "StorageBlobLogs, AzureActivity, AzureDiagnostics", keywords: "blob storage, container enumeration, SAS token abuse, data exfiltration", mitreIds: "T1530, T1567", timeframe: "Last 30 days", severity: "high" as const },
  { queryId: "cloud-behavior-entities", title: "Behavior Entities Analysis", domain: "cloud" as const, description: "Analyze BehaviorEntities and BehaviorAnalytics tables for anomalous user and entity behaviors detected by UEBA.", tables: "BehaviorEntities, BehaviorAnalytics", keywords: "UEBA, behavior analytics, anomalous activity, entity behavior", mitreIds: "T1078, T1098", timeframe: "Last 7 days", severity: "medium" as const },
  { queryId: "cloud-cloudappevents", title: "CloudAppEvents Exploration", domain: "cloud" as const, description: "Hunt across CloudAppEvents for suspicious SaaS application activity including OAuth consent, file sharing, and admin operations.", tables: "CloudAppEvents", keywords: "cloud apps, OAuth, SaaS, file sharing, admin operations", mitreIds: "T1098, T1528, T1213", timeframe: "Last 30 days", severity: "medium" as const },
  { queryId: "cloud-exposure-graph", title: "Exposure Graph Attack Paths", domain: "cloud" as const, description: "Map attack paths using ExposureGraphNodes and ExposureGraphEdges to identify multi-hop routes from vulnerable to critical assets.", tables: "ExposureGraphNodes, ExposureGraphEdges", keywords: "attack paths, exposure graph, critical assets, vulnerability chains", mitreIds: "T1190, T1068", timeframe: "Snapshot", severity: "critical" as const },
  { queryId: "cloud-secure-score", title: "Secure Score Leadership Reporting", domain: "cloud" as const, description: "Generate executive-level secure score reports with trend analysis and improvement recommendations.", tables: "SecureScoreControls, SecureScore", keywords: "secure score, posture, compliance, executive reporting", mitreIds: "", timeframe: "Last 90 days", severity: "info" as const },
  { queryId: "cloud-copilot-utilization", title: "Security Copilot Utilization", domain: "cloud" as const, description: "Track Security Copilot usage patterns, prompt effectiveness, and analyst adoption metrics.", tables: "SecurityCopilotLogs", keywords: "Security Copilot, AI utilization, prompt analytics", mitreIds: "", timeframe: "Last 30 days", severity: "info" as const },
  { queryId: "email-threat-detection", title: "Email Threat Detection", domain: "email" as const, description: "Comprehensive email threat hunting covering phishing, BEC, malware attachments, and post-delivery remediation effectiveness.", tables: "EmailEvents, EmailPostDeliveryEvents, UrlClickEvents, EmailAttachmentInfo", keywords: "phishing, BEC, malware, ZAP, Safe Links, email authentication", mitreIds: "T1566, T1566.001, T1566.002, T1204.002", timeframe: "Last 30 days", severity: "high" as const },
  { queryId: "endpoint-vulnerability-report", title: "Asset Vulnerability Report", domain: "endpoint" as const, description: "Enumerate device vulnerabilities with CVSS scoring, exploitability assessment, and affected software inventory.", tables: "DeviceTvmSoftwareVulnerabilities, DeviceTvmSoftwareVulnerabilitiesKB", keywords: "CVE, vulnerability, CVSS, exploitable, patch management", mitreIds: "T1190, T1203", timeframe: "Last 1 day (snapshot)", severity: "high" as const },
  { queryId: "endpoint-failed-connections", title: "Endpoint Failed Connections", domain: "endpoint" as const, description: "Detect endpoints with abnormal failed connection patterns indicating potential C2 beaconing or lateral movement attempts.", tables: "DeviceNetworkEvents", keywords: "failed connections, beaconing, lateral movement, C2", mitreIds: "T1071, T1021", timeframe: "Last 7 days", severity: "medium" as const },
  { queryId: "endpoint-infostealer-hunting", title: "Infostealer Hunting Campaign", domain: "endpoint" as const, description: "Hunt for PXA Stealer, Eternidade, CrystalPDF, and macOS stealers using process masquerading, DLL sideloading, and credential theft indicators.", tables: "DeviceProcessEvents, DeviceNetworkEvents, DeviceFileEvents, DeviceRegistryEvents, SecurityAlert", keywords: "infostealer, PXA Stealer, Eternidade, CrystalPDF, credential theft", mitreIds: "T1036.005, T1055, T1574.002, T1555.003, T1539", timeframe: "Last 30 days", severity: "critical" as const },
  { queryId: "endpoint-npm-supply-chain", title: "NPM Supply Chain Attack", domain: "endpoint" as const, description: "Detect malicious npm packages, typosquatting, and post-install script abuse in the software supply chain.", tables: "DeviceProcessEvents, DeviceFileEvents, DeviceNetworkEvents", keywords: "npm, supply chain, typosquatting, post-install script", mitreIds: "T1195.002, T1059.007", timeframe: "Last 30 days", severity: "critical" as const },
  { queryId: "endpoint-shadow-ai", title: "Shadow AI Hunting (OpenClaw)", domain: "endpoint" as const, description: "Detect unauthorized AI tool usage across the organization — browser extensions, desktop apps, and API calls to AI services.", tables: "DeviceNetworkEvents, DeviceProcessEvents, DeviceEvents", keywords: "shadow AI, unauthorized AI, ChatGPT, Copilot, AI governance", mitreIds: "T1071.001, T1567", timeframe: "Last 30 days", severity: "medium" as const },
  { queryId: "endpoint-python-supply-chain", title: "Python Supply Chain Attack", domain: "endpoint" as const, description: "Hunt for malicious PyPI packages, pip install abuse, and Python-based malware delivery.", tables: "DeviceProcessEvents, DeviceFileEvents, DeviceNetworkEvents", keywords: "PyPI, pip, supply chain, Python malware", mitreIds: "T1195.002, T1059.006", timeframe: "Last 30 days", severity: "critical" as const },
  { queryId: "endpoint-rare-process-chains", title: "Rare Process Chains", domain: "endpoint" as const, description: "Identify unusual parent-child process relationships that may indicate living-off-the-land or novel attack techniques.", tables: "DeviceProcessEvents", keywords: "process chain, LOLBin, parent-child, anomalous execution", mitreIds: "T1059, T1218, T1036", timeframe: "Last 7 days", severity: "high" as const },
  { queryId: "endpoint-rdp-lateral", title: "RDP Lateral Movement", domain: "endpoint" as const, description: "Detect RDP-based lateral movement including pass-the-hash, credential relay, and unusual RDP session patterns.", tables: "DeviceNetworkEvents, DeviceLogonEvents, DeviceProcessEvents", keywords: "RDP, lateral movement, pass-the-hash, remote desktop", mitreIds: "T1021.001, T1550.002", timeframe: "Last 7 days", severity: "high" as const },
  { queryId: "endpoint-startup-persistence", title: "Startup Folder Persistence", domain: "endpoint" as const, description: "Detect persistence via startup folder modifications, registry run keys, and scheduled task creation.", tables: "DeviceFileEvents, DeviceRegistryEvents, DeviceProcessEvents", keywords: "startup folder, persistence, registry run key, autostart", mitreIds: "T1547.001, T1547.009", timeframe: "Last 30 days", severity: "high" as const },
  { queryId: "endpoint-medusa-ransomware", title: "Storm-1175 Medusa Ransomware Campaign", domain: "endpoint" as const, description: "Hunt for Medusa ransomware indicators including initial access brokers, credential harvesting, and encryption behaviors.", tables: "DeviceProcessEvents, DeviceFileEvents, DeviceNetworkEvents, SecurityAlert", keywords: "Medusa, ransomware, Storm-1175, encryption, ransom note", mitreIds: "T1486, T1490, T1059.001, T1547.001", timeframe: "Last 30 days", severity: "critical" as const },
  { queryId: "identity-aitm-defense", title: "AiTM Defense Program", domain: "identity" as const, description: "Detect adversary-in-the-middle phishing attacks targeting session tokens, including EvilProxy, Evilginx, and Modlishka indicators.", tables: "SigninLogs, AADNonInteractiveUserSignInLogs, OfficeActivity, CloudAppEvents", keywords: "AiTM, adversary-in-the-middle, EvilProxy, Evilginx, session hijacking", mitreIds: "T1557, T1550.001, T1539", timeframe: "Last 30 days", severity: "critical" as const },
  { queryId: "identity-app-credential", title: "App Credential Management", domain: "identity" as const, description: "Audit application credential lifecycle — expiring secrets, certificate rotations, and unauthorized credential additions.", tables: "AuditLogs, ServicePrincipalSignInLogs", keywords: "app registration, credentials, secrets, certificates, rotation", mitreIds: "T1098.001, T1078.004", timeframe: "Last 90 days", severity: "high" as const },
  { queryId: "identity-app-registration-abuse", title: "App Registration Abuse Chains", domain: "identity" as const, description: "Detect multi-stage app registration abuse: creation → permission grant → consent → credential add → data access.", tables: "AuditLogs, CloudAppEvents, SigninLogs", keywords: "app registration, OAuth abuse, consent grant, permission escalation", mitreIds: "T1098, T1528, T1550.001", timeframe: "Last 30 days", severity: "critical" as const },
  { queryId: "identity-device-code-phishing", title: "Device Code Phishing", domain: "identity" as const, description: "Hunt for device code phishing attacks (EvilToken, PhaaS) targeting OAuth device authorization flows.", tables: "EntraIdSignInEvents, CloudAppEvents, UrlClickEvents, SigninLogs", keywords: "device code phishing, EvilToken, OAuth device authorization, token theft", mitreIds: "T1566.002, T1528, T1550.001", timeframe: "Last 30 days", severity: "critical" as const },
  { queryId: "identity-mcp-anomaly", title: "MCP Anomaly Detection KQL Jobs", domain: "identity" as const, description: "Detect anomalous MCP (Model Context Protocol) usage patterns including new endpoints, volume spikes, and sensitive API access.", tables: "MicrosoftGraphActivityLogs, AADNonInteractiveUserSignInLogs, SigninLogs, LAQueryLogs", keywords: "MCP, anomaly detection, Graph API, behavioral baseline", mitreIds: "T1078, T1098", timeframe: "Last 90 days", severity: "high" as const },
  { queryId: "identity-spn-scope-drift", title: "Service Principal Scope Drift", domain: "identity" as const, description: "Build 90-day behavioral baselines for service principals and detect drift across 5 dimensions: volume, resources, IPs, failures, and permissions.", tables: "AADServicePrincipalSignInLogs, AuditLogs, SecurityAlert", keywords: "service principal, scope drift, behavioral baseline, drift score", mitreIds: "T1078.004, T1098.001, T1550.001", timeframe: "90-day baseline vs 7-day recent", severity: "high" as const },
  { queryId: "identity-teams-threat", title: "Microsoft Teams Threat Defense", domain: "identity" as const, description: "Hunt for Teams-based attacks: vishing, social engineering, device code phishing via Teams, external access abuse, and DarkGate delivery.", tables: "CloudAppEvents, MessageEvents, UrlClickEvents, DeviceProcessEvents, SecurityAlert", keywords: "Teams, vishing, social engineering, DarkGate, external access", mitreIds: "T1566, T1566.003, T1598, T1219, T1078", timeframe: "Last 30 days", severity: "critical" as const },
  { queryId: "network-dns-hijacking", title: "DNS Hijacking via SOHO Router Compromise", domain: "network" as const, description: "Detect DNS hijacking through compromised SOHO routers — DNS settings modification, DHCP poisoning, and AiTM via DNS.", tables: "DeviceNetworkInfo, DeviceNetworkEvents, DeviceRegistryEvents, EntraIdSignInEvents", keywords: "DNS hijacking, SOHO router, DHCP poisoning, AiTM", mitreIds: "T1584.002, T1557, T1040", timeframe: "Last 7-30 days", severity: "critical" as const },
  { queryId: "network-internet-exposure", title: "Internet Exposure Analysis", domain: "network" as const, description: "Map internet-facing assets, open ports, and public IP exposure using Exposure Graph and network telemetry.", tables: "ExposureGraphNodes, ExposureGraphEdges, DeviceNetworkEvents", keywords: "internet exposure, public IP, attack surface, listening ports", mitreIds: "T1190, T1133", timeframe: "Last 7-30 days", severity: "high" as const },
  { queryId: "network-anomaly-detection", title: "Network Anomaly Detection", domain: "network" as const, description: "Time-series anomaly detection using series_decompose_anomalies() to identify unusual network traffic patterns, scanning, and beaconing.", tables: "DeviceNetworkEvents", keywords: "anomaly detection, time series, baseline deviation, scanning, beaconing", mitreIds: "T1046, T1595", timeframe: "Last 7 days", severity: "medium" as const },
];

/** Seed investigation playbooks from the security-investigator skill workflows */
const SEED_PLAYBOOKS = [
  {
    playbookId: "pb-incident-triage",
    title: "Incident Triage & Investigation",
    category: "incident" as const,
    description: "Systematic incident investigation workflow: retrieve metadata, enumerate alerts and assets, then drill into users, devices, and IoCs. Based on the incident-investigation skill from SCStelz/security-investigator.",
    triggerKeywords: "incident investigation, security incident, triage, alert investigation",
    severity: "critical" as const,
    estimatedMinutes: 60,
    sourceSkill: "incident-investigation",
    steps: [
      { order: 1, title: "Retrieve Incident Metadata", description: "Get incident ID, title, severity, status, classification, and assigned analyst. Pull all linked alerts with their MITRE mappings.", type: "query", kqlHint: "SecurityIncident | where IncidentNumber == {incidentId} | project IncidentNumber, Title, Severity, Status, Classification, Owner, CreatedTime, ProviderIncidentId" },
      { order: 2, title: "Enumerate Assets & Evidences", description: "List all impacted users (UPNs), devices (hostnames), and IoCs (IPs, domains, URLs, hashes) from the incident's alert evidence. Filter out internal IPs (RFC1918) and tenant domains.", type: "analysis" },
      { order: 3, title: "User Investigation", description: "For each impacted user: check sign-in anomalies, MFA status, recent audit log changes, Identity Protection risk signals, and device compliance.", type: "investigation", kqlHint: "SigninLogs | where UserPrincipalName == '{upn}' | where TimeGenerated > ago(7d) | summarize by ResultType, Location, AppDisplayName, DeviceDetail" },
      { order: 4, title: "Device Investigation", description: "For each impacted device: check recent process executions, network connections, file modifications, and security alerts. Look for persistence mechanisms and lateral movement.", type: "investigation", kqlHint: "DeviceProcessEvents | where DeviceName == '{hostname}' | where Timestamp > ago(7d) | summarize by FileName, FolderPath, ProcessCommandLine, AccountName" },
      { order: 5, title: "IoC Investigation", description: "For each IP/domain/URL/hash: check threat intelligence matches, organizational exposure, affected devices, and related alerts.", type: "investigation" },
      { order: 6, title: "Compile Findings & Recommend", description: "Aggregate all findings into a structured report. Classify the incident (True Positive / False Positive / Benign), recommend containment actions, and document the investigation timeline.", type: "report" },
    ],
  },
  {
    playbookId: "pb-user-security",
    title: "User Security Investigation",
    category: "user" as const,
    description: "Comprehensive Entra ID user security analysis: sign-in anomalies, MFA status, device compliance, audit logs, Identity Protection risk, and Office 365 activity. Based on the user-investigation skill.",
    triggerKeywords: "investigate user, user investigation, check user activity, analyze sign-ins, suspicious user",
    severity: "high" as const,
    estimatedMinutes: 30,
    sourceSkill: "user-investigation",
    steps: [
      { order: 1, title: "Get User Object ID", description: "Resolve the UPN to an Object ID — required for SecurityIncident and Identity Protection queries.", type: "query", kqlHint: "IdentityInfo | where AccountUPN == '{upn}' | project AccountObjectId, AccountDisplayName, Department, JobTitle" },
      { order: 2, title: "Sign-In Analysis", description: "Analyze sign-in patterns: locations, devices, apps, result types. Flag impossible travel, new locations, and failed MFA attempts.", type: "query", kqlHint: "SigninLogs | where UserPrincipalName == '{upn}' | where TimeGenerated > ago(7d) | summarize count() by Location, AppDisplayName, ResultType, AuthenticationRequirement" },
      { order: 3, title: "MFA & Authentication Methods", description: "Check MFA registration status, authentication methods, and conditional access policy evaluations.", type: "query" },
      { order: 4, title: "Audit Log Review", description: "Review recent directory changes: password resets, group membership changes, role assignments, and application consent grants.", type: "query", kqlHint: "AuditLogs | where InitiatedBy.user.userPrincipalName == '{upn}' or TargetResources[0].userPrincipalName == '{upn}' | where TimeGenerated > ago(7d)" },
      { order: 5, title: "Identity Protection Signals", description: "Check risk detections, risk level, and any active risk events from Identity Protection.", type: "query" },
      { order: 6, title: "Generate Report", description: "Compile findings into a structured user investigation report with risk assessment and recommended actions.", type: "report" },
    ],
  },
  {
    playbookId: "pb-ioc-analysis",
    title: "IoC Analysis & Enrichment",
    category: "ioc" as const,
    description: "Unified indicator-of-compromise investigation: IP addresses, domains, URLs, and file hashes. Correlates with Defender Threat Intelligence, Sentinel TI tables, and organizational exposure. Based on the ioc-investigation skill.",
    triggerKeywords: "investigate IP, check domain, IoC investigation, threat intel, is this malicious, suspicious URL, check hash",
    severity: "high" as const,
    estimatedMinutes: 20,
    sourceSkill: "ioc-investigation",
    steps: [
      { order: 1, title: "Identify & Normalize IoC", description: "Determine IoC type (IP, domain, URL, hash). Normalize: lowercase domains, validate IP format, extract domain from URL, identify hash algorithm.", type: "analysis" },
      { order: 2, title: "Threat Intelligence Lookup", description: "Query Defender Threat Intelligence for reputation, associated campaigns, and known threat actors.", type: "query", kqlHint: "ThreatIntelligenceIndicator | where NetworkIP == '{ioc}' or DomainName == '{ioc}' or Url == '{ioc}' | where ExpirationDateTime > now()" },
      { order: 3, title: "Organizational Exposure", description: "Check if any devices in the organization have communicated with the IoC. Enumerate affected endpoints and users.", type: "query", kqlHint: "DeviceNetworkEvents | where RemoteIP == '{ip}' or RemoteUrl contains '{domain}' | where Timestamp > ago(30d) | summarize by DeviceName, InitiatingProcessFileName" },
      { order: 4, title: "CVE Correlation", description: "For IPs with open ports or known services, correlate with CVE databases to identify exploitable vulnerabilities.", type: "analysis" },
      { order: 5, title: "Verdict & Report", description: "Assign verdict (Clean / Suspicious / Malicious) with confidence score. Document all evidence and recommend blocking/monitoring actions.", type: "report" },
    ],
  },
  {
    playbookId: "pb-auth-forensics",
    title: "Authentication Chain Forensics",
    category: "authentication" as const,
    description: "Forensic analysis of Entra ID authentication flows to distinguish legitimate activity from token theft. Traces SessionId chains, interactive MFA vs refresh tokens, and geographic anomalies. Based on the authentication-tracing skill.",
    triggerKeywords: "trace authentication, SessionId analysis, token reuse, geographic anomaly, impossible travel, token theft",
    severity: "high" as const,
    estimatedMinutes: 25,
    sourceSkill: "authentication-tracing",
    steps: [
      { order: 1, title: "Identify Suspicious Sign-In", description: "Locate the anomalous sign-in event. Note the SessionId, IP address, location, and authentication method.", type: "query", kqlHint: "SigninLogs | where UserPrincipalName == '{upn}' | where TimeGenerated > ago(7d) | where Location != '{expected_location}'" },
      { order: 2, title: "Trace SessionId Chain", description: "Follow the SessionId backward to find the original interactive authentication. Check RequestSequence: 1+ = interactive, 0 = token-based.", type: "query", kqlHint: "SigninLogs | where CorrelationId == '{sessionId}' | project TimeGenerated, IPAddress, Location, AuthenticationRequirement, RequestSequence" },
      { order: 3, title: "Interactive MFA Verification", description: "Determine if the user actively performed MFA at the suspicious location or if the session used a refresh token from a prior legitimate session.", type: "analysis" },
      { order: 4, title: "IP Enrichment", description: "Enrich suspicious IPs: VPN/proxy detection, abuse scores, ASN ownership, geographic accuracy.", type: "analysis" },
      { order: 5, title: "Risk Classification", description: "Classify as: Legitimate (VPN/travel), Suspicious (needs monitoring), or Compromised (token theft confirmed). Document evidence chain.", type: "report" },
    ],
  },
  {
    playbookId: "pb-scope-drift",
    title: "Scope Drift Detection",
    category: "scope_drift" as const,
    description: "Detect gradual privilege/access creep in service principals and user accounts. Builds 90-day behavioral baselines and computes weighted drift scores across 5 dimensions. Based on the scope-drift-detection skill.",
    triggerKeywords: "scope drift, service principal drift, behavioral change, access expansion, baseline deviation, privilege creep",
    severity: "high" as const,
    estimatedMinutes: 35,
    sourceSkill: "scope-drift-detection",
    steps: [
      { order: 1, title: "Build 90-Day Baseline", description: "Establish behavioral baseline: sign-in volume, target resources, source IPs, failure rates, and permission scope.", type: "query", kqlHint: "AADServicePrincipalSignInLogs | where ServicePrincipalName == '{spn}' | where TimeGenerated between(ago(90d) .. ago(7d)) | summarize BaselineVolume=count(), BaselineResources=dcount(ResourceDisplayName), BaselineIPs=dcount(IPAddress)" },
      { order: 2, title: "Capture Recent Activity (7 days)", description: "Capture the same dimensions for the last 7 days to compare against baseline.", type: "query" },
      { order: 3, title: "Compute Drift Score", description: "Calculate weighted drift score: Volume (20%), New Resources (25%), New IPs (20%), Failure Rate (15%), Permission Changes (20%). Apply low-volume floor to prevent false positives.", type: "analysis" },
      { order: 4, title: "Correlate with Security Alerts", description: "Check if any SecurityAlerts or AuditLog entries correlate with the drift period.", type: "query", kqlHint: "SecurityAlert | where Entities contains '{spn}' | where TimeGenerated > ago(7d)" },
      { order: 5, title: "Report & Recommend", description: "Generate drift report with score breakdown, corroborating evidence, and remediation recommendations.", type: "report" },
    ],
  },
  {
    playbookId: "pb-exposure-assessment",
    title: "Vulnerability & Exposure Assessment",
    category: "exposure" as const,
    description: "Full organizational security posture assessment: CVE vulnerabilities, security configuration compliance, end-of-support software, critical assets, attack paths, and Defender device health. Based on the exposure-investigation skill.",
    triggerKeywords: "vulnerability report, exposure assessment, CVE analysis, security posture, patch management, attack paths",
    severity: "high" as const,
    estimatedMinutes: 45,
    sourceSkill: "exposure-investigation",
    steps: [
      { order: 1, title: "CVE Vulnerability Inventory", description: "Enumerate all known vulnerabilities with severity distribution, exploitability flags, and CVSS scores.", type: "query", kqlHint: "DeviceTvmSoftwareVulnerabilities | where Timestamp > ago(1d) | summarize DeviceCount=dcount(DeviceId) by CveId, VulnerabilitySeverityLevel, IsExploitAvailable" },
      { order: 2, title: "Security Configuration Compliance", description: "Assess OS, network, security controls, and application configuration compliance across all devices.", type: "query" },
      { order: 3, title: "End-of-Support Software", description: "Identify software past end-of-support dates with affected device counts.", type: "query" },
      { order: 4, title: "Critical Asset Mapping", description: "Enumerate critical assets from ExposureGraphNodes: internet-facing, RCE/privesc flags, criticality levels.", type: "query" },
      { order: 5, title: "Attack Path Analysis", description: "Map multi-hop attack paths from vulnerable assets to critical targets using ExposureGraphEdges.", type: "analysis" },
      { order: 6, title: "Generate Posture Report", description: "Compile comprehensive posture report with executive summary, detailed findings, and prioritized remediation plan.", type: "report" },
    ],
  },
  {
    playbookId: "pb-email-posture",
    title: "Email Threat Protection Posture",
    category: "email" as const,
    description: "Assess email security effectiveness: inbound mail flow, threat composition, phishing detection rates, DMARC/DKIM/SPF compliance, ZAP remediation, Safe Links protection, and attachment analysis. Based on the email-threat-posture skill.",
    triggerKeywords: "email security, phishing report, email posture, DMARC report, ZAP effectiveness, Safe Links",
    severity: "medium" as const,
    estimatedMinutes: 30,
    sourceSkill: "email-threat-posture",
    steps: [
      { order: 1, title: "Mail Flow Overview", description: "Analyze inbound email volume, daily trends, and top senders over the reporting period.", type: "query", kqlHint: "EmailEvents | where Timestamp > ago(30d) | where EmailDirection == 'Inbound' | summarize TotalEmails=count(), ThreatsDetected=countif(ThreatTypes != '') by bin(Timestamp, 1d)" },
      { order: 2, title: "Threat Composition", description: "Break down detected threats by type: phishing, spam, malware, BEC. Calculate detection rates.", type: "query" },
      { order: 3, title: "Email Authentication Audit", description: "Assess DMARC, DKIM, SPF, and CompAuth pass rates. Identify domains failing authentication.", type: "query" },
      { order: 4, title: "Post-Delivery Remediation", description: "Evaluate ZAP effectiveness: how many threats were remediated post-delivery, success vs failure rates.", type: "query" },
      { order: 5, title: "Safe Links & Attachments", description: "Analyze URL click protection and attachment scanning effectiveness.", type: "query" },
      { order: 6, title: "Generate Protection Score", description: "Calculate composite email protection score and generate executive report with improvement recommendations.", type: "report" },
    ],
  },
  {
    playbookId: "pb-identity-posture",
    title: "Identity Security Posture Audit",
    category: "identity" as const,
    description: "Comprehensive identity fabric assessment: account inventory across providers, privileged account audit, stale account hygiene, password posture, risk distribution, and multi-provider identity linking. Based on the identity-posture skill.",
    triggerKeywords: "identity posture, privileged accounts, stale accounts, password hygiene, identity audit, account inventory",
    severity: "medium" as const,
    estimatedMinutes: 35,
    sourceSkill: "identity-posture",
    steps: [
      { order: 1, title: "Identity Inventory", description: "Count accounts by provider (Entra ID, AD, Okta, etc.), type (user, service, managed identity), and status (active, disabled, deleted).", type: "query", kqlHint: "IdentityAccountInfo | summarize AccountCount=count() by AccountProvider, AccountType, IsAccountEnabled" },
      { order: 2, title: "Privileged Account Audit", description: "Enumerate all accounts with elevated roles. Check for permanent vs eligible assignments and cross-provider privilege.", type: "query" },
      { order: 3, title: "Stale Account Detection", description: "Identify enabled accounts with no sign-in activity in 90+ days. Check for deleted accounts retaining permissions.", type: "query" },
      { order: 4, title: "Password Posture", description: "Assess password age distribution, PasswordNeverExpires flags, and PasswordNotRequired flags across AD accounts.", type: "query" },
      { order: 5, title: "Risk & Recommendations", description: "Summarize identity risk distribution, highlight critical findings, and provide prioritized remediation steps.", type: "report" },
    ],
  },
];

// ─── Router ──────────────────────────────────────────────────────────────────
export const securityInvestigatorRouter = router({

  // ── KQL Query Library ────────────────────────────────────────────────────

  kqlGetAll: protectedProcedure
    .input(z.object({
      domain: z.string().optional(),
      search: z.string().optional(),
      severity: z.string().optional(),
      limit: z.number().min(1).max(200).default(100),
      offset: z.number().min(0).default(0),
    }).optional())
    .query(async ({ ctx, input }) => {
      await ensureSecurityInvestigatorTables();
      const domain = input?.domain;
      const search = input?.search;
      const severity = input?.severity;
      const limit = input?.limit ?? 100;
      const offset = input?.offset ?? 0;
      let where = "WHERE tenantId = ?";
      const params: any[] = [ctx.user.tenantId ?? 1];      if (domain) { where += " AND domain = ?"; params.push(domain); }
      if (severity) { where += " AND severity = ?"; params.push(severity); }
      if (search) {
        where += " AND (title LIKE ? OR keywords LIKE ? OR mitreIds LIKE ? OR tables_ LIKE ?)";
        const s = `%${search}%`;
        params.push(s, s, s, s);
      }

      const rows = await rawQuery<any>(
        `SELECT * FROM kql_queries ${where} ORDER BY domain, title LIMIT ? OFFSET ?`,
        [...params, limit, offset]
      ); const [{ total }] = await rawQuery<any>(`SELECT COUNT(*) as total FROM kql_queries ${where}`, params);
      return { queries: rows, total };
    }),

  kqlGetById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const rows = await rawQuery<any>("SELECT * FROM kql_queries WHERE id = ? AND tenantId = ?", [input.id, ctx.user.tenantId ?? 1]);
      if (!rows.length) throw new TRPCError({ code: "NOT_FOUND" });
      return rows[0];
    }),

  kqlCreate: protectedProcedure
    .input(z.object({
      title: z.string().min(1).max(512),
      domain: z.enum(["cloud", "email", "endpoint", "identity", "network", "custom"]),
      kqlCode: z.string().min(1),
      description: z.string().optional(),
      tables: z.string().optional(),
      keywords: z.string().optional(),
      mitreIds: z.string().optional(),
      timeframe: z.string().optional(),
      severity: z.enum(["info", "low", "medium", "high", "critical"]).optional(),
      sourceUrl: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const now = Date.now();
      const queryId = `custom-${now}-${Math.random().toString(36).slice(2, 8)}`;
      await rawExecuteScoped(
        `INSERT INTO kql_queries (queryId, title, domain, kqlCode, description, tables_, keywords, mitreIds, timeframe, severity, author, sourceUrl, verified, tenantId, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
        [queryId, input.title, input.domain, input.kqlCode, input.description ?? "", input.tables ?? "", input.keywords ?? "", input.mitreIds ?? "", input.timeframe ?? "", input.severity ?? "medium", ctx.user.name ?? "Custom", input.sourceUrl ?? "", now, now],
        ctx.user.tenantId ?? 1
      );
      return { success: true, queryId };
    }),

  kqlSeedLibrary: protectedProcedure.mutation(async ({ ctx }) => {
    await ensureSecurityInvestigatorTables();
    const tid = ctx.user.tenantId ?? 1;
    const now = Date.now();
    let seeded = 0;
    for (const q of SEED_KQL_QUERIES) {
      const existing = await rawQuery<any>("SELECT id FROM kql_queries WHERE queryId = ? AND tenantId = ?", [q.queryId, tid]);
      if (existing.length) continue;
      await rawExecute(
        `INSERT INTO kql_queries (queryId, title, domain, kqlCode, description, tables_, keywords, mitreIds, timeframe, severity, author, sourceUrl, verified, tenantId, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
        [q.queryId, q.title, q.domain, `// ${q.title}\n// Tables: ${q.tables}\n// MITRE: ${q.mitreIds}\n// Timeframe: ${q.timeframe}\n\n// Paste your KQL query here or import from the security-investigator repo\n// Source: https://github.com/SCStelz/security-investigator/tree/main/queries`, q.description, q.tables, q.keywords, q.mitreIds, q.timeframe, q.severity, "SCStelz/security-investigator", `https://github.com/SCStelz/security-investigator/tree/main/queries`, tid, now, now]
      );
      seeded++;
    }
    return { seeded, total: SEED_KQL_QUERIES.length };
  }),

  kqlGetStats: protectedProcedure.query(async ({ ctx }) => {
    await ensureSecurityInvestigatorTables();
    const tid = ctx.user.tenantId ?? 1;
    const rows = await rawQuery<any>(
      `SELECT domain, COUNT(*) as count, SUM(verified) as verified FROM kql_queries WHERE tenantId = ? GROUP BY domain`,
      [tid]
    );
    const total = rows.reduce((s: number, r: any) => s + Number(r.count), 0);
    return { byDomain: rows, total };
  }),

  // ── MITRE ATT&CK Coverage Matrix ────────────────────────────────────────

  mitreGetMatrix: protectedProcedure.query(async ({ ctx }) => {
    await ensureSecurityInvestigatorTables();
    const tid = ctx.user.tenantId ?? 1;
    const rows = await rawQuery<any>(
      `SELECT * FROM mitre_coverage WHERE tenantId = ? ORDER BY tacticKey, techniqueId`,
      [tid]
    );
    // Group by tactic
    const matrix: Record<string, any> = {};
    for (const row of rows) {
      if (!matrix[row.tacticKey]) {
        matrix[row.tacticKey] = { tacticName: row.tacticName, techniques: [] };
      }
      matrix[row.tacticKey].techniques.push(row);
    }
    return { matrix, totalRows: rows.length };
  }),

  mitreSeedMatrix: protectedProcedure.mutation(async ({ ctx }) => {
    await ensureSecurityInvestigatorTables();
    const tid = ctx.user.tenantId ?? 1;
    const now = Date.now();
    let seeded = 0;
    for (const tactic of MITRE_TACTICS) {
      for (const tech of tactic.techniques) {
        const existing = await rawQuery<any>(
          "SELECT id FROM mitre_coverage WHERE tacticKey = ? AND techniqueId = ? AND tenantId = ?",
          [tactic.key, tech.id, tid]
        );
        if (existing.length) continue;
        await rawExecute(
          `INSERT INTO mitre_coverage (tacticKey, tacticName, techniqueId, techniqueName, subTechniqueCount, coverageStatus, tenantId, updatedAt)
           VALUES (?, ?, ?, ?, ?, 'none', ?, ?)`,
          [tactic.key, tactic.name, tech.id, tech.name, tech.subTechniques, tid, now]
        );
        seeded++;
      }
    }
    return { seeded };
  }),

  mitreUpdateCoverage: protectedProcedure
    .input(z.object({
      tacticKey: z.string(),
      techniqueId: z.string(),
      coverageStatus: z.enum(["none", "partial", "full"]),
      detectionRuleIds: z.string().optional(),
      kqlQueryIds: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const tid = ctx.user.tenantId ?? 1;
      await rawExecuteScoped(
        `UPDATE mitre_coverage SET coverageStatus = ?, detectionRuleIds = ?, kqlQueryIds = ?, notes = ?, updatedAt = ?
         WHERE tacticKey = ? AND techniqueId = ? AND tenantId = ?`,
        [input.coverageStatus, input.detectionRuleIds ?? null, input.kqlQueryIds ?? null, input.notes ?? null, Date.now(), input.tacticKey, input.techniqueId],
        tid
      );
      return { success: true };
    }),

  mitreGetStats: protectedProcedure.query(async ({ ctx }) => {
    await ensureSecurityInvestigatorTables();
    const tid = ctx.user.tenantId ?? 1;
    const rows = await rawQuery<any>(
      `SELECT coverageStatus, COUNT(*) as count FROM mitre_coverage WHERE tenantId = ? GROUP BY coverageStatus`,
      [tid]
    );
    const byTactic = await rawQuery<any>(
      `SELECT tacticKey, tacticName,
        SUM(CASE WHEN coverageStatus = 'full' THEN 1 ELSE 0 END) as full_count,
        SUM(CASE WHEN coverageStatus = 'partial' THEN 1 ELSE 0 END) as partial_count,
        SUM(CASE WHEN coverageStatus = 'none' THEN 1 ELSE 0 END) as none_count,
        COUNT(*) as total
       FROM mitre_coverage WHERE tenantId = ? GROUP BY tacticKey, tacticName`,
      [tid]
    );
    return { overall: rows, byTactic };
  }),

  // ── IoC Lookup Tool ──────────────────────────────────────────────────────

  iocLookup: protectedProcedure
    .input(z.object({
      indicator: z.string().min(1).max(1024),
      indicatorType: z.enum(["ip", "domain", "url", "hash", "email"]),
    }))
    .mutation(async ({ ctx, input }) => {
      await ensureSecurityInvestigatorTables();
      const now = Date.now();
      const tid = ctx.user.tenantId ?? 1;

      // ── Step 1: Live Threat Intel Enrichment ──────────────────────────────
      const enrichment: Record<string, any> = {};
      const enrichmentSources: string[] = [];

      // Fetch from public threat intel APIs in parallel (no API key required)
      const enrichmentPromises: Promise<void>[] = [];

      // AbuseIPDB check (for IPs) — using ip-api.com as free alternative
      if (input.indicatorType === "ip") {
        enrichmentPromises.push(
          fetch(`http://ip-api.com/json/${encodeURIComponent(input.indicator)}?fields=status,message,country,countryCode,region,regionName,city,zip,lat,lon,timezone,isp,org,as,asname,reverse,mobile,proxy,hosting,query`)
            .then(r => r.json())
            .then(data => {
              if (data.status === "success") {
                enrichment.geoip = {
                  country: data.country,
                  countryCode: data.countryCode,
                  region: data.regionName,
                  city: data.city,
                  lat: data.lat,
                  lon: data.lon,
                  isp: data.isp,
                  org: data.org,
                  as: data.as,
                  asName: data.asname,
                  reverse: data.reverse,
                  isProxy: data.proxy,
                  isHosting: data.hosting,
                  isMobile: data.mobile,
                };
                enrichmentSources.push("ip-api.com (GeoIP)");
              }
            })
            .catch(() => {})
        );

        // Check against public blocklists via DNS-based lookup
        enrichmentPromises.push(
          fetch(`https://api.blocklist.de/api.php?ip=${encodeURIComponent(input.indicator)}&start=1`)
            .then(r => r.text())
            .then(text => {
              enrichment.blocklist = {
                listed: text.includes("attacks:"),
                rawResponse: text.slice(0, 500),
              };
              enrichmentSources.push("blocklist.de");
            })
            .catch(() => {})
        );
      }

      // Domain/URL WHOIS-style lookup via public API
      if (input.indicatorType === "domain" || input.indicatorType === "url") {
        const domainToCheck = input.indicatorType === "url"
          ? (() => { try { return new URL(input.indicator).hostname; } catch { return input.indicator; } })()
          : input.indicator;

        enrichmentPromises.push(
          fetch(`https://dns.google/resolve?name=${encodeURIComponent(domainToCheck)}&type=A`)
            .then(r => r.json())
            .then(data => {
              enrichment.dns = {
                resolvedIPs: data.Answer?.map((a: any) => a.data) ?? [],
                status: data.Status === 0 ? "resolved" : "nxdomain",
                dnssec: data.AD ?? false,
              };
              enrichmentSources.push("Google DNS");
            })
            .catch(() => {})
        );

        // Check if domain is in common TLD abuse lists
        enrichmentPromises.push(
          fetch(`https://urlhaus-api.abuse.ch/v1/host/`, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: `host=${encodeURIComponent(domainToCheck)}`,
          })
            .then(r => r.json())
            .then(data => {
              enrichment.urlhaus = {
                queryStatus: data.query_status,
                urlCount: data.url_count ?? 0,
                urls: (data.urls ?? []).slice(0, 5).map((u: any) => ({
                  url: u.url,
                  status: u.url_status,
                  threat: u.threat,
                  dateAdded: u.date_added,
                  tags: u.tags,
                })),
              };
              enrichmentSources.push("URLhaus (abuse.ch)");
            })
            .catch(() => {})
        );
      }

      // URL-specific check via URLhaus
      if (input.indicatorType === "url") {
        enrichmentPromises.push(
          fetch(`https://urlhaus-api.abuse.ch/v1/url/`, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: `url=${encodeURIComponent(input.indicator)}`,
          })
            .then(r => r.json())
            .then(data => {
              enrichment.urlhausUrl = {
                queryStatus: data.query_status,
                threat: data.threat ?? "unknown",
                urlStatus: data.url_status ?? "unknown",
                dateAdded: data.date_added,
                tags: data.tags,
                payloads: (data.payloads ?? []).slice(0, 3).map((p: any) => ({
                  filename: p.filename,
                  fileType: p.file_type,
                  signature: p.signature,
                  sha256: p.sha256_hash,
                })),
              };
              enrichmentSources.push("URLhaus URL check");
            })
            .catch(() => {})
        );
      }

      // Hash lookup via MalwareBazaar
      if (input.indicatorType === "hash") {
        enrichmentPromises.push(
          fetch(`https://mb-api.abuse.ch/api/v1/`, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: `query=get_info&hash=${encodeURIComponent(input.indicator)}`,
          })
            .then(r => r.json())
            .then(data => {
              if (data.query_status === "ok" && data.data?.[0]) {
                const sample = data.data[0];
                enrichment.malwareBazaar = {
                  fileName: sample.file_name,
                  fileType: sample.file_type,
                  fileSize: sample.file_size,
                  signature: sample.signature,
                  tags: sample.tags,
                  firstSeen: sample.first_seen,
                  lastSeen: sample.last_seen,
                  deliveryMethod: sample.delivery_method,
                  intelligenceSource: sample.intelligence?.clamav ?? [],
                };
                enrichmentSources.push("MalwareBazaar (abuse.ch)");
              }
            })
            .catch(() => {})
        );
      }

      // VirusTotal enrichment (optional — requires VIRUSTOTAL_API_KEY env var)
      const vtApiKey = process.env.VIRUSTOTAL_API_KEY ?? "";
      if (vtApiKey) {
        // IP lookup
        if (input.indicatorType === "ip") {
          enrichmentPromises.push(
            fetch(`https://www.virustotal.com/api/v3/ip_addresses/${encodeURIComponent(input.indicator)}`, {
              headers: { "x-apikey": vtApiKey },
            })
              .then(r => r.json())
              .then(data => {
                if (data.data?.attributes) {
                  const attrs = data.data.attributes;
                  const stats = attrs.last_analysis_stats ?? {};
                  enrichment.virusTotal = {
                    detections: stats.malicious ?? 0,
                    undetected: stats.undetected ?? 0,
                    harmless: stats.harmless ?? 0,
                    suspicious: stats.suspicious ?? 0,
                    totalEngines: (stats.malicious ?? 0) + (stats.undetected ?? 0) + (stats.harmless ?? 0) + (stats.suspicious ?? 0),
                    reputation: attrs.reputation ?? 0,
                    asOwner: attrs.as_owner ?? "",
                    country: attrs.country ?? "",
                    network: attrs.network ?? "",
                    lastAnalysisDate: attrs.last_analysis_date ? new Date(attrs.last_analysis_date * 1000).toISOString() : null,
                    tags: attrs.tags ?? [],
                  };
                  enrichmentSources.push("VirusTotal");
                }
              })
              .catch(() => {})
          );
        }

        // Domain lookup
        if (input.indicatorType === "domain") {
          enrichmentPromises.push(
            fetch(`https://www.virustotal.com/api/v3/domains/${encodeURIComponent(input.indicator)}`, {
              headers: { "x-apikey": vtApiKey },
            })
              .then(r => r.json())
              .then(data => {
                if (data.data?.attributes) {
                  const attrs = data.data.attributes;
                  const stats = attrs.last_analysis_stats ?? {};
                  enrichment.virusTotal = {
                    detections: stats.malicious ?? 0,
                    undetected: stats.undetected ?? 0,
                    harmless: stats.harmless ?? 0,
                    suspicious: stats.suspicious ?? 0,
                    totalEngines: (stats.malicious ?? 0) + (stats.undetected ?? 0) + (stats.harmless ?? 0) + (stats.suspicious ?? 0),
                    reputation: attrs.reputation ?? 0,
                    registrar: attrs.registrar ?? "",
                    creationDate: attrs.creation_date ? new Date(attrs.creation_date * 1000).toISOString() : null,
                    lastAnalysisDate: attrs.last_analysis_date ? new Date(attrs.last_analysis_date * 1000).toISOString() : null,
                    categories: attrs.categories ?? {},
                    tags: attrs.tags ?? [],
                  };
                  enrichmentSources.push("VirusTotal");
                }
              })
              .catch(() => {})
          );
        }

        // URL lookup (submit for scan then get report)
        if (input.indicatorType === "url") {
          const urlId = Buffer.from(input.indicator).toString("base64url");
          enrichmentPromises.push(
            fetch(`https://www.virustotal.com/api/v3/urls/${urlId}`, {
              headers: { "x-apikey": vtApiKey },
            })
              .then(r => r.json())
              .then(data => {
                if (data.data?.attributes) {
                  const attrs = data.data.attributes;
                  const stats = attrs.last_analysis_stats ?? {};
                  enrichment.virusTotal = {
                    detections: stats.malicious ?? 0,
                    undetected: stats.undetected ?? 0,
                    harmless: stats.harmless ?? 0,
                    suspicious: stats.suspicious ?? 0,
                    totalEngines: (stats.malicious ?? 0) + (stats.undetected ?? 0) + (stats.harmless ?? 0) + (stats.suspicious ?? 0),
                    reputation: attrs.reputation ?? 0,
                    lastAnalysisDate: attrs.last_analysis_date ? new Date(attrs.last_analysis_date * 1000).toISOString() : null,
                    categories: attrs.categories ?? {},
                    tags: attrs.tags ?? [],
                    lastFinalUrl: attrs.last_final_url ?? "",
                  };
                  enrichmentSources.push("VirusTotal");
                }
              })
              .catch(() => {})
          );
        }

        // Hash lookup (file report)
        if (input.indicatorType === "hash") {
          enrichmentPromises.push(
            fetch(`https://www.virustotal.com/api/v3/files/${encodeURIComponent(input.indicator)}`, {
              headers: { "x-apikey": vtApiKey },
            })
              .then(r => r.json())
              .then(data => {
                if (data.data?.attributes) {
                  const attrs = data.data.attributes;
                  const stats = attrs.last_analysis_stats ?? {};
                  enrichment.virusTotal = {
                    detections: stats.malicious ?? 0,
                    undetected: stats.undetected ?? 0,
                    harmless: stats.harmless ?? 0,
                    suspicious: stats.suspicious ?? 0,
                    totalEngines: (stats.malicious ?? 0) + (stats.undetected ?? 0) + (stats.harmless ?? 0) + (stats.suspicious ?? 0),
                    reputation: attrs.reputation ?? 0,
                    fileName: attrs.meaningful_name ?? attrs.names?.[0] ?? "",
                    fileType: attrs.type_description ?? "",
                    fileSize: attrs.size ?? 0,
                    sha256: attrs.sha256 ?? "",
                    md5: attrs.md5 ?? "",
                    firstSubmission: attrs.first_submission_date ? new Date(attrs.first_submission_date * 1000).toISOString() : null,
                    lastAnalysisDate: attrs.last_analysis_date ? new Date(attrs.last_analysis_date * 1000).toISOString() : null,
                    tags: attrs.tags ?? [],
                    popularThreatClassification: attrs.popular_threat_classification?.suggested_threat_label ?? "",
                  };
                  enrichmentSources.push("VirusTotal");
                }
              })
              .catch(() => {})
          );
        }
      }

      // ThreatFox lookup for all types
      enrichmentPromises.push(
        fetch(`https://threatfox-api.abuse.ch/api/v1/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: "search_ioc", search_term: input.indicator }),
        })
          .then(r => r.json())
          .then(data => {
            if (data.query_status === "ok" && data.data?.length) {
              enrichment.threatFox = {
                iocCount: data.data.length,
                entries: data.data.slice(0, 5).map((e: any) => ({
                  iocType: e.ioc_type,
                  threatType: e.threat_type,
                  malware: e.malware_printable,
                  confidence: e.confidence_level,
                  firstSeen: e.first_seen_utc,
                  lastSeen: e.last_seen_utc,
                  tags: e.tags,
                  reporter: e.reporter,
                })),
              };
              enrichmentSources.push("ThreatFox (abuse.ch)");
            }
          })
          .catch(() => {})
      );

      // Wait for all enrichment calls (with 8s timeout)
      await Promise.race([
        Promise.allSettled(enrichmentPromises),
        new Promise(resolve => setTimeout(resolve, 8000)),
      ]);

      // ── Step 2: AI Analysis with enrichment context ───────────────────────
      const enrichmentContext = Object.keys(enrichment).length > 0
        ? `\n\nLive threat intelligence enrichment data:\n${JSON.stringify(enrichment, null, 2)}\n\nSources queried: ${enrichmentSources.join(", ")}`
        : "\n\nNo live enrichment data was available for this indicator.";

      const llmResponse = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a senior security analyst specializing in threat intelligence and indicator-of-compromise analysis. Analyze the given indicator using both your knowledge and the live enrichment data provided. Be factual — if you don't have specific threat intel on this indicator, say so. Do NOT fabricate threat data.

IMPORTANT: Incorporate the live enrichment data into your analysis. If the indicator appears in blocklists, URLhaus, MalwareBazaar, or ThreatFox, factor that into your verdict and confidence score.

Return your analysis as JSON with this structure:
{
  "verdict": "clean" | "suspicious" | "malicious" | "unknown",
  "confidenceScore": 0-100,
  "summary": "Brief one-line verdict",
  "analysis": "Detailed analysis paragraph incorporating enrichment findings",
  "riskFactors": ["list of risk factors identified"],
  "recommendations": ["list of recommended actions"],
  "relatedMitre": ["T1234", "T5678"],
  "knownAssociations": "Any known threat actor or campaign associations"
}`
          },
          {
            role: "user",
            content: `Analyze this ${input.indicatorType} indicator: ${input.indicator}${enrichmentContext}`
          }
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "ioc_analysis",
            strict: true,
            schema: {
              type: "object",
              properties: {
                verdict: { type: "string", enum: ["clean", "suspicious", "malicious", "unknown"] },
                confidenceScore: { type: "integer" },
                summary: { type: "string" },
                analysis: { type: "string" },
                riskFactors: { type: "array", items: { type: "string" } },
                recommendations: { type: "array", items: { type: "string" } },
                relatedMitre: { type: "array", items: { type: "string" } },
                knownAssociations: { type: "string" },
              },
              required: ["verdict", "confidenceScore", "summary", "analysis", "riskFactors", "recommendations", "relatedMitre", "knownAssociations"],
              additionalProperties: false,
            },
          },
        },
      });

      let aiResult: any = {};
      try {
        aiResult = JSON.parse(String(llmResponse.choices?.[0]?.message?.content ?? "{}"));
      } catch { aiResult = { verdict: "unknown", confidenceScore: 0, summary: "Analysis failed", analysis: "", riskFactors: [], recommendations: [], relatedMitre: [], knownAssociations: "" }; }

      // Attach enrichment metadata to the result
      aiResult.enrichment = enrichment;
      aiResult.enrichmentSources = enrichmentSources;

      // Store the lookup
      await rawExecuteScoped(
        `INSERT INTO ioc_lookups (indicator, indicatorType, verdict, confidenceScore, enrichmentData, aiAnalysis, lookupBy, tenantId, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [input.indicator, input.indicatorType, aiResult.verdict ?? "unknown", aiResult.confidenceScore ?? 0, JSON.stringify({ ...enrichment, sources: enrichmentSources }), aiResult.analysis ?? "", ctx.user.id, now],
        tid
      );

      return aiResult;
    }),

  iocGetHistory: protectedProcedure
    .input(z.object({
      limit: z.number().min(1).max(100).default(50),
      indicatorType: z.string().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      await ensureSecurityInvestigatorTables();
      const indicatorType = input?.indicatorType;
      const limit = input?.limit ?? 50;
      let where = "WHERE tenantId = ?";
      const params: any[] = [ctx.user.tenantId ?? 1];
      if (indicatorType) { where += " AND indicatorType = ?"; params.push(indicatorType); }
      const rows = await rawQuery<any>(
        `SELECT * FROM ioc_lookups ${where} ORDER BY createdAt DESC LIMIT ?`,
        [...params, limit]
      );
      return rows;
    }),

  // ── Investigation Playbooks ──────────────────────────────────────────────

  playbookGetAll: protectedProcedure
    .input(z.object({
      category: z.string().optional(),
      search: z.string().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      await ensureSecurityInvestigatorTables();
      const category = input?.category;
      const searchTerm = input?.search;
      let where = "WHERE tenantId = ?";
      const params: any[] = [ctx.user.tenantId ?? 1];
      if (category) { where += " AND category = ?"; params.push(category); }
      if (searchTerm) {
        where += " AND (title LIKE ? OR description LIKE ? OR triggerKeywords LIKE ?)";
        const s = `%${searchTerm}%`;
        params.push(s, s, s);
      }
      const rows = await rawQuery<any>(
        `SELECT * FROM investigation_playbooks ${where} ORDER BY category, title`,
        params
      );
      // Parse JSON fields
      return rows.map((r: any) => ({
        ...r,
        steps: typeof r.steps === "string" ? JSON.parse(r.steps) : r.steps,
        kqlTemplates: r.kqlTemplates ? (typeof r.kqlTemplates === "string" ? JSON.parse(r.kqlTemplates) : r.kqlTemplates) : null,
      }));
    }),

  playbookGetById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const rows = await rawQuery<any>("SELECT * FROM investigation_playbooks WHERE id = ? AND tenantId = ?", [input.id, ctx.user.tenantId ?? 1]);
      if (!rows.length) throw new TRPCError({ code: "NOT_FOUND" });
      const r = rows[0];
      return {
        ...r,
        steps: typeof r.steps === "string" ? JSON.parse(r.steps) : r.steps,
        kqlTemplates: r.kqlTemplates ? (typeof r.kqlTemplates === "string" ? JSON.parse(r.kqlTemplates) : r.kqlTemplates) : null,
      };
    }),

  playbookSeedLibrary: protectedProcedure.mutation(async ({ ctx }) => {
    await ensureSecurityInvestigatorTables();
    const tid = ctx.user.tenantId ?? 1;
    const now = Date.now();
    let seeded = 0;
    for (const pb of SEED_PLAYBOOKS) {
      const existing = await rawQuery<any>("SELECT id FROM investigation_playbooks WHERE playbookId = ? AND tenantId = ?", [pb.playbookId, tid]);
      if (existing.length) continue;
      await rawExecute(
        `INSERT INTO investigation_playbooks (playbookId, title, category, description, triggerKeywords, steps, severity, estimatedMinutes, sourceSkill, enabled, tenantId, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
        [pb.playbookId, pb.title, pb.category, pb.description, pb.triggerKeywords, JSON.stringify(pb.steps), pb.severity, pb.estimatedMinutes, pb.sourceSkill, tid, now, now]
      );
      seeded++;
    }
    return { seeded, total: SEED_PLAYBOOKS.length };
  }),

  playbookCreate: protectedProcedure
    .input(z.object({
      title: z.string().min(1).max(512),
      category: z.enum(["incident", "user", "device", "ioc", "identity", "email", "exposure", "authentication", "scope_drift", "honeypot", "custom"]),
      description: z.string().optional(),
      triggerKeywords: z.string().optional(),
      steps: z.array(z.object({
        order: z.number(),
        title: z.string(),
        description: z.string(),
        type: z.enum(["query", "analysis", "investigation", "report"]),
        kqlHint: z.string().optional(),
      })),
      severity: z.enum(["info", "low", "medium", "high", "critical"]).optional(),
      estimatedMinutes: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const now = Date.now();
      const playbookId = `custom-${now}-${Math.random().toString(36).slice(2, 8)}`;
      await rawExecuteScoped(
        `INSERT INTO investigation_playbooks (playbookId, title, category, description, triggerKeywords, steps, severity, estimatedMinutes, sourceSkill, enabled, tenantId, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'custom', 1, ?, ?, ?)`,
        [playbookId, input.title, input.category, input.description ?? "", input.triggerKeywords ?? "", JSON.stringify(input.steps), input.severity ?? "medium", input.estimatedMinutes ?? 30, now, now],
        ctx.user.tenantId ?? 1
      );
      return { success: true, playbookId };
    }),

  playbookGetStats: protectedProcedure.query(async ({ ctx }) => {
    await ensureSecurityInvestigatorTables();
    const tid = ctx.user.tenantId ?? 1;
    const rows = await rawQuery<any>(
      `SELECT category, COUNT(*) as count FROM investigation_playbooks WHERE tenantId = ? AND enabled = 1 GROUP BY category`,
      [tid]
    );
    const total = rows.reduce((s: number, r: any) => s + Number(r.count), 0);
    return { byCategory: rows, total };
  }),

  // ─── STIX/TAXII Feed Ingestion ──────────────────────────────────────────────

  stixFeedList: protectedProcedure.query(async ({ ctx }) => {
    await ensureStixTables();
    const tid = ctx.user.tenantId ?? 1;
    const feeds = await rawQuery<any>(
      `SELECT * FROM stix_feeds WHERE tenantId = ? ORDER BY createdAt DESC`,
      [tid]
    );
    return feeds.map((f: any) => ({
      ...f,
      lastIocCount: Number(f.lastIocCount ?? 0),
      totalIngested: Number(f.totalIngested ?? 0),
      enabled: Boolean(f.enabled),
    }));
  }),

  stixFeedAdd: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(256),
      feedUrl: z.string().url(),
      feedType: z.enum(["taxii2", "stix_bundle", "misp_json", "csv_ioc"]),
      collectionId: z.string().optional(),
      apiKey: z.string().optional(),
      pollIntervalMinutes: z.number().min(5).max(1440).default(60),
      autoImport: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      await ensureStixTables();
      const tid = ctx.user.tenantId ?? 1;
      const now = Date.now();
      await rawExecuteScoped(
        `INSERT INTO stix_feeds (name, feedUrl, feedType, collectionId, apiKey, pollIntervalMinutes, autoImport, enabled, lastIocCount, totalIngested, tenantId, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0, 0, ?, ?, ?)`,
        [input.name, input.feedUrl, input.feedType, input.collectionId ?? "", input.apiKey ?? "", input.pollIntervalMinutes, input.autoImport ? 1 : 0, now, now],
        tid
      );
      return { success: true };
    }),

  stixFeedDelete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await ensureStixTables();
      const tid = ctx.user.tenantId ?? 1;
      await rawExecuteScoped(
        `DELETE FROM stix_feeds WHERE id = ? AND tenantId = ?`,
        [input.id],
        tid
      );
      return { success: true };
    }),

  stixFeedToggle: protectedProcedure
    .input(z.object({ id: z.number(), enabled: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      await ensureStixTables();
      const tid = ctx.user.tenantId ?? 1;
      await rawExecuteScoped(
        `UPDATE stix_feeds SET enabled = ?, updatedAt = ? WHERE id = ? AND tenantId = ?`,
        [input.enabled ? 1 : 0, Date.now(), input.id],
        tid
      );
      return { success: true };
    }),

  stixFeedPollNow: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await ensureStixTables();
      const tid = ctx.user.tenantId ?? 1;
      const [feed] = await rawQuery<any>(
        `SELECT * FROM stix_feeds WHERE id = ? AND tenantId = ?`,
        [input.id, tid]
      );
      if (!feed) throw new TRPCError({ code: "NOT_FOUND", message: "Feed not found" });

      // Attempt to fetch the feed
      let iocs: Array<{ type: string; value: string; confidence: number; tags: string[]; source: string }> = [];
      try {
        const headers: Record<string, string> = { "Accept": "application/json" };
        if (feed.apiKey) headers["Authorization"] = `Bearer ${feed.apiKey}`;

        const resp = await Promise.race([
          fetch(feed.feedUrl, { headers }),
          new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 15000)),
        ]);
        const data = await resp.json();

        // Parse based on feed type
        if (feed.feedType === "stix_bundle" && data.objects) {
          for (const obj of data.objects) {
            if (obj.type === "indicator" && obj.pattern) {
              const patternMatch = obj.pattern.match(/\[([a-z-]+):value\s*=\s*'([^']+)'\]/);
              if (patternMatch) {
                const stixType = patternMatch[1];
                const value = patternMatch[2];
                const typeMap: Record<string, string> = {
                  "ipv4-addr": "ip", "ipv6-addr": "ip", "domain-name": "domain",
                  "url": "url", "file": "hash", "email-addr": "email",
                };
                iocs.push({
                  type: typeMap[stixType] ?? "unknown",
                  value,
                  confidence: obj.confidence ?? 50,
                  tags: obj.labels ?? [],
                  source: feed.name,
                });
              }
            }
          }
        } else if (feed.feedType === "misp_json" && data.Event) {
          const attrs = data.Event.Attribute ?? data.Event?.attributes ?? [];
          for (const attr of attrs) {
            const typeMap: Record<string, string> = {
              "ip-src": "ip", "ip-dst": "ip", "domain": "domain",
              "url": "url", "md5": "hash", "sha256": "hash", "sha1": "hash",
              "email-src": "email",
            };
            if (typeMap[attr.type]) {
              iocs.push({
                type: typeMap[attr.type],
                value: attr.value,
                confidence: 70,
                tags: attr.Tag?.map((t: any) => t.name) ?? [],
                source: feed.name,
              });
            }
          }
        } else if (feed.feedType === "csv_ioc") {
          // Try to parse as CSV text
          const text = typeof data === "string" ? data : JSON.stringify(data);
          const lines = text.split("\n").filter((l: string) => l.trim() && !l.startsWith("#"));
          for (const line of lines.slice(0, 500)) {
            const val = line.split(",")[0]?.trim();
            if (!val) continue;
            let iocType = "unknown";
            if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(val)) iocType = "ip";
            else if (/^[a-f0-9]{32,64}$/i.test(val)) iocType = "hash";
            else if (val.includes(".") && !val.includes("/")) iocType = "domain";
            else if (val.startsWith("http")) iocType = "url";
            if (iocType !== "unknown") {
              iocs.push({ type: iocType, value: val, confidence: 50, tags: [], source: feed.name });
            }
          }
        } else if (feed.feedType === "taxii2") {
          // TAXII 2.x collection endpoint
          const objects = data.objects ?? [];
          for (const obj of objects) {
            if (obj.type === "indicator" && obj.pattern) {
              const pm = obj.pattern.match(/\[([a-z-]+):value\s*=\s*'([^']+)'\]/);
              if (pm) {
                const typeMap: Record<string, string> = {
                  "ipv4-addr": "ip", "domain-name": "domain", "url": "url", "file": "hash",
                };
                iocs.push({
                  type: typeMap[pm[1]] ?? "unknown",
                  value: pm[2],
                  confidence: obj.confidence ?? 50,
                  tags: obj.labels ?? [],
                  source: feed.name,
                });
              }
            }
          }
        }
      } catch (err: any) {
        // Update feed with error
        await rawExecuteScoped(
          `UPDATE stix_feeds SET lastError = ?, lastPolledAt = ?, updatedAt = ? WHERE id = ? AND tenantId = ?`,
          [err.message ?? "Fetch failed", Date.now(), Date.now(), input.id],
          tid
        );
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: `Feed poll failed: ${err.message}` });
      }

      // Store IoCs in ioc_lookups table for cross-referencing
      const now = Date.now();
      let imported = 0;
      for (const ioc of iocs.slice(0, 1000)) {
        try {
          await rawExecuteScoped(
            `INSERT IGNORE INTO ioc_lookups (indicator, indicatorType, verdict, confidenceScore, analysis, enrichment, enrichmentSources, riskFactors, recommendations, mitreIds, tenantId, createdAt)
             VALUES (?, ?, 'unknown', ?, ?, '{}', ?, '[]', '[]', '[]', ?, ?)`,
            [ioc.value, ioc.type, ioc.confidence, `Imported from STIX/TAXII feed: ${ioc.source}. Tags: ${ioc.tags.join(", ") || "none"}`, JSON.stringify([ioc.source]), now],
            tid
          );
          imported++;
        } catch {}
      }

      // Update feed stats
      await rawExecuteScoped(
        `UPDATE stix_feeds SET lastIocCount = ?, totalIngested = totalIngested + ?, lastPolledAt = ?, lastError = NULL, updatedAt = ? WHERE id = ? AND tenantId = ?`,
        [iocs.length, imported, now, now, input.id],
        tid
      );

      return { success: true, totalParsed: iocs.length, imported, feedName: feed.name };
    }),

  // ─── Automated Threat Report ────────────────────────────────────────────────

  threatReportGenerate: protectedProcedure
    .input(z.object({
      title: z.string().min(1).max(256),
      iocIds: z.array(z.number()).min(1).max(50),
      includeEnrichment: z.boolean().default(true),
      includeRecommendations: z.boolean().default(true),
      format: z.enum(["executive", "technical", "full"]).default("full"),
    }))
    .mutation(async ({ ctx, input }) => {
      await ensureSecurityInvestigatorTables();
      const tid = ctx.user.tenantId ?? 1;

      // Fetch the selected IoC lookups
      const placeholders = input.iocIds.map(() => "?").join(",");
      const iocs = await rawQuery<any>(
        `SELECT * FROM ioc_lookups WHERE id IN (${placeholders}) AND tenantId = ?`,
        [...input.iocIds, tid]
      );

      if (iocs.length === 0) throw new TRPCError({ code: "NOT_FOUND", message: "No IoC lookups found" });

      // Build context for the LLM
      const iocSummaries = iocs.map((ioc: any) => {
        let enrichment = {};
        try { enrichment = JSON.parse(ioc.enrichment || "{}"); } catch {}
        let riskFactors: string[] = [];
        try { riskFactors = JSON.parse(ioc.riskFactors || "[]"); } catch {}
        let recommendations: string[] = [];
        try { recommendations = JSON.parse(ioc.recommendations || "[]"); } catch {}
        let mitreIds: string[] = [];
        try { mitreIds = JSON.parse(ioc.mitreIds || "[]"); } catch {}

        return {
          indicator: ioc.indicator,
          type: ioc.indicatorType,
          verdict: ioc.verdict,
          confidence: ioc.confidenceScore,
          analysis: ioc.analysis,
          enrichment: input.includeEnrichment ? enrichment : undefined,
          riskFactors: input.includeRecommendations ? riskFactors : undefined,
          recommendations: input.includeRecommendations ? recommendations : undefined,
          mitreIds,
          lookupDate: new Date(Number(ioc.createdAt)).toISOString(),
        };
      });

      const formatInstructions: Record<string, string> = {
        executive: "Write a concise executive summary (1-2 pages) suitable for C-suite leadership. Focus on business impact, risk level, and high-level recommendations. Avoid technical jargon.",
        technical: "Write a detailed technical report suitable for SOC analysts and incident responders. Include IoC details, MITRE ATT&CK mappings, enrichment data, detection signatures, and remediation steps.",
        full: "Write a comprehensive threat intelligence report with both executive summary and technical details. Include sections for: Executive Summary, Threat Overview, IoC Analysis, MITRE ATT&CK Mapping, Enrichment Data, Risk Assessment, Recommendations, and Appendix.",
      };

      const resp = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a senior threat intelligence analyst generating a professional threat report.
${formatInstructions[input.format]}

Format the report in Markdown with clear sections, tables where appropriate, and actionable intelligence.
Include a threat severity rating (Critical/High/Medium/Low) based on the aggregate findings.
Date the report as: ${new Date().toISOString().split("T")[0]}
Report title: ${input.title}`,
          },
          {
            role: "user",
            content: `Generate a threat report based on these ${iocs.length} IoC analyses:\n\n${JSON.stringify(iocSummaries, null, 2)}`,
          },
        ],
      });

      const reportContent = resp.choices?.[0]?.message?.content ?? "Report generation failed.";

      // Save the report
      const now = Date.now();
      const reportId = `TR-${now}-${Math.random().toString(36).slice(2, 8)}`;
      await ensureThreatReportTable();
      await rawExecuteScoped(
        `INSERT INTO threat_reports (reportId, title, format, content, iocCount, severity, generatedBy, tenantId, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [reportId, input.title, input.format, reportContent, iocs.length, "high", ctx.user.name ?? ctx.user.email ?? "analyst", now],
        tid
      );

      return { reportId, title: input.title, content: reportContent, iocCount: iocs.length, format: input.format };
    }),

  threatReportList: protectedProcedure.query(async ({ ctx }) => {
    await ensureThreatReportTable();
    const tid = ctx.user.tenantId ?? 1;
    const reports = await rawQuery<any>(
      `SELECT id, reportId, title, format, iocCount, severity, generatedBy, createdAt FROM threat_reports WHERE tenantId = ? ORDER BY createdAt DESC LIMIT 50`,
      [tid]
    );
    return reports;
  }),

  threatReportGet: protectedProcedure
    .input(z.object({ reportId: z.string() }))
    .query(async ({ ctx, input }) => {
      await ensureThreatReportTable();
      const tid = ctx.user.tenantId ?? 1;
      const [report] = await rawQuery<any>(
        `SELECT * FROM threat_reports WHERE reportId = ? AND tenantId = ?`,
        [input.reportId, tid]
      );
      if (!report) throw new TRPCError({ code: "NOT_FOUND", message: "Report not found" });
      return report;
    }),

  // ─── Investigation Timeline ─────────────────────────────────────────────────

  timelineGetEvents: protectedProcedure
    .input(z.object({
      startDate: z.number().optional(),
      endDate: z.number().optional(),
      types: z.array(z.string()).optional(),
      limit: z.number().min(1).max(500).default(100),
    }).optional())
    .query(async ({ ctx, input }) => {
      await ensureSecurityInvestigatorTables();
      await ensureThreatReportTable();
      await ensureStixTables();
      const tid = ctx.user.tenantId ?? 1;
      const filters = input ?? {} as { startDate?: number; endDate?: number; types?: string[]; limit?: number };
      const limit = filters.limit ?? 100;

      // Gather events from multiple sources into a unified timeline
      const events: Array<{
        id: string;
        type: string;
        title: string;
        description: string;
        severity: string;
        timestamp: number;
        metadata: Record<string, any>;
      }> = [];

      // 1. IoC lookups
      const iocRows = await rawQuery<any>(
        `SELECT id, indicator, indicatorType, verdict, confidenceScore, createdAt FROM ioc_lookups WHERE tenantId = ? ORDER BY createdAt DESC LIMIT ?`,
        [tid, limit]
      );
      for (const row of iocRows) {
        const ts = Number(row.createdAt);
        if (filters.startDate && ts < filters.startDate) continue;
        if (filters.endDate && ts > filters.endDate) continue;
        if (filters.types?.length && !filters.types.includes("ioc_lookup")) continue;
        events.push({
          id: `ioc-${row.id}`,
          type: "ioc_lookup",
          title: `IoC Lookup: ${row.indicator}`,
          description: `${row.indicatorType.toUpperCase()} indicator analysed — verdict: ${row.verdict} (${row.confidenceScore}% confidence)`,
          severity: row.verdict === "malicious" ? "critical" : row.verdict === "suspicious" ? "high" : "low",
          timestamp: ts,
          metadata: { indicator: row.indicator, indicatorType: row.indicatorType, verdict: row.verdict, confidence: row.confidenceScore },
        });
      }

      // 2. Threat reports
      const reportRows = await rawQuery<any>(
        `SELECT id, reportId, title, format, iocCount, severity, generatedBy, createdAt FROM threat_reports WHERE tenantId = ? ORDER BY createdAt DESC LIMIT ?`,
        [tid, limit]
      );
      for (const row of reportRows) {
        const ts = Number(row.createdAt);
        if (filters.startDate && ts < filters.startDate) continue;
        if (filters.endDate && ts > filters.endDate) continue;
        if (filters.types?.length && !filters.types.includes("threat_report")) continue;
        events.push({
          id: `report-${row.id}`,
          type: "threat_report",
          title: `Report: ${row.title}`,
          description: `${row.format} threat report generated with ${row.iocCount} IoCs by ${row.generatedBy}`,
          severity: row.severity ?? "medium",
          timestamp: ts,
          metadata: { reportId: row.reportId, format: row.format, iocCount: Number(row.iocCount) },
        });
      }

      // 3. STIX feed polls
      const feedRows = await rawQuery<any>(
        `SELECT id, name, feedType, lastIocCount, totalIngested, lastPolledAt, lastError FROM stix_feeds WHERE tenantId = ? AND lastPolledAt IS NOT NULL ORDER BY lastPolledAt DESC LIMIT ?`,
        [tid, limit]
      );
      for (const row of feedRows) {
        const ts = Number(row.lastPolledAt);
        if (!ts) continue;
        if (filters.startDate && ts < filters.startDate) continue;
        if (filters.endDate && ts > filters.endDate) continue;
        if (filters.types?.length && !filters.types.includes("stix_poll")) continue;
        events.push({
          id: `stix-${row.id}-${ts}`,
          type: "stix_poll",
          title: `Feed Poll: ${row.name}`,
          description: row.lastError ? `Poll failed: ${row.lastError}` : `Ingested ${row.lastIocCount} IoCs from ${row.feedType} feed`,
          severity: row.lastError ? "high" : "low",
          timestamp: ts,
          metadata: { feedName: row.name, feedType: row.feedType, iocCount: Number(row.lastIocCount), error: row.lastError },
        });
      }

      // 4. MITRE coverage changes
      const mitreRows = await rawQuery<any>(
        `SELECT id, techniqueId, techniqueName, tacticId, status, updatedAt FROM mitre_techniques WHERE tenantId = ? AND status != 'not_covered' ORDER BY updatedAt DESC LIMIT ?`,
        [tid, Math.min(limit, 50)]
      );
      for (const row of mitreRows) {
        const ts = Number(row.updatedAt);
        if (filters.startDate && ts < filters.startDate) continue;
        if (filters.endDate && ts > filters.endDate) continue;
        if (filters.types?.length && !filters.types.includes("mitre_update")) continue;
        events.push({
          id: `mitre-${row.id}`,
          type: "mitre_update",
          title: `MITRE: ${row.techniqueId} ${row.techniqueName}`,
          description: `Detection coverage updated to "${row.status}" for ${row.tacticId}`,
          severity: "info",
          timestamp: ts,
          metadata: { techniqueId: row.techniqueId, tacticId: row.tacticId, status: row.status },
        });
      }

      // Sort all events by timestamp descending
      events.sort((a, b) => b.timestamp - a.timestamp);
      return events.slice(0, limit);
    }),

  investigationTimeline: protectedProcedure
    .input(z.object({ limit: z.number().optional().default(50) }))
    .query(async ({ ctx, input }) => {
      await ensureSecurityInvestigatorTables();
      await ensureThreatReportTable();
      await ensureStixTables();
      const tid = ctx.user.tenantId ?? 1;
      const lim = input.limit;

      const iocLookups = await rawQuery<any>(
        `SELECT * FROM ioc_lookups WHERE tenantId = ? ORDER BY createdAt DESC LIMIT ?`,
        [tid, lim]
      );
      const threatReports = await rawQuery<any>(
        `SELECT * FROM threat_reports WHERE tenantId = ? ORDER BY createdAt DESC LIMIT ?`,
        [tid, lim]
      );

      let feedAlerts: any[] = [];
      try {
        feedAlerts = await rawQuery<any>(
          `SELECT * FROM stix_feed_alerts WHERE tenantId = ? ORDER BY createdAt DESC LIMIT ?`,
          [tid, lim]
        );
      } catch { /* table may not exist yet */ }

      return { iocLookups, threatReports, feedAlerts };
    }),

  timelineGetStats: protectedProcedure.query(async ({ ctx }) => {
    await ensureSecurityInvestigatorTables();
    await ensureThreatReportTable();
    await ensureStixTables();
    const tid = ctx.user.tenantId ?? 1;
    const now = Date.now();
    const day = 86400000;
    const week = day * 7;

    const [iocTotal] = await rawQuery<any>(`SELECT COUNT(*) as c FROM ioc_lookups WHERE tenantId = ?`, [tid]);
    const [iocWeek] = await rawQuery<any>(`SELECT COUNT(*) as c FROM ioc_lookups WHERE tenantId = ? AND createdAt > ?`, [tid, now - week]);
    const [reportTotal] = await rawQuery<any>(`SELECT COUNT(*) as c FROM threat_reports WHERE tenantId = ?`, [tid]);
    const [stixTotal] = await rawQuery<any>(`SELECT COUNT(*) as c FROM stix_feeds WHERE tenantId = ?`, [tid]);
    const [malicious] = await rawQuery<any>(`SELECT COUNT(*) as c FROM ioc_lookups WHERE tenantId = ? AND verdict = 'malicious'`, [tid]);

    return {
      totalIocLookups: Number(iocTotal?.c ?? 0),
      iocLookupsThisWeek: Number(iocWeek?.c ?? 0),
      totalReports: Number(reportTotal?.c ?? 0),
      totalStixFeeds: Number(stixTotal?.c ?? 0),
      maliciousIocs: Number(malicious?.c ?? 0),
    };
  }),

  // ─── Public API Enrichment Sources ────────────────────────────────────────

  /** PhishStats — free phishing URL database lookup */
  lookupPhishStats: protectedProcedure
    .input(z.object({ indicator: z.string().min(1).max(500) }))
    .mutation(async ({ input }) => lookupPhishStats(input.indicator)),

  /** Pulsedive — threat intelligence enrichment */
  lookupPulsedive: protectedProcedure
    .input(z.object({ indicator: z.string().min(1).max(500) }))
    .mutation(async ({ input }) => lookupPulsedive(input.indicator)),

  /** IP2Proxy — VPN/proxy/Tor detection */
  lookupIp2Proxy: protectedProcedure
    .input(z.object({ ip: z.string().min(1).max(50) }))
    .mutation(async ({ input }) => lookupIp2Proxy(input.ip)),

  /** ipapi.co — IP geolocation enrichment */
  lookupIpGeo: protectedProcedure
    .input(z.object({ ip: z.string().min(1).max(50) }))
    .mutation(async ({ input }) => lookupIpGeo(input.ip)),

  /** EmailRep — email reputation scoring */
  lookupEmailRep: protectedProcedure
    .input(z.object({ email: z.string().email().max(200) }))
    .mutation(async ({ input }) => lookupEmailRep(input.email)),

  /** Disify — disposable email detection */
  checkDisposableEmail: protectedProcedure
    .input(z.object({ email: z.string().max(200) }))
    .mutation(async ({ input }) => checkDisposableEmail(input.email)),
});

// ─── STIX Tables ──────────────────────────────────────────────────────────────
async function ensureStixTables() {
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS stix_feeds (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(256) NOT NULL,
      feedUrl TEXT NOT NULL,
      feedType ENUM('taxii2','stix_bundle','misp_json','csv_ioc') NOT NULL DEFAULT 'stix_bundle',
      collectionId VARCHAR(256) DEFAULT '',
      apiKey VARCHAR(512) DEFAULT '',
      pollIntervalMinutes INT DEFAULT 60,
      autoImport TINYINT(1) DEFAULT 1,
      enabled TINYINT(1) DEFAULT 1,
      lastIocCount INT DEFAULT 0,
      totalIngested INT DEFAULT 0,
      lastPolledAt BIGINT DEFAULT NULL,
      lastError TEXT DEFAULT NULL,
      tenantId INT NOT NULL DEFAULT 1,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL,
      INDEX idx_stix_tenant (tenantId)
    )
  `);
}

// ─── Threat Report Table ──────────────────────────────────────────────────────
async function ensureThreatReportTable() {
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS threat_reports (
      id INT AUTO_INCREMENT PRIMARY KEY,
      reportId VARCHAR(64) NOT NULL UNIQUE,
      title VARCHAR(256) NOT NULL,
      format ENUM('executive','technical','full') NOT NULL DEFAULT 'full',
      content LONGTEXT NOT NULL,
      iocCount INT DEFAULT 0,
      severity VARCHAR(32) DEFAULT 'medium',
      generatedBy VARCHAR(256) DEFAULT '',
      tenantId INT NOT NULL DEFAULT 1,
      createdAt BIGINT NOT NULL,
      INDEX idx_report_tenant (tenantId)
    )
  `);
}
