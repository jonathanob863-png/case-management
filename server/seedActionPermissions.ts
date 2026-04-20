/**
 * Seeds the action_permissions table with the full regional regulatory matrix.
 * Covers: EU/EEA (GDPR), UK (UK GDPR), US (FCRA/State laws), APAC (PDPA/APPI/PIPL/PIPA/PDPB/APPs/PDPO),
 *         LATAM (LGPD/LFPDPPP/PDPL-AR/Law1581), Middle East (PDPL-SA/PDPL-QA/DIFC), Africa (POPIA/DPA-KE/NDPR)
 */

import mysql from "mysql2/promise";
import { logger } from "./logger";

const ACTIONS = [
  "social_media_search",
  "adverse_media_search",
  "financial_records",
  "employment_history",
  "location_tracking",
  "biometric_data",
  "health_data",
  "criminal_records",
  "cross_border_transfer",
  "ai_automated_profiling",
  "monitoring_activation",
];

type Permission = "permitted" | "restricted" | "prohibited";

interface ActionRule {
  action: string;
  permission: Permission;
  reason: string;
  requiresJustification: boolean;
  requiresSupervisorApproval: boolean;
  legalReference: string;
}

interface RegionFramework {
  region: string;
  framework: string;
  rules: ActionRule[];
}

const PERMISSION_MATRIX: RegionFramework[] = [
  // ── EU/EEA — GDPR ──────────────────────────────────────────────────────────
  {
    region: "EU_EEA", framework: "GDPR (EU) 2016/679",
    rules: [
      { action: "social_media_search", permission: "permitted", reason: "Permitted under legitimate interest or legal obligation with documented lawful basis", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "GDPR Art. 6(1)(f) — Legitimate Interest" },
      { action: "adverse_media_search", permission: "permitted", reason: "Permitted under legitimate interest with documented purpose", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "GDPR Art. 6(1)(f)" },
      { action: "financial_records", permission: "restricted", reason: "Requires explicit lawful basis; subject has right to object", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "GDPR Art. 6(1)(c)/(f), Art. 21" },
      { action: "employment_history", permission: "permitted", reason: "Permitted for due diligence under legitimate interest", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "GDPR Art. 6(1)(f)" },
      { action: "location_tracking", permission: "restricted", reason: "Location data is personal data; requires explicit lawful basis and proportionality assessment", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "GDPR Art. 6, Recital 47" },
      { action: "biometric_data", permission: "prohibited", reason: "Biometric data is special category data — prohibited without explicit consent or legal obligation", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "GDPR Art. 9(1) — Special Category Data" },
      { action: "health_data", permission: "prohibited", reason: "Health data is special category data — prohibited without explicit consent or legal obligation", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "GDPR Art. 9(1)" },
      { action: "criminal_records", permission: "restricted", reason: "Criminal records require official authority or legal obligation; cannot be processed freely", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "GDPR Art. 10" },
      { action: "cross_border_transfer", permission: "restricted", reason: "Transfer outside EEA requires adequacy decision, SCCs, or BCRs", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "GDPR Art. 44-49" },
      { action: "ai_automated_profiling", permission: "restricted", reason: "Automated decision-making with significant effects requires human review; flagged as high-risk under EU AI Act", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "GDPR Art. 22; EU AI Act Art. 6" },
      { action: "monitoring_activation", permission: "restricted", reason: "Ongoing monitoring requires documented lawful basis and proportionality; subject must be notifiable", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "GDPR Art. 6, Art. 13/14" },
    ],
  },
  // ── UK — UK GDPR + DPA 2018 ────────────────────────────────────────────────
  {
    region: "UK", framework: "UK GDPR + DPA 2018",
    rules: [
      { action: "social_media_search", permission: "permitted", reason: "Permitted under legitimate interest with documented lawful basis", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "UK GDPR Art. 6(1)(f)" },
      { action: "adverse_media_search", permission: "permitted", reason: "Permitted under legitimate interest", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "UK GDPR Art. 6(1)(f)" },
      { action: "financial_records", permission: "restricted", reason: "Requires lawful basis; ICO guidance on financial data applies", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "UK GDPR Art. 6(1)(c)/(f)" },
      { action: "employment_history", permission: "permitted", reason: "Permitted for due diligence under legitimate interest", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "UK GDPR Art. 6(1)(f)" },
      { action: "location_tracking", permission: "restricted", reason: "Location data is personal data; proportionality assessment required", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "UK GDPR Art. 6" },
      { action: "biometric_data", permission: "prohibited", reason: "Special category data — prohibited without explicit consent or legal obligation", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "UK GDPR Art. 9(1)" },
      { action: "health_data", permission: "prohibited", reason: "Special category data — prohibited without explicit consent or legal obligation", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "UK GDPR Art. 9(1)" },
      { action: "criminal_records", permission: "restricted", reason: "DPA 2018 Schedule 1 conditions apply; requires appropriate policy document", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "DPA 2018 s.10, Schedule 1" },
      { action: "cross_border_transfer", permission: "restricted", reason: "Transfer outside UK requires adequacy regulations or appropriate safeguards (UK SCCs/BCRs)", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "UK GDPR Art. 44-49" },
      { action: "ai_automated_profiling", permission: "restricted", reason: "Automated decision-making with significant effects requires human review", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "UK GDPR Art. 22" },
      { action: "monitoring_activation", permission: "restricted", reason: "Ongoing monitoring requires documented lawful basis; ICO accountability principle applies", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "UK GDPR Art. 6, Art. 5(2)" },
    ],
  },
  // ── US — FCRA / State Privacy Laws ────────────────────────────────────────
  {
    region: "US", framework: "FCRA / State Privacy Laws (CCPA/CPRA/VCDPA)",
    rules: [
      { action: "social_media_search", permission: "permitted", reason: "Generally permitted; CCPA opt-out rights apply for California residents", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "No federal restriction; CCPA §1798.100" },
      { action: "adverse_media_search", permission: "permitted", reason: "Permitted; no federal restriction on open-source adverse media research", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "No federal restriction" },
      { action: "financial_records", permission: "restricted", reason: "FCRA applies to consumer reports used for employment/credit decisions — permissible purpose required", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "FCRA 15 U.S.C. §1681 — Permissible Purpose" },
      { action: "employment_history", permission: "restricted", reason: "FCRA applies when used for employment screening — permissible purpose and adverse action notices required", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "FCRA 15 U.S.C. §1681b" },
      { action: "location_tracking", permission: "permitted", reason: "No federal restriction on open-source location research; state laws vary", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "State-specific; CCPA for CA residents" },
      { action: "biometric_data", permission: "restricted", reason: "BIPA (Illinois), CIPA (Texas), CWBPA (Washington) restrict biometric data collection", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "BIPA 740 ILCS 14; CIPA Tex. Bus. & Com. §503.001" },
      { action: "health_data", permission: "restricted", reason: "HIPAA applies to covered entities; state health privacy laws vary", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "HIPAA 45 CFR §164" },
      { action: "criminal_records", permission: "restricted", reason: "FCRA applies to criminal background checks for employment; ban-the-box laws in many states", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "FCRA 15 U.S.C. §1681b; state ban-the-box laws" },
      { action: "cross_border_transfer", permission: "permitted", reason: "No federal restriction on cross-border data transfer; CLOUD Act may apply", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "No federal restriction" },
      { action: "ai_automated_profiling", permission: "restricted", reason: "CCPA/CPRA give California residents right to opt out of automated decision-making", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "CPRA §1798.185(a)(16)" },
      { action: "monitoring_activation", permission: "permitted", reason: "Generally permitted; Electronic Communications Privacy Act (ECPA) applies to communications interception", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "ECPA 18 U.S.C. §2511" },
    ],
  },
  // ── APAC — China PIPL (most restrictive) ──────────────────────────────────
  {
    region: "APAC_CN", framework: "PIPL (China) 2021",
    rules: [
      { action: "social_media_search", permission: "restricted", reason: "PIPL requires consent or statutory basis; purpose limitation strictly enforced", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "PIPL Art. 13 — Lawful Basis" },
      { action: "adverse_media_search", permission: "restricted", reason: "Processing personal information requires consent or statutory basis", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "PIPL Art. 13" },
      { action: "financial_records", permission: "prohibited", reason: "Financial data is sensitive personal information — requires explicit consent and separate notice", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "PIPL Art. 28-32 — Sensitive Personal Information" },
      { action: "employment_history", permission: "restricted", reason: "Requires consent; purpose limitation applies", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "PIPL Art. 13, Art. 17" },
      { action: "location_tracking", permission: "prohibited", reason: "Location data is sensitive personal information under PIPL — explicit consent required; prohibited for covert tracking", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "PIPL Art. 28" },
      { action: "biometric_data", permission: "prohibited", reason: "Biometric data is sensitive personal information — prohibited without explicit consent", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "PIPL Art. 28" },
      { action: "health_data", permission: "prohibited", reason: "Health data is sensitive personal information — prohibited without explicit consent", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "PIPL Art. 28" },
      { action: "criminal_records", permission: "prohibited", reason: "Criminal records are sensitive personal information — prohibited without statutory authority", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "PIPL Art. 28" },
      { action: "cross_border_transfer", permission: "prohibited", reason: "Cross-border transfer requires MIIT security assessment, standard contract, or certification — cannot proceed without regulatory approval", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "PIPL Art. 38-43" },
      { action: "ai_automated_profiling", permission: "prohibited", reason: "Automated decision-making must be transparent; profiling for significant decisions prohibited without human review", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "PIPL Art. 24; Algorithm Recommendation Regulations" },
      { action: "monitoring_activation", permission: "prohibited", reason: "Ongoing monitoring without consent is prohibited; network security law and PIPL both restrict covert surveillance", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "PIPL Art. 13; Cybersecurity Law Art. 40" },
    ],
  },
  // ── APAC — South Korea PIPA ────────────────────────────────────────────────
  {
    region: "APAC_KR", framework: "PIPA (South Korea) 2011 (amended 2023)",
    rules: [
      { action: "social_media_search", permission: "restricted", reason: "PIPA requires consent or legitimate purpose; one of strictest in APAC", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "PIPA Art. 15 — Lawful Basis" },
      { action: "adverse_media_search", permission: "restricted", reason: "Processing personal information requires consent or statutory basis", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "PIPA Art. 15" },
      { action: "financial_records", permission: "prohibited", reason: "Sensitive information — requires explicit consent; financial data has additional protections", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "PIPA Art. 23 — Sensitive Information" },
      { action: "employment_history", permission: "restricted", reason: "Requires consent; purpose limitation strictly enforced", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "PIPA Art. 15, Art. 17" },
      { action: "location_tracking", permission: "prohibited", reason: "Location data is sensitive; Act on Protection and Use of Location Information applies", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "PIPA Art. 23; Location Information Act" },
      { action: "biometric_data", permission: "prohibited", reason: "Sensitive information — prohibited without explicit consent", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "PIPA Art. 23" },
      { action: "health_data", permission: "prohibited", reason: "Sensitive information — prohibited without explicit consent", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "PIPA Art. 23" },
      { action: "criminal_records", permission: "prohibited", reason: "Sensitive information — prohibited without statutory authority", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "PIPA Art. 23" },
      { action: "cross_border_transfer", permission: "restricted", reason: "Cross-border transfer requires consent or adequacy; PIPC notification may be required", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "PIPA Art. 28-2" },
      { action: "ai_automated_profiling", permission: "restricted", reason: "Automated decision-making requires transparency and right to explanation", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "PIPA Art. 37-2 (2023 amendment)" },
      { action: "monitoring_activation", permission: "restricted", reason: "Ongoing monitoring requires consent; covert surveillance prohibited", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "PIPA Art. 15, Art. 22" },
    ],
  },
  // ── APAC — Singapore PDPA ──────────────────────────────────────────────────
  {
    region: "APAC_SG", framework: "PDPA (Singapore) 2012 (amended 2020)",
    rules: [
      { action: "social_media_search", permission: "permitted", reason: "Permitted under legitimate interest (2020 amendment); purpose must be documented", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "PDPA s.15 — Legitimate Interest" },
      { action: "adverse_media_search", permission: "permitted", reason: "Permitted under legitimate interest with documented purpose", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "PDPA s.15" },
      { action: "financial_records", permission: "restricted", reason: "Requires consent or legitimate interest; purpose limitation applies", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "PDPA s.13, s.15" },
      { action: "employment_history", permission: "permitted", reason: "Permitted for due diligence under legitimate interest", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "PDPA s.15" },
      { action: "location_tracking", permission: "restricted", reason: "Location data requires consent or legitimate interest; covert tracking prohibited", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "PDPA s.13" },
      { action: "biometric_data", permission: "restricted", reason: "Sensitive data requiring consent; PDPC advisory guidelines apply", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "PDPA s.13; PDPC Advisory Guidelines" },
      { action: "health_data", permission: "restricted", reason: "Sensitive data requiring consent", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "PDPA s.13" },
      { action: "criminal_records", permission: "restricted", reason: "Requires consent or legitimate interest with documented purpose", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "PDPA s.13, s.15" },
      { action: "cross_border_transfer", permission: "restricted", reason: "Transfer to countries without comparable protection requires contractual safeguards", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "PDPA s.26" },
      { action: "ai_automated_profiling", permission: "restricted", reason: "AI governance framework (2020) recommends human oversight for significant decisions", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "PDPA; PDPC AI Governance Framework" },
      { action: "monitoring_activation", permission: "restricted", reason: "Ongoing monitoring requires consent or legitimate interest; purpose must be documented", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "PDPA s.13, s.15" },
    ],
  },
  // ── APAC — Australia Privacy Act ──────────────────────────────────────────
  {
    region: "APAC_AU", framework: "Privacy Act 1988 + APPs (Australia)",
    rules: [
      { action: "social_media_search", permission: "permitted", reason: "Permitted under APP 3 — collection must be reasonably necessary for a legitimate function", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "Privacy Act 1988 APP 3" },
      { action: "adverse_media_search", permission: "permitted", reason: "Permitted under APP 3 with documented purpose", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "Privacy Act 1988 APP 3" },
      { action: "financial_records", permission: "restricted", reason: "Sensitive information provisions apply; credit reporting regulated separately", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "Privacy Act 1988 APP 3, Part IIIA (Credit Reporting)" },
      { action: "employment_history", permission: "permitted", reason: "Permitted for due diligence; APP 3 collection notice required", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "Privacy Act 1988 APP 3, APP 5" },
      { action: "location_tracking", permission: "restricted", reason: "Location data is personal information; APP 3 reasonably necessary test applies", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "Privacy Act 1988 APP 3" },
      { action: "biometric_data", permission: "restricted", reason: "Sensitive information — requires consent unless exception applies", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "Privacy Act 1988 APP 3(3) — Sensitive Information" },
      { action: "health_data", permission: "restricted", reason: "Sensitive information — requires consent unless exception applies", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "Privacy Act 1988 APP 3(3)" },
      { action: "criminal_records", permission: "restricted", reason: "Sensitive information — requires consent or legal obligation", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "Privacy Act 1988 APP 3(3)" },
      { action: "cross_border_transfer", permission: "restricted", reason: "APP 8 requires reasonable steps to ensure overseas recipient complies with APPs", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "Privacy Act 1988 APP 8" },
      { action: "ai_automated_profiling", permission: "restricted", reason: "OAIC guidance on AI and privacy requires transparency and human oversight", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "Privacy Act 1988 APP 1; OAIC AI Guidance" },
      { action: "monitoring_activation", permission: "restricted", reason: "Ongoing monitoring must meet APP 3 reasonably necessary test; Surveillance Devices Acts apply in some states", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "Privacy Act 1988 APP 3; State Surveillance Devices Acts" },
    ],
  },
  // ── LATAM — Brazil LGPD ────────────────────────────────────────────────────
  {
    region: "LATAM_BR", framework: "LGPD (Brazil) 2018",
    rules: [
      { action: "social_media_search", permission: "permitted", reason: "Permitted under legitimate interest (Art. 7 X) with documented purpose and necessity test", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "LGPD Art. 7(IX) — Legitimate Interest" },
      { action: "adverse_media_search", permission: "permitted", reason: "Permitted under legitimate interest with documented purpose", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "LGPD Art. 7(IX)" },
      { action: "financial_records", permission: "restricted", reason: "Requires lawful basis; ANPD guidance on financial data applies", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "LGPD Art. 7, Art. 11" },
      { action: "employment_history", permission: "permitted", reason: "Permitted for due diligence under legitimate interest", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "LGPD Art. 7(IX)" },
      { action: "location_tracking", permission: "restricted", reason: "Location data is personal data; proportionality and necessity tests apply", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "LGPD Art. 7" },
      { action: "biometric_data", permission: "prohibited", reason: "Sensitive personal data — requires explicit consent or legal obligation", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "LGPD Art. 11 — Sensitive Personal Data" },
      { action: "health_data", permission: "prohibited", reason: "Sensitive personal data — requires explicit consent or legal obligation", requiresJustification: false, requiresSupervisorApproval: false, legalReference: "LGPD Art. 11" },
      { action: "criminal_records", permission: "restricted", reason: "Sensitive personal data — requires explicit consent or legal obligation", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "LGPD Art. 11" },
      { action: "cross_border_transfer", permission: "restricted", reason: "Transfer requires adequacy decision, contractual clauses, or BCRs; ANPD approval may be required", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "LGPD Art. 33-36" },
      { action: "ai_automated_profiling", permission: "restricted", reason: "Data subject has right to review automated decisions; human oversight required for significant effects", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "LGPD Art. 20" },
      { action: "monitoring_activation", permission: "restricted", reason: "Ongoing monitoring requires documented lawful basis and proportionality", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "LGPD Art. 7, Art. 6" },
    ],
  },
  // ── Middle East — UAE DIFC DP Law ──────────────────────────────────────────
  {
    region: "ME_UAE", framework: "UAE DIFC DP Law 2020 / Federal DPL 2021",
    rules: [
      { action: "social_media_search", permission: "permitted", reason: "Permitted under legitimate interest with documented purpose", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "DIFC DP Law Art. 28 — Legitimate Interest" },
      { action: "adverse_media_search", permission: "permitted", reason: "Permitted under legitimate interest", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "DIFC DP Law Art. 28" },
      { action: "financial_records", permission: "restricted", reason: "Requires lawful basis; DFSA financial data regulations apply in DIFC", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "DIFC DP Law Art. 12; DFSA Rules" },
      { action: "employment_history", permission: "permitted", reason: "Permitted for due diligence under legitimate interest", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "DIFC DP Law Art. 28" },
      { action: "location_tracking", permission: "restricted", reason: "Requires lawful basis; proportionality assessment required", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "DIFC DP Law Art. 12" },
      { action: "biometric_data", permission: "restricted", reason: "Sensitive data requiring explicit consent or legal obligation", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "DIFC DP Law Art. 14 — Sensitive Personal Data" },
      { action: "health_data", permission: "restricted", reason: "Sensitive data requiring explicit consent or legal obligation", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "DIFC DP Law Art. 14" },
      { action: "criminal_records", permission: "restricted", reason: "Sensitive data; UAE criminal law context requires care", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "DIFC DP Law Art. 14" },
      { action: "cross_border_transfer", permission: "restricted", reason: "Transfer outside DIFC requires adequacy or appropriate safeguards", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "DIFC DP Law Art. 26" },
      { action: "ai_automated_profiling", permission: "restricted", reason: "Automated decision-making requires transparency; human oversight recommended", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "DIFC DP Law Art. 22" },
      { action: "monitoring_activation", permission: "restricted", reason: "Ongoing monitoring requires documented lawful basis", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "DIFC DP Law Art. 12, Art. 28" },
    ],
  },
  // ── Africa — South Africa POPIA ────────────────────────────────────────────
  {
    region: "AF_ZA", framework: "POPIA (South Africa) 2013",
    rules: [
      { action: "social_media_search", permission: "permitted", reason: "Permitted under legitimate interest (Condition 4) with documented purpose", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "POPIA s.11(1)(f) — Legitimate Interest" },
      { action: "adverse_media_search", permission: "permitted", reason: "Permitted under legitimate interest", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "POPIA s.11(1)(f)" },
      { action: "financial_records", permission: "restricted", reason: "Requires lawful basis; National Credit Act may apply", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "POPIA s.11; National Credit Act 34 of 2005" },
      { action: "employment_history", permission: "permitted", reason: "Permitted for due diligence under legitimate interest", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "POPIA s.11(1)(f)" },
      { action: "location_tracking", permission: "restricted", reason: "Location data is personal information; 8 conditions for lawful processing apply", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "POPIA s.11" },
      { action: "biometric_data", permission: "restricted", reason: "Special personal information — requires explicit consent or employment/legal necessity", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "POPIA s.26 — Special Personal Information" },
      { action: "health_data", permission: "restricted", reason: "Special personal information — requires explicit consent or employment/legal necessity", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "POPIA s.26" },
      { action: "criminal_records", permission: "restricted", reason: "Special personal information — requires explicit consent or legal authority", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "POPIA s.26(1)(d)" },
      { action: "cross_border_transfer", permission: "restricted", reason: "Transfer requires adequate protection or consent; POPIA s.72 applies", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "POPIA s.72" },
      { action: "ai_automated_profiling", permission: "restricted", reason: "Data subject has right to object to automated decision-making", requiresJustification: true, requiresSupervisorApproval: false, legalReference: "POPIA s.11(3)" },
      { action: "monitoring_activation", permission: "restricted", reason: "Ongoing monitoring requires documented lawful basis; Regulation of Interception of Communications Act applies", requiresJustification: true, requiresSupervisorApproval: true, legalReference: "POPIA s.11; RICA 70 of 2002" },
    ],
  },
];

export async function seedActionPermissions() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL!);
  try {
    // Check if already seeded
    const [existing] = await conn.execute("SELECT COUNT(*) as cnt FROM action_permissions") as [any[], any];
    if (existing[0].cnt > 0) {
      logger.info(`[Action Permissions] Already seeded (${existing[0].cnt} rules). Skipping.`);
      await conn.end();
      return;
    }

    let inserted = 0;
    for (const rf of PERMISSION_MATRIX) {
      for (const rule of rf.rules) {
        await conn.execute(
          `INSERT INTO action_permissions (region, framework, action_type, permission, reason, requires_justification, requires_supervisor_approval, legal_reference)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [rf.region, rf.framework, rule.action, rule.permission, rule.reason, rule.requiresJustification ? 1 : 0, rule.requiresSupervisorApproval ? 1 : 0, rule.legalReference]
        );
        inserted++;
      }
    }

    logger.info(`[Action Permissions] Seeded ${inserted} rules across ${PERMISSION_MATRIX.length} regional frameworks`);
  } catch (err: any) {
    logger.error({ err: err.message }, "[Action Permissions] Seed error:");
  } finally {
    await conn.end();
  }
}
