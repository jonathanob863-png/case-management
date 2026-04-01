# ISO Audit Tracker — Standard Operating Procedure

**Version:** 1.0  
**Owner:** Security Operations / Compliance  
**Last Reviewed:** Q1 2026  
**Classification:** Internal Use Only

---

## 1. Purpose

This SOP governs the use of the ISO Audit Tracker for managing ISO 27001 and ISO 27009 audit programmes, tracking DORA compliance obligations, and monitoring GDPR control status. It ensures that all compliance activities are documented, tracked, and evidenced for internal and external audit purposes.

---

## 2. Scope

Applicable to all compliance officers, security managers, and auditors responsible for maintaining ISO 27001/27009 certification and demonstrating DORA and GDPR compliance.

---

## 3. ISO 27001 & ISO 27009 Audit Management

### 3.1 Audit Planning
1. Navigate to **ISO Audit Tracker → Audits**.
2. Click **New Audit** to schedule an audit.
3. Complete:
   - **Audit Name:** Descriptive title (e.g., "ISO 27001 Internal Audit Q2 2026")
   - **Standard:** ISO 27001 or ISO 27009
   - **Audit Type:** Internal / External / Surveillance / Certification
   - **Scheduled Date:** Target completion date
   - **Lead Auditor:** Assigned auditor
4. Add audit scope and objectives in the notes field.

### 3.2 Control Assessment
1. Navigate to the audit and click **Add Finding**.
2. For each control assessed:
   - Select the **Control Domain** (e.g., A.5 Organisational Controls)
   - Select the **Control Reference** (e.g., A.5.1 Policies for information security)
   - Assign a **Status**: Compliant / Partial / Non-Compliant / Not Applicable
   - Record the **Evidence** reference
   - Add **Finding Notes** describing the current state
   - Assign a **Risk Rating**: Critical / High / Medium / Low
3. For non-compliant or partial findings, create a **Corrective Action** (see Section 4).

### 3.3 Audit Completion
1. Once all controls are assessed, change the audit status to **Complete**.
2. Generate the **Audit Summary Report** using the export function.
3. Distribute to management and the certification body as required.
4. Schedule the follow-up audit for any open corrective actions.

---

## 4. Corrective Action Management

### 4.1 Creating a Corrective Action
1. From any non-compliant finding, click **Create Corrective Action**.
2. Complete:
   - **Description:** Clear statement of what needs to be corrected
   - **Root Cause:** Why the non-conformance occurred
   - **Action Owner:** Responsible person
   - **Target Date:** Realistic completion date
   - **Priority:** Critical / High / Medium / Low
3. The corrective action will appear in the **Corrective Actions** tab.

### 4.2 Corrective Action Review
- Review all open corrective actions weekly.
- Update the status as work progresses: Open → In Progress → Pending Verification → Closed.
- Evidence of completion must be attached before closing.
- Overdue corrective actions must be escalated to the supervisor.

---

## 5. DORA Compliance Tracking

### 5.1 DORA Overview
The Digital Operational Resilience Act (DORA) applies to financial entities and their ICT third-party service providers. Key requirements tracked in this dashboard:

| DORA Article | Requirement | Review Frequency |
|-------------|-------------|-----------------|
| Article 5-10 | ICT Risk Management Framework | Quarterly |
| Article 11 | ICT Business Continuity Management | Quarterly |
| Article 17 | ICT-related Incident Management | Monthly |
| Article 19 | Major ICT Incident Reporting | As required |
| Article 24-27 | Digital Operational Resilience Testing | Annually |
| Article 28-44 | ICT Third-Party Risk Management | Quarterly |

### 5.2 DORA Control Assessment
1. Navigate to **ISO Audit Tracker → DORA**.
2. For each DORA article, record:
   - **Compliance Status:** Compliant / Partial / Non-Compliant / In Progress
   - **Evidence:** Reference to supporting documentation
   - **Last Reviewed:** Date of last assessment
   - **Next Review:** Scheduled next review date
   - **Owner:** Responsible team or individual
3. Non-compliant DORA controls must have a corrective action created immediately.

### 5.3 DORA Incident Reporting
- Major ICT incidents must be reported to the competent authority within the DORA-prescribed timeframes.
- Initial notification: within 4 hours of classification as major incident.
- Intermediate report: within 72 hours.
- Final report: within 1 month.
- Use the **Reports Dashboard → Incident Report** to generate the formal notification.

---

## 6. GDPR Control Tracking

### 6.1 GDPR Controls Overview
The GDPR tracker monitors compliance with key data protection obligations:

| GDPR Article | Requirement | Review Frequency |
|-------------|-------------|-----------------|
| Article 5 | Data Processing Principles | Quarterly |
| Article 6 | Lawful Basis for Processing | Quarterly |
| Article 12-23 | Data Subject Rights | Monthly |
| Article 25 | Data Protection by Design | Quarterly |
| Article 30 | Records of Processing Activities | Quarterly |
| Article 32 | Security of Processing | Quarterly |
| Article 33-34 | Breach Notification | As required |
| Article 35 | Data Protection Impact Assessment | As required |

### 6.2 GDPR Breach Notification
- Data breaches must be assessed within 72 hours of discovery.
- If the breach is likely to result in risk to individuals, notify the supervisory authority within 72 hours.
- If the breach is likely to result in high risk to individuals, notify affected data subjects without undue delay.
- Document all breach assessments, even where notification is not required.

---

## 7. Dashboard Metrics & KPIs

| Metric | Target | Review |
|--------|--------|--------|
| ISO 27001 Compliance Rate | ≥ 95% | Monthly |
| ISO 27009 Compliance Rate | ≥ 95% | Monthly |
| DORA Compliance Rate | 100% | Monthly |
| GDPR Compliance Rate | 100% | Monthly |
| Open Corrective Actions (Critical) | 0 | Weekly |
| Open Corrective Actions (High) | < 5 | Weekly |
| Average Corrective Action Closure Time | < 30 days | Monthly |

---

## 8. Audit Evidence Standards

- All evidence must be dated and reference the specific control it supports.
- Evidence must be stored in the approved document management system (Google Drive).
- Evidence must be retained for a minimum of 3 years after the audit.
- Evidence of DORA compliance must be retained for 5 years.

---

## 9. Related Documents

- ISO 27001:2022 Standard
- ISO 27009:2019 Standard
- DORA Regulation (EU) 2022/2554
- GDPR (EU) 2016/679
- Information Security Policy
- Business Continuity Plan
- Data Protection Impact Assessment Template
- Records of Processing Activities Register

---

*For queries about this SOP, contact the Compliance team.*
