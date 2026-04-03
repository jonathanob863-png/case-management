/**
 * Seed sample investigation cases for demonstration
 */
import mysql from "mysql2/promise";
import * as dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// ─── Sample Investigation Case File (Financial Crime) ─────────────────────────
const sampleChecklist = JSON.stringify([
  { id: "1", stage: "Intake", item: "Complaint / referral received and logged", completed: true, completedBy: "J. Williams", completedAt: "2025-01-08" },
  { id: "2", stage: "Intake", item: "GDPR lawful basis confirmed", completed: true, completedBy: "J. Williams", completedAt: "2025-01-08" },
  { id: "3", stage: "Intake", item: "Classification level assigned", completed: true, completedBy: "J. Williams", completedAt: "2025-01-08" },
  { id: "4", stage: "Intake", item: "Conflict of interest check completed", completed: true, completedBy: "J. Williams", completedAt: "2025-01-08" },
  { id: "5", stage: "Scoping", item: "5 W's framework completed", completed: true, completedBy: "S. Patel", completedAt: "2025-01-10" },
  { id: "6", stage: "Scoping", item: "Lead investigator assigned", completed: true, completedBy: "S. Patel", completedAt: "2025-01-10" },
  { id: "7", stage: "Scoping", item: "Investigation plan drafted", completed: true, completedBy: "S. Patel", completedAt: "2025-01-12" },
  { id: "8", stage: "Scoping", item: "Jurisdiction and applicable law confirmed", completed: true, completedBy: "S. Patel", completedAt: "2025-01-12" },
  { id: "9", stage: "Scoping", item: "Target completion date set", completed: true, completedBy: "S. Patel", completedAt: "2025-01-12" },
  { id: "10", stage: "Active Investigation", item: "Subject background research completed", completed: true, completedBy: "M. Chen", completedAt: "2025-01-20" },
  { id: "11", stage: "Active Investigation", item: "Evidence preservation / collection initiated", completed: true, completedBy: "M. Chen", completedAt: "2025-01-22" },
  { id: "12", stage: "Active Investigation", item: "Witness / subject interviews conducted", completed: true, completedBy: "M. Chen", completedAt: "2025-02-05" },
  { id: "13", stage: "Active Investigation", item: "Digital / documentary evidence reviewed", completed: true, completedBy: "M. Chen", completedAt: "2025-02-10" },
  { id: "14", stage: "Active Investigation", item: "OSINT / open-source research completed", completed: true, completedBy: "M. Chen", completedAt: "2025-02-12" },
  { id: "15", stage: "Active Investigation", item: "Entity / link analysis completed", completed: false, completedBy: null, completedAt: null },
  { id: "fc1", stage: "Active Investigation", item: "Financial records / transaction data obtained", completed: true, completedBy: "M. Chen", completedAt: "2025-01-25" },
  { id: "fc2", stage: "Active Investigation", item: "Sanctions and PEP screening conducted", completed: true, completedBy: "M. Chen", completedAt: "2025-01-26" },
  { id: "fc3", stage: "Active Investigation", item: "Adverse media search completed", completed: true, completedBy: "M. Chen", completedAt: "2025-01-27" },
  { id: "fc4", stage: "Active Investigation", item: "Crypto wallet analysis conducted (if applicable)", completed: false, completedBy: null, completedAt: null },
  { id: "fc5", stage: "Active Investigation", item: "Company registry / UBO checked", completed: true, completedBy: "M. Chen", completedAt: "2025-01-28" },
  { id: "16", stage: "Analysis", item: "Evidence log finalised and indexed", completed: false, completedBy: null, completedAt: null },
  { id: "17", stage: "Analysis", item: "Red flags / typologies identified", completed: false, completedBy: null, completedAt: null },
  { id: "18", stage: "Analysis", item: "Key findings documented", completed: false, completedBy: null, completedAt: null },
  { id: "19", stage: "Analysis", item: "Gaps in evidence identified", completed: false, completedBy: null, completedAt: null },
  { id: "20", stage: "Report Drafting", item: "Executive summary drafted", completed: false, completedBy: null, completedAt: null },
  { id: "21", stage: "Report Drafting", item: "Recommendations section completed", completed: false, completedBy: null, completedAt: null },
  { id: "22", stage: "Report Drafting", item: "Report proofread and formatted", completed: false, completedBy: null, completedAt: null },
  { id: "23", stage: "Review", item: "Peer / SME review completed", completed: false, completedBy: null, completedAt: null },
  { id: "24", stage: "Review", item: "Legal / compliance sign-off obtained", completed: false, completedBy: null, completedAt: null },
  { id: "25", stage: "Closure", item: "Report delivered to requestor / stakeholder", completed: false, completedBy: null, completedAt: null },
  { id: "26", stage: "Closure", item: "Referrals made (law enforcement, regulator, etc.)", completed: false, completedBy: null, completedAt: null },
  { id: "fc6", stage: "Closure", item: "SAR / STR filed with relevant authority (if required)", completed: false, completedBy: null, completedAt: null },
  { id: "27", stage: "Closure", item: "Case file archived and retention date set", completed: false, completedBy: null, completedAt: null },
  { id: "28", stage: "Closure", item: "Lessons learned documented", completed: false, completedBy: null, completedAt: null },
]);

const sampleEvidenceRegister = `E001 | Corporate Document | Certificate of Incorporation — Meridian Trading Ltd (Company No. 12345678) | Companies House | 2025-01-20
E002 | Financial Record | Bank statements Jan 2024 – Dec 2024 (Barclays Business Account) | Subject (via legal request) | 2025-01-25
E003 | Financial Record | Wire transfer records showing 47 transactions to offshore accounts | Subject bank (via court order) | 2025-01-28
E004 | Digital Evidence | Email thread between D. Marchetti and nominee director re: fund routing | IT forensics | 2025-02-01
E005 | Corporate Document | UBO declaration — nominee director identified as D. Marchetti | Companies House / legal search | 2025-01-22
E006 | OSINT | LinkedIn profile showing D. Marchetti as "Consultant" with no disclosed employer | Open source | 2025-01-27
E007 | Adverse Media | 3 articles from Italian media linking D. Marchetti to 2019 fraud investigation | LexisNexis | 2025-01-27
E008 | Witness Statement | Statement from former employee confirming cash payments received | Interview | 2025-02-05
E009 | Financial Record | Cryptocurrency exchange records showing BTC wallet linked to Marchetti | Chainalysis Reactor | 2025-02-10
E010 | Corporate Document | Shell company structure chart — 4 layers of ownership identified | Legal analysis | 2025-02-12`;

const sampleKeyFindings = `1. SUBJECT IDENTITY: Domenico Marchetti (DOB: 15/03/1971, Italian national) is the Ultimate Beneficial Owner (UBO) of Meridian Trading Ltd, despite using a nominee director arrangement to conceal this. Companies House records and email evidence confirm his control.

2. FINANCIAL FLOWS: Between January and December 2024, £2.3 million was transferred from Meridian Trading Ltd's UK bank account to four offshore entities in the British Virgin Islands and Cayman Islands. The stated business purpose ("consultancy fees") is inconsistent with the company's registered activities (import/export).

3. STRUCTURING: Analysis of 47 wire transfers reveals a clear structuring pattern — 41 transactions were below the £50,000 reporting threshold, consistent with deliberate structuring to avoid automated AML alerts.

4. CRYPTO ACTIVITY: A Bitcoin wallet linked to Marchetti received £340,000 equivalent in BTC from a wallet flagged by Chainalysis as associated with darknet markets. This represents a significant money laundering red flag.

5. ADVERSE MEDIA: Marchetti was investigated by Italian authorities in 2019 for alleged involvement in a €4 million investment fraud. The investigation was discontinued due to insufficient evidence, but the subject was never formally cleared.

6. CORPORATE STRUCTURE: A four-layer shell company structure has been identified, with Meridian Trading Ltd at the UK end, routing funds through BVI and Cayman entities before reaching a final destination account in Dubai.`;

const sampleExecutiveSummary = `This investigation was initiated following a referral from the firm's AML Monitoring team on 08 January 2025. The investigation concerns suspected money laundering activity by Domenico Marchetti, an Italian national, operating through Meridian Trading Ltd, a UK-registered company.

Evidence gathered during the investigation indicates that Marchetti has used a complex corporate structure involving nominee directors and multiple offshore entities to conceal the movement of approximately £2.3 million from UK bank accounts to offshore jurisdictions between January and December 2024. The transaction patterns are consistent with structuring, and a cryptocurrency wallet linked to Marchetti has been identified as having received funds from a wallet associated with darknet market activity.

The investigation is currently in the Active Investigation phase. Entity / link analysis and crypto wallet tracing remain outstanding. A Suspicious Activity Report (SAR) is being prepared for submission to the National Crime Agency (NCA).`;

// Check if sample already exists
const [existing] = await conn.execute(
  "SELECT id FROM investigation_case_files WHERE isSampleCase = 1 LIMIT 1"
);

if (existing.length === 0) {
  await conn.execute(`
    INSERT INTO investigation_case_files 
    (caseRef, title, caseType, priority, status, classification, 
     who_involved, what_happened, when_occurred, where_occurred, why_context, how_method,
     checklist, evidenceRegister, keyFindings, executiveSummary, recommendations,
     leadInvestigator, supportingInvestigators, region, jurisdiction,
     incidentDate, assignedDate, targetCompletionDate,
     createdBy, isSampleCase, gdprLawfulBasis)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    "ICF-SAMPLE-001",
    "Operation Meridian — Suspected Money Laundering via Shell Company Structure",
    "Financial Crime",
    "High",
    "active_investigation",
    "RESTRICTED",
    // WHO
    "PRIMARY SUBJECT: Domenico Marchetti (DOB: 15/03/1971, Italian national, UK resident)\nNOMINEE DIRECTOR: James Whitfield (UK national, acting as front for Marchetti)\nCOMPANY: Meridian Trading Ltd (Company No. 12345678, registered London)\nASSOCIATED ENTITIES: 4 offshore shell companies (BVI x2, Cayman x1, Dubai x1)\nWITNESS: Former Meridian employee (anonymous, corroborating cash payments)",
    // WHAT
    "Suspected money laundering through a UK-registered company (Meridian Trading Ltd) using a complex multi-layer shell company structure. Approximately £2.3 million transferred from UK bank accounts to offshore entities between Jan-Dec 2024. Transactions structured to avoid AML reporting thresholds. Cryptocurrency activity linked to darknet markets identified. Nominee director arrangement used to conceal true UBO (Marchetti).",
    // WHEN
    "Incident Period: January 2024 – December 2024 (12 months)\nDate Referred to Investigations: 08 January 2025\nDate Investigation Opened: 08 January 2025\nTarget Completion: 31 March 2025\nKey Dates: 47 wire transfers identified between Jan-Dec 2024; BTC transactions identified Oct-Dec 2024",
    // WHERE
    "PRIMARY JURISDICTION: United Kingdom (England & Wales)\nCOMPANY REGISTERED: London, UK\nBANK ACCOUNTS: Barclays Business Banking, London\nOFFSHORE DESTINATIONS: British Virgin Islands, Cayman Islands, Dubai (UAE)\nCRYPTO ACTIVITY: Bitcoin blockchain (wallet address identified)\nONLINE PRESENCE: LinkedIn, Companies House public records",
    // WHY
    "SUSPECTED MOTIVATION: Financial gain through concealment of illicit funds from undisclosed source. The complex corporate structure and nominee director arrangement suggest deliberate intent to obscure beneficial ownership and evade AML controls.\nCONTEXT: Marchetti has no verifiable legitimate business income commensurate with the funds moved. Italian adverse media links to prior fraud investigation (2019). The offshore routing pattern is consistent with placement and layering stages of money laundering.",
    // HOW
    "METHOD: Classic three-stage money laundering — Placement (cash/crypto into UK business account), Layering (wire transfers to offshore entities disguised as consultancy fees), Integration (funds returned via Dubai entity as 'investment returns').\nSTRUCTURING: 41 of 47 transactions below £50,000 threshold — consistent with deliberate structuring.\nNOMINEE ARRANGEMENT: James Whitfield used as nominee director to conceal Marchetti as UBO.\nCRYPTO: Bitcoin wallet used to receive funds from darknet-linked wallet, then converted to fiat via unregulated exchange.",
    // Checklist, evidence, findings
    sampleChecklist,
    sampleEvidenceRegister,
    sampleKeyFindings,
    sampleExecutiveSummary,
    "1. Submit Suspicious Activity Report (SAR) to NCA immediately.\n2. Freeze UK bank accounts via court order (application to be made within 5 working days).\n3. Complete entity / link analysis using Entity Graph module.\n4. Complete crypto wallet tracing via Chainalysis Reactor.\n5. Refer to HMRC for tax investigation.\n6. Consider referral to Serious Fraud Office (SFO) if total funds exceed £10 million threshold.\n7. Notify FCA of suspected AML control failures at Meridian's bank.",
    // Investigator details
    "S. Patel (Senior Investigator)",
    "M. Chen (Financial Analyst), J. Williams (Intake Officer)",
    "UK / EMEA",
    "England & Wales",
    // Dates
    "2024-01-01",
    "2025-01-10",
    "2025-03-31",
    // Meta
    "System (Sample Case)",
    1,
    "Legal Obligation (POCA 2002, TACT 2000)"
  ]);
  console.log("✅ Sample investigation case file seeded");
} else {
  console.log("ℹ️  Sample case already exists, skipping");
}

// ─── Sample HR Investigation ──────────────────────────────────────────────────
const [existingHr] = await conn.execute(
  "SELECT id FROM hr_investigations WHERE title LIKE '%Sample%' LIMIT 1"
);

if (existingHr.length === 0) {
  await conn.execute(`
    INSERT INTO hr_investigations
    (caseRef, title, complaintType, severity, status,
     complainantName, complainantAnonymous, respondentName, respondentDepartment, respondentJobTitle,
     witnesses, incidentDate, reportedDate, assignedDate, targetCompletionDate,
     incidentDescription, investigationPlan, evidenceLog, interviewNotes,
     findings, conclusion, recommendations, outcome, disciplinaryAction,
     whoInvolved, whatHappened, whenOccurred, whereOccurred, whyMotivation,
     investigatorName, isConfidential, gdprLawfulBasis, createdBy)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    "HR-SAMPLE-001",
    "[SAMPLE] Workplace Harassment Complaint — Marketing Department",
    "Harassment",
    "High",
    "findings_draft",
    "Anonymous",
    1,
    "R. Thompson",
    "Marketing",
    "Senior Marketing Manager",
    "Two colleagues (names withheld pending consent)",
    "2024-11-15",
    "2024-11-20",
    "2024-11-22",
    "2025-01-10",
    "An anonymous complaint was received on 20 November 2024 alleging that R. Thompson, Senior Marketing Manager, engaged in a pattern of bullying and harassment towards junior team members over a period of approximately 6 months. The complaint alleges verbal intimidation, public humiliation in team meetings, and inappropriate comments about a team member's personal life.",
    "1. Review all available documentary evidence (emails, Slack messages, HR records)\n2. Interview complainant (if they consent to identify themselves) or review anonymous statement in detail\n3. Interview respondent (R. Thompson) — allow opportunity to respond to allegations\n4. Interview two named witnesses\n5. Review respondent's prior HR record for any previous complaints\n6. Assess credibility of evidence and witness accounts\n7. Draft findings report within 20 working days of formal investigation opening",
    "E001 | Email | Email thread showing dismissive and demeaning language from Thompson to junior staff | IT Department | 2024-11-28\nE002 | Slack Messages | Screenshots of Slack messages with inappropriate personal comments | IT Department | 2024-11-28\nE003 | HR Record | No prior formal complaints on file for Thompson | HR System | 2024-11-25\nE004 | Witness Statement | Statement from Witness A corroborating verbal intimidation in meetings | Interview | 2024-12-05\nE005 | Witness Statement | Statement from Witness B — partial corroboration of public humiliation incidents | Interview | 2024-12-06",
    "RESPONDENT INTERVIEW (02/12/2024): Thompson denied all allegations. Stated that his management style is 'direct' and that he has high standards. Acknowledged some emails may have been 'blunt' but denied any intent to harass. Did not recall the specific incidents described by witnesses.\n\nWITNESS A INTERVIEW (05/12/2024): Corroborated the anonymous complaint in detail. Described three specific incidents of public humiliation in team meetings. Stated they had considered resigning due to the working environment.\n\nWITNESS B INTERVIEW (06/12/2024): Partially corroborated — confirmed Thompson's management style was 'intimidating' but was unable to recall specific incidents with certainty.",
    "The investigation found credible evidence of a pattern of behaviour by R. Thompson that is inconsistent with the organisation's Dignity at Work policy and constitutes workplace harassment under the Equality Act 2010. Specifically:\n\n1. Email and Slack evidence demonstrates a pattern of demeaning and dismissive language directed at junior team members.\n2. Two independent witnesses corroborated the core allegations of verbal intimidation and public humiliation.\n3. Thompson's denial is not credible in light of the documentary evidence.\n\nThe allegations are SUBSTANTIATED.",
    "The complaint of workplace harassment against R. Thompson is substantiated on the balance of probabilities. The evidence demonstrates a sustained pattern of behaviour over approximately 6 months that constitutes harassment under the organisation's Dignity at Work policy.",
    "1. Issue formal written warning to R. Thompson.\n2. Require R. Thompson to complete mandatory management training and unconscious bias training within 30 days.\n3. Assign an HR Business Partner to monitor R. Thompson's management conduct for 12 months.\n4. Consider whether a formal apology to affected team members is appropriate.\n5. Review team structure to ensure affected junior staff are not directly line-managed by Thompson during the monitoring period.",
    "Substantiated",
    "Formal written warning issued. Mandatory management training required.",
    // 5 W's
    "RESPONDENT: R. Thompson (Senior Marketing Manager, 8 years service)\nCOMPLAINANT: Anonymous (junior team member, Marketing Department)\nWITNESSES: Two junior colleagues in Marketing team",
    "Alleged pattern of workplace harassment including verbal intimidation, public humiliation in team meetings, and inappropriate personal comments. Sustained over approximately 6 months (May–November 2024).",
    "Period: May 2024 – November 2024 (approximately 6 months)\nDate Reported: 20 November 2024\nDate Investigation Opened: 22 November 2024",
    "Company offices — primarily Marketing team meeting rooms and open-plan office. Some incidents via email and Slack (digital workplace).",
    "Suspected motivation: Thompson's high-pressure management style and apparent belief that intimidation drives performance. No evidence of personal animosity towards specific individuals — pattern appears to be general management behaviour rather than targeted harassment.",
    "S. Johnson (HR Business Partner)",
    1,
    "Legal Obligation (Equality Act 2010, Employment Rights Act 1996)",
    "System (Sample Case)"
  ]);
  console.log("✅ Sample HR investigation seeded");
} else {
  console.log("ℹ️  Sample HR investigation already exists, skipping");
}

await conn.end();
console.log("✅ Sample data seeding complete");
