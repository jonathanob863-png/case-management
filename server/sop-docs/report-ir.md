# Investigation Report (IR) — Standard Operating Procedure & Working Instructions

**Version:** 2.2  
**Owner:** Security Operations — Investigations Team  
**Last Reviewed:** Q1 2026  
**Classification:** Internal Use Only  
**Applies To:** All analysts producing formal Investigation Reports

---

## 1. Purpose

An Investigation Report (IR) is the formal record of a completed or ongoing investigation. It documents the scope, methodology, findings, evidence, and conclusions of an investigation into an incident, allegation, or area of concern. It is the primary deliverable for complex cases requiring a structured, defensible record.

---

## 2. When to Raise an IR

Raise an IR when:
- A case has been escalated from Case Management to formal investigation status
- A serious incident (fraud, data breach, misconduct, threat) requires formal documentation
- Legal, compliance, or regulatory proceedings may follow
- A client has commissioned a formal investigation
- An internal matter requires a documented, defensible record
- A RAZOR intelligence item has been escalated to a full investigation

**Do not raise an IR** for:
- Routine monitoring alerts (use Monitoring Escalation)
- Standard due diligence checks (use DDRS)
- Informal enquiries that do not meet the threshold for formal investigation

---

## 3. Required Information Before Starting

| Field | Required | Notes |
|-------|----------|-------|
| Case reference number | ✅ | Must be linked to an active CMS case |
| Investigation type | ✅ | Fraud / Data Breach / Misconduct / Threat / Other |
| Subject(s) of investigation | ✅ | Full names and roles |
| Date of incident / discovery | ✅ | |
| Reporting party | ✅ | Who raised the original concern |
| Investigating analyst | ✅ | Named analyst responsible for the IR |
| Senior reviewer | ✅ | Must be assigned before starting |
| Legal hold status | ✅ | Is evidence subject to legal hold? |

---

## 4. Step-by-Step Completion Guide

### Step 1 — Open the Report
1. Navigate to **Reports Dashboard → New Report → Investigation Report (IR)**.
2. Link the report to the relevant CMS case using the Case Reference field.
3. Enter all subject details and investigation metadata.
4. Set classification to **Confidential** minimum — upgrade to **Restricted** if legal proceedings are anticipated.
5. Assign the Senior Reviewer before proceeding.

### Step 2 — Define the Scope
1. Write a clear, concise scope statement: what is being investigated, who is involved, and what time period is covered.
2. Document what is explicitly **out of scope** to prevent scope creep.
3. Obtain written approval of the scope from the Senior Reviewer before proceeding.
4. Note any limitations (e.g., unavailable evidence, uncooperative parties, jurisdictional constraints).

### Step 3 — Evidence Collection & Preservation
1. Identify all potential evidence sources: digital records, communications, financial data, witness accounts, CCTV, system logs.
2. Collect evidence in a forensically sound manner where possible — do not alter original evidence.
3. Apply a legal hold to all relevant data if legal proceedings are anticipated.
4. Log every piece of evidence in the Evidence Register: description, source, date collected, chain of custody.
5. Store evidence in the designated secure evidence repository — not on personal drives or email.
6. Photograph or screenshot digital evidence with timestamps.

### Step 4 — Witness Interviews (if applicable)
1. Obtain authorisation from the Senior Reviewer before conducting any interviews.
2. Prepare a structured interview plan with key questions.
3. Conduct interviews with a second analyst present where possible.
4. Record notes contemporaneously — do not rely on memory.
5. Obtain a signed witness statement where appropriate.
6. Do not disclose the identities of other witnesses or the full scope of the investigation to interviewees.

### Step 5 — Timeline Reconstruction
1. Build a chronological timeline of events from the evidence collected.
2. Note the source of each timeline entry.
3. Identify any gaps in the timeline and document efforts to fill them.
4. Highlight key events that are directly relevant to the investigation findings.

### Step 6 — Analysis & Findings
1. Analyse the evidence against the investigation scope.
2. For each finding, state:
   - What happened
   - When it happened
   - Who was involved
   - What evidence supports this finding
   - The significance of the finding
3. Distinguish clearly between **confirmed facts**, **reasonable inferences**, and **unverified allegations**.
4. Do not present inference or opinion as established fact.
5. Note any exculpatory evidence (evidence that contradicts or mitigates the findings).

### Step 7 — AI Section Writer
1. Use **Generate with AI** to produce a structured draft for each section.
2. The AI will synthesise the case data and produce a narrative draft.
3. **Critically review every paragraph** — AI drafts must be verified against the evidence.
4. Add evidence references for every factual claim.
5. Ensure the AI has not introduced any inaccurate or fabricated details.

### Step 8 — Conclusions
1. State clearly whether the allegation or concern has been:
   - **Substantiated** — evidence supports the finding
   - **Partially substantiated** — some evidence supports, some does not
   - **Unsubstantiated** — insufficient evidence to support the finding
   - **Inconclusive** — investigation could not reach a conclusion
2. Summarise the key findings that led to this conclusion.
3. Note any matters that require further investigation.

### Step 9 — Recommendations
1. Provide specific, actionable recommendations based on the findings:
   - Disciplinary action
   - Regulatory referral
   - Law enforcement referral
   - Process improvements
   - Enhanced monitoring
   - Training requirements
2. Assign each recommendation to a responsible owner with a target completion date.

### Step 10 — Risk Rating
| Rating | Criteria |
|--------|----------|
| **Low** | Minor procedural breach, no financial loss, no external impact. |
| **Medium** | Policy violation, limited financial loss, or reputational risk. |
| **High** | Significant financial loss, regulatory breach, or serious misconduct. |
| **Critical** | Criminal activity, major regulatory breach, or significant reputational damage. |

---

## 5. Required Fields Checklist

- [ ] Case reference number linked
- [ ] Investigation type and scope defined and approved
- [ ] All subjects identified and recorded
- [ ] Evidence register completed with chain of custody
- [ ] Legal hold status confirmed
- [ ] Timeline reconstructed with source references
- [ ] Findings documented with evidence references
- [ ] Confirmed facts distinguished from inferences
- [ ] Conclusions stated (substantiated / unsubstantiated / inconclusive)
- [ ] Recommendations written with owners and target dates
- [ ] Risk rating assigned with justification
- [ ] All sources cited with URLs and access dates
- [ ] GDPR lawful basis documented
- [ ] Classification assigned
- [ ] Analyst name and date recorded
- [ ] Senior Reviewer assigned

---

## 6. Quality Assurance & Review

### 6.1 Self-Review
- Every factual claim must have an evidence reference
- Confirmed facts must be clearly distinguished from inferences
- Conclusions must be consistent with the evidence presented
- Recommendations must be specific and actionable

### 6.2 Senior Review (Mandatory for all IRs)
1. Senior Reviewer checks the scope was followed
2. Verifies evidence references are valid
3. Confirms conclusions are supported by the evidence
4. Reviews recommendations for appropriateness and proportionality
5. Signs off before any distribution

### 6.3 Legal Review (Required for High and Critical)
All High and Critical rated IRs must be reviewed by Legal before distribution.

---

## 7. Sign-Off & Distribution

1. Senior Reviewer must formally approve the report before distribution.
2. Legal must approve High and Critical rated reports.
3. Distribution is restricted to named authorised recipients only.
4. All IRs must be distributed via encrypted email or secure file transfer.
5. Log all distributions in the case record.
6. Do not share via personal email, messaging apps, or unsecured channels.

---

## 8. GDPR Compliance

- **Lawful Basis:** IRs involving personal data typically rely on legitimate interests or legal obligation. Document the basis before starting.
- **Data Minimisation:** Include only personal data necessary for the investigation.
- **Accuracy:** All personal data must be accurate and current.
- **Special Category Data:** If the investigation involves health, religion, ethnicity, or other special category data, obtain DPO sign-off before processing.
- **Retention:** IRs are retained for 7 years, then securely deleted.
- **Subject Rights:** If a subject requests access to the report, escalate to the DPO and Legal immediately. Do not share directly.

---

## 9. Escalation Paths

| Situation | Action |
|-----------|--------|
| Evidence of criminal activity | Escalate to Legal immediately. Consider law enforcement referral. |
| Regulatory breach identified | Escalate to Compliance. Regulatory notification may be required. |
| Data breach confirmed | Activate the Data Breach Response Plan. Notify DPO within 24 hours. |
| Subject is a senior employee or executive | Escalate to HR Director and Legal before proceeding. |
| Conflict of interest identified | Reassign investigation to an independent analyst. |
| Legal proceedings anticipated | Apply legal hold immediately. Engage Legal. |

---

## 10. Turnaround Times & SLAs

| Priority | SLA |
|----------|-----|
| Standard | Per case timeline (agreed at scope approval) |
| Regulatory deadline | As specified by regulator |
| Legal proceedings | As directed by Legal |

---

## 11. Related Documents

- Case Management SOP
- Due Diligence Report (DDRS) SOP
- Risk Assessment (RA) SOP
- Evidence Handling Policy
- Data Breach Response Plan
- GDPR Data Processing Register
- Legal Hold Policy

---

*For queries about this SOP, contact the Security Operations team.*
