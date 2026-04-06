# Financial Crime Report (FCR) — Standard Operating Procedure & Working Instructions

**Version:** 2.1  
**Owner:** Security Operations — Financial Crime Team  
**Last Reviewed:** Q1 2026  
**Classification:** Confidential  
**Tool Key:** fcr
**SOP Type:** sop
**Estimated Minutes:** 180
**Applies To:** All analysts producing Financial Crime Reports

---

## 1. Purpose

A Financial Crime Report (FCR) is a formal intelligence product documenting the investigation and assessment of suspected or confirmed financial crime activity. This includes fraud, money laundering, bribery, corruption, sanctions evasion, and related financial offences. FCRs support internal decision-making, regulatory compliance, and where appropriate, law enforcement referrals.

---

## 2. When to Raise an FCR

Raise an FCR when:
- A Suspicious Activity Report (SAR) or internal alert has been escalated to formal investigation
- Fraud, money laundering, or financial crime indicators have been identified
- A transaction monitoring alert requires formal documentation
- A client, vendor, or employee is suspected of financial crime
- A regulatory body has requested a formal report on a financial crime matter
- An internal audit has identified financial irregularities requiring investigation

**Tipping-off warning:** Do not disclose to the subject that an FCR has been raised or that a SAR may be filed. This is a criminal offence under the Proceeds of Crime Act 2002 (UK) and equivalent legislation in other jurisdictions.

---

## 3. Required Information Before Starting

| Field | Required | Notes |
|-------|----------|-------|
| Case reference number | ✅ | Must be linked to an active CMS case |
| Subject(s) full name | ✅ | All known aliases |
| Subject type | ✅ | Individual / Entity / Network |
| Suspected offence type | ✅ | Fraud / Money Laundering / Bribery / Sanctions / Other |
| Date of suspected activity | ✅ | Range if ongoing |
| Reporting analyst | ✅ | Named analyst responsible |
| Senior reviewer | ✅ | Must be assigned before starting |
| SAR filing required? | ✅ | Confirm with Compliance before starting |
| Tipping-off risk assessed? | ✅ | Document assessment |

---

## 4. Step-by-Step Completion Guide

### Step 1 — Open the Report
1. Navigate to **Reports Dashboard → New Report → Financial Crime Report (FCR)**.
2. Link to the relevant CMS case.
3. Set classification to **Confidential** minimum.
4. Assign the Senior Reviewer.
5. Confirm with Compliance whether a SAR is required before proceeding.

### Step 2 — Subject Profile
1. Document the subject's full identity: name, aliases, date of birth, nationality, address.
2. For entities: registered name, registration number, jurisdiction, directors, UBOs.
3. Record all known financial accounts, payment methods, and financial relationships.
4. Note any prior financial crime history or regulatory actions.

### Step 3 — Suspicious Activity Documentation
1. Document each suspicious activity or transaction in chronological order.
2. For each item record:
   - Date and time
   - Amount and currency
   - Counterparties involved
   - Transaction method (bank transfer, crypto, cash, etc.)
   - Why it is considered suspicious
   - Source of the information
3. Calculate total value of suspicious activity where possible.
4. Identify any patterns (structuring, layering, smurfing, round-tripping).

### Step 4 — Financial Intelligence Analysis
1. Map the flow of funds: source → layering → integration.
2. Identify all accounts, entities, and individuals in the financial network.
3. Check all subjects against sanctions lists (OFAC, UN, EU, HM Treasury).
4. Check for PEP (Politically Exposed Person) connections.
5. Identify any shell companies, nominee arrangements, or complex structures used to obscure the money trail.
6. Use the portal's Crypto Report tool if cryptocurrency transactions are involved.

### Step 5 — Crypto Tracing (if applicable)
1. If cryptocurrency is involved, open a linked Crypto Report.
2. Trace wallet addresses through the blockchain.
3. Identify any connections to known illicit wallets, mixers, or exchanges.
4. Document all blockchain evidence with transaction hashes and timestamps.
5. Note the estimated value of crypto assets involved.

### Step 6 — Adverse Intelligence Check
1. Search all subjects in adverse media databases.
2. Check for prior convictions, regulatory actions, or civil proceedings related to financial crime.
3. Search law enforcement databases where authorised.
4. Note any connections to known criminal networks or organised crime groups.

### Step 7 — AI Section Writer
1. Use **Generate with AI** to produce a structured draft for each section.
2. **Critically review all AI-generated content** — financial crime reports may be used in legal proceedings.
3. Every factual claim must be supported by documented evidence.
4. Do not include any AI-generated content that cannot be verified against source material.

### Step 8 — Assessment & Conclusions
1. Assess the strength of the evidence: **Strong** / **Moderate** / **Weak** / **Insufficient**.
2. State your conclusion on the suspected offence type and the evidence supporting it.
3. Assess the financial crime risk rating:

| Rating | Criteria |
|--------|----------|
| **Low** | Suspicious indicators present but limited evidence of actual offence. |
| **Medium** | Reasonable grounds to suspect financial crime. SAR likely required. |
| **High** | Strong evidence of financial crime. SAR required. Consider law enforcement referral. |
| **Critical** | Confirmed financial crime with significant financial loss or organised crime involvement. Immediate escalation and law enforcement referral. |

### Step 9 — SAR Assessment
1. Assess whether a Suspicious Activity Report (SAR) is required under applicable legislation.
2. Document the assessment: offence type, legislation, threshold met / not met.
3. If a SAR is required, complete it in the designated SAR system — do not include SAR details in the FCR.
4. Note the SAR reference number in the case record (not in the FCR itself).
5. Obtain Compliance sign-off on the SAR assessment.

### Step 10 — Recommendations
1. Provide specific, actionable recommendations:
   - SAR filing (if not already completed)
   - Account closure or restriction
   - Contract termination
   - Law enforcement referral
   - Enhanced monitoring
   - Regulatory notification
2. Assign each recommendation to a responsible owner with a target date.

---

## 5. Required Fields Checklist

- [ ] Case reference number linked
- [ ] Subject profile completed (identity, accounts, financial relationships)
- [ ] All suspicious activities documented chronologically
- [ ] Financial flow mapped (source → layering → integration)
- [ ] Sanctions and PEP checks completed and documented
- [ ] Adverse intelligence check completed
- [ ] Crypto tracing completed (if applicable)
- [ ] Evidence strength assessed
- [ ] Conclusions stated with supporting evidence
- [ ] Risk rating assigned with justification
- [ ] SAR assessment completed and documented
- [ ] Recommendations written with owners and target dates
- [ ] Tipping-off risk assessed and documented
- [ ] All sources cited with URLs and access dates
- [ ] Classification assigned (minimum Confidential)
- [ ] Analyst name and date recorded
- [ ] Senior Reviewer assigned

---

## 6. Quality Assurance

### 6.1 Self-Review
- Every factual claim must have an evidence reference
- SAR assessment must be documented
- Tipping-off risk must be assessed
- Conclusions must be consistent with the evidence

### 6.2 Senior Review (Mandatory for all FCRs)
- Senior Reviewer verifies evidence references
- Confirms SAR assessment is correct
- Reviews recommendations for appropriateness
- Signs off before any distribution

### 6.3 Compliance Review (Mandatory)
All FCRs must be reviewed by Compliance before distribution or any external action.

### 6.4 Legal Review (Required for High and Critical)
High and Critical FCRs must be reviewed by Legal before any law enforcement referral.

---

## 7. Tipping-Off Prevention

**This is a legal obligation.** You must not:
- Tell the subject that an FCR has been raised
- Tell the subject that a SAR may be filed
- Disclose the investigation to anyone not authorised to know
- Take any action that could alert the subject to the investigation

If you are unsure whether an action constitutes tipping-off, stop and consult Compliance immediately.

---

## 8. GDPR Compliance

- **Lawful Basis:** Financial crime investigations typically rely on legal obligation (AML legislation) or legitimate interests. Document the basis.
- **Data Minimisation:** Include only data necessary for the investigation.
- **Special Category Data:** Escalate to DPO if the investigation involves special category data.
- **Retention:** FCRs retained for 7 years, then securely deleted.
- **Subject Rights:** FCRs are exempt from subject access requests under AML legislation in most jurisdictions. Escalate any requests to Legal and DPO immediately.

---

## 9. Escalation Paths

| Situation | Action |
|-----------|--------|
| Confirmed financial crime | Escalate to Compliance and Legal immediately |
| SAR required | Complete SAR in designated system. Notify Compliance. |
| Law enforcement referral required | Obtain Legal and Director approval before any referral |
| Tipping-off risk identified | Stop all actions. Consult Compliance immediately. |
| Organised crime involvement suspected | Escalate to Director and Legal. Consider law enforcement referral. |
| Regulatory notification required | Escalate to Compliance for regulatory engagement |

---

## 10. Turnaround Times & SLAs

| Priority | SLA |
|----------|-----|
| Standard | 5 business days |
| SAR deadline | Within SAR reporting window (typically 7 days of knowledge) |
| Regulatory deadline | As specified by regulator |

---

## 11. Related Documents

- Crypto Report SOP
- Investigation Report (IR) SOP
- Due Diligence Report (Due Diligence) SOP
- SAR Filing Procedure
- Tipping-Off Policy
- AML Policy
- GDPR Data Processing Register
- Data Retention Policy

---

*For queries about this SOP, contact the Security Operations team.*
