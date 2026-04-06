# GDPR Compliance — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All team members handling personal data
**Tool Key:** gdpr_compliance
**SOP Type:** sop
**Estimated Minutes:** 60
---
## 1. Purpose
This SOP covers the full GDPR compliance module including Data Subject Access Requests (DSARs), right to erasure, data retention policies, consent management, and breach notification procedures.
---
## 2. Scope
Applies to all processing of personal data of EU/EEA and UK residents within TriveraCore.
---
## 3. Data Subject Access Requests (DSARs)
### 3.1 Receiving a DSAR
1. DSARs are logged through the **Requester Portal** or manually via **Cases → New GDPR Request**.
2. The system creates a case with service type `GDPR` and workflow: received → identity_verified → assigned → data_search → review → response_drafted → delivered.
3. SLA: 30 calendar days from receipt (extendable by 60 days for complex requests).

### 3.2 Processing a DSAR
1. **Verify Identity** — confirm the requestor's identity before proceeding.
2. **Assign Analyst** — the case auto-advances to `assigned`.
3. **Data Search** — search all systems for the subject's personal data.
4. **Review** — senior analyst reviews the data package for exemptions.
5. **Draft Response** — prepare the response with the data package.
6. **Deliver** — send the response to the data subject.
---
## 4. Right to Erasure
1. Erasure requests follow the same DSAR workflow.
2. Additional step: identify all systems containing the subject's data.
3. Execute deletion across all systems.
4. Document what was deleted and any retained data (with legal basis).
---
## 5. Data Retention
| Data Type | Retention Period | Legal Basis |
|-----------|-----------------|-------------|
| Case data | 12 months post-closure | Legitimate interest |
| Report outputs | 36 months | Contractual obligation |
| Audit logs | 60 months | Legal obligation |
| User account data | Duration of account + 12 months | Contractual |
---
## 6. Breach Notification
1. Report any suspected data breach immediately via the **Security Log**.
2. The DPO assesses severity within 24 hours.
3. If reportable: notify the supervisory authority within 72 hours.
4. If high-risk: notify affected data subjects without undue delay.
---
## 7. Related SOPs
- GDPR Compliance Gate SOP
- Data Classification SOP
- Case Management SOP
