# Risk Assessment (RA) — Standard Operating Procedure & Working Instructions

**Version:** 2.0  
**Owner:** Security Operations — Risk & Compliance Team  
**Last Reviewed:** Q1 2026  
**Classification:** Internal Use Only  
**Applies To:** All analysts producing Risk Assessments

---

## 1. Purpose

A Risk Assessment (RA) is a structured evaluation of the risks associated with an event, project, operation, third party, or area of concern. It identifies threats and vulnerabilities, assesses likelihood and impact, and recommends controls to mitigate identified risks. It supports informed decision-making and demonstrates due diligence.

---

## 2. When to Raise an RA

Raise an RA when:
- A new project, operation, or initiative is being planned
- A new event (physical or virtual) is being organised
- A new third-party relationship is being considered (in conjunction with DDRS)
- A change to existing operations introduces new risks
- A regulatory requirement mandates a formal risk assessment
- An incident or near-miss has highlighted a risk that requires formal assessment
- A periodic review of an existing risk is due

---

## 3. Required Information Before Starting

| Field | Required | Notes |
|-------|----------|-------|
| Assessment subject | ✅ | Event, project, operation, or entity being assessed |
| Assessment type | ✅ | Event / Project / Operational / Third Party / Regulatory |
| Scope and boundaries | ✅ | What is included and excluded |
| Requester name & purpose | ✅ | GDPR lawful basis if personal data involved |
| Deadline / SLA | ✅ | Standard 3 business days |
| Relevant stakeholders | ✅ | Who needs to be consulted |

---

## 4. Step-by-Step Completion Guide

### Step 1 — Open the Report
1. Navigate to **Reports Dashboard → New Report → Risk Assessment (RA)**.
2. Enter the assessment subject and type.
3. Define the scope clearly — what is in scope and what is explicitly out of scope.
4. Set the due date (standard SLA: 3 business days).

### Step 2 — Context & Background
1. Describe the subject of the assessment in sufficient detail for a reader unfamiliar with it.
2. Note the business or operational context.
3. Identify the key stakeholders and their roles.
4. Note any relevant regulatory or compliance requirements.
5. Reference any previous risk assessments for the same subject.

### Step 3 — Threat Identification
1. Identify all potential threats relevant to the subject. Consider:
   - **Physical threats:** theft, violence, unauthorised access, natural disaster
   - **Cyber threats:** data breach, ransomware, phishing, insider threat
   - **Reputational threats:** adverse media, social media, misinformation
   - **Regulatory threats:** non-compliance, regulatory action, sanctions
   - **Operational threats:** supply chain failure, key person dependency, process failure
   - **Financial threats:** fraud, financial loss, market risk
2. For each threat, note the threat actor (who or what could cause it) and the attack vector (how it could occur).
3. Do not limit the threat list prematurely — capture all plausible threats before assessing likelihood.

### Step 4 — Vulnerability Assessment
1. For each identified threat, identify the vulnerabilities that could be exploited.
2. Consider existing controls and whether they are adequate.
3. Note any gaps in current controls.
4. Assess the maturity of existing controls (ad hoc / documented / tested / optimised).

### Step 5 — Likelihood & Impact Scoring
Score each risk using the following scales:

**Likelihood:**
| Score | Level | Description |
|-------|-------|-------------|
| 1 | Rare | Could happen but very unlikely (< 10% probability in assessment period) |
| 2 | Unlikely | Possible but not expected (10–30%) |
| 3 | Possible | Could occur at some point (30–50%) |
| 4 | Likely | Will probably occur (50–70%) |
| 5 | Almost Certain | Expected to occur (> 70%) |

**Impact:**
| Score | Level | Description |
|-------|-------|-------------|
| 1 | Negligible | Minimal impact, easily managed |
| 2 | Minor | Limited impact, manageable with existing resources |
| 3 | Moderate | Significant impact requiring additional resources |
| 4 | Major | Serious impact on operations, reputation, or finances |
| 5 | Catastrophic | Existential threat to the organisation or severe harm to individuals |

**Risk Score = Likelihood × Impact**

| Score | Rating |
|-------|--------|
| 1–4 | Low |
| 5–9 | Medium |
| 10–14 | High |
| 15–25 | Critical |

### Step 6 — Risk Register
For each identified risk, complete a risk register entry:
- Risk ID (sequential)
- Risk description
- Threat category
- Likelihood score (1–5)
- Impact score (1–5)
- Risk score (L × I)
- Risk rating (Low / Medium / High / Critical)
- Existing controls
- Control effectiveness (Adequate / Partial / Inadequate / None)
- Recommended additional controls
- Risk owner
- Target review date

### Step 7 — AI Section Writer
1. Use **Generate with AI** to produce a structured draft for each section.
2. Review all AI-generated content against your threat identification and scoring.
3. Add source citations for any factual claims about threat landscape or industry benchmarks.
4. Correct any inaccuracies.

### Step 8 — Control Recommendations
For each High and Critical risk:
1. Propose specific, actionable controls to reduce likelihood or impact.
2. Categorise controls as: **Preventive** (stop the risk occurring) / **Detective** (identify when it occurs) / **Corrective** (respond when it occurs).
3. Estimate the residual risk after controls are implemented.
4. Assign a responsible owner for each recommended control.
5. Set a target implementation date.

### Step 9 — Overall Risk Summary
1. Summarise the overall risk profile of the subject.
2. Note the number of risks by rating (Critical / High / Medium / Low).
3. Identify the top 3 risks requiring immediate attention.
4. State whether the overall risk level is acceptable, acceptable with controls, or unacceptable.

### Step 10 — Conclusions & Recommendations
1. State a clear overall risk conclusion.
2. Provide a prioritised list of recommended actions.
3. Note any risks that require escalation or immediate action.
4. Recommend a review date for the assessment.

---

## 5. Required Fields Checklist

- [ ] Assessment subject and type defined
- [ ] Scope and boundaries documented
- [ ] Context and background written
- [ ] All threats identified across all categories
- [ ] Vulnerabilities assessed for each threat
- [ ] Likelihood and impact scores assigned for each risk
- [ ] Risk register completed
- [ ] Existing controls assessed
- [ ] Control recommendations written with owners and target dates
- [ ] Overall risk summary written
- [ ] Conclusions and recommendations written
- [ ] GDPR lawful basis documented (if personal data involved)
- [ ] Classification assigned
- [ ] Analyst name and date recorded

---

## 6. Quality Assurance

### 6.1 Self-Review
- Verify risk scores are consistent and justified
- Confirm all High and Critical risks have control recommendations
- Check all risk owners are named and have been notified

### 6.2 Peer Review
Required for all assessments containing High or Critical risks:
- Second analyst verifies scoring methodology
- Confirms no significant threats have been overlooked
- Signs off in the case record

### 6.3 Senior Review
All assessments with Critical risks require sign-off from a Senior Analyst or Team Lead.

---

## 7. GDPR Compliance

- **Data Protection Impact Assessment (DPIA):** If the assessment involves processing personal data at scale or processing special category data, a DPIA must be completed in parallel. Escalate to the DPO.
- **Data Minimisation:** Include only personal data necessary for the assessment.
- **Retention:** RAs retained for 5 years, then securely deleted.

---

## 8. Escalation Paths

| Situation | Action |
|-----------|--------|
| Critical risk identified | Escalate to Senior Analyst and relevant stakeholder immediately |
| Regulatory breach risk identified | Escalate to Compliance |
| Personal data processing risk | Escalate to DPO for DPIA |
| Risk cannot be mitigated to acceptable level | Escalate to Director for acceptance or rejection decision |

---

## 9. Turnaround Times & SLAs

| Priority | SLA |
|----------|-----|
| Standard | 3 business days |
| Urgent | 1 business day (requires line manager approval) |
| Event-driven | Before the event or decision point |

---

## 10. Related Documents

- Due Diligence Report (DDRS) SOP
- Investigation Report (IR) SOP
- ISO Audit Tracker SOP
- GDPR Data Processing Register
- Data Protection Impact Assessment (DPIA) Template
- Business Continuity Plan

---

*For queries about this SOP, contact the Security Operations team.*
