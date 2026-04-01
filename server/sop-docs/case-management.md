# Case Management System — Standard Operating Procedure

**Version:** 2.1  
**Owner:** Security Operations  
**Last Reviewed:** Q1 2026  
**Classification:** Internal Use Only

---

## 1. Purpose

This SOP defines the standard procedures for creating, managing, escalating, and closing investigation cases within the Case Management System (CMS). It ensures consistent, auditable, and compliant handling of all security investigations in accordance with GDPR, DORA, and internal governance requirements.

---

## 2. Scope

Applicable to all analysts, investigators, and supervisors with access to the CMS dashboard. Covers the full case lifecycle from intake through closure and archival.

---

## 3. Roles & Responsibilities

| Role | Responsibility |
|------|---------------|
| Analyst | Case creation, evidence logging, status updates |
| Senior Analyst | Case review, escalation decisions, AI output validation |
| Supervisor | Closure approval, quality assurance, GDPR compliance sign-off |
| Admin | Template management, user access, audit log review |

---

## 4. Case Lifecycle

### 4.1 Case Creation
1. Navigate to **Case Management → New Case**.
2. Assign a unique Case Reference (format: `CASE-YYYY-NNNN`).
3. Select **Case Type**: Fraud, Misconduct, Data Breach, Threat, Other.
4. Set **Priority**: Critical / High / Medium / Low.
5. Assign to the responsible analyst.
6. Add initial notes summarising the referral source and known facts.
7. Attach any supporting evidence or documents.

### 4.2 Active Investigation
1. Update case notes after every significant action or finding.
2. Use the **AI Case Summariser** to generate a structured summary before any escalation or review meeting.
3. Use the **Next Action Recommender** when the investigation path is unclear.
4. Log all subject interactions, interviews, and communications in the case timeline.
5. Tag relevant team members using @mentions to trigger notifications.

### 4.3 Escalation to RAZOR Intelligence
1. If a case involves an active external threat, select **Escalate to RAZOR**.
2. The system will create a linked RAZOR Intelligence entry automatically.
3. Document the escalation rationale in the case notes.
4. Notify the supervisor via the **Draft Comms → Escalation** function.

### 4.4 Case Closure
1. Ensure all evidence is documented and attached.
2. Use **Draft Comms → Closure** to generate the closure communication.
3. Supervisor must review and approve before status is changed to **Closed**.
4. Archive the case — it will be retained per the data retention schedule (see Section 7).

---

## 5. AI-Assisted Features — Working Instructions

### 5.1 AI Case Summariser
- **When to use:** Before any escalation, management briefing, or handover.
- **How to use:** Open the case, click **Summarise Case** in the AI panel. Review the output and correct any inaccuracies before sharing.
- **Important:** AI output is a draft aid — the analyst remains responsible for accuracy.

### 5.2 Next Action Recommender
- **When to use:** When the investigation is stalled or the next step is unclear.
- **How to use:** Click **Recommend Next Action**. The AI will analyse the case notes and suggest prioritised next steps with rationale.
- **Important:** Recommendations must be reviewed by a senior analyst before implementation.

### 5.3 Comms Drafter
- **When to use:** When formal communications to subjects, legal, HR, or management are required.
- **How to use:** Select the comm type (Update / Escalation / Closure / Interview Request / Referral), then click **Draft Comms**. Edit the draft before sending.
- **GDPR Note:** Ensure subject communications comply with data subject rights obligations.

---

## 6. Data Quality Standards

- All case notes must be factual, objective, and free of personal opinion.
- Evidence must be labelled with source, date obtained, and chain of custody reference.
- Case status must be updated within 24 hours of any significant development.
- Personally identifiable information (PII) must not be included in case titles or tags.

---

## 7. Data Retention & GDPR Compliance

- Active cases: retained for the duration of the investigation plus 12 months.
- Closed cases: archived and retained for 7 years per legal hold requirements.
- Cases involving personal data must have a **Data Processing Justification** recorded.
- Subject access requests (SARs) must be escalated to the Data Protection Officer within 24 hours of receipt.
- Data minimisation: only collect and record data that is strictly necessary for the investigation.

---

## 8. Quality Control Checkpoints

| Checkpoint | Frequency | Responsible |
|-----------|-----------|-------------|
| Case note completeness review | Weekly | Senior Analyst |
| Overdue case review | Weekly | Supervisor |
| Closure quality audit | Monthly | Admin |
| GDPR compliance spot-check | Quarterly | DPO |

---

## 9. Related Documents

- RAZOR Intelligence SOP
- Data Retention Policy
- GDPR Data Processing Register
- Incident Response Plan

---

*For queries about this SOP, contact the Security Operations team.*
