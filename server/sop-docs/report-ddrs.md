# Due Diligence Report (DDRS) — Standard Operating Procedure & Working Instructions

**Version:** 2.1  
**Owner:** Security Operations — Investigations Team  
**Last Reviewed:** Q1 2026  
**Classification:** Internal Use Only  
**Applies To:** All analysts producing Due Diligence Reports

---

## 1. Purpose

A Due Diligence Report (DDRS) is a structured intelligence product used to assess the background, risk profile, and suitability of a third party, vendor, individual, or business entity. It is produced when a decision-maker requires an evidence-based risk assessment before entering into a commercial, contractual, or operational relationship.

---

## 2. When to Raise a DDRS

Raise a DDRS when:
- A new vendor, supplier, or third-party partner is being onboarded
- A high-value contract or procurement decision is pending
- A person of interest is being considered for a senior or sensitive role
- An existing relationship is being renewed and a periodic review is due
- A red flag or adverse indicator has been identified during routine monitoring
- A client or stakeholder has specifically requested a background check

**Do not raise a DDRS** for:
- Internal staff (use HR processes)
- Subjects already covered by an active Investigation Report (IR)
- Routine monitoring hits that do not require a formal report (use Monitoring Escalation)

---

## 3. Required Information Before Starting

Before opening the report, confirm you have:

| Field | Required | Notes |
|-------|----------|-------|
| Full legal name | ✅ | Include all known aliases |
| Date of birth | ✅ if individual | Needed for identity disambiguation |
| Nationality / jurisdiction | ✅ | Determines applicable sanctions lists |
| Business registration number | ✅ if entity | Companies House, SEC, or equivalent |
| Registered address | ✅ | Current and historical if available |
| Requester name & purpose | ✅ | For GDPR lawful basis documentation |
| Deadline / SLA | ✅ | Standard is 5 business days |

---

## 4. Step-by-Step Completion Guide

### Step 1 — Open the Report
1. Navigate to **Reports Dashboard → New Report → Due Diligence (DDRS)**.
2. Enter subject details in the Subject Information panel.
3. Select the correct **Classification** (Confidential for named individuals, Restricted for entities).
4. Assign the report to yourself or the designated analyst.
5. Set the **Due Date** based on the SLA (default 5 business days).

### Step 2 — Identity Verification
1. Confirm the subject's full legal name against official records (Companies House, LinkedIn, corporate website).
2. Search for known aliases, maiden names, or trading names.
3. Record all confirmed identities in the **Subject Profile** section.
4. Note any discrepancies between stated and verified identity.

### Step 3 — Sanctions & Watchlist Screening
1. Run the subject name through:
   - OFAC SDN List
   - UN Consolidated Sanctions List
   - EU Consolidated Sanctions List
   - HM Treasury Financial Sanctions List
   - PEP (Politically Exposed Person) databases
2. Record the date, database name, and result (clear / hit / potential match) for each check.
3. If a confirmed sanctions hit is found, **stop the report immediately** and escalate to the Compliance team and line manager.
4. If a potential match is found, document the disambiguation process and conclusion.

### Step 4 — Corporate Structure & Ownership
1. Obtain the corporate structure chart (Companies House, OpenCorporates, or equivalent).
2. Identify Ultimate Beneficial Owners (UBOs) — any individual owning ≥25% of shares.
3. Check each UBO against sanctions and adverse media.
4. Note any complex or opaque ownership structures (shell companies, nominee directors).
5. Identify any politically exposed persons (PEPs) in the ownership chain.

### Step 5 — Financial Health Check
1. Retrieve the last 3 years of filed accounts (Companies House, SEC EDGAR, or equivalent).
2. Note revenue trends, profit/loss, and any significant liabilities.
3. Check for County Court Judgements (CCJs), insolvency proceedings, or bankruptcy filings.
4. Note any significant changes in financial position year-on-year.

### Step 6 — Adverse Media & Reputational Check
1. Search Google News, LexisNexis, Factiva, or equivalent for the subject name.
2. Search for the subject in combination with: fraud, corruption, bribery, money laundering, regulatory action, litigation, data breach, scandal.
3. Review results from the last 5 years minimum (10 years for high-risk subjects).
4. For each adverse result: record the headline, source, date, and relevance.
5. Assess whether adverse media is verified, alleged, or historical.

### Step 7 — Regulatory & Legal History
1. Check for regulatory actions, fines, or enforcement notices from relevant regulators (FCA, SEC, FTC, ICO, etc.).
2. Search court records for civil or criminal proceedings.
3. Check the subject's professional licences or registrations are current and in good standing.
4. Note any disqualified director records (Companies House Disqualified Directors register).

### Step 8 — Digital Footprint Assessment
1. Review the subject's official website and social media presence.
2. Note any inconsistencies between stated and online information.
3. Check for data breach exposure (HaveIBeenPwned, Dehashed).
4. Review LinkedIn for employment history verification.

### Step 9 — AI Section Writer
1. Click **Generate with AI** in each report section to produce a structured draft.
2. The AI will synthesise the information entered in the subject fields and produce a narrative for each section.
3. **Review every AI-generated paragraph** against your source material before accepting.
4. Add citations and source URLs for every factual claim.
5. Correct any inaccuracies — AI drafts are a starting point, not a final product.

### Step 10 — Risk Rating
Assign an overall risk rating based on the findings:

| Rating | Criteria |
|--------|----------|
| **Low** | No adverse findings. Clean sanctions, no adverse media, stable financials. |
| **Medium** | Minor adverse findings, historical issues, or incomplete information. Requires monitoring. |
| **High** | Active adverse media, regulatory action, sanctions proximity, complex ownership, or significant financial distress. |
| **Critical** | Confirmed sanctions hit, active fraud/corruption investigation, or direct links to organised crime. Do not proceed — escalate immediately. |

### Step 11 — Conclusions & Recommendations
1. Write a clear, evidence-based conclusion summarising the key findings.
2. State a specific recommendation: **Approve / Approve with conditions / Decline / Escalate**.
3. If recommending approval with conditions, specify the conditions (e.g., enhanced monitoring, contractual safeguards, periodic review).
4. Do not use vague language — be specific and evidence-based.

---

## 5. Required Fields Checklist

Before submitting for review, confirm all fields are complete:

- [ ] Subject full legal name and all aliases
- [ ] Date of birth / registration number
- [ ] Sanctions screening completed and documented (all 4 lists minimum)
- [ ] Corporate structure and UBO identification
- [ ] Financial health summary (last 3 years)
- [ ] Adverse media search completed and documented
- [ ] Regulatory and legal history checked
- [ ] Risk rating assigned with justification
- [ ] Conclusions and recommendations written
- [ ] All sources cited with URLs and access dates
- [ ] GDPR lawful basis documented
- [ ] Classification level assigned
- [ ] Analyst name and date recorded

---

## 6. Quality Assurance & Review

### 6.1 Self-Review
Before submitting to a reviewer:
1. Re-read the entire report as if you are the decision-maker receiving it.
2. Check every factual claim has a source citation.
3. Ensure the risk rating is consistent with the findings.
4. Confirm no unverified speculation is presented as fact.
5. Check for spelling, grammar, and formatting consistency.

### 6.2 Peer Review
A second analyst must review all Due Diligence reports rated **Medium** or above:
1. Reviewer checks source citations are valid and accessible.
2. Reviewer confirms the risk rating is appropriate.
3. Reviewer checks the recommendations are clear and actionable.
4. Reviewer signs off in the case record.

### 6.3 Senior Review
All **High** and **Critical** rated reports require sign-off from a Senior Analyst or Team Lead before distribution.

---

## 7. Sign-Off & Distribution

1. Once reviewed and approved, mark the report as **Final** in the Reports Dashboard.
2. Assign the correct distribution list — only authorised recipients.
3. Confidential reports must be distributed via encrypted email or secure file transfer only.
4. Log the distribution in the case record (recipient, date, method).
5. Do not share via personal email, messaging apps, or unsecured channels.

---

## 8. GDPR Compliance

- **Lawful Basis:** Document the lawful basis for processing personal data (legitimate interests, legal obligation, or contractual necessity).
- **Accuracy:** All personal data must be accurate and current. Note the date of each check.
- **Data Minimisation:** Include only data necessary for the stated purpose. Do not include irrelevant personal information.
- **Purpose Limitation:** The report may only be used for the stated purpose. Do not repurpose without a new lawful basis assessment.
- **Retention:** Due Diligence reports are retained for 5 years, then securely deleted or anonymised.
- **Subject Rights:** If the data subject requests access to the report, escalate to the DPO immediately. Do not share the report directly.

---

## 9. Escalation Paths

| Situation | Action |
|-----------|--------|
| Confirmed sanctions hit | Stop immediately. Escalate to Compliance and line manager. Do not distribute. |
| Critical risk rating | Escalate to Senior Analyst and Team Lead before any distribution. |
| Subject is a PEP | Apply enhanced due diligence. Escalate to Compliance for sign-off. |
| Incomplete information / unable to verify | Document gaps. Escalate to requester for additional information. |
| Subject requests access to report | Escalate to DPO immediately. |
| Suspected fraud or criminal activity | Escalate to Legal and Compliance. Consider law enforcement referral. |

---

## 10. Turnaround Times & SLAs

| Priority | SLA |
|----------|-----|
| Standard | 5 business days |
| Urgent | 2 business days (requires line manager approval) |
| Critical | Same day (requires Director approval) |

---

## 11. Related Documents

- Online Risk Profile (ORP) SOP
- Investigation Report (IR) SOP
- Risk Assessment (RA) SOP
- GDPR Data Processing Register
- Sanctions Screening Policy
- Data Retention Policy

---

*For queries about this SOP, contact the Security Operations team.*
